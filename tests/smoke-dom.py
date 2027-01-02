#!/usr/bin/env python3
"""브라우저 없이 페이지 스크립트를 실행하는 DOM 스텁 통합 테스트.

HTML에서 id와 입력 기본값을 읽어 가짜 DOM을 만들고, common.js와 페이지 스크립트의
DOMContentLoaded 핸들러를 실행한 뒤 결과 영역이 실제로 채워지는지 확인한다.
"""
import json
import pathlib
import re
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
    "duty-calc.html": "assets/duty-calc.js",
    "dsr.html": "assets/dsr.js",
    "realestate-tax.html": "assets/realestate-tax.js",
    "freelance-tax.html": "assets/freelance-tax.js",
    "gift-tax.html": "assets/gift-tax.js",
    "weekly-holiday-pay.html": "assets/weekly-holiday-pay.js",
    "annual-leave.html": "assets/annual-leave.js",
    "char-counter.html": "assets/char-counter.js",
    "yearend-card.html": "assets/yearend-card.js",
    "rent-deduction.html": "assets/rent-deduction.js",
    "yearend-checklist.html": "assets/yearend-checklist.js",
    "overtime-pay.html": "assets/overtime-pay.js",
    "subscription-score.html": "assets/subscription-score.js",
    "electricity-bill.html": "assets/electricity-bill.js",
    "isa-tax-compare.html": "assets/isa-tax-compare.js",
    "severance-irp-compare.html": "assets/severance-irp-compare.js",
    "car-finance-compare.html": "assets/car-finance-compare.js",
    "payslip-check.html": "assets/payslip-check.js",
    "date-calc.html": "assets/date-calc.js",
    "percent.html": "assets/percent.js",
    "vat.html": "assets/vat.js",
    "unit-convert.html": "assets/unit-convert.js",
    "bmi.html": "assets/bmi.js",
    "gpa.html": "assets/gpa.js",
    "yearend-refund.html": "assets/yearend-refund.js",
    "medical-deduction.html": "assets/medical-deduction.js",
    "donation-tax.html": "assets/donation-tax.js",
    "pension-tax.html": "assets/pension-tax.js",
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
        if (name === "mode") value = "sale";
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
    created: __created.length,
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

