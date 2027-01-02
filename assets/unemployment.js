/* 실업급여(구직급여) 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  var TABLE = [
    { label: "1년 미만", under: 120, over: 120, band: "1년 미만" },
    { label: "1년 이상 3년 미만", under: 150, over: 180, band: "1년 이상 3년 미만" },
    { label: "3년 이상 5년 미만", under: 180, over: 210, band: "3년 이상 5년 미만" },
    { label: "5년 이상 10년 미만", under: 210, over: 240, band: "5년 이상 10년 미만" },
    { label: "10년 이상", under: 240, over: 270, band: "10년 이상" }
  ];

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("unemployment-form");
    if (!form || !window.FC) return;

    var el = {
      year: byId("year"),
      age: byId("age"),
      wage: byId("monthly-wage"),
      years: byId("insured-years"),
      months: byId("insured-months"),
      capBadge: byId("cap-badge"),
      daily: byId("daily"),
      dailySub: byId("daily-sub"),
      days: byId("benefit-days"),
      total: byId("total"),
      monthly: byId("monthly"),
      baseDaily: byId("base-daily"),
      table: byId("days-table")
    };

    function renderTable(current) {
      var html = "";
      for (var i = 0; i < TABLE.length; i++) {
        var row = TABLE[i];
        var isCurrent = current && row.band === current.band;
        html += '<tr class="' + (isCurrent ? "is-current" : "") + '"><td>' + row.label + "</td><td>" +
          (isCurrent && !current.senior ? row.under + "일 ◀" : row.under + "일") + "</td><td>" +
          (isCurrent && current.senior ? row.over + "일 ◀" : row.over + "일") + "</td></tr>";
      }
      el.table.innerHTML = html;
    }

    function render() {
      if (String(el.age.value || "").trim() === "" || String(el.wage.value || "").trim() === "" || String(el.years.value || "").trim() === "") {
        /* 빈 입력: 하한·상한을 적용한 숫자를 만들어 내지 않고 입력할 항목을 안내한다 */
        el.capBadge.textContent = "입력 전";
        el.daily.textContent = "–";
        el.days.textContent = "–";
        el.total.textContent = "–";
        el.monthly.textContent = "–";
        el.baseDaily.textContent = "–";
        el.dailySub.textContent = "퇴직 당시 만 나이·이직 전 월 평균 급여·고용보험 가입기간을 입력하면 구직급여(실업급여)를 계산합니다.";
        renderTable(null);
        return;
      }
      var age = Number(el.age.value) || 0;
      var insuredMonths = (Number(el.years.value) || 0) * 12 + (Number(el.months.value) || 0);
      var wage = CalcHub.wonValue(el.wage);

      var u = FC.unemployment({
        year: el.year ? Number(el.year.value) : 2027,
        age: age, insuredMonths: insuredMonths, monthlyWage: wage
      });

      el.daily.textContent = won(u.dailyBenefit);
      el.days.textContent = won(u.days);
      el.total.textContent = won(u.total);
      el.monthly.textContent = won(u.monthlyEstimate);
      el.baseDaily.textContent = won(u.dailyBase);

      if (u.capped === "max") {
        el.capBadge.textContent = "상한 적용";
        el.dailySub.textContent = u.year + "년 이직 기준 · 평균임금의 60%(" + won(u.sixtyPercent) + "원)가 상한 " + won(u.dailyMax) + "원을 넘어 상한이 적용됩니다.";
      } else if (u.capped === "min") {
        el.capBadge.textContent = "하한 적용";
        el.dailySub.textContent = u.year + "년 이직 기준 · 평균임금의 60%(" + won(u.sixtyPercent) + "원)가 하한 " + won(u.dailyMin) + "원보다 낮아 하한이 적용됩니다.";
      } else {
        el.capBadge.textContent = "60% 적용";
        el.dailySub.textContent = u.year + "년 이직 기준 · 평균임금의 60%가 그대로 적용됩니다. (" + won(u.sixtyPercent) + "원)";
      }

      el.dailySub.textContent += " 가입 " + (u.insuredMonths / 12).toFixed(1) + "년 · " + u.band + " · " + u.days + "일";
      renderTable(u);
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
