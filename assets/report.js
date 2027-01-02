/* 내 상황 한 장 리포트 페이지 스크립트
 *  - 연봉·주거·자동차 할부·고정지출·저축 목표를 입력하면 A4 한 장 리포트를 실시간으로 다시 그립니다.
 *  - 계산은 모두 브라우저 안(FC.householdReport)에서만 하며 아무것도 전송·저장하지 않습니다.
 *  - 화면 표시는 textContent와 DOM API만 사용합니다(HTML 문자열 주입 없음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function numVal(el) {
    if (!el) return 0;
    var n = Number(String(el.value).replace(/[^0-9.\-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("report-form");
    if (!form || !window.FC || !window.CalcHub) return;

    var el = {
      year: byId("rp-year"),
      withholding: byId("rp-withholding"),
      salary: byId("rp-salary"),
      nontax: byId("rp-nontax"),
      severance: byId("rp-severance"),
      dependents: byId("rp-dependents"),
      children: byId("rp-children"),
      housingType: byId("rp-housing-type"),
      rent: byId("rp-rent"),
      fieldRent: byId("rp-field-rent"),
      fieldJeonse: byId("rp-field-jeonse"),
      fieldLoan: byId("rp-field-loan"),
      jeonsePrincipal: byId("rp-jeonse-principal"),
      jeonseRate: byId("rp-jeonse-rate"),
      loanPrincipal: byId("rp-loan-principal"),
      loanRate: byId("rp-loan-rate"),
      loanMonths: byId("rp-loan-months"),
      carPrice: byId("rp-car-price"),
      carDown: byId("rp-car-down"),
      carRunning: byId("rp-car-running"),
      carRate: byId("rp-car-rate"),
      carMonths: byId("rp-car-months"),
      living: byId("rp-living"),
      target: byId("rp-target"),
      targetMonths: byId("rp-target-months"),
      targetRate: byId("rp-target-rate"),
      print: byId("rp-print"),
      printTop: byId("rp-print-top"),
      reset: byId("rp-reset"),
      date: byId("rp-date"),
      headline: byId("rp-headline"),
      lead: byId("rp-lead"),
      kpiNet: byId("rp-kpi-net"),
      kpiNetSub: byId("rp-kpi-net-sub"),
      kpiFixed: byId("rp-kpi-fixed"),
      kpiFixedSub: byId("rp-kpi-fixed-sub"),
      kpiSurplus: byId("rp-kpi-surplus"),
      kpiSurplusSub: byId("rp-kpi-surplus-sub"),
      kpiGoal: byId("rp-kpi-goal"),
      kpiGoalUnit: byId("rp-kpi-goal-unit"),
      kpiGoalSub: byId("rp-kpi-goal-sub"),
      salaryBody: byId("rp-salary-body"),
      cashBody: byId("rp-cash-body"),
      carBody: byId("rp-car-body"),
      carSub: byId("rp-car-sub"),
      goalBody: byId("rp-goal-body"),
      goalSub: byId("rp-goal-sub"),
      verdict: byId("rp-verdict"),
      assume: byId("rp-assume")
    };

    function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)) + "원"; }
    function wonNum(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }
    function neg(n) { return CalcHub.negWon(Math.round(Number(n) || 0)) + "원"; }
    function short(n) {
      var v = Number(n) || 0;
      var sign = v < 0 ? "-" : "";
      var a = Math.abs(v);
      if (a >= 100000000) {
        var eok = Math.round(a / 10000000) / 10;
        return sign + eok.toFixed(eok % 1 === 0 ? 0 : 1) + "억 원";
      }
      if (a >= 10000) return sign + CalcHub.formatWon(Math.round(a / 10000)) + "만 원";
      return sign + Math.round(a) + "원";
    }
    function pct(part, base) {
      if (!(base > 0)) return "0%";
      return (part / base * 100).toFixed(1) + "%";
    }
    function todayStr() {
      var d = new Date();
      function p2(x) { return (x < 10 ? "0" : "") + x; }
      return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
    }

    function addRow(tbody, label, value, opts) {
      opts = opts || {};
      var tr = document.createElement("tr");
      if (opts.cls) tr.className = opts.cls;
      var td1 = document.createElement("td");
      td1.textContent = label;
      if (opts.sub) {
        var sp = document.createElement("span");
        sp.className = "rp-dim";
        sp.textContent = " " + opts.sub;
        td1.appendChild(sp);
      }
      var td2 = document.createElement("td");
      td2.className = "rp-num" + (opts.neg ? " is-neg" : "");
      td2.textContent = value;
      tr.appendChild(td1);
      tr.appendChild(td2);
      tbody.appendChild(tr);
    }
    function clear(tbody) { while (tbody && tbody.firstChild) tbody.removeChild(tbody.firstChild); }

    function readInput() {
      return {
        year: Number(el.year.value) || 2027,
        annualSalary: CalcHub.wonValue(el.salary),
        nontaxableMonthly: CalcHub.wonValue(el.nontax),
        dependents: Number(el.dependents.value) || 0,
        children: Number(el.children.value) || 0,
        severance: el.severance.value,
        withholdingRate: Number(el.withholding.value) || 100,
        housingType: el.housingType.value,
        monthlyRent: CalcHub.wonValue(el.rent),
        jeonseLoanPrincipal: CalcHub.wonValue(el.jeonsePrincipal),
        jeonseLoanRate: numVal(el.jeonseRate),
        housingLoanPrincipal: CalcHub.wonValue(el.loanPrincipal),
        housingLoanRate: numVal(el.loanRate),
        housingLoanMonths: numVal(el.loanMonths),
        carPrice: CalcHub.wonValue(el.carPrice),
        carDown: CalcHub.wonValue(el.carDown),
        carRate: numVal(el.carRate),
        carMonths: numVal(el.carMonths),
        carRunningMonthly: CalcHub.wonValue(el.carRunning),
        livingCost: CalcHub.wonValue(el.living),
        targetAmount: CalcHub.wonValue(el.target),
        targetMonths: numVal(el.targetMonths),
        annualReturn: numVal(el.targetRate)
      };
    }

    function render() {
      var inp = readInput();
      if (el.fieldRent) el.fieldRent.hidden = inp.housingType !== "rent";
      if (el.fieldJeonse) el.fieldJeonse.hidden = inp.housingType !== "jeonse";
      if (el.fieldLoan) el.fieldLoan.hidden = inp.housingType !== "loan";

      var r = FC.householdReport(inp);
      var s = r.salary;
      var g = r.goal;
      var surplus = r.monthlySurplus;

      /* ---- 제목·요약 ---- */
      el.date.textContent = s.year + "년 요율 기준 · " + todayStr();

      var surplusWord = surplus >= 0 ? "월 저축 여력 " + short(surplus) : "월 " + short(Math.abs(surplus)) + " 적자";
      el.headline.textContent = "연봉 " + short(s.annualSalary) + (s.severanceMode === "included" ? " (퇴직금 포함)" : "") + " · " + surplusWord;

      var lead = inp.annualSalary > 0
        ? "월 실수령 " + won(r.monthlyNet) + "에서 주거·자동차·생활비 " + won(r.fixedExpense) + "을 빼면 매달 " +
          (surplus >= 0 ? won(surplus) + "이 남습니다." : won(Math.abs(surplus)) + "이 부족합니다.")
        : "연봉을 입력하면 월 실수령액과 저축 여력을 계산합니다.";
      if (inp.annualSalary > 0 && g.targetAmount > 0) {
        if (surplus <= 0) {
          lead += " 지금 지출대로는 목표 금액 " + short(g.targetAmount) + "을 모으기 어렵습니다.";
        } else if (g.onTrack) {
          lead += " 지금의 저축 여력으로 목표 " + short(g.targetAmount) + "은 약 " + g.reachMonths + "개월이면 모입니다.";
        } else {
          lead += " 목표 기간 " + g.targetMonths + "개월 안에 모으려면 월 " + won(g.requiredMonthly) + "이 필요해 " +
            won(Math.abs(g.gap)) + "이 부족하지만, 지금 속도라면 약 " + g.reachMonths + "개월이면 모입니다.";
        }
      }
      el.lead.textContent = lead;

      /* ---- KPI 4개 ---- */
      el.kpiNet.textContent = wonNum(r.monthlyNet);
      el.kpiNetSub.textContent = "세전 연봉 " + short(s.annualSalary) + (s.withholdingPct !== 100 ? " · 원천징수 " + s.withholdingPct + "%" : "");

      el.kpiFixed.textContent = wonNum(r.fixedExpense);
      el.kpiFixedSub.textContent = "실수령 대비 " + pct(r.fixedExpense, r.monthlyNet) + " · 주거 포함";

      el.kpiSurplus.textContent = wonNum(surplus);
      el.kpiSurplus.classList.toggle("is-neg", surplus < 0);
      el.kpiSurplusSub.textContent = "실수령 대비 " + pct(surplus, r.monthlyNet) + " · 연 " + short(r.annualSurplus);

      if (g.targetAmount <= 0) {
        el.kpiGoal.textContent = "—";
        el.kpiGoalUnit.textContent = "";
        el.kpiGoalSub.textContent = "목표 금액 미입력";
      } else if (surplus <= 0) {
        el.kpiGoal.textContent = "불가";
        el.kpiGoalUnit.textContent = "";
        el.kpiGoalSub.textContent = "월 저축 여력 없음";
      } else {
        el.kpiGoal.textContent = String(g.reachMonths);
        el.kpiGoalUnit.textContent = "개월";
        el.kpiGoalSub.textContent = "목표 " + g.targetMonths + "개월 · " + (g.onTrack ? "달성 가능" : "기간 부족");
      }

      /* ---- 급여·공제 요약 ---- */
      clear(el.salaryBody);
      addRow(el.salaryBody, "월 급여(세전)", won(s.monthlyGross));
      addRow(el.salaryBody, "4대보험 (근로자)", neg(s.insuranceTotal), { neg: true });
      addRow(el.salaryBody, "소득세" + (s.withholdingPct !== 100 ? " (" + s.withholdingPct + "% 원천징수)" : ""), neg(s.incomeTax), { neg: true });
      addRow(el.salaryBody, "지방소득세 (소득세의 10%)", neg(s.localTax), { neg: true });
      if (s.childCredit > 0) addRow(el.salaryBody, "자녀세액공제 (" + s.children + "명·연간)", "−" + won(s.childCredit) + " 반영", { neg: true, sub: "연 소득세 감소" });
      addRow(el.salaryBody, "월 실수령액", won(s.netMonthly), { cls: "rp-total" });
      addRow(el.salaryBody, "연 실수령액", won(s.netAnnual), { sub: "연말정산 후" });

      /* ---- 월 현금흐름 ---- */
      clear(el.cashBody);
      addRow(el.cashBody, "월 실수령액", won(r.monthlyNet));
      if (r.housing.type === "rent") {
        addRow(el.cashBody, "주거 — 월세", neg(r.housing.monthly), { neg: true, sub: pct(r.housing.monthly, r.monthlyNet) });
      } else if (r.housing.type === "jeonse") {
        addRow(el.cashBody, "주거 — 전세대출 이자", neg(r.housing.monthly), { neg: true, sub: pct(r.housing.monthly, r.monthlyNet) });
      } else if (r.housing.type === "loan") {
        addRow(el.cashBody, "주거 — 주택대출", neg(r.housing.monthly), { neg: true, sub: pct(r.housing.monthly, r.monthlyNet) });
      }
      if (r.car.monthly > 0) {
        addRow(el.cashBody, "자동차 — 할부", neg(r.car.monthly), { neg: true, sub: pct(r.car.monthly, r.monthlyNet) });
      }
      if (r.car.monthlyRunning > 0) {
        addRow(el.cashBody, "자동차 — 유지비", neg(r.car.monthlyRunning), { neg: true, sub: pct(r.car.monthlyRunning, r.monthlyNet) });
      }
      addRow(el.cashBody, "고정 생활비", neg(r.livingCost), { neg: true, sub: pct(r.livingCost, r.monthlyNet) });
      addRow(el.cashBody, surplus >= 0 ? "남는 돈 (저축 여력)" : "부족분", won(surplus), { cls: "rp-total" + (surplus < 0 ? " is-neg-row" : "") });

      /* ---- 자동차 할부 ---- */
      clear(el.carBody);
      if (r.car.price <= 0 && r.car.monthly <= 0 && r.car.monthlyRunning <= 0) {
        el.carSub.textContent = "입력 없음";
        addRow(el.carBody, "자동차 지출", "0원", { sub: "차량 가격을 입력하면 계산됩니다" });
      } else {
        el.carSub.textContent = "원리금균등 " + r.car.months + "개월";
        addRow(el.carBody, "차량 가격", won(r.car.price));
        addRow(el.carBody, "계약금", neg(r.car.downPayment), { neg: true });
        if (r.car.principal > 0) {
          addRow(el.carBody, "할부 원금", won(r.car.principal));
          addRow(el.carBody, "금리·기간", r.car.annualRate + "% · " + r.car.months + "개월");
          addRow(el.carBody, "월 할부금", won(r.car.monthly), { cls: "rp-total" });
          addRow(el.carBody, "총 이자", won(r.car.totalInterest), { sub: pct(r.car.totalInterest, r.car.principal) });
          addRow(el.carBody, "총 부담 (할부＋유지비)", won(r.car.totalPayment), { sub: r.car.months + "개월 합계" });
        }
        addRow(el.carBody, "월 유지비", won(r.car.monthlyRunning));
        addRow(el.carBody, "월 자동차 지출 합계", won(r.car.monthlyTotal), { cls: "rp-total" });
      }

      /* ---- 저축 목표 ---- */
      clear(el.goalBody);
      if (g.targetAmount <= 0) {
        el.goalSub.textContent = "목표 미입력";
        addRow(el.goalBody, "저축 목표", "—", { sub: "목표 금액을 입력하면 계산됩니다" });
      } else {
        el.goalSub.textContent = "월 복리 · 세후 " + g.annualReturn + "% 가정";
        addRow(el.goalBody, "목표 금액", won(g.targetAmount));
        addRow(el.goalBody, "목표 기간", g.targetMonths + "개월");
        addRow(el.goalBody, "가정 수익률 (연)", g.annualReturn + "%");
        addRow(el.goalBody, "월 필요 적립액", won(g.requiredMonthly), { cls: "rp-total" });
        addRow(el.goalBody, "월 저축 여력", won(surplus), { neg: surplus < 0 });
        addRow(el.goalBody, g.gap >= 0 ? "여유 (여력 − 필요액)" : "부족 (필요액 − 여력)", won(Math.abs(g.gap)), { neg: g.gap < 0 });
        addRow(el.goalBody, "현재 여력으로 도달", surplus > 0 ? "약 " + g.reachMonths + "개월" : "도달 불가",
          { sub: g.onTrack ? "목표 기간 내 달성" : "목표 기간보다 김" });
      }

      /* ---- 판정 ---- */
      var verdict;
      if (inp.annualSalary <= 0) {
        verdict = "연봉을 입력하면 현재 지출 구조에서 매달 남는 돈과 목표 달성 가능 여부를 판정해 드립니다.";
      } else if (surplus < 0) {
        verdict = "판정: 매달 " + won(Math.abs(surplus)) + " 적자입니다. 자동차 할부·생활비를 줄이거나 주거비를 조정해 균형을 맞춰 보세요.";
      } else if (g.targetAmount > 0 && g.onTrack) {
        verdict = "판정: 저축 여력이 충분합니다. 목표 " + short(g.targetAmount) + "을 " + g.targetMonths + "개월 안에 모을 수 있고, 현재 속도로는 약 " + g.reachMonths + "개월이면 닿습니다.";
      } else if (g.targetAmount > 0) {
        verdict = "판정: 목표 기간 " + g.targetMonths + "개월 안에 모으려면 매달 " + won(g.requiredMonthly) + "이 필요합니다. 지금 여력은 " + won(surplus) +
          "으로 " + won(Math.abs(g.gap)) + " 부족하며, 지금 속도로는 약 " + g.reachMonths + "개월이 걸립니다.";
      } else {
        verdict = "판정: 매달 " + won(surplus) + "(" + pct(surplus, r.monthlyNet) + ")이 남습니다. 목표 금액을 입력하면 달성 기간을 계산해 드립니다.";
      }
      el.verdict.textContent = verdict;

      /* ---- 가정 · 기준 ---- */
      el.assume.textContent = s.year + "년 요율 기준(국민연금 " + s.rates.pensionPct + "%·건강보험 " + s.rates.healthPct +
        "%·장기요양 " + s.rates.ltcPct + "%·고용보험 " + s.rates.employmentPct + "%) · 비과세 월 " + wonNum(s.nontaxableMonthly) +
        "원 · 부양가족 " + s.dependents + "명 · 자녀 " + s.children + "명 · 퇴직금 " + (s.severanceMode === "included" ? "포함" : "별도") +
        " · 원천징수 " + s.withholdingPct + "% · 주거 " + r.housing.label + " · 자동차 할부 " + r.car.months + "개월";
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });

    function doPrint() {
      if (typeof window.print === "function") window.print();
    }
    if (el.print) el.print.addEventListener("click", doPrint);
    if (el.printTop) el.printTop.addEventListener("click", doPrint);
    if (el.reset) {
      el.reset.addEventListener("click", function () {
        form.reset();
        render();
      });
    }

    render();
  });
})();