SCENARIO = {
    "loan.html": {"principal": "30,000,000", "annual-rate": "4.5", "months": "60",
                  "increase-rate": "3", "paid-months": "24", "repay-amount": "10,000,000", "fee-rate": "1.2"},
    "jeonse.html": {"deposit-jeonse": "300,000,000", "deposit-monthly": "100,000,000",
                    "deposit-monthly-2": "100,000,000", "monthly-rent-2": "500,000"},
    "severance.html": {"start-date": "2019-03-01", "end-date": "2026-12-18",
                       "monthly-salary": "3,500,000", "annual-bonus": "7,000,000"},
    "unemployment.html": {"age": "35", "monthly-wage": "3,000,000", "insured-years": "5"},
    "salary.html": {"annual-salary": "40,000,000", "target-net": "3,500,000"},
    "compound.html": {"principal": "10,000,000", "monthly": "500,000", "rate": "3.5", "months": "12"},
    "car.html": {"price": "15,000,000", "car-age": "5", "cc": "1598", "annual-km": "12000",
                 "efficiency": "12.5", "fuel-price": "1650", "insurance": "1,000,000", "maintenance": "500,000"},
    "card.html": {"total-salary": "50,000,000", "credit": "18,000,000", "debit": "6,000,000",
                  "traditional": "2,000,000", "transit": "1,000,000"},
    "refinance.html": {"principal": "300,000,000", "old-rate": "5.0", "months": "60", "new-rate": "3.9",
                       "fee-rate": "1.2", "fee-years": "3"},
    "duty-calc.html": {"duty-price": "180", "duty-shipping": "20", "duty-rate": "1350", "duty-category": "apparel"},
    "dsr.html": {"annual-income": "60,000,000", "rate": "4.5", "years": "30"},
    "realestate-tax.html": {"sale-price": "500,000,000", "deposit": "20,000,000", "monthly-rent": "600,000"},
    "freelance-tax.html": {"income": "30,000,000"},
    "gift-tax.html": {"gift-amount": "100,000,000"},
    "weekly-holiday-pay.html": {"hourly-wage": "10,700", "days-per-week": "5", "deduction": "none"},
    "annual-leave.html": {"hire-date": "2023-01-01", "monthly-wage": "3,000,000", "hourly-wage": "12,000",
                          "ref-date": "2026-12-31", "wage-type": "monthly"},
    "char-counter.html": {"cc-text": "안녕하세요. 모두닷 글자수 세기입니다!\n둘째 줄입니다.",
                          "target-basis": "withSpace", "target-chars": "700"},
    "yearend-card.html": {"total-salary": "50,000,000", "credit": "18,000,000", "debit": "6,000,000", "special": "3,000,000"},
    "rent-deduction.html": {"total-salary": "50,000,000", "monthly-rent": "700,000", "months": "12"},
    "overtime-pay.html": {"hourly-wage": "12,000", "monthly-wage": "2,508,000", "holiday-8": "8", "holiday-over": "2",
                          "wage-mode": "hourly", "five-more": "yes"},
    "subscription-score.html": {"no-house-years": "8", "dependents": "2", "account-years": "10"},
    "electricity-bill.html": {"usage": "350"},
    "isa-tax-compare.html": {"principal": "30,000,000", "annual-rate": "4", "years": "3"},
    "severance-irp-compare.html": {"severance-pay": "30,000,000", "service-years": "10", "pension-years": "10",
                                   "annual-return": "3.5", "start-age": "60"},
    "car-finance-compare.html": {"price": "40,000,000", "cc": "1998", "down-payment": "8,000,000", "installment-rate": "5.5",
                                 "lease-monthly": "580,000", "rent-monthly": "650,000", "residual-rate": "45",
                                 "insurance-annual": "1,100,000", "maintenance-annual": "600,000", "fuel-annual": "1,800,000"},
    "payslip-check.html": {"monthly-gross": "3,500,000", "dependents": "1", "withholding-rate": "100",
                           "actual-pension": "165,000", "actual-health": "118,630", "actual-ltc": "16,489",
                           "actual-employment": "33,000", "actual-income-tax": "119,770", "actual-local-tax": "11,970",
                           "actual-holiday": "133,971"},
    "date-calc.html": {"birth-date": "2000-01-01", "age-base": "2027-01-02", "dday-target": "2027-02-07",
                       "dday-base": "2027-01-02", "diff-start": "2027-01-01", "diff-end": "2027-03-01",
                       "biz-start": "2027-01-02", "biz-n": "5", "biz-end": "2027-02-01"},
    "percent.html": {"pct-value": "100000", "pct-rate": "15", "change-from": "100000", "change-to": "120000",
                     "disc-price": "50000", "disc-rate": "20", "disc-extra": "10",
                     "ratio-part": "30000", "ratio-whole": "200000", "ratio-pct": "15"},
    "vat.html": {"vat-amount": "1,000,000"},
    "unit-convert.html": {"unit-value": "25", "cbm-w": "50", "cbm-d": "40", "cbm-h": "30"},
    "bmi.html": {"bmi-height": "170", "bmi-weight": "70", "bmi-age": "30", "bmi-activity": "light"},
    "gpa.html": {"gpa-credit-1": "3", "gpa-credit-2": "3", "gpa-credit-3": "3", "gpa-credit-4": "2",
                 "gpa-score-1": "92", "gpa-score-2": "85", "gpa-score-3": "78", "gpa-score-4": "74",
                 "gpa-grade-1": "A+", "gpa-grade-2": "A", "gpa-grade-3": "B+", "gpa-grade-4": "B"},
    "yearend-refund.html": {"total-salary": "50,000,000", "dependents": "1", "child-count": "0",
                            "prepaid-mode": "direct", "prepaid": "3,000,000", "card-deduction": "3,000,000"},
    "medical-deduction.html": {"total-salary": "40,000,000", "general": "1,500,000", "special": "2,500,000"},
    "donation-tax.html": {"total-salary": "50,000,000", "hometown": "1,000,000"},
    "pension-tax.html": {"total-salary": "50,000,000", "pension-savings": "6,000,000", "irp": "3,000,000"},
}


def run_page(page, script, inject):
    grab = Grab()
    grab.feed((ROOT / page).read_text(encoding="utf-8"))
    for key, val in inject.items():
        grab.elements.setdefault(key, {})["value"] = val
    stub = STUB.replace("EL_DATA", json.dumps(grab.elements)).replace("PAGE", page)
    ctx = quickjs.Context()
    ctx.eval(stub)
    ctx.eval((ROOT / "assets" / "calc-core.js").read_text(encoding="utf-8"))
    ctx.eval((ROOT / "common.js").read_text(encoding="utf-8"))
    ctx.eval((ROOT / script).read_text(encoding="utf-8"))
    return ctx, json.loads(ctx.eval("JSON.stringify(__fire())"))


