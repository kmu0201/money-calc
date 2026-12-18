/* 연봉 실수령액 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("salary-form");
    if (!form || !window.FC) return;

    var el = {
      salary: byId("annual-salary"),
      nontax: byId("nontaxable"),
      dependents: byId("dependents"),
      rate: byId("deduction-rate"),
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
      var input = {
        annualSalary: CalcHub.wonValue(el.salary),
        nontaxableMonthly: CalcHub.wonValue(el.nontax),
        dependents: Number(el.dependents.value) || 0
      };
      var s = FC.salaryNet(input);

      el.netMonthly.textContent = won(s.netMonthly);
      el.grossMonthly.textContent = won(s.monthlyGross);
      el.totalDeduction.textContent = won(s.totalDeduction);
      el.insuranceTotal.textContent = won(s.insuranceTotal);
      el.netAnnual.textContent = won(s.netAnnual);
      el.rate.textContent = "공제율 " + s.deductionRate.toFixed(1) + "%";
      el.netSub.textContent = "월 급여 " + won(s.monthlyGross) + "원에서 " + won(s.totalDeduction) +
        "원을 공제합니다. (과세 대상 " + won(s.taxableMonthly) + "원)";

      el.body.innerHTML =
        row("월 급여(세전)", won(s.monthlyGross) + "원", won(s.monthlyGross * 12) + "원") +
        row("국민연금 (4.75%)", "-" + won(s.pension) + "원", "-" + won(s.pension * 12) + "원") +
        row("건강보험 (3.595%)", "-" + won(s.health) + "원", "-" + won(s.health * 12) + "원") +
        row("장기요양 (건보료의 13.14%)", "-" + won(s.ltc) + "원", "-" + won(s.ltc * 12) + "원") +
        row("고용보험 (0.9%)", "-" + won(s.employment) + "원", "-" + won(s.employment * 12) + "원") +
        row("소득세", "-" + won(s.incomeTax) + "원", "-" + won(s.incomeTax * 12) + "원") +
        row("지방소득세 (10%)", "-" + won(s.localTax) + "원", "-" + won(s.localTax * 12) + "원") +
        row("공제 합계", "-" + won(s.totalDeduction) + "원", "-" + won(s.totalDeduction * 12) + "원", "em");

      el.footNet.textContent = won(s.netMonthly);
      el.footNetAnnual.textContent = won(s.netAnnual);

      var a = s.annual;
      el.taxBody.innerHTML =
        row2("총급여 (비과세 제외)", won(a.totalSalary) + "원") +
        row2("근로소득공제", "-" + won(a.earnedDeduction) + "원") +
        row2("기본공제 (본인+부양가족 " + s.dependents + "명)", "-" + won(a.basicDeduction) + "원") +
        row2("연금보험료공제", "-" + won(a.pensionDeduction) + "원") +
        row2("과세표준", won(a.taxBase) + "원") +
        row2("산출세액 (기본세율)", won(a.calculatedTax) + "원") +
        row2("근로소득세액공제", "-" + won(a.earnedCredit) + "원") +
        row2("표준세액공제", "-" + won(a.standardCredit) + "원") +
        row2("연간 소득세", won(a.incomeTax) + "원", "em") +
        row2("월 소득세 (연간÷12)", won(s.incomeTax) + "원");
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
