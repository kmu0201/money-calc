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

# 자산( CSS·JS ) 링크의 버전 쿼리(?v=N) — 캐시 불일치 방지용. 버전은 sw.js VERSION 과 같아야 한다.
EXPECTED_SW_VERSION = "v34"
EXPECTED_ASSET_Q = "?v=34"


def unver(s):
    """비교용: 자산 링크의 ?v=N 쿼리를 떼어 낸다."""
    return re.sub(r"\?v=\d+", "", s)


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
             "car.html", "card.html", "refinance.html", "overseas-stock-tax.html", "duty-calc.html",
             "dsr.html", "realestate-tax.html", "gift-tax.html", "freelance-tax.html",
             "weekly-holiday-pay.html", "annual-leave.html", "char-counter.html", "yearend-card.html",
             "rent-deduction.html", "yearend-checklist.html", "overtime-pay.html",
             "subscription-score.html", "electricity-bill.html", "isa-tax-compare.html",
             "severance-irp-compare.html", "car-finance-compare.html", "report.html", "salary-table.html",
             "payslip-check.html", "date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html",
             "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html"]:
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
    "duty-calc.html": "assets/duty-calc.js",
    "dsr.html": "assets/dsr.js", "realestate-tax.html": "assets/realestate-tax.js",
    "freelance-tax.html": "assets/freelance-tax.js", "gift-tax.html": "assets/gift-tax.js",
    "weekly-holiday-pay.html": "assets/weekly-holiday-pay.js", "annual-leave.html": "assets/annual-leave.js",
    "yearend-card.html": "assets/yearend-card.js",
    "rent-deduction.html": "assets/rent-deduction.js",
    "overtime-pay.html": "assets/overtime-pay.js",
    "subscription-score.html": "assets/subscription-score.js",
    "electricity-bill.html": "assets/electricity-bill.js",
    "isa-tax-compare.html": "assets/isa-tax-compare.js",
    "severance-irp-compare.html": "assets/severance-irp-compare.js",
    "car-finance-compare.html": "assets/car-finance-compare.js",
    "payslip-check.html": "assets/payslip-check.js", "date-calc.html": "assets/date-calc.js",
    "percent.html": "assets/percent.js", "vat.html": "assets/vat.js",
    "unit-convert.html": "assets/unit-convert.js", "bmi.html": "assets/bmi.js", "gpa.html": "assets/gpa.js",
    "yearend-refund.html": "assets/yearend-refund.js", "medical-deduction.html": "assets/medical-deduction.js",
    "donation-tax.html": "assets/donation-tax.js", "pension-tax.html": "assets/pension-tax.js",
}
TOOL_SCRIPTS = {"char-counter.html": "assets/char-counter.js", "yearend-checklist.html": "assets/yearend-checklist.js", "report.html": "assets/report.js"}
for name, script in list(PAGE_SCRIPTS.items()) + list(TOOL_SCRIPTS.items()):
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
    body_uv = unver(body)
    order = [body_uv.find('src="./assets/calc-core.js"'), body_uv.find('src="./common.js"'), body_uv.find('src="./' + script + '"')]
    if -1 in order or order != sorted(order):
        errors.append(f"{name}: 스크립트 로드 순서 확인 ({order})")

# 11) 새 계산기 스크립트는 사용자 입력을 innerHTML에 넣지 않고 textContent만 사용한다
for script in ["assets/refinance.js", "assets/overseas-stock-tax.js", "assets/duty-calc.js", "assets/freelance-tax.js", "assets/dsr.js", "assets/realestate-tax.js", "assets/gift-tax.js", "assets/search.js",
               "assets/weekly-holiday-pay.js", "assets/annual-leave.js", "assets/char-counter.js", "assets/yearend-card.js",
               "assets/rent-deduction.js", "assets/yearend-checklist.js", "assets/overtime-pay.js",
               "assets/subscription-score.js", "assets/electricity-bill.js", "assets/isa-tax-compare.js",
               "assets/severance-irp-compare.js", "assets/car-finance-compare.js", "assets/report.js",
               "assets/payslip-check.js", "assets/date-calc.js", "assets/percent.js", "assets/vat.js",
               "assets/unit-convert.js", "assets/bmi.js", "assets/gpa.js",
               "assets/yearend-refund.js", "assets/medical-deduction.js", "assets/donation-tax.js", "assets/pension-tax.js"]:
    src = (ROOT / script).read_text(encoding="utf-8")
    for m in re.finditer(r"innerHTML\s*=\s*([^;]+);", src):
        if m.group(1).strip() not in ('""', "''"):
            errors.append(f"{script}: innerHTML에 값을 넣음 → {m.group(1)[:40]}")
    if script == "assets/search.js" and "textContent" not in src:
        errors.append("assets/search.js: textContent 미사용")

# 11-2) 결과 링크 복사 모듈: innerHTML·eval 금지, textContent·URLSearchParams 사용, 17개 계산기 페이지에 로드
#      (글자수 세기는 자체 복사 버튼만 두고 shared 모듈을 쓰지 않는다)
dist_src = (ROOT / "assets" / "share-result.js").read_text(encoding="utf-8") if (ROOT / "assets" / "share-result.js").is_file() else ""
if not dist_src:
    errors.append("assets/share-result.js: 파일 없음")