for page, script in PAGES.items():
    try:
        ctx, out = run_page(page, script, SCENARIO.get(page, {}))
    except Exception as exc:  # noqa: BLE001
        failures.append(f"{page}: 스크립트 실행 오류 → {exc}")
        continue

    problems = []
    hero_id = {"loan.html": "hero-value", "jeonse.html": "hero-value", "severance.html": "gross-pay",
               "unemployment.html": "daily", "salary.html": "net-monthly", "compound.html": "maturity",
               "car.html": "hero-value", "card.html": "hero-value",
               "refinance.html": "hero-value", "overseas-stock-tax.html": "hero-value",
               "dsr.html": "hero-value", "realestate-tax.html": "hero-value",
               "freelance-tax.html": "hero-value", "gift-tax.html": "hero-value",
               "duty-calc.html": "hero-value", "weekly-holiday-pay.html": "hero-value",
               "annual-leave.html": "hero-value", "char-counter.html": "cc-chars-with-space",
               "yearend-card.html": "hero-value", "rent-deduction.html": "hero-value",
               "overtime-pay.html": "hero-value", "yearend-checklist.html": "ck-count",
               "subscription-score.html": "hero-value", "electricity-bill.html": "hero-value",
               "isa-tax-compare.html": "hero-value", "severance-irp-compare.html": "hero-value",
               "car-finance-compare.html": "hero-value",
               "payslip-check.html": "hero-value", "date-calc.html": "hero-value", "percent.html": "hero-value",
               "vat.html": "hero-value", "unit-convert.html": "hero-value", "bmi.html": "hero-value", "gpa.html": "hero-value",
               "yearend-refund.html": "hero-value", "medical-deduction.html": "hero-value",
               "donation-tax.html": "hero-value", "pension-tax.html": "hero-value"}[page]
    hero_text = json.loads(ctx.eval(f"JSON.stringify((__els[{hero_id!r}]||{{}}).textContent || '')"))
    out["hero"] = hero_text
    if not hero_text.strip():
        problems.append(f"{hero_id} 비어 있음")
    if page == "overseas-stock-tax.html":
        # 종목 입력칸은 스크립트가 동적으로 만들어 스텁에서 값을 넣을 수 없다.
        # 빈 종목 1행만 있는 상태(빈 입력)에서는 숫자를 만들지 않고 안내만 보여야 한다(계산은 calc-tests에서 검증).
        if hero_text.strip() != "–":
            problems.append(f"빈 종목 상태 안내 이상 → {hero_text!r}")
        hs = json.loads(ctx.eval("JSON.stringify((__els['hero-sub']||{}).textContent || '')"))
        if "양도차익을 입력하면" not in hs:
            problems.append(f"빈 종목 상태 안내 문구 누락 → {hs!r}")
    elif not any(ch.isdigit() for ch in hero_text):
        problems.append(f"{hero_id}에 숫자 없음 ({hero_text})")
    if page == "loan.html":
        if out["rows"] < 60:
            problems.append(f"상환 스케줄 행 부족 ({out['rows']})")
        if not out["detail"].strip() and "early" not in out["schedule"]:
            pass
    detail_id = {"jeonse.html": "detail-body", "severance.html": "detail-body",
                 "salary.html": "deduction-body", "compound.html": "detail-body",
                 "car.html": "acq-body", "card.html": "detail-body"}.get(page)
    if page in ("dsr.html", "realestate-tax.html", "freelance-tax.html", "gift-tax.html", "duty-calc.html",
                "weekly-holiday-pay.html", "annual-leave.html", "char-counter.html", "yearend-card.html",
                "rent-deduction.html", "overtime-pay.html", "subscription-score.html", "electricity-bill.html",
                "isa-tax-compare.html", "severance-irp-compare.html", "car-finance-compare.html",
                "payslip-check.html", "date-calc.html", "percent.html", "vat.html", "unit-convert.html", "bmi.html", "gpa.html",
                "yearend-refund.html", "medical-deduction.html", "donation-tax.html", "pension-tax.html"):
        if out["created"] < 12:
            problems.append(f"결과 표 셀 생성 부족 ({out['created']})")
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
    if page == "yearend-card.html":
        for sid, expect in [("stat-threshold", "12,500,000"), ("stat-remaining", "0"), ("stat-use", "27,000,000"), ("stat-progress", "216%")]:
            val = json.loads(ctx.eval(f"JSON.stringify((__els[{sid!r}]||{{}}).textContent || '')"))
            if val != expect:
                problems.append(f"{sid} 값 이상 → {val!r} (기대 {expect!r})")
        rh = json.loads(ctx.eval("JSON.stringify((__els['ratio-head']||{}).textContent || '')"))
        if "추천 황금비율" not in rh or "46%" not in rh or "43%" not in rh:
            problems.append(f"황금비율 머리말 이상 → {rh!r}")
        if out["hero"].strip() != "3,825,000":
            problems.append(f"기본 예시 예상 공제 이상 → {out['hero']!r}")
        if out["created"] < 30:
            problems.append(f"상세 내역 DOM 생성 부족 ({out['created']})")
    if page == "refinance.html":
        breakeven = json.loads(ctx.eval("JSON.stringify((__els['stat-breakeven']||{}).textContent || '')"))
        verdict = json.loads(ctx.eval("JSON.stringify((__els['verdict-title']||{}).textContent || '')"))
        if "개월" not in breakeven and "불가" not in breakeven:
            problems.append(f"손익분기 표시 이상 ({breakeven})")
        if "유리" not in verdict:
            problems.append(f"판정 카드 이상 ({verdict})")
        if out["hero"].strip() in ("", "0"):
            problems.append("기본 조건 순절감액이 0")
    if page == "dsr.html":
        m = re.sub(r"[^0-9]", "", out["hero"])
        if not m or int(m) < 10000000:
            problems.append(f"기본 DSR 한도가 비정상 ({out['hero']})")
        sr = json.loads(ctx.eval("JSON.stringify((__els['stat-stress-rate']||{}).textContent || '')"))
        if "%" not in sr:
            problems.append(f"심사 금리 표시 이상 ({sr})")
    if page == "realestate-tax.html":
        m = re.sub(r"[^0-9]", "", out["hero"])
        if not m or int(m) < 100000:
            problems.append(f"기본 총 부대비용이 비정상 ({out['hero']})")
    if page == "freelance-tax.html":
        # 스텁은 select 기본값(2026)을 읽지 못해 지급 연도가 비면 현재 연도(2027, 원천징수 2.2%) 기준으로 계산된다
        if "125,180" not in out["hero"] and "455,180" not in out["hero"]:
            problems.append(f"3,000만 원 기본 환급액 이상 ({out['hero']})")
    if page == "gift-tax.html":
        brk = json.loads(ctx.eval("JSON.stringify(((__els['bracket-body']||{}).children||[]).length)"))
        if brk < 1:
            problems.append("구간별 세율표 미생성")
        if not re.search(r"\d", out["hero"]):
            problems.append(f"증여세 결과 이상 ({out['hero']})")
    if page == "duty-calc.html":
        vt = json.loads(ctx.eval("JSON.stringify((__els['verdict-title']||{}).textContent || '')"))
        nb = json.loads(ctx.eval("JSON.stringify(((__els['basis-list']||{}).children||[]).length)"))
        nd = json.loads(ctx.eval("JSON.stringify(((__els['detail-body']||{}).children||[]).length)"))
        if "과세" not in vt:
            problems.append(f"판정 문구 이상 ({vt})")
        if nb < 3:
            problems.append(f"적용 규칙 목록 부족 ({nb})")
        if nd < 8:
            problems.append(f"상세 내역 행 부족 ({nd})")
        if not out["hero"].replace(",", "").isdigit() or int(out["hero"].replace(",", "")) <= 0:
            problems.append(f"기본 과세액이 0 이하 ({out['hero']})")
    if page == "freelance-tax.html":
        if "125,180" not in out["hero"] and "455,180" not in out["hero"]:
            problems.append(f"기본 환급액 이상 ({out['hero']})")
        st = json.loads(ctx.eval("JSON.stringify((__els['stat-prepaid']||{}).textContent || '')"))
        if "660,000" not in st and "990,000" not in st:
            problems.append(f"기납부세액 이상 ({st})")
    if page == "weekly-holiday-pay.html":
        if "85,600" not in out["hero"]:
            problems.append(f"2027년 시급 10,700원·주 5일 8시간 주휴수당 이상 ({out['hero']})")
        sm = json.loads(ctx.eval("JSON.stringify((__els['stat-minimum']||{}).textContent || '')"))
        if "충족" not in sm:
            problems.append(f"최저임금 충족 표시 이상 ({sm})")
    if page == "annual-leave.html":
        if "1,837,321" not in out["hero"]:
            problems.append(f"3년차 16일 전액 연차수당 이상 ({out['hero']})")
    if page == "char-counter.html":
        # '안녕하세요. 모두닷 글자수 세기입니다!\n둘째 줄입니다.' → 공백 포함 30자, 6단어
        if out["hero"].strip() != "30":
            problems.append(f"공백 포함 글자수 이상 ({out['hero']})")
        words = json.loads(ctx.eval("JSON.stringify((__els['stat-words']||{}).textContent || '')"))
        if words.strip() != "6개":
            problems.append(f"단어 수 이상 ({words})")
    if page == "rent-deduction.html":
        if out["hero"].strip() != "1,428,000":
            problems.append(f"월세 세액공제 기본 예시 이상 ({out['hero']})")
        note = json.loads(ctx.eval("JSON.stringify((__els['standard-note']||{}).textContent || '')"))
        if "표준세액공제" not in note:
            problems.append(f"표준세액공제 비교 문구 이상 ({note[:30]})")
    if page == "overtime-pay.html":
        if out["hero"].strip() != "192,000":
            problems.append(f"설날 휴일 8시간+초과 2시간 총액 이상 ({out['hero']})")
        prem = json.loads(ctx.eval("JSON.stringify((__els['stat-premium']||{}).textContent || '')"))
        if "72,000" not in prem:
            problems.append(f"가산수당 합계 이상 ({prem})")
    if page == "yearend-checklist.html":
        if out["hero"].strip() != "0 / 18개 확인":
            problems.append(f"체크리스트 카운트 이상 ({out['hero']})")
    if page == "subscription-score.html":
        if out["hero"].strip() != "45":
            problems.append(f"청약 가점 기본 예시 이상 ({out['hero']})")
    if page == "electricity-bill.html":
        if out["hero"].strip() != "70,640":
            problems.append(f"전기요금 저압 350kWh 기본 예시 이상 ({out['hero']})")
        nxt = json.loads(ctx.eval("JSON.stringify((__els['stat-next']||{}).textContent || '')"))
        if "50kWh" not in nxt:
            problems.append(f"다음 구간 안내 이상 ({nxt})")
    if page == "isa-tax-compare.html":
        if out["hero"].strip() != "404,026":
            problems.append(f"ISA 일반형 기본 절세액 이상 ({out['hero']})")
    if page == "severance-irp-compare.html":
        if out["hero"].strip() != "99,000":
            problems.append(f"IRP 30% 감면 절세액 이상 ({out['hero']})")
    if page == "car-finance-compare.html":
        if out["hero"].strip() != "38,400,000":
            problems.append(f"자동차 3방식 최저 TCO 이상 ({out['hero']})")
    if page == "payslip-check.html":
        if out["hero"].strip() != "3,035,141":
            problems.append(f"급여명세서 기본 예시 예상 실수령액 이상 ({out['hero']})")
        vt = json.loads(ctx.eval("JSON.stringify((__els['verdict-title']||{}).textContent || '')"))
        if vt != "전부 정상 범위":
            problems.append(f"급여명세서 기본 예시 판정 이상 ({vt})")
    if page == "date-calc.html":
        if out["hero"].strip() != "27":
            problems.append(f"만나이 기본 예시(2000-01-01 @ 2027-01-02) 이상 ({out['hero']})")
    if page == "percent.html":
        if "15,000" not in out["hero"]:
            problems.append(f"100,000원의 15% 이상 ({out['hero']})")
    if page == "vat.html":
        if out["hero"].strip() != "1,100,000":
            problems.append(f"부가세 별도 1,000,000원 합계 이상 ({out['hero']})")
    if page == "unit-convert.html":
        if not out["hero"].startswith("82.64"):
            problems.append(f"25평→㎡ 이상 ({out['hero']})")
    if page == "bmi.html":
        if out["hero"].strip() != "24.2":
            problems.append(f"BMI 170cm·70kg 이상 ({out['hero']})")
    if page == "gpa.html":
        if out["hero"].strip() != "3.82":
            problems.append(f"GPA 기본 예시 이상 ({out['hero']})")
    if page == "yearend-refund.html":
        if out["hero"].strip() != "661,217":
            problems.append(f"연말정산 환급금 기본 예시(총급여 5,000만·기납부 300만) 이상 ({out['hero']})")
        for sid, expect in [("step-taxbase", "28,391,884"), ("step-calctax", "2,998,783"), ("step-credit", "660,000"),
                            ("step-determined", "2,338,783"), ("step-diff", "환급 661,217원")]:
            val = json.loads(ctx.eval(f"JSON.stringify((__els[{sid!r}]||{{}}).textContent || '')"))
            if val != expect:
                problems.append(f"{sid} 값 이상 → {val!r} (기대 {expect!r})")
    if page == "medical-deduction.html":
        if out["hero"].strip() != "420,000":
            problems.append(f"의료비 세액공제 기본 예시 이상 ({out['hero']})")
    if page == "donation-tax.html":
        if out["hero"].strip() != "250,909":
            problems.append(f"고향사랑기부금 100만 원 세액공제 이상 ({out['hero']})")
    if page == "pension-tax.html":
        if out["hero"].strip() != "1,485,000":
            problems.append(f"연금저축 600만+IRP 300만 절세액 이상 ({out['hero']})")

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

