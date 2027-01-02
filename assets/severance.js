/* 퇴직금 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("severance-form");
    if (!form || !window.FC) return;

    var el = {
      start: byId("start-date"),
      end: byId("end-date"),
      salary: byId("monthly-salary"),
      bonus: byId("annual-bonus"),
      leave: byId("annual-leave"),
      badge: byId("service-badge"),
      gross: byId("gross-pay"),
      grossSub: byId("gross-sub"),
      avgDaily: byId("avg-daily"),
      wages3m: byId("wages-3m"),
      serviceDays: byId("service-days"),
      net: byId("net-pay"),
      ineligible: byId("ineligible-note"),
      detail: byId("detail-body")
    };

    // 기본 퇴사일은 오늘로 맞춘다(정적 기본값은 스크립트가 없을 때를 위한 것)
    try {
      var today = new Date();
      var iso = today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");
      if (el.end && el.end.value === "2026-12-18") el.end.value = iso;
    } catch (e) { /* 무시 */ }

    function row(label, value, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + value + "</td></tr>";
    }

    function render() {
      var salary = CalcHub.wonValue(el.salary);
      var input = {
        startDate: el.start.value,
        endDate: el.end.value,
        monthlySalary: salary,
        annualBonus: CalcHub.wonValue(el.bonus),
        annualLeave: CalcHub.wonValue(el.leave)
      };

      var s = FC.severance(input);
      var years = s.serviceDays / 365;

      el.badge.textContent = "근속 " + (years > 0 ? years.toFixed(1) : "0") + "년";
      el.gross.textContent = won(s.gross);
      el.grossSub.textContent = s.serviceDays > 0
        ? s.serviceDays + "일 근무 · 1일 평균임금 " + won(s.avgDaily) + "원 × 30일 × " + (years).toFixed(2) + "년"
        : "입사일과 퇴사일을 확인해 주세요.";
      el.avgDaily.textContent = won(s.avgDaily);
      el.wages3m.textContent = won(s.wages3m);
      el.serviceDays.textContent = won(s.serviceDays);
      el.net.textContent = won(s.net);
      el.ineligible.classList.toggle("hidden", s.serviceDays >= 365 || s.serviceDays === 0);

      var d = s.detail;
      el.detail.innerHTML =
        row("재직일수", won(s.serviceDays) + "일 (" + years.toFixed(2) + "년)") +
        row("3개월 산정기간", s.periodDays + "일") +
        row("3개월 급여", won(salary * 3) + "원") +
        row("상여금 3개월분", won(s.annualBonus / 4) + "원") +
        row("연차수당 3개월분", won(s.annualLeave / 4) + "원") +
        row("3개월 임금총액", won(s.wages3m) + "원") +
        row("1일 평균임금", won(s.avgDaily) + "원", "em") +
        row("30일분 평균임금", won(s.avgDaily * 30) + "원") +
        row("퇴직금(세전)", won(s.gross) + "원", "em") +
        row("근속연수공제 (" + d.years + "년)", CalcHub.negWon(d.yearsDeduction) + "원") +
        row("환산급여", won(d.convertedSalary) + "원") +
        row("환산급여공제", CalcHub.negWon(d.convertedDeduction) + "원") +
        row("과세표준", won(d.taxBase) + "원") +
        row("퇴직소득세", CalcHub.negWon(d.tax) + "원") +
        row("지방소득세(10%)", CalcHub.negWon(d.localTax) + "원") +
        row("세후 실수령액", won(s.net) + "원", "em");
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
