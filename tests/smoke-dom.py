#!/usr/bin/env python3
"""브라우저 없이 페이지 스크립트를 실행하는 DOM 스텁 통합 테스트.

HTML에서 id와 입력 기본값을 읽어 가짜 DOM을 만들고, common.js와 페이지 스크립트의
DOMContentLoaded 핸들러를 실행한 뒤 결과 영역이 실제로 채워지는지 확인한다.
"""
import json
import pathlib
import sys
from html.parser import HTMLParser

import quickjs

ROOT = pathlib.Path(__file__).resolve().parents[1]

PAGES = {
    "loan.html": "assets/loan.js",
    "jeonse.html": "assets/jeonse.js",
    "severance.html": "assets/severance.js",
    "unemployment.html": "assets/unemployment.js",
    "salary.html": "assets/salary.js",
    "compound.html": "assets/compound.js",
    "car.html": "assets/car.js",
    "card.html": "assets/card.js",
    "refinance.html": "assets/refinance.js",
    "overseas-stock-tax.html": "assets/overseas-stock-tax.js",
}


class Grab(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.elements = {}
        self.current = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.elements[a["id"]] = {
                "tag": tag,
                "value": a.get("value", ""),
                "type": a.get("type", ""),
                "name": a.get("name", ""),
            }


STUB = r"""
var __els = {};
var __elData = EL_DATA;
var __domReady = [];

function __mkClassList(el) {
  return {
    add: function (c) { el._cls[c] = true; },
    remove: function (c) { delete el._cls[c]; },
    toggle: function (c, force) {
      var on = force === undefined ? !el._cls[c] : !!force;
      if (on) el._cls[c] = true; else delete el._cls[c];
      return on;
    },
    contains: function (c) { return !!el._cls[c]; }
  };
}

var __created = [];

function __mkEl(id) {
  if (__els[id]) return __els[id];
  var data = __elData[id] || { tag: "div", value: "", type: "", name: "" };
  var el = {
    id: id,
    tagName: (data.tag || "div").toUpperCase(),
    value: data.value || "",
    textContent: "",
    innerHTML: "",
    className: "",
    style: {},
    checked: data.type === "checkbox" ? data.value === "" : false,
    _cls: {},
    children: [],
    addEventListener: function () {},
    removeEventListener: function () {},
    setAttribute: function () {},
    getAttribute: function (k) { return k === "href" ? "" : null; },
    appendChild: function (c) { el.children.push(c); return c; },
    scrollIntoView: function () {},
    dispatchEvent: function () {},
    focus: function () {},
    querySelectorAll: function () { return []; },
    querySelector: function (sel) {
      if (sel && sel.indexOf(":checked") !== -1) {
        var name = (/:checked/.test(sel) && /name="([^"]+)"/.exec(sel)) ? /name="([^"]+)"/.exec(sel)[1] : "";
        var value = "equal";
        if (name === "direction") value = "toMonthly";
        if (name === "type") value = "deposit";
        if (name === "compound") value = "simple";
        if (name === "method") value = "equal";
        return { value: value, checked: true };
      }
      return null;
    }
  };
  el.classList = __mkClassList(el);
  __els[id] = el;
  return el;
}

var document = {
  readyState: "loading",
  getElementById: function (id) { return __mkEl(id); },
  querySelector: function (sel) {
    if (sel === ".result-panel") return __mkEl("__result-panel");
    if (sel === ".nav-toggle") return null;
    return null;
  },
  querySelectorAll: function () { return []; },
  createElement: function (tag) {
    var e = __mkEl("__new_" + tag + "_" + __created.length);
    e.tagName = tag.toUpperCase();
    __created.push(e);
    return e;
  },
  createDocumentFragment: function () { return __mkEl("__frag"); },
  addEventListener: function (evt, cb) { if (evt === "DOMContentLoaded") __domReady.push(cb); },
  body: __mkEl("__body")
};

var localStorage = {
  _d: {},
  getItem: function (k) { return this._d[k] === undefined ? null : this._d[k]; },
  setItem: function (k, v) { this._d[k] = String(v); },
  removeItem: function (k) { delete this._d[k]; }
};

var location = { pathname: "/PAGE", href: "https://calculator.modudot.com/PAGE" };
var navigator = { userAgent: "stub" };
var window = globalThis;
window.document = document;
window.localStorage = localStorage;
window.location = location;

function Event(name) { this.type = name; }

function __fire() {
  for (var i = 0; i < __domReady.length; i++) __domReady[i]();
  var rows = 0;
  for (var j = 0; j < __created.length; j++) {
    if (__created[j].tagName === "TR" && __created[j].innerHTML) rows++;
  }
  return {
    rows: rows,
    hero: (__els["hero-value"] || {}).textContent || "",
    detail: (__els["detail-body"] || {}).innerHTML || "",
    schedule: (__els["schedule-body"] || {}).innerHTML || "",
    daysTable: (__els["days-table"] || {}).innerHTML || "",
    compare: (__els["tax-compare"] || {}).innerHTML || "",
    heroLabel: (__els["hero-label"] || {}).textContent || ""
  };
}
"""

results = []
failures = []

for page, script in PAGES.items():
    grab = Grab()
    grab.feed((ROOT / page).read_text(encoding="utf-8"))
    stub = STUB.replace("EL_DATA", json.dumps(grab.elements)).replace("PAGE", page)
    ctx = quickjs.Context()
    try:
        ctx.eval(stub)
        ctx.eval((ROOT / "assets" / "calc-core.js").read_text(encoding="utf-8"))
        ctx.eval((ROOT / "common.js").read_text(encoding="utf-8"))
        ctx.eval((ROOT / script).read_text(encoding="utf-8"))
        out = json.loads(ctx.eval("JSON.stringify(__fire())"))
    except Exception as exc:  # noqa: BLE001
        failures.append(f"{page}: 스크립트 실행 오류 → {exc}")
        continue

    problems = []
    hero_id = {"loan.html": "hero-value", "jeonse.html": "hero-value", "severance.html": "gross-pay",
               "unemployment.html": "daily", "salary.html": "net-monthly", "compound.html": "maturity",
               "car.html": "hero-value", "card.html": "hero-value",
               "refinance.html": "hero-value", "overseas-stock-tax.html": "hero-value"}[page]
    hero_text = json.loads(ctx.eval(f"JSON.stringify((__els[{hero_id!r}]||{{}}).textContent || '')"))
    out["hero"] = hero_text
    if not hero_text.strip():
        problems.append(f"{hero_id} 비어 있음")
    if not any(ch.isdigit() for ch in hero_text):
        problems.append(f"{hero_id}에 숫자 없음 ({hero_text})")
    if page == "loan.html":
        if out["rows"] < 60:
            problems.append(f"상환 스케줄 행 부족 ({out['rows']})")
        if not out["detail"].strip() and "early" not in out["schedule"]:
            pass
    detail_id = {"jeonse.html": "detail-body", "severance.html": "detail-body",
                 "salary.html": "deduction-body", "compound.html": "detail-body",
                 "car.html": "acq-body", "card.html": "detail-body"}.get(page)
    if detail_id:
        detail_html = json.loads(ctx.eval(f"JSON.stringify((__els[{detail_id!r}]||{{}}).innerHTML || '')"))
        if not detail_html.strip():
            problems.append(f"{detail_id} 비어 있음")
    if page == "unemployment.html":
        if "is-current" not in out["daysTable"]:
            problems.append("수급일수 표 강조 없음")
    if page == "compound.html" and out["compare"].count("tax-option") < 3:
        problems.append("과세 비교 미생성")
    if page == "card.html" and "소득공제" not in out["detail"]:
        problems.append("상세 내역 미생성")
    if page == "refinance.html":
        breakeven = json.loads(ctx.eval("JSON.stringify((__els['stat-breakeven']||{}).textContent || '')"))
        verdict = json.loads(ctx.eval("JSON.stringify((__els['verdict-title']||{}).textContent || '')"))
        if "개월" not in breakeven and "불가" not in breakeven:
            problems.append(f"손익분기 표시 이상 ({breakeven})")
        if "유리" not in verdict:
            problems.append(f"판정 카드 이상 ({verdict})")
        if out["hero"].strip() in ("", "0"):
            problems.append("기본 조건 순절감액이 0")
    if page == "overseas-stock-tax.html":
        if out["hero"].strip() in ("", "0"):
            problems.append("기본 예시 세액이 0")

    results.append((page, out["hero"], len(out["detail"]), len(out["schedule"])))
    if problems:
        failures.append(f"{page}: " + ", ".join(problems))

print("페이지 스크립트 실행 결과")
for page, hero, detail_len, schedule_len in results:
    print(f"  · {page:20s} 결과값 {hero:>12s} / 상세 {detail_len:5d}자 / 스케줄 {schedule_len:6d}자")

if failures:
    print(f"\n실패 {len(failures)}건:")
    for f in failures:
        print("  ✗", f)
    sys.exit(1)
print(f"\n{len(results)}개 페이지 모두 렌더링 성공")