# ---- 빈 입력(공백) 상태 검증: 예시 값을 미리 채우지 않고도 NaN·오류 없이 안내가 보여야 한다 ----
BLANK_EXPECT = {
    "loan.html": "대출 금액을 입력해 주세요",
    "jeonse.html": "전세 보증금과 월세 계약의 보증금을 입력하면",
    "severance.html": "입사일과 퇴사일을 확인해 주세요",
    "unemployment.html": "입력하면 구직급여",
    "salary.html": "연봉을 입력하면 4대보험",
    "compound.html": "예치 원금·연 이자율",
    "car.html": "차량 매입가를 입력하면",
    "card.html": "총급여와 카드 사용액을 입력하면",
    "refinance.html": "남은 대출 원금을 입력해 주세요",
    "overseas-stock-tax.html": "양도차익을 입력하면",
    "duty-calc.html": "물품가격을 입력해 주세요",
    "dsr.html": "연소득(세전)을 입력해 주세요",
    "realestate-tax.html": "매매가를 입력해 주세요",
    "freelance-tax.html": "총 수입금액(세전)을 입력해 주세요",
    "gift-tax.html": "증여 금액을 입력해 주세요",
    "weekly-holiday-pay.html": "시급을 입력해 주세요",
    "annual-leave.html": "입사일을 입력해 주세요",
    "char-counter.html": "목표 글자수를 1자 이상 입력해 주세요",
    "yearend-card.html": "총급여를 입력해 주세요",
    "rent-deduction.html": "총급여를 입력해 주세요",
    "yearend-checklist.html": "0 / 18개 확인",
    "overtime-pay.html": "시급·월급을 입력해 주세요",
    "subscription-score.html": "청약 가점을 계산해 보세요",
    "electricity-bill.html": "월 사용량을 넣어 주세요",
    "isa-tax-compare.html": "ISA 절세액을 계산해 보세요",
    "severance-irp-compare.html": "퇴직금을 입력해 주세요",
    "car-finance-compare.html": "차량가를 입력해 주세요",
    "payslip-check.html": "명세서 금액을 입력하면 대조합니다",
    "date-calc.html": "생년월일과 기준일을 입력해 주세요",
    "percent.html": "값을 입력해 주세요",
    "vat.html": "금액을 입력해 주세요",
    "unit-convert.html": "값을 입력해 주세요",
    "bmi.html": "키와 체중을 입력해 주세요",
    "gpa.html": "과목 성적을 입력해 주세요",
    "yearend-refund.html": "총급여를 입력해 주세요",
    "medical-deduction.html": "총급여와 의료비를 입력해 주세요",
    "donation-tax.html": "고향사랑기부금이나 기부금을 입력해 주세요",
    "pension-tax.html": "총급여와 납입액을 입력해 주세요",
}
blank_fail = []
for page, script in PAGES.items():
    try:
        bctx, _bout = run_page(page, script, {})
    except Exception as exc:  # noqa: BLE001
        blank_fail.append(f"{page}: 빈 입력에서 스크립트 실행 오류 → {exc}")
        continue
    all_text = json.loads(bctx.eval(
        "JSON.stringify(Object.keys(__els).map(function (k) { var e = __els[k]; return (e.textContent || '') + ' ' + (e.innerHTML || ''); }).join(' '))"))
    if re.search(r"NaN|Infinity|undefined", all_text):
        blank_fail.append(f"{page}: 빈 입력 결과에 NaN/Infinity/undefined")
    if BLANK_EXPECT[page] not in all_text:
        blank_fail.append(f"{page}: 빈 입력 안내 문구 누락 ({BLANK_EXPECT[page]!r})")
