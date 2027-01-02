/* 연봉 실수령액 계산기 페이지 스크립트
 *  - 연봉 → 실수령액 / 월 실수령액 → 필요 연봉 역산 두 가지 모드
 *  - 자녀 수(자녀세액공제), 퇴직금 포함/별도, 원천징수 비율(80·100·120%) 반영
 *  - 모든 계산은 브라우저 안에서만 이뤄지고 아무것도 전송하지 않습니다.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("salary-form");
    if (!form || !window.FC) return;

    var el = {
      year: byId("year"),
      salary: byId("annual-salary"),
      targetNet: byId("target-net"),
      nontax: byId("nontaxable"),
      dependents: byId("dependents"),
      children: byId("children"),
      severance: byId("severance"),
      withholding: byId("withholding"),
      modeGross: byId("mode-gross-radio"),
      modeNet: byId("mode-net-radio"),
      fieldSalary: byId("field-salary"),
      fieldTarget: byId("field-target-net"),
      heroLabel: byId("hero-label"),
      rate: byId("deduction-rate"),
      notice: byId("salary-notice"),
      netMonthly: byId("net-monthly"),
      netSub: byId("net-sub"),
      grossMonthly: byId("gross-monthly"),
      totalDeduction: byId("total-deduction"),
      insuranceTotal: byId("insurance-total"),
      netAnnual: byId("net-annual"),
      body: byId("deduction-body"),
      taxBody: byId("tax-body"),
      footNet: byId("foot-net"),
      footNetAnnual: byId("foot-net-annual")
    };

    function row2(label, value, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + value + "</td></tr>";
    }

    function row(label, monthly, annual, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + monthly +
        "</td><td class=\"" + (cls || "") + " dim\">" + annual + "</td></tr>";
    }

    function render() {
      var mode = el.modeNet && el.modeNet.checked ? "net" : "gross";
      if (el.fieldSalary) el.fieldSalary.hidden = mode === "net";
      if (el.fieldTarget) el.fieldTarget.hidden = mode !== "net";

      var opts = {
        year: el.year ? Number(el.year.value) : 2027,
        nontaxableMonthly: CalcHub.wonValue(el.nontax),
        dependents: Number(el.dependents.value) || 0,
        children: Number(el.children.value) || 0,
        severance: el.severance ? el.severance.value : "separate",
        withholdingRate: el.withholding ? Number(el.withholding.value) : 100
      };

      var s;
      var required = null;
      if (mode === "net") {
        required = FC.salaryGrossFromNet({
          year: opts.year,
          targetNetMonthly: CalcHub.wonValue(el.targetNet),
          nontaxableMonthly: opts.nontaxableMonthly,
          dependents: opts.dependents,
          children: opts.children,
          severance: opts.severance,
          withholdingRate: opts.withholdingRate
        });
        s = required.result;
      } else {
        opts.annualSalary = CalcHub.wonValue(el.salary);
        s = FC.salaryNet(opts);
      }

      var rt = s.rates;
      var hasValue = mode === "net" ? required.targetNetMonthly > 0 : s.annualSalary > 0;

      if (mode === "net") {
        if (el.heroLabel) el.heroLabel.textContent = "필요 연봉 (세전)";
        el.netMonthly.textContent = won(required.annualSalary);
        el.netSub.textContent = hasValue
          ? "월 실수령 " + won(required.targetNetMonthly) + "원 이상을 받으려면 연봉 " + won(required.annualSalary) +
            "원(월 급여 " + won(s.monthlyGross) + "원)이 필요합니다. " + s.year + "년 요율 기준, 1만 원 단위 올림."
          : "원하는 월 실수령액을 입력하면 필요한 세전 연봉을 역산합니다.";
        if (el.rate) el.rate.textContent = hasValue ? "공제율 " + s.deductionRate.toFixed(1) + "%" : "실수령액 입력 전";
      } else {
        if (el.heroLabel) el.heroLabel.textContent = "월 실수령액";
        el.netMonthly.textContent = won(s.netMonthly);
        el.netSub.textContent = hasValue
          ? s.year + "년 요율 기준 · 월 급여 " + won(s.monthlyGross) + "원에서 " + won(s.totalDeduction) +
            "원을 공제합니다. (과세 대상 " + won(s.taxableMonthly) + "원)"
          : "연봉을 입력하면 4대보험·소득세를 공제한 월 실수령액을 계산합니다.";
        if (el.rate) el.rate.textContent = hasValue ? "공제율 " + s.deductionRate.toFixed(1) + "%" : "연봉 입력 전";
      }

      el.grossMonthly.textContent = won(s.monthlyGross);
      el.totalDeduction.textContent = won(s.totalDeduction);
      el.insuranceTotal.textContent = won(s.insuranceTotal);
      el.netAnnual.textContent = won(s.netAnnual);

      var notes = [];
      if (s.severanceMode === "included" && s.annualSalary > 0) {
        notes.push("퇴직금 포함 연봉입니다. 월 급여는 연봉÷13인 " + won(s.monthlyGross) + "원이고, 매달 " +
          won(s.severanceReserve) + "원(1개월분)은 퇴직금으로 적립됩니다(퇴직 시 지급).");
      }
      if (s.withholdingPct !== 100 && s.annualSalary > 0) {
        notes.push("원천징수 " + s.withholdingPct + "% 적용: 매달 소득세를 " + s.withholdingPct +
          "% 기준으로 뗍니다. 연말정산에서 약 " + won(Math.abs(s.settlementEstimate)) + "원을 " +
          (s.settlementEstimate >= 0 ? "돌려받을" : "더 낼") + " 예상이며, 100% 기준 연 실수령액은 " +
          won(s.netAnnual) + "원입니다.");
      }
      if (el.notice) {
        el.notice.textContent = notes.join(" ");
        el.notice.hidden = notes.length === 0;
      }

      var taxLabel = s.withholdingPct === 100 ? "소득세" : "소득세 (원천징수 " + s.withholdingPct + "%)";
      el.body.innerHTML =
        row("월 급여(세전)", won(s.monthlyGross) + "원", won(s.monthlyGross * 12) + "원") +
        row("국민연금 (" + rt.pensionPct + "%)", CalcHub.negWon(s.pension) + "원", CalcHub.negWon(s.pension * 12) + "원") +
        row("건강보험 (" + rt.healthPct + "%)", CalcHub.negWon(s.health) + "원", CalcHub.negWon(s.health * 12) + "원") +
        row("장기요양 (건보료의 " + rt.ltcPct + "%)", CalcHub.negWon(s.ltc) + "원", CalcHub.negWon(s.ltc * 12) + "원") +
        row("고용보험 (" + rt.employmentPct + "%)", CalcHub.negWon(s.employment) + "원", CalcHub.negWon(s.employment * 12) + "원") +
        row(taxLabel, CalcHub.negWon(s.incomeTax) + "원", CalcHub.negWon(s.incomeTax * 12) + "원") +
        row("지방소득세 (10%)", CalcHub.negWon(s.localTax) + "원", CalcHub.negWon(s.localTax * 12) + "원") +
        row("공제 합계", CalcHub.negWon(s.totalDeduction) + "원", CalcHub.negWon(s.totalDeduction * 12) + "원", "em");

      el.footNet.textContent = won(s.netMonthly);
      el.footNetAnnual.textContent = won(s.netAnnual);

      var a = s.annual;
      el.taxBody.innerHTML =
        row2("총급여 (비과세 제외)", won(a.totalSalary) + "원") +
        row2("근로소득공제", CalcHub.negWon(a.earnedDeduction) + "원") +
        row2("기본공제 (본인+부양가족 " + s.dependents + "명)", CalcHub.negWon(a.basicDeduction) + "원") +
        row2("연금보험료공제", CalcHub.negWon(a.pensionDeduction) + "원") +
        row2("과세표준", won(a.taxBase) + "원") +
        row2("산출세액 (기본세율)", won(a.calculatedTax) + "원") +
        row2("근로소득세액공제", CalcHub.negWon(a.earnedCredit) + "원") +
        (a.childCredit > 0 ? row2("자녀세액공제 (" + s.children + "명)", CalcHub.negWon(a.childCredit) + "원") : "") +
        (a.standardCredit > 0 ? row2("표준세액공제", CalcHub.negWon(a.standardCredit) + "원") : "") +
        row2("연간 소득세", won(a.incomeTax) + "원", "em") +
        row2(s.withholdingPct === 100 ? "월 소득세 (연간÷12)" : "월 소득세 (간이세액 100% 기준)", won(s.incomeTaxBase) + "원") +
        (s.withholdingPct !== 100 ? row2("월 원천징수 (" + s.withholdingPct + "%)", won(s.incomeTax) + "원") : "");
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    /* '계산하기' 버튼 없이 입력하는 즉시 계산합니다.
       Enter 입력으로 폼이 제출되어 페이지가 새로고침되는 것만 막습니다. */
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    var resetBtn = byId("reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        form.reset();
        render();
      });
    }

    render();
  });
})();
