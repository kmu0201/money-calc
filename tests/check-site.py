#!/usr/bin/env python3
"""사이트 전수 검사: 내부 링크·앵커, 메타 태그, JSON-LD, 중복 id, 사이트맵/robots 일관성."""
import json
import pathlib
import re
import sys
from html.parser import HTMLParser
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "https://calculator.modudot.com/"
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
        "param", "source", "track", "wbr"}

errors = []
warnings = []


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.stack = []
        self.ids = []
        self.hrefs = []
        self.srcs = []
        self.metas = {}
        self.links = []
        self.title = ""
        self._in_title = False
        self.jsonld = []
        self._script_type = None
        self._script_buf = []
        self.text = []
        self.h1 = 0
        self._skip_text = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append(tag)
        if tag not in VOID:
            self.stack.append(tag)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a" and "href" in a:
            self.hrefs.append(a["href"])
        if tag in ("script", "img", "link", "iframe") and "src" in a:
            self.srcs.append(a["src"])
        if tag == "meta":
            key = a.get("name") or a.get("property")
            if key:
                self.metas[key] = a.get("content", "")
        if tag == "link":
            self.links.append(a)
        if tag == "title":
            self._in_title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "script":
            self._script_type = a.get("type")
            self._script_buf = []
        if tag in ("script", "style"):
            self._skip_text += 1

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self.stack and self.stack[-1] == tag:
            self.stack.pop()
        elif tag in self.stack:
            while self.stack and self.stack.pop() != tag:
                pass
        if tag == "title":
            self._in_title = False
        if tag == "script":
            if self._script_type == "application/ld+json":
                self.jsonld.append("".join(self._script_buf))
            self._script_type = None
        if tag in ("script", "style") and self._skip_text > 0:
            self._skip_text -= 1

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self._script_type:
            self._script_buf.append(data)
        if not self._skip_text:
            self.text.append(data)

    def visible_text(self):
        return re.sub(r"\s+", " ", " ".join(self.text))


pages = {}
for path in sorted(ROOT.glob("*.html")):
    parser = Page()
    parser.feed(path.read_text(encoding="utf-8"))
    pages[path.name] = parser

# 1) 태그 균형
for name, p in pages.items():
    if p.stack:
        errors.append(f"{name}: 닫히지 않은 태그 {p.stack[-5:]}")

# 2) 중복 id
for name, p in pages.items():
    dup = {i for i in p.ids if p.ids.count(i) > 1}
    if dup:
        errors.append(f"{name}: 중복 id {sorted(dup)}")

# 3) 메타·canonical·구조
for name, p in pages.items():
    if not p.title.strip():
        errors.append(f"{name}: <title> 없음")
    if len(p.title) > 70:
        warnings.append(f"{name}: title {len(p.title)}자 (70자 권장)")
    if not p.metas.get("description"):
        errors.append(f"{name}: meta description 없음")
    elif not (50 <= len(p.metas["description"]) <= 160):
        warnings.append(f"{name}: description {len(p.metas['description'])}자 (50~160자 권장)")
    if p.h1 != 1:
        errors.append(f"{name}: h1 {p.h1}개 (1개여야 함)")
    canon = [l.get("href") for l in p.links if l.get("rel") == "canonical"]
    if not canon:
        errors.append(f"{name}: canonical 없음")
    else:
        if not canon[0].startswith(BASE):
            errors.append(f"{name}: canonical이 {BASE} 기준이 아님 → {canon[0]}")
        og_url = p.metas.get("og:url")
        if og_url and og_url != canon[0]:
            errors.append(f"{name}: og:url과 canonical 불일치 ({og_url} vs {canon[0]})")
    if not p.metas.get("og:title"):
        warnings.append(f"{name}: og:title 없음")

def norm(s):
    s = s.replace("‘", "'").replace("’", "'").replace("“", '"').replace("”", '"')
    s = s.replace("−", "-").replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", s).strip()

# 4) JSON-LD 파싱 + FAQ 노출 일치
for name, p in pages.items():
    text = p.visible_text()
    for block in p.jsonld:
        try:
            data = json.loads(block)
        except json.JSONDecodeError as e:
            errors.append(f"{name}: JSON-LD 파싱 실패 ({e})")
            continue
        graph = data.get("@graph", [data]) if isinstance(data, dict) else data
        for node in graph:
            if node.get("@type") == "FAQPage":
                for item in node.get("mainEntity", []):
                    q = item.get("name", "")
                    a = item.get("acceptedAnswer", {}).get("text", "")
                    if norm(q) not in norm(text):
                        errors.append(f"{name}: FAQ 질문이 본문에 없음 → {q[:40]}")
                    if a and norm(a)[:60] not in norm(text):
                        errors.append(f"{name}: FAQ 답변이 본문과 다름 → {q[:28]}")