print(f"빈 입력 상태 검증: {len(PAGES)}개 페이지 (NaN 0 · 안내 문구 표시)")
if blank_fail:
    print(f"\n빈 입력 실패 {len(blank_fail)}건:")
    for f in blank_fail:
        print("  ✗", f)
    sys.exit(1)
print("빈 입력 상태 검증 모두 통과")

# ---- 메인 검색(동의어·초성·띄어쓰기 무시) 테스트 ----
sctx = quickjs.Context()
sctx.eval((ROOT / "assets" / "search.js").read_text(encoding="utf-8"))
def s_query(q):
    return json.loads(sctx.eval(f"JSON.stringify(CalcSearch.search({json.dumps(q)}, 8).map(function(i){{return i.href;}}))"))

total_items = json.loads(sctx.eval("JSON.stringify(CalcSearch.ITEMS.length)"))
search_fail = []
if total_items != 65:
    search_fail.append(f"검색 항목 수 {total_items} (39 계산기 + 26 가이드 = 65 기대)")
if any("compound" in h for h in json.loads(sctx.eval("JSON.stringify(CalcSearch.ITEMS.map(function(i){return i.href;}))"))):
    search_fail.append("제외 대상 compound 가 검색 목록에 있음")
cases = [
    ("복비", "./realestate-tax.html"), ("중개수수료", "./realestate-tax.html"), ("부동산", "./realestate-tax.html"),
    ("주담대", "./dsr.html"), ("영끌", "./dsr.html"), ("대출한도", "./dsr.html"), ("대출 한도", "./dsr.html"),
    ("갈아타기", "./refinance.html"), ("3.3", "./freelance-tax.html"), ("3 . 3", "./freelance-tax.html"),
    ("알바세금", "./freelance-tax.html"), ("종소세", "./freelance-tax.html"), ("환급", "./freelance-tax.html"),
    ("연말정산", "./card.html"), ("신용카드", "./card.html"), ("체크카드", "./card.html"),
    ("미국주식", "./overseas-stock-tax.html"), ("서학개미", "./overseas-stock-tax.html"),
    ("직구", "./duty-calc.html"), ("관세", "./duty-calc.html"), ("부가세", "./vat.html"), ("직구 부가세", "./duty-calc.html"),
    ("해외직구", "./duty-calc.html"), ("알리", "./duty-calc.html"), ("아마존", "./duty-calc.html"),
    ("택스프리", "./duty-calc.html"), ("2.2", "./freelance-tax.html"), ("2.2%", "./freelance-tax.html"),
    ("원천징수", "./freelance-tax.html"),
    ("부모님", "./gift-tax.html"), ("자녀", "./gift-tax.html"), ("혼인증여", "./gift-tax.html"),
    ("월급", "./salary.html"), ("세후", "./salary.html"), ("4대보험", "./salary.html"),
    ("퇴사", "./severance.html"), ("IRP", "./severance-irp-compare.html"),
    ("구직급여", "./unemployment.html"), ("중고차", "./car.html"), ("차세금", "./car.html"),
    ("ㄷㅊ", "./loan.html"), ("ㅂㅂ", "./realestate-tax.html"), ("ㅈㅇㅅ", "./gift-tax.html"),
    ("ㅍㄹㄹㅅ", "./freelance-tax.html"),
    ("주 담대", "./dsr.html"), ("취 득 세", "./realestate-tax.html"),
    ("주휴수당", "./weekly-holiday-pay.html"), ("최저임금", "./weekly-holiday-pay.html"),
    ("아르바이트", "./weekly-holiday-pay.html"), ("10320", "./weekly-holiday-pay.html"),
    ("연차", "./annual-leave.html"), ("연차수당", "./annual-leave.html"), ("연차일수", "./annual-leave.html"),
    ("ㅇㅊㅇㅅ", "./annual-leave.html"),
    ("글자수", "./char-counter.html"), ("글자수세기", "./char-counter.html"), ("자소서", "./char-counter.html"),
    ("바이트", "./char-counter.html"), ("ㄱㅈㅅ", "./char-counter.html"),
    ("황금비율", "./yearend-card.html"), ("최저사용금액", "./yearend-card.html"), ("공제 체크리스트", "./yearend-card.html"),
    ("청약", "./subscription-score.html"), ("청약가점", "./subscription-score.html"), ("주택청약", "./subscription-score.html"),
    ("전기요금", "./electricity-bill.html"), ("전기세", "./electricity-bill.html"), ("누진세", "./electricity-bill.html"),
    ("ISA", "./isa-tax-compare.html"), ("ISA절세", "./isa-tax-compare.html"), ("생산적금융", "./isa-tax-compare.html"),
    ("퇴직금 IRP", "./severance-irp-compare.html"), ("IRP 연금", "./severance-irp-compare.html"), ("연금수령", "./severance-irp-compare.html"),
    ("자동차 리스", "./car-finance-compare.html"), ("장기렌트", "./car-finance-compare.html"), ("할부", "./car-finance-compare.html"),
    ("연봉별 실수령액 표", "./salary-table.html"), ("실수령액 표", "./salary-table.html"), ("연봉표", "./salary-table.html"),
    ("한 장 리포트", "./report.html"), ("내 상황 리포트", "./report.html"), ("저축 여력", "./report.html"),
    ("급여명세서", "./payslip-check.html"), ("명세서 검증", "./payslip-check.html"), ("과다 공제", "./payslip-check.html"),
    ("만나이", "./date-calc.html"), ("만나이 계산기", "./date-calc.html"), ("D-day", "./date-calc.html"), ("영업일", "./date-calc.html"),
    ("퍼센트 계산기", "./percent.html"), ("증감률", "./percent.html"), ("할인율", "./percent.html"),
    ("부가세 계산기", "./vat.html"), ("공급가액", "./vat.html"), ("부가세 역산", "./vat.html"),
    ("평수", "./unit-convert.html"), ("평수 계산기", "./unit-convert.html"), ("단위 변환", "./unit-convert.html"), ("CBM", "./unit-convert.html"),
    ("BMI", "./bmi.html"), ("BMI 계산기", "./bmi.html"), ("기초대사량", "./bmi.html"), ("TDEE", "./bmi.html"),
    ("학점 계산기", "./gpa.html"), ("GPA", "./gpa.html"), ("학점 환산", "./gpa.html"), ("4.5 만점", "./gpa.html"),
    ("연말정산 환급금", "./yearend-refund.html"), ("13월의 월급", "./yearend-refund.html"), ("차감징수세액", "./yearend-refund.html"),
    ("의료비 세액공제", "./medical-deduction.html"), ("실손의료보험금", "./medical-deduction.html"), ("난임시술비", "./medical-deduction.html"),
    ("고향사랑기부금", "./donation-tax.html"), ("답례품", "./donation-tax.html"), ("특례기부금", "./donation-tax.html"),
    ("연금저축 세액공제", "./pension-tax.html"), ("연금저축", "./pension-tax.html"), ("ISA 만기 전환", "./pension-tax.html"),
]
for q, expected in cases:
    got = s_query(q)
    if not got or got[0] != expected:
        search_fail.append(f"검색 '{q}' → {got[:3]} (기대 {expected})")