else:
    if "innerHTML" in dist_src or "eval(" in dist_src or "document.write" in dist_src:
        errors.append("assets/share-result.js: innerHTML·eval·document.write 사용 금지")
    if "textContent" not in dist_src or "URLSearchParams" not in dist_src:
        errors.append("assets/share-result.js: textContent·URLSearchParams 미사용")
    if "http://" in dist_src or "https://" in dist_src:
        errors.append("assets/share-result.js: 외부 URL 문자열 금지")
    if "./assets/share-result.js" not in (ROOT / "sw.js").read_text(encoding="utf-8"):
        errors.append("PWA sw.js: share-result.js 프리캐시 누락")
    for name in PAGE_SCRIPTS:
        body = unver((ROOT / name).read_text(encoding="utf-8"))
        a = body.find('src="./' + PAGE_SCRIPTS[name] + '"')
        b = body.find('src="./assets/share-result.js"')
        c = body.find('src="./pwa.js"')
        if not (a != -1 and b != -1 and c != -1 and a < b < c):
            errors.append(f"{name}: share-result.js 스크립트 로드 누락·순서 오류 ({a}, {b}, {c})")
print("결과 링크 복사 모듈: 25개 계산기 페이지 로드 · innerHTML/eval/외부 URL 없음 확인")
char_body = (ROOT / "char-counter.html").read_text(encoding="utf-8")
if 'src="./assets/share-result.js"' in unver(char_body):
    errors.append("char-counter.html: 글자수 세기에는 share-result.js를 넣지 않음")
for token in ['id="copy-btn"', 'id="clear-btn"', 'id="cc-text"']:
    if token not in char_body:
        errors.append(f"char-counter.html: {token} 누락")
cc_src = (ROOT / "assets/char-counter.js").read_text(encoding="utf-8")
if "http://" in cc_src or "https://" in cc_src or "fetch(" in cc_src or "XMLHttpRequest" in cc_src:
    errors.append("assets/char-counter.js: 외부·서버 전송 코드 금지")
if "textContent" not in cc_src:
    errors.append("assets/char-counter.js: textContent 미사용")

# 12) 오프라인 캐시 전용 PWA (개별 앱 설치 UI 없음 · 모두닷 통합 앱만 설치)
pwa_pages = ['index.html', 'loan.html', 'jeonse.html', 'severance.html', 'unemployment.html', 'salary.html', 'compound.html', 'car.html', 'card.html', 'refinance.html', 'overseas-stock-tax.html', 'duty-calc.html', 'dsr.html', 'realestate-tax.html', 'gift-tax.html', 'freelance-tax.html', 'guide-duty-calc.html', 'guide-dsr.html', 'guide-realestate-tax.html', 'guide-gift-tax.html', 'guide-freelance-tax.html', 'guides.html', 'about.html', 'privacy.html', 'terms.html', '404.html',
             'weekly-holiday-pay.html', 'annual-leave.html', 'char-counter.html', 'yearend-card.html', 'guide-weekly-holiday-pay.html', 'guide-annual-leave.html',
             'rent-deduction.html', 'yearend-checklist.html', 'overtime-pay.html', 'guide-unemployment.html', 'guide-salary.html',
             'subscription-score.html', 'electricity-bill.html', 'isa-tax-compare.html', 'severance-irp-compare.html', 'car-finance-compare.html', 'salary-table.html', 'report.html',
             'payslip-check.html', 'date-calc.html', 'percent.html', 'vat.html', 'unit-convert.html', 'bmi.html', 'gpa.html',
             'guide-yearend-card.html', 'guide-rent-deduction.html', 'guide-overtime-pay.html', 'guide-subscription-score.html',
             'guide-electricity-bill.html', 'guide-isa-tax.html', 'guide-severance-irp.html', 'guide-car-finance.html',
             'guide-vat.html', 'guide-payslip-check.html',
             'yearend-refund.html', 'medical-deduction.html', 'donation-tax.html', 'pension-tax.html']
if (ROOT / "manifest.json").exists():
    errors.append("PWA: 개별 manifest.json 이 아직 존재함")