# 5) 내부 링크·앵커
for name, p in pages.items():
    for href in p.hrefs + p.srcs:
        if not href or href.startswith(("http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
            continue
        parsed = urlparse(href)
        target = parsed.path.lstrip("./")
        frag = parsed.fragment
        if target == "":
            target = name
        target_path = ROOT / target
        if not target_path.exists():
            errors.append(f"{name}: 없는 파일 링크 → {href}")
            continue
        if frag and target.endswith(".html"):
            tp = pages.get(target)
            if tp and frag not in tp.ids:
                errors.append(f"{name}: 없는 앵커 → {href}")

# 6) 사이트맵
sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
locs = re.findall(r"<loc>(.*?)</loc>", sitemap)
if not locs:
    errors.append("sitemap.xml: URL 없음")
sitemap_files = set()
for loc in locs:
    if not loc.startswith(BASE):
        errors.append(f"sitemap.xml: {BASE} 기준이 아닌 URL → {loc}")
    rel = loc[len(BASE):] or "index.html"
    sitemap_files.add(rel)
    if not (ROOT / rel).exists():
        errors.append(f"sitemap.xml: 없는 파일 → {loc}")
expected = {n for n in pages if n != "404.html"}
missing = expected - sitemap_files
if missing:
    errors.append(f"sitemap.xml에 빠진 페이지: {sorted(missing)}")

# 7) robots.txt
robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
if "Sitemap: " + BASE + "sitemap.xml" not in robots:
    errors.append("robots.txt: 사이트맵 주소가 기준 URL과 다름")

# 8) 옛 주소·플레이스홀더 잔존
for path in ROOT.rglob("*"):
    if path.is_dir() or path.suffix not in {".html", ".js", ".css", ".xml", ".txt", ".md", ".webmanifest"}:
        continue
    body = path.read_text(encoding="utf-8")
    if "finance-calc-hub" in body:
        errors.append(f"{path.relative_to(ROOT)}: 옛 주소(finance-calc-hub)가 남아 있음")

# 9) 계산기 페이지에 광고 슬롯 주석이 있는지
for name in ["index.html", "loan.html", "jeonse.html", "severance.html",
             "unemployment.html", "salary.html", "compound.html",
             "car.html", "card.html", "refinance.html", "overseas-stock-tax.html"]:
    body = (ROOT / name).read_text(encoding="utf-8")
    if "Google AdSense Slot:" not in body:
        errors.append(f"{name}: AdSense 슬롯 주석 없음")

# 10) 페이지 스크립트의 DOM id·전역 함수 참조 검사
core = (ROOT / "assets" / "calc-core.js").read_text(encoding="utf-8")
core_exports = set(re.findall(r"^    (\w+):", core, re.M))
common = (ROOT / "common.js").read_text(encoding="utf-8")
hub_exports = set(re.findall(r"^    (\w+):", common[common.index("window.CalcHub"):], re.M))

PAGE_SCRIPTS = {
    "loan.html": "assets/loan.js", "jeonse.html": "assets/jeonse.js",
    "severance.html": "assets/severance.js", "unemployment.html": "assets/unemployment.js",
    "salary.html": "assets/salary.js", "compound.html": "assets/compound.js",
    "car.html": "assets/car.js", "card.html": "assets/card.js",
    "refinance.html": "assets/refinance.js", "overseas-stock-tax.html": "assets/overseas-stock-tax.js",
}
for name, script in PAGE_SCRIPTS.items():
    src = (ROOT / script).read_text(encoding="utf-8")
    ids = set(pages[name].ids)
    for used in re.findall(r'byId\("([^"]+)"\)', src):
        if used not in ids:
            errors.append(f"{script}: HTML에 없는 id 참조 → {used}")
    for fn in re.findall(r"FC\.(\w+)\(", src):
        if fn not in core_exports:
            errors.append(f"{script}: calc-core에 없는 함수 → FC.{fn}")
    for fn in re.findall(r"CalcHub\.(\w+)\(", src):
        if fn not in hub_exports:
            errors.append(f"{script}: common.js에 없는 함수 → CalcHub.{fn}")
    body = (ROOT / name).read_text(encoding="utf-8")
    order = [body.find('src="./assets/calc-core.js"'), body.find('src="./common.js"'), body.find('src="./' + script + '"')]
    if -1 in order or order != sorted(order):
        errors.append(f"{name}: 스크립트 로드 순서 확인 ({order})")

# 11) 새 계산기 스크립트는 사용자 입력을 innerHTML에 넣지 않고 textContent만 사용한다
for script in ["assets/refinance.js", "assets/overseas-stock-tax.js"]:
    src = (ROOT / script).read_text(encoding="utf-8")
    for m in re.finditer(r"innerHTML\s*=\s*([^;]+);", src):
        if m.group(1).strip() not in ('""', "''"):
            errors.append(f"{script}: innerHTML에 값을 넣음 → {m.group(1)[:40]}")

# 12) PWA: manifest·아이콘·서비스 워커·설치 버튼
pwa_pages = ['index.html', 'loan.html', 'jeonse.html', 'severance.html', 'unemployment.html', 'salary.html', 'compound.html', 'car.html', 'card.html', 'refinance.html', 'overseas-stock-tax.html', 'guides.html', 'about.html', 'privacy.html', 'terms.html', '404.html']
man = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
if not (man.get("id") == "/" and man.get("start_url") == "/" and man.get("scope") == "/" and man.get("display") == "standalone"):
    errors.append("PWA manifest: id·start_url·scope '/' · display standalone 아님")
if man.get("short_name") != "모두닷 계산기":
    errors.append(f"PWA manifest: short_name {man.get('short_name')!r} != '모두닷 계산기'")
pwa_icons = [i.get("src", "").lstrip("./") for i in man.get("icons", [])]
if not ({"icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "apple-touch-icon.png"} <= set(pwa_icons)
        and all((ROOT / s).is_file() for s in pwa_icons)):
    errors.append("PWA manifest: 아이콘 5종 파일 누락")
if not all(any(i.get("purpose") == p for i in man.get("icons", [])) for p in ("any", "maskable")):
    errors.append("PWA manifest: purpose any·maskable 누락")
sw_js = (ROOT / "sw.js").read_text(encoding="utf-8") if (ROOT / "sw.js").is_file() else ""
pwa_core = re.findall(r"'\./[^']*'", sw_js.split("const CORE = [")[1].split("];")[0]) if "const CORE = [" in sw_js else []
if not (len(pwa_core) >= 10 and all(c == "'./'" or (ROOT / c.strip("'").lstrip("./")).exists() for c in pwa_core)):
    errors.append(f"PWA sw.js: 프리캐시 CORE {len(pwa_core)}개 중 없는 로컬 파일 존재")
if not ("skipWaiting" in sw_js and "clients.claim" in sw_js and "caches.delete" in sw_js):
    errors.append("PWA sw.js: skipWaiting·clients.claim·옛 캐시 삭제 누락")
pwa_js = (ROOT / "pwa.js").read_text(encoding="utf-8") if (ROOT / "pwa.js").is_file() else ""
if not ("beforeinstallprompt" in pwa_js and "serviceWorker.register" in pwa_js and "innerHTML" not in pwa_js):
    errors.append("PWA pwa.js: 설치 버튼·서비스 워커 등록·innerHTML 미사용 아님")
for pname in pwa_pages:
    body = (ROOT / pname).read_text(encoding="utf-8")
    if not ('<link rel="manifest" href="./manifest.json">' in body
            and '<link rel="apple-touch-icon" href="./apple-touch-icon.png">' in body
            and '<meta name="apple-mobile-web-app-capable" content="yes">' in body
            and 'name="apple-mobile-web-app-title" content="모두닷 계산기"' in body
            and 'id="pwaInstallBar"' in body and '<script src="./pwa.js" defer></script>' in body):
        errors.append(f"PWA {pname}: manifest·apple 아이콘·설치 바·pwa.js 연결 누락")
print(f"PWA 검사: manifest·아이콘 5종·sw.js·pwa.js·페이지 {len(pwa_pages)}개")

print(f"검사한 페이지 {len(pages)}개 · 링크 {sum(len(p.hrefs) + len(p.srcs) for p in pages.values())}개")
for w in warnings:
    print("  ! 경고:", w)
if errors:
    print(f"\n오류 {len(errors)}건:")
    for e in errors:
        print("  ✗", e)
    sys.exit(1)
print(f"오류 0건 (경고 {len(warnings)}건)")