empty_compound = s_query("예적금 복리")
if any("compound" in h for h in empty_compound):
    search_fail.append("검색 '예적금 복리'에 compound 노출")
print(f"검색 테스트: {len(cases)}개 질의")
if search_fail:
    print(f"\n검색 실패 {len(search_fail)}건:")
    for f in search_fail:
        print("  ✗", f)
    sys.exit(1)
print("검색 테스트 모두 통과")

# ---- 메인 검색 추천 검색어 칩(첫 글자·초성 1자) 테스트 ----
def s_suggest(q, limit=8):
    return json.loads(sctx.eval(f"JSON.stringify(CalcSearch.suggest({json.dumps(q)}, {limit}))"))

suggest_fail = []
pool = json.loads(sctx.eval("JSON.stringify(CalcSearch.SUGGESTIONS)"))
if len(pool) != len(set(pool)):
    suggest_fail.append("추천 후보 풀에 중복 단어가 있음")
if len(pool) < 30:
    suggest_fail.append(f"추천 후보 풀 부족 ({len(pool)}개)")
for w in pool:
    if not json.loads(sctx.eval(f"JSON.stringify(CalcSearch.search({json.dumps(w)}, 1).length)")):
        suggest_fail.append(f"추천 후보 '{w}' 검색 결과 0건")
    if "compound" in "".join(s_query(w)):
        suggest_fail.append(f"추천 후보 '{w}'에 제외 대상 compound 노출")