if not all((ROOT / f).is_file() for f in ["icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "apple-touch-icon.png"]):
    errors.append("PWA: 아이콘 파일 누락")
sw_js = (ROOT / "sw.js").read_text(encoding="utf-8") if (ROOT / "sw.js").is_file() else ""
if f"const VERSION = '{EXPECTED_SW_VERSION}';" not in sw_js:
    errors.append(f"PWA sw.js: VERSION {EXPECTED_SW_VERSION} 아님")
pwa_core = re.findall(r"'\./[^']*'", sw_js.split("const CORE = [")[1].split("];")[0]) if "const CORE = [" in sw_js else []
if not (len(pwa_core) >= 10 and all(c == "'./'" or (ROOT / c.strip("'").split("?")[0].lstrip("./")).exists() for c in pwa_core)):
    errors.append(f"PWA sw.js: 프리캐시 CORE {len(pwa_core)}개 중 없는 로컬 파일 존재")
if "./manifest.json" in sw_js or "manifest.json" in sw_js.split("const CORE = [")[1].split("];")[0]:
    errors.append("PWA sw.js: 프리캐시에 manifest.json 이 남음")
if not ("skipWaiting" in sw_js and "clients.claim" in sw_js and "caches.delete" in sw_js):
    errors.append("PWA sw.js: skipWaiting·clients.claim·옛 캐시 삭제 누락")
pwa_js = (ROOT / "pwa.js").read_text(encoding="utf-8") if (ROOT / "pwa.js").is_file() else ""
if not ("serviceWorker.register" in pwa_js and "sw.js" in pwa_js and "innerHTML" not in pwa_js):
    errors.append("PWA pwa.js: 서비스 워커 등록·innerHTML 미사용 아님")
# 헤더 앱 설치 — https://modudot.com/install 고정 링크(항상 보임). 설치 안내·설치 팝업은 /install 페이지가 담당하므로 pwa.js 는 SW 등록만.
if any(t in pwa_js for t in ["beforeinstallprompt", "pwaInstallBtn", "pwaInstallTip", "appinstalled"]):
    errors.append("PWA pwa.js: 옛 헤더 앱 설치 버튼 코드(beforeinstallprompt·pwaInstallBtn 등)가 남음")
for pname in pwa_pages:
    body = (ROOT / pname).read_text(encoding="utf-8")
    if ('rel="manifest"' in body or 'apple-mobile-web-app' in body or 'pwaInstallBar' in body
            or 'pwa-install-bar' in body):
        errors.append(f"PWA {pname}: 개별 manifest·설치 바가 남음")
    if 'class="pwa-install-btn" href="https://modudot.com/install"' not in body:
        errors.append(f"PWA {pname}: 헤더 앱 설치 링크(https://modudot.com/install) 누락")
    body_uv = unver(body)
    if not ('<link rel="apple-touch-icon" href="./apple-touch-icon.png">' in body_uv
            and '<script src="./pwa.js" defer></script>' in body_uv):
        errors.append(f"PWA {pname}: apple 아이콘·pwa.js 연결 누락")
print(f"PWA 검사: 개별 manifest·설치 바 없음 · sw.js {EXPECTED_SW_VERSION} 오프라인 캐시 · 페이지 {len(pwa_pages)}개")

# 13) 메인·가이드 허브: 4분류 카테고리 그룹 + 카드 1줄 축약 + 검색 (예적금 메인 제외)
index_html = (ROOT / "index.html").read_text(encoding="utf-8")
CALC_GROUPS = [
    ("🏠 대출·부동산", ["loan.html", "dsr.html", "realestate-tax.html", "subscription-score.html", "electricity-bill.html", "jeonse.html", "refinance.html"]),
    ("🧾 세금·투자", ["yearend-card.html", "rent-deduction.html", "yearend-checklist.html", "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html", "gift-tax.html", "freelance-tax.html", "isa-tax-compare.html", "card.html", "overseas-stock-tax.html", "duty-calc.html"]),
    ("💼 급여·직장", ["salary.html", "salary-table.html", "payslip-check.html", "weekly-holiday-pay.html", "severance.html", "unemployment.html", "annual-leave.html", "overtime-pay.html", "severance-irp-compare.html", "report.html"]),
    ("🧮 생활 기본", ["date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html"]),
    ("📝 문서·글쓰기", ["char-counter.html"]),
    ("🚗 자동차", ["car-finance-compare.html", "car.html"]),
]
GUIDE_GROUPS = [
    ("🏠 대출·부동산", ["guide-dsr.html", "guide-realestate-tax.html", "guide-refinance.html", "guide-loan.html", "guide-jeonse.html",
                     "guide-subscription-score.html", "guide-electricity-bill.html"]),
    ("🧾 세금·투자", ["guide-gift-tax.html", "guide-freelance-tax.html", "guide-card.html", "guide-overseas-stock-tax.html", "guide-duty-calc.html",
                   "guide-yearend-card.html", "guide-rent-deduction.html", "guide-isa-tax.html", "guide-vat.html"]),
    ("💼 급여·직장", ["guide-salary.html", "guide-severance.html", "guide-unemployment.html", "guide-weekly-holiday-pay.html", "guide-annual-leave.html",
                   "guide-overtime-pay.html", "guide-severance-irp.html", "guide-payslip-check.html"]),
    ("🚗 자동차", ["guide-car.html", "guide-car-finance.html"]),
]


def parse_calc_groups(block):
    groups = []
    for chunk in block.split('<section class="calc-group"')[1:]:
        m = re.match(r'[^>]*>\s*<h3 class="calc-group-title"[^>]*>(.*?)\s*<span class="calc-group-count">(\d+)</span>', chunk, re.S)
        if not m:
            groups.append((None, None, []))
            continue
        hrefs = re.findall(r'<a class="calc-card" href="\./([^"]+)"', chunk)
        groups.append((m.group(1).strip(), int(m.group(2)), hrefs))
    return groups


grid_block = index_html.split('id="calc-grid"')[1].split("<!-- Google AdSense Slot: 메인 중단")[0]
got_calc_groups = parse_calc_groups(grid_block)
expected_calc_groups = [(t, len(hs), hs) for t, hs in CALC_GROUPS]
if got_calc_groups != expected_calc_groups:
    errors.append(f"index.html: 4분류 카테고리 그룹 불일치 → {got_calc_groups}")
card_hrefs = [h for _, _, hs in got_calc_groups for h in hs]
if "compound.html" in card_hrefs:
    errors.append("index.html: 메인에서 제외한 compound.html 이 카드 목록에 있음")
for cm in re.finditer(r'<a class="calc-card" href="\./([^"]+)"[^>]*>(.*?)</a>', grid_block, re.S):
    desc = re.search(r"<p>(.*?)</p>", cm.group(2), re.S)
    desc_text = re.sub(r"<[^>]+>", "", desc.group(1)).strip() if desc else ""
    if not desc_text or len(desc_text) > 30:
        errors.append(f"index.html: {cm.group(1)} 카드 설명 30자 초과/누락 ({len(desc_text)}자)")
    n_tags = len(re.findall(r'<span class="tag', cm.group(2)))
    if not (1 <= n_tags <= 2):
        errors.append(f"index.html: {cm.group(1)} 태그 {n_tags}개 (1~2개여야 함)")
if 'id="calc-search-form"' not in index_html or 'src="./assets/search.js"' not in unver(index_html):
    errors.append("index.html: 검색창 또는 검색 스크립트 누락")
if 'id="calc-search-suggest"' not in index_html or 'id="calc-search-chips"' not in index_html:
    errors.append("index.html: 추천 검색어 칩 영역 누락")
search_src = (ROOT / "assets" / "search.js").read_text(encoding="utf-8")
if "function suggest(" not in search_src or "calc-search-chip" not in search_src:
    errors.append("assets/search.js: 추천 검색어 칩 로직 누락")
if "compound.html" in search_src or "guide-compound.html" in search_src:
    errors.append("assets/search.js: 제외 대상(compound) 이 검색 목록에 있음")
if "예적금 복리" in search_src:
    errors.append("assets/search.js: 예적금 검색 항목이 남음")
guides_html = (ROOT / "guides.html").read_text(encoding="utf-8")
guide_block = guides_html.split('id="guide-list"')[1].split("<!-- Google AdSense Slot: 가이드 목록 중단")[0]
got_guide_groups = parse_calc_groups(guide_block)
expected_guide_groups = [(t, len(hs), hs) for t, hs in GUIDE_GROUPS]
if got_guide_groups != expected_guide_groups:
    errors.append(f"guides.html: 4분류 카테고리 그룹 불일치 → {got_guide_groups}")
guide_hrefs = [h for _, _, hs in got_guide_groups for h in hs]
if "guide-compound.html" in guide_hrefs:
    errors.append("guides.html: guide-compound 카드가 상위 목록에 남음")
for cm in re.finditer(r'<a class="calc-card" href="\./([^"]+)"[^>]*>(.*?)</a>', guide_block, re.S):
    desc = re.search(r"<p>(.*?)</p>", cm.group(2), re.S)
    desc_text = re.sub(r"<[^>]+>", "", desc.group(1)).strip() if desc else ""
    if not desc_text or len(desc_text) > 30:
        errors.append(f"guides.html: {cm.group(1)} 카드 설명 30자 초과/누락 ({len(desc_text)}자)")
    n_tags = len(re.findall(r'<span class="tag', cm.group(2)))
    if not (1 <= n_tags <= 2):
        errors.append(f"guides.html: {cm.group(1)} 태그 {n_tags}개 (1~2개여야 함)")
print(f"메인 카드 그룹: 5분류 {len(card_hrefs)}종 · 가이드 4분류 {len(guide_hrefs)}편 · 검색창 연결 확인")

# 13-2) 카드 소형 배지: 신규 → 인기 → 시즌 → 2027 반영 순서, 정해진 카드에만, 카드당 최대 3개(복수 부착 허용)
PICK_BADGES = {
    "salary.html": ["인기", "2027 반영"], "weekly-holiday-pay.html": ["인기", "2027 반영"],
    "unemployment.html": ["인기", "2027 반영"], "severance.html": ["인기"], "loan.html": ["인기"],
    "yearend-card.html": ["신규", "시즌"], "rent-deduction.html": ["신규", "시즌"],
    "yearend-checklist.html": ["신규", "시즌"], "overtime-pay.html": ["신규", "시즌"],
    "subscription-score.html": ["신규"], "car-finance-compare.html": ["신규"],
    "severance-irp-compare.html": ["신규"], "isa-tax-compare.html": ["신규"], "electricity-bill.html": ["신규"],
    "salary-table.html": ["신규", "인기", "2027 반영"], "report.html": ["신규", "2027 반영"],
    "payslip-check.html": ["신규", "2027 반영"], "date-calc.html": ["신규", "인기"],
    "percent.html": ["신규", "인기"], "vat.html": ["신규", "인기"],
    "unit-convert.html": ["신규"], "bmi.html": ["신규"], "gpa.html": ["신규"],
    "yearend-refund.html": ["신규", "시즌"], "medical-deduction.html": ["신규", "시즌"],
    "donation-tax.html": ["신규", "시즌"], "pension-tax.html": ["신규", "시즌"],
}
PICK_ORDER = ["신규", "인기", "시즌", "2027 반영"]
PICK_CLASSES = {"신규": "is-new", "인기": "is-pop", "시즌": "is-season", "2027 반영": "is-2027"}
seen_cards = 0
for cm in re.finditer(r'<a class="calc-card" href="\./([^"]+)"[^>]*>(.*?)</a>', index_html, re.S):
    seen_cards += 1
    slug, cbody = cm.group(1), cm.group(2)
    badges = re.findall(r'<span class="pick-badge ([^"]+)">([^<]+)</span>', cbody)
    got = [b[1] for b in badges]
    want = PICK_BADGES.get(slug, [])
    if got != want:
        errors.append(f"index.html: {slug} 배지 불일치 → {got} (기대 {want})")
    if len(got) > 3:
        errors.append(f"index.html: {slug} 배지 {len(got)}개 (최대 3개)")
    for cls, label in badges:
        if PICK_CLASSES.get(label) != cls:
            errors.append(f"index.html: {slug} 배지 클래스 불일치 → {label}/{cls}")
    if [PICK_ORDER.index(x) for x in got if x in PICK_ORDER] != sorted(PICK_ORDER.index(x) for x in got if x in PICK_ORDER):
        errors.append(f"index.html: {slug} 배지 순서 오류 → {got}")
    if any(x not in PICK_ORDER for x in got):
        errors.append(f"index.html: {slug} 허용되지 않은 배지 → {got}")
if 'id="popular-title"' not in index_html:
    errors.append("index.html: 인기 TOP 섹션 누락")
if len(re.findall(r'<a class="calc-card"', index_html)) != 51:
    errors.append(f"index.html: 카드 수 {len(re.findall(r'<a class=.calc-card.', index_html))} (인기 12 + 분류 39 = 51 기대)")
print(f"카드 배지: 4종(신규·인기·시즌·2027 반영) · {seen_cards}개 카드 검사 · 인기 TOP 12 섹션 확인")

# 14) 운영자 문의 이메일 (전 페이지 공통 푸터 + 정책 페이지)
for name, p in pages.items():
    if 'mailto:contact@modudot.com' not in p.hrefs:
        errors.append(f"{name}: 푸터에 문의 이메일(contact@modudot.com) 링크 누락")
for policy in ["about.html", "privacy.html", "terms.html"]:
    body = (ROOT / policy).read_text(encoding="utf-8")
    if body.count('mailto:contact@modudot.com') < 2:
        errors.append(f"{policy}: 본문·푸터 문의 이메일 링크 누락")

# 15) 메인 FAQ 섹션 + FAQPage JSON-LD (4문항, 본문과 일치)
if index_html.count('id="faq"') != 1:
    errors.append("index.html: FAQ 섹션(#faq) 누락")
index_faq = [n for n in json.loads(index_html.split('type="application/ld+json">')[1].split("</script>")[0]).get("@graph", [])
             if n.get("@type") == "FAQPage"]
if len(index_faq) != 1 or len(index_faq[0].get("mainEntity", [])) != 4:
    errors.append("index.html: FAQPage JSON-LD 4문항 누락")
visible_faq = re.findall(r'<summary>(.*?)</summary>', index_html.split('id="faq"')[1].split("</section>")[0])
if len(visible_faq) != 4:
    errors.append(f"index.html: FAQ 화면 문항 {len(visible_faq)}개 (4개여야 함)")
print("문의 이메일·메인 FAQ(4문항 + FAQPage JSON-LD) 확인")

# 16) YMYL 공식 출처 링크 (1차 8페이지 + 신규 고단가 4종·가이드 4편 8페이지 = 16페이지)
OFFICIAL = ("law.go.kr", "work24.go.kr", "moel.go.kr", "fsc.go.kr", "fss.or.kr", "nts.go.kr", "bok.or.kr", "kfb.or.kr",
            "wetax.go.kr", "molit.go.kr", "hometax.go.kr", "mohw.go.kr", "kdca.go.kr", "moe.go.kr")
for src_page in ["loan.html", "unemployment.html", "compound.html", "refinance.html",
                 "guide-loan.html", "guide-unemployment.html", "guide-compound.html", "guide-refinance.html",
                 "dsr.html", "realestate-tax.html", "gift-tax.html", "freelance-tax.html",
                 "guide-dsr.html", "guide-realestate-tax.html", "guide-gift-tax.html", "guide-freelance-tax.html",
                 "duty-calc.html", "guide-duty-calc.html",
                 "weekly-holiday-pay.html", "guide-weekly-holiday-pay.html", "annual-leave.html", "guide-annual-leave.html",
                 "yearend-card.html", "rent-deduction.html", "yearend-checklist.html", "overtime-pay.html",
                 "subscription-score.html", "electricity-bill.html", "isa-tax-compare.html",
                 "severance-irp-compare.html", "car-finance-compare.html",
                 "salary.html", "salary-table.html", "report.html",
                 "guide-salary.html", "guide-jeonse.html", "guide-severance.html", "guide-car.html", "guide-card.html", "guide-overseas-stock-tax.html",
                 "payslip-check.html", "date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html",
                 "guide-yearend-card.html", "guide-rent-deduction.html", "guide-overtime-pay.html", "guide-subscription-score.html",
                 "guide-electricity-bill.html", "guide-isa-tax.html", "guide-severance-irp.html", "guide-car-finance.html",
                 "guide-vat.html", "guide-payslip-check.html",
                 "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html"]:
    body = (ROOT / src_page).read_text(encoding="utf-8")
    if not any(f'href="https://' in m and any(d in m for d in OFFICIAL) for m in re.findall(r'<a\b[^>]*href="[^"]+"[^>]*>', body)):
        errors.append(f"{src_page}: 공식 출처 외부 링크 누락")
about_html = (ROOT / "about.html").read_text(encoding="utf-8")
if 'href="./compound.html"' not in about_html or "예적금 복리 계산기" not in about_html:
    errors.append("about.html: 참고용 예적금 복리 계산기 언급 누락")
print("공식 출처 링크 41페이지 · about 예적금 복리 언급 확인")

# 17) 상단 헤더 — 전 페이지(50개, 404 포함)가 모두닷 홈과 같은 1줄 유리 네이비 헤더 하나.
#     데스크톱 오른쪽 메뉴 순서: [↓ 설치] → 전체 도구(3그룹 9개) → 가이드 → 소개  ('계산기 26종 ▾' 버튼 없음)
#     모바일(≤680px) 순서: [↓ 설치] → 전체 도구 ▾ → ≡  (≡ 시트 #calc-menu 안에 계산기 26종 5분류·가이드·소개 유지)
#     · 26종 계산기 전부 ≡ 시트로 접근 가능 · compound 제외 · 옛 패밀리 바(modudot-bar) 없음
NAV_GROUPS = [
    ("🏠 대출 · 부동산", ["loan.html", "dsr.html", "realestate-tax.html", "subscription-score.html", "electricity-bill.html", "jeonse.html", "refinance.html"]),
    ("🧾 세금 · 투자", ["yearend-card.html", "rent-deduction.html", "yearend-checklist.html", "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html", "gift-tax.html", "freelance-tax.html", "isa-tax-compare.html", "card.html", "overseas-stock-tax.html", "duty-calc.html"]),
    ("💼 급여 · 직장", ["salary.html", "salary-table.html", "payslip-check.html", "weekly-holiday-pay.html", "severance.html", "unemployment.html", "annual-leave.html", "overtime-pay.html", "severance-irp-compare.html", "report.html"]),
    ("🧮 생활 기본", ["date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html"]),
    ("📝 문서 · 글쓰기", ["char-counter.html"]),
    ("🚗 자동차", ["car-finance-compare.html", "car.html"]),
]
NAV_CALCS = [c for _, hrefs in NAV_GROUPS for c in hrefs]
if len(NAV_CALCS) != 39 or len(set(NAV_CALCS)) != 39:
    errors.append("NAV_GROUPS: 계산기 39종 구성이 중복/누락")
for name in sorted(pages):
    body = (ROOT / name).read_text(encoding="utf-8")
    if 'class="site-nav"' not in body:
        errors.append(f"{name}: 상단 메뉴바(.site-nav) 누락")
        continue
    if body.count('<header class="site-header">') != 1:
        errors.append(f"{name}: site-header 가 1개가 아님")
    if "modudot-bar" in body or "modudot-toggle" in body:
        errors.append(f"{name}: 옛 패밀리 바(.modudot-bar)가 남아 헤더가 2줄")
    header_html = body.split('<header class="site-header">')[1].split("</header>")[0]
    if 'class="brand" href="https://modudot.com/"' not in header_html:
        errors.append(f"{name}: 좌측 브랜드 링크가 https://modudot.com/ 홈이 아님")
    if 'class="brand" href="./index.html"' in body:
        errors.append(f"{name}: 브랜드 링크가 계산기 내부(./index.html)로 남음")
    if "계산기 26종" in header_html:
        errors.append(f"{name}: 상단 헤더에 ‘계산기 26종’ 문구·버튼이 남음")
    if '<details class="nav-more">' in header_html:
        errors.append(f"{name}: 상단 헤더에 ‘계산기 26종’ details 드롭다운이 남음")
    nav_html = header_html.split('class="site-nav"')[1].split("</nav>")[0]
    order = [
        nav_html.find('class="pwa-install-btn" href="https://modudot.com/install"'),
        nav_html.find('<details class="nav-tools">'),
        nav_html.find('<a class="nav-link" href="./guides.html">'),
        nav_html.find('<a class="nav-link" href="https://modudot.com/about">'),
        nav_html.find('id="navMobileToggle"'),
        nav_html.find('id="calc-menu"'),
    ]
    if -1 in order or order != sorted(order):
        errors.append(f"{name}: 헤더 메뉴 순서가 [↓ 설치] → 전체 도구 → 가이드 → 소개 → ≡ → 계산기 시트가 아님 ({order})")
    if '<summary>전체 도구 ' not in nav_html:
        errors.append(f"{name}: 헤더에 ‘전체 도구’ 버튼이 없음")
    # 앱 설치 링크 — 모두닷 홈과 같은 32px 무채색 유리 hairline 고정 링크(항상 보임, https://modudot.com/install)
    ib = re.search(r'<a[^>]*class="pwa-install-btn"[^>]*>', nav_html)
    if not ib or 'href="https://modudot.com/install"' not in ib.group(0):
        errors.append(f"{name}: 헤더 [↓ 설치] 가 https://modudot.com/install 로 가는 pwa-install-btn 링크가 아님")
    elif 'aria-label="앱 설치"' not in ib.group(0) or ' hidden' in ib.group(0):
        errors.append(f"{name}: [↓ 설치] 링크의 aria-label 누락 또는 hidden")
    if not re.search(r'<a[^>]*class="pwa-install-btn"[^>]*>.*?<svg class="pwa-install-icon".*?<span class="pwa-install-text">설치</span></a>', nav_html, re.S):
        errors.append(f"{name}: [↓ 설치] 링크에 ↓ SVG·‘설치’ 라벨 누락")
    if 'pwaInstallTip' in nav_html or 'pwaInstallBtn' in nav_html:
        errors.append(f"{name}: 옛 iOS 안내 패널 #pwaInstallTip·#pwaInstallBtn 이 남음")
    if '<div class="nav-more-menu" id="calc-menu" hidden>' not in nav_html:
        errors.append(f"{name}: 모바일 ≡ 가 여는 계산기 시트(#calc-menu, 기본 hidden) 누락")
    if re.search(r'<button[^>]*class="nav-more-title"', nav_html) or 'nav-group-caret' in nav_html:
        errors.append(f"{name}: 카테고리 패널 안에 토글 버튼이 남음(한 번 클릭으로 전 펼침이어야 함)")
    nav_hrefs = re.findall(r'href="\./([^"]+\.html)"', nav_html)
    chunks = nav_html.split('<div class="nav-more-group">')[1:]
    if len(chunks) != 6:
        errors.append(f"{name}: ≡ 시트 계산기 분류 그룹 {len(chunks)}개 (6개여야 함)")
    else:
        got = []
        for chunk in chunks:
            m = re.search(r'<p class="nav-more-title">(.*?)\s*<span class="nav-group-count">(\d+)</span></p>', chunk)
            hrefs = re.findall(r'<a href="\./([^"]+\.html)">', chunk.split('</div>')[0])
            if not m or '<div class="nav-more-links">' not in chunk:
                got.append((None, None, None))
                continue
            got.append((m.group(1).strip(), int(m.group(2)), hrefs))
        want = [(t, len(hs), hs) for t, hs in NAV_GROUPS]
        if got != want:
            errors.append(f"{name}: 계산기 시트 분류 그룹 구성 불일치 → {got}")
        if sum(len(g[2] or []) for g in got) != 39:
            errors.append(f"{name}: 계산기 시트 링크가 39개가 아님")
        if any(g[1] is not None and g[1] != len(g[2]) for g in got):
            errors.append(f"{name}: 분류별 개수 표시가 링크 수와 다름 → {got}")
    if "compound.html" in nav_hrefs:
        errors.append(f"{name}: 상단 메뉴바에 compound.html 이 들어감")
    if "duty-calc.html" not in nav_hrefs:
        errors.append(f"{name}: 상단 메뉴바에 duty-calc.html 링크 누락")
    if "guides.html" not in nav_hrefs:
        errors.append(f"{name}: 상단 메뉴바에 guides.html 링크 누락")
    if "https://modudot.com/about" not in nav_html:
        errors.append(f"{name}: 상단 메뉴바에 소개 링크(https://modudot.com/about) 누락")
    if "about.html" in nav_hrefs:
        errors.append(f"{name}: 상단 메뉴바의 소개가 로컬 about.html 로 남아 있음")
    if name != "404.html":
        due = {h for g, hs in NAV_GROUPS for h in hs}
        if not due.issubset(set(nav_hrefs)):
            errors.append(f"{name}: 상단 메뉴바에 빠진 계산기 → {sorted(due - set(nav_hrefs))}")
print("상단 헤더: 전 페이지 1줄 유리 네이비 · [↓ 설치] → 전체 도구 → 가이드 → 소개 → ≡ 시트(계산기 39종 6분류) · ‘계산기 26종’ 버튼 없음 확인")

# 18) 헤더 CSS — 모두닷 홈 헤더와 같은 토큰(짙은 네이비 유리 · 1px hairline · blur · 60px/54px · 유리 알약)
css = (ROOT / "styles.css").read_text(encoding="utf-8")
hi = css.index(".site-header {")
hj = css.index("/* ---------------- 히어로 / 섹션", hi)
header_css = css[hi:hj]
for need in ["background: rgba(11, 37, 69, 0.92);", "backdrop-filter: saturate(140%) blur(14px);",
             "border-bottom: 1px solid rgba(255, 255, 255, 0.10);", "min-height: 60px;", "min-height: 54px;",
             "background: rgba(255, 255, 255, 0.10);", "border: 1px solid rgba(255, 255, 255, 0.22);",
             "border-radius: 999px;", ".nav-mobile-toggle", ".nav-tools > summary",
             ".pwa-install-btn", "height: 32px;", "text-decoration: none;", ".nav-more-menu"]:
    if need not in header_css:
        errors.append(f"styles.css: 헤더 규칙 '{need}' 누락")
if ".pwa-install-tip" in css or '.pwa-install-btn[hidden]' in css:
    errors.append("styles.css: 옛 설치 버튼 전용 규칙(.pwa-install-tip·[hidden]) 잔존")
if "pwa-install-bar" in css:
    errors.append("styles.css: 옛 PWA 설치 바(.pwa-install-bar) 스타일 잔존")
if len(re.findall(r"^\.pwa-install-btn \{", css, re.M)) != 1:
    errors.append(f"styles.css: .pwa-install-btn 기본 규칙이 1개가 아님 ({len(re.findall(r'^\.pwa-install-btn \{', css, re.M))})")
for gone in ["modudot-bar", "modudot-toggle", "linear-gradient", "radial-gradient"]:
    if gone in css:
        errors.append(f"styles.css: 절제 대상 '{gone}' 잔존")
if ".hero {\n  background: #0b2545;" not in css:
    errors.append("styles.css: 히어로가 단색 #0b2545 가 아님")
print("헤더 CSS: 유리 네이비 rgba(11, 37, 69, 0.92) · blur(14px) · hairline · 60/54px · 유리 알약 · 그라데이션 0 확인")

# 19) 가독성 개선(2026-12-28): 모두닷 서비스 3그룹 9개 드롭다운 · 가이드 상단 CTA · 계산기 요약/아코디언/칩
MODUDOT_GROUPS = [
    ("💰 생활·금융", [("생활·금융 계산기", "https://calculator.modudot.com/", True),
                     ("계약·서류 점검", "https://doccheck.modudot.com/", False),
                     ("오늘 환율", "https://exchange.modudot.com/", False)]),
    ("📁 문서·이미지", [("이미지 편집기", "https://imagetool.modudot.com/", False),
                      ("PDF 생성·편집기", "https://pdftool.modudot.com/", False),
                      ("엑셀·CSV 변환기", "https://sheettool.modudot.com/", False)]),
    ("💼 비즈니스", [("QR 생성기", "https://qrtool.modudot.com/", False),
                    ("SEO·마케팅 도구", "https://seotool.modudot.com/", False),
                    ("네트워크·보안 도구", "https://networktool.modudot.com/", False)]),
]
for name in sorted(pages):
    body = (ROOT / name).read_text(encoding="utf-8")
    menu = body.split('id="modudot-menu-life"')[1].split("</nav>")[0]
    got = []
    for title, inner in re.findall(r'<div class="modudot-menu-group"[^>]*>\s*<span class="modudot-menu-title"[^>]*>(.*?)</span>(.*?)</div>', menu, re.S):
        links = [(re.sub(r"<[^>]+>", "", t).strip(), h, 'aria-current="page"' in attrs)
                 for h, attrs, t in re.findall(r'<a href="([^"]+)"([^>]*)>(.*?)</a>', inner, re.S)]
        got.append((title.strip(), links))
    if got != MODUDOT_GROUPS:
        errors.append(f"{name}: 모두닷 서비스 3그룹 9개 드롭다운 불일치 → {got}")
if ".modudot-menu-group" not in css or ".modudot-menu-title" not in css:
    errors.append("styles.css: 모두닷 서비스 그룹 스타일(.modudot-menu-group/.modudot-menu-title) 누락")

GUIDE_CTA = {
    "guide-car.html": "car.html", "guide-card.html": "card.html", "guide-compound.html": "compound.html",
    "guide-dsr.html": "dsr.html", "guide-freelance-tax.html": "freelance-tax.html", "guide-gift-tax.html": "gift-tax.html",
    "guide-jeonse.html": "jeonse.html", "guide-loan.html": "loan.html",
    "guide-overseas-stock-tax.html": "overseas-stock-tax.html", "guide-realestate-tax.html": "realestate-tax.html",
    "guide-refinance.html": "refinance.html", "guide-salary.html": "salary.html",
    "guide-severance.html": "severance.html", "guide-unemployment.html": "unemployment.html",
    "guide-duty-calc.html": "duty-calc.html",
    "guide-weekly-holiday-pay.html": "weekly-holiday-pay.html",
    "guide-annual-leave.html": "annual-leave.html",
    "guide-yearend-card.html": "yearend-card.html",
    "guide-rent-deduction.html": "rent-deduction.html",
    "guide-overtime-pay.html": "overtime-pay.html",
    "guide-subscription-score.html": "subscription-score.html",
    "guide-electricity-bill.html": "electricity-bill.html",
    "guide-isa-tax.html": "isa-tax-compare.html",
    "guide-severance-irp.html": "severance-irp-compare.html",
    "guide-car-finance.html": "car-finance-compare.html",
    "guide-vat.html": "vat.html",
    "guide-payslip-check.html": "payslip-check.html",
}
for gname, target in GUIDE_CTA.items():
    body = (ROOT / gname).read_text(encoding="utf-8")
    main = body.split('<main id="main">')[1].split("</main>")[0]
    m = re.search(r'<a class="btn btn-primary guide-cta" href="\./([^"]+)">(.*?)</a>', main)
    if not m or m.group(1) != target:
        errors.append(f"{gname}: 상단 짝 계산기 CTA 누락/불일치")
        continue
    if "🧮" not in m.group(2) or "바로 쓰기 →" not in m.group(2):
        errors.append(f"{gname}: 상단 CTA 문구 형식 불일치 → {m.group(2)}")
    cta_pos = main.find('class="btn btn-primary guide-cta"')
    first_h2 = main.find("<h2")
    if first_h2 != -1 and cta_pos > first_h2:
        errors.append(f"{gname}: 상단 CTA가 첫 <h2> 뒤에 있음")

CALC_PAGES = ["dsr.html", "loan.html", "refinance.html", "realestate-tax.html", "gift-tax.html",
              "freelance-tax.html", "jeonse.html", "card.html", "car.html", "salary.html",
              "severance.html", "unemployment.html", "compound.html", "overseas-stock-tax.html", "duty-calc.html",
              "weekly-holiday-pay.html", "annual-leave.html", "char-counter.html", "yearend-card.html",
              "rent-deduction.html", "yearend-checklist.html", "overtime-pay.html",
              "subscription-score.html", "electricity-bill.html", "isa-tax-compare.html",
              "severance-irp-compare.html", "car-finance-compare.html", "salary-table.html", "report.html",
              "payslip-check.html", "date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html",
              "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html"]
for cname in CALC_PAGES:
    body = (ROOT / cname).read_text(encoding="utf-8")
    main = body.split('<main id="main">')[1].split("</main>")[0]
    pos_summary = main.find('class="key-summary"')
    pos_chips = main.find('class="quick-chips"')
    pos_first_deep = main.find('<details class="deep-dive"')
    if pos_summary == -1:
        errors.append(f"{cname}: 핵심 요약(.key-summary) 누락")
    if pos_chips == -1:
        errors.append(f"{cname}: 함께 쓰면 좋은 계산기 컴팩트 칩(.quick-chips) 누락")
    n_deep = main.count('<details class="deep-dive"')
    if not (2 <= n_deep <= 3):
        errors.append(f"{cname}: 상세 해설 아코디언 {n_deep}개 (2~3개여야 함)")
    if not (0 <= pos_summary < pos_chips < pos_first_deep):
        errors.append(f"{cname}: 핵심 요약·칩이 아코디언보다 앞에 있어야 함 ({pos_summary}/{pos_chips}/{pos_first_deep})")
print("가독성 개선: 모두닷 서비스 3그룹 9개 · 가이드 27편 상단 CTA · 계산기 39종 요약·아코디언·칩 확인")

# 20) 캐시 불일치 방지: 전 페이지 CSS·JS 링크에 ?v=버전 쿼리 + sw.js 프리캐시 일치 + 카드 배지 CSS 규칙
core_entries = set(pwa_core)
for name in sorted(pages):
    body = (ROOT / name).read_text(encoding="utf-8")
    for m in re.finditer(r'(?:src|href)="(\./[^"?]+\.(?:css|js))(\?v=\d+)?"', body):
        path, query = m.group(1), m.group(2)
        if query != EXPECTED_ASSET_Q:
            errors.append(f"{name}: 자산 버전 쿼리 누락/불일치 → {path}{query or ''}")
        elif "'" + path + query + "'" not in core_entries:
            errors.append(f"{name}: sw.js 프리캐시 CORE에 없음 → {path}{query}")
    if not re.search(r'\.js\?v=\d+"|\.css\?v=\d+"', body):
        errors.append(f"{name}: 버전 쿼리가 붙은 CSS·JS 링크가 없음")
if not re.search(r"request\.destination === 'style'", sw_js) or "isCode" not in sw_js:
    errors.append("PWA sw.js: CSS·JS network-first 처리 누락")
badge_css = css[css.index(".pick-badge {"):]
for need in [".pick-badges {", "gap:", "border-radius: 999px", ".pick-badge.is-pop", ".pick-badge.is-new", ".pick-badge.is-season", ".pick-badge.is-2027", "prefers-color-scheme: dark", "border: 1px solid"]:
    if need not in badge_css:
        errors.append(f"styles.css: 카드 배지 규칙 '{need}' 누락")
print(f"캐시 방지: 전 페이지 CSS·JS ?v={EXPECTED_ASSET_Q[3:]} · sw.js {EXPECTED_SW_VERSION} 프리캐시 일치 · 카드 배지 pill/gap/다크모드 규칙 확인")

print(f"검사한 페이지 {len(pages)}개 · 링크 {sum(len(p.hrefs) + len(p.srcs) for p in pages.values())}개")
for w in warnings:
    print("  ! 경고:", w)
if errors:
    print(f"\n오류 {len(errors)}건:")
    for e in errors:
        print("  ✗", e)
    sys.exit(1)
print(f"오류 0건 (경고 {len(warnings)}건)")