suggest_cases = [
    ("복", "복비"), ("대", "대출"), ("증", "증여세"), ("프", "프리랜서"), ("연", "연말정산"),
    ("ㅂ", "복비"), ("ㄷ", "대출"), ("ㅈ", "증여세"), ("ㅍ", "프리랜서"), ("ㅇ", "영끌"),
    ("d", "DSR"), ("3", "3.3%"), ("2", "2.2%"),
]
for q, expected in suggest_cases:
    got = s_suggest(q)
    if expected not in got:
        suggest_fail.append(f"추천 '{q}' → {got} (기대 포함: {expected})")
    if len(got) > 8:
        suggest_fail.append(f"추천 '{q}' {len(got)}개 (최대 8개 초과)")
    if len(set(got)) != len(got):
        suggest_fail.append(f"추천 '{q}'에 중복 칩 {got}")
    for w in got:
        if not json.loads(sctx.eval(f"JSON.stringify(CalcSearch.search({json.dumps(w)}, 1).length)")):
            suggest_fail.append(f"추천 '{q}'의 '{w}' 검색 결과 0건")

if len(s_suggest("ㄷ", 3)) != 3:
    suggest_fail.append(f"limit=3 동작 이상 → {s_suggest('ㄷ', 3)}")
for q in ["복비", "대출", "증여세", "DSR"]:
    got = s_suggest(q)
    if any(w.lower() == q.lower() for w in got):
        suggest_fail.append(f"추천 '{q}'에 입력과 완전 일치하는 단어가 남음 → {got}")
for q in ["", "   ", "zzz", "ㅋㅋㅋ"]:
    if s_suggest(q):
        suggest_fail.append(f"추천 '{q}' → {s_suggest(q)} (빈 결과 기대)")

print(f"추천 검색어 테스트: 후보 {len(pool)}개 · 질의 {len(suggest_cases)}개")
if suggest_fail:
    print(f"\n추천 검색어 실패 {len(suggest_fail)}건:")
    for f in suggest_fail:
        print("  ✗", f)
    sys.exit(1)
print("추천 검색어 테스트 모두 통과")
