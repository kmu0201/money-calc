/* 주휴수당 · 2026·2027 최저임금 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.weeklyHolidayPay (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }
  function hoursText(h) {
    var v = Math.round(Number(h) * 100) / 100;
    return String(v);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("whp-form");
    if (!form || !window.FC || !FC.weeklyHolidayPay) return;

    var el = {
      year: byId("year"),
      hourlyWage: byId("hourly-wage"),
      daysPerWeek: byId("days-per-week"),
      hoursPerDay: byId("hours-per-day"),
      perfectAttendance: byId("perfect-attendance"),
      deduction: byId("deduction"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statHolidayHours: byId("stat-holiday-hours"),
      statHolidayMonthly: byId("stat-holiday-monthly"),
      statWeeklyTotal: byId("stat-weekly-total"),
      statMonthly: byId("stat-monthly"),
      statMonthly209: byId("stat-monthly-209"),
      statMinimum: byId("stat-minimum"),
      detailBody: byId("detail-body")
    };

    function makeCell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }

    function appendRow(label, value, cls) {
      var tr = document.createElement("tr");
      tr.appendChild(makeCell(label, ""));
      tr.appendChild(makeCell(value, cls || ""));
      el.detailBody.appendChild(tr);
    }

    function readInput() {
      var days = Number(el.daysPerWeek ? el.daysPerWeek.value : 5);
      if (!(days >= 0)) days = 0;
      var hours = Number(el.hoursPerDay ? el.hoursPerDay.value : 0);
      if (!(hours >= 0)) hours = 0;
      return {
        year: el.year ? Number(el.year.value) : 2027,
        hourlyWage: CalcHub.wonValue(el.hourlyWage),
        daysPerWeek: days,
        hoursPerDay: hours,
        perfectAttendance: !!(el.perfectAttendance && el.perfectAttendance.checked),
        deduction: el.deduction ? el.deduction.value : "none"
      };
    }

    function render() {
      var input = readInput();
      var r = FC.weeklyHolidayPay(input);

      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.hourlyWage <= 0) {
        el.verdictTitle.textContent = "시급을 입력해 주세요";
        el.verdictSub.textContent = "시급과 1주 근무일수·1일 근무시간을 넣으면 주휴수당과 최저임금 충족 여부를 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "시급을 입력해 주세요.";
        el.statHolidayHours.textContent = "0시간";
        el.statHolidayMonthly.textContent = "0원";
        el.statWeeklyTotal.textContent = "0원";
        el.statMonthly.textContent = "0원";
        el.statMonthly209.textContent = "0원";
        el.statMinimum.textContent = "–";
        return;
      }

      /* 판정 카드 */
      if (r.eligible) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "주휴수당 대상 — 1주 " + won(r.holidayPayWeekly);
        el.verdictSub.textContent = "1주 소정근로 " + hoursText(r.weeklyHours) + "시간을 개근해 주휴 " +
          hoursText(r.holidayHours) + "시간분이 발생합니다. 주휴수당은 개근한 주마다 따로 계산합니다.";
      } else if (r.reason === "under15") {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "주휴수당 미발생 — 1주 15시간 미만";
        el.verdictSub.textContent = "1주 소정근로시간이 " + hoursText(r.weeklyHours) +
          "시간이라 15시간에 미달합니다(4주 평균 기준). 15시간 이상이면 개근 시 주휴수당이 발생합니다.";
      } else {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "주휴수당 미발생 — 이번 주 개근 아님";
        el.verdictSub.textContent = "1주 소정근로일을 모두 출근(개근)해야 유급 주휴일이 생깁니다. 지각·조퇴·휴가는 결근으로 보지 않습니다.";
      }

      /* 대표 금액: 1주 주휴수당 */
      if (r.eligible) {
        el.hero.classList.add("accent");
        el.heroValue.textContent = CalcHub.formatWon(r.holidayPayWeekly);
        el.heroSub.textContent = "주휴 " + hoursText(r.holidayHours) + "시간 × 시급 " + won(r.hourlyWage) +
          " · 한 달(4.345주) 기준 " + won(r.holidayPayMonthly);
      } else {
        el.heroValue.textContent = "0";
        el.heroSub.textContent = (r.reason === "under15" ? "1주 소정근로시간 15시간 미만" : "1주 소정근로일 개근 아님") +
          " — 주휴수당 0원 (근무분 주급 " + won(r.workPayWeekly) + ")";
      }

      /* 통계 카드 */
      el.statHolidayHours.textContent = r.eligible ? hoursText(r.holidayHours) + "시간" + " / 주 " + hoursText(r.weeklyHours) + "시간 근무" : "0시간";
      el.statHolidayMonthly.textContent = won(r.holidayPayMonthly) + " (4.345주)";
      el.statWeeklyTotal.textContent = won(r.weeklyTotal) + (r.deduction !== "none" ? " · 세후 참고 " + won(r.netWeekly) : "");
      el.statMonthly.textContent = won(r.monthlyEstimate) + (r.deduction !== "none" ? " · 세후 참고 " + won(r.netMonthly) : "");
      el.statMonthly209.textContent = won(r.monthly209);
      if (r.meetsMinimum) {
        el.statMinimum.textContent = "충족 — 최저 " + won(r.minimumHourly) + " 이상";
      } else {
        el.statMinimum.textContent = "미달 — 시간당 " + won(r.hourlyShortfall) + " 부족";
      }

      /* 상세 내역 */
      appendRow("시급 (약정 통상임금)", won(r.hourlyWage) + " / 시간");
      appendRow("1주 근무일수 × 1일 소정근로시간", r.daysPerWeek + "일 × " + hoursText(r.hoursPerDay) + "시간 = " + hoursText(r.weeklyHours) + "시간", "em");
      appendRow("주휴 요건 — 1주 15시간 이상", r.meetsHours ? "충족 (" + hoursText(r.weeklyHours) + "시간)" : "미달 (" + hoursText(r.weeklyHours) + "시간, 15시간 미만)");
      appendRow("주휴 요건 — 1주 소정근로일 개근", r.perfectAttendance ? "개근" : "결근 있음");
      appendRow("주휴 인정 시간", r.eligible
        ? hoursText(r.holidayHours) + "시간 = 주 소정근로 " + hoursText(r.weeklyHours) + "시간 ÷ 40 × 8 (최대 8시간)"
        : "0시간");
      appendRow("근무분 주급 (소정근로 " + hoursText(r.weeklyHours) + "시간 × 시급)", won(r.workPayWeekly));
      appendRow("주휴수당 (1주)", won(r.holidayPayWeekly), "em");
      appendRow("주급 합계 (근무분 + 주휴수당)", won(r.weeklyTotal), "em");
      appendRow("월 환산 주수", "365일 ÷ 7일 ÷ 12개월 = " + (Math.round(r.weeksPerMonth * 1000) / 1000) + "주");
      appendRow("월 주휴수당 (1주 주휴수당 × 4.345주)", won(r.holidayPayMonthly));
      appendRow("월급 예상 (주급 합계 × 4.345주)", won(r.monthlyEstimate) + " (10원 단위 반올림)");
      appendRow("209시간 기준 월급 (시급 × 209시간)", won(r.monthly209) + " — 주 40시간·주휴 8시간 기준");
      appendRow(r.minimumYear + "년 최저임금", won(r.minimumHourly) + " / 시간 · 월 환산 " + won(r.minimumMonthly) + " (" + r.minimumMonthlyHours + "시간 기준)");
      if (r.meetsMinimum) {
        appendRow("최저임금 충족 여부", "충족 — 시급이 최저임금 " + won(r.minimumHourly) + " 이상", "em");
      } else {
        appendRow("최저임금 충족 여부", "미달 — 시간당 " + won(r.hourlyShortfall) + " 부족 · 209시간 기준 월 " + won(r.monthlyShortfall) + " 부족", "em");
      }

      if (r.deduction === "insurance" && r.insurance) {
        appendRow("참고 공제 — 4대보험 (근로자 부담)", "국민연금 " + won(r.insurance.pension) + " + 건강보험 " + won(r.insurance.health) +
          " + 장기요양 " + won(r.insurance.ltc) + " + 고용보험 " + won(r.insurance.employment) + " = " + won(r.insurance.insuranceTotal));
        appendRow("참고 공제 — 근로소득세 + 지방소득세", won(r.insurance.incomeTax) + " + " + won(r.insurance.localTax));
        appendRow("공제 합계 (참고 · 월)", won(r.insurance.totalDeduction) + " (월급의 " + (Math.round(r.insurance.deductionRatePct * 10) / 10) + "%)");
        appendRow("공제 후 예상 (참고)", "주급 " + won(r.netWeekly) + " · 월급 " + won(r.netMonthly), "em");
      } else if (r.deduction === "freelance") {
        appendRow("참고 공제 — 3.3% 원천징수 (소득세 3% + 지방소득세 0.3%)", "주급 " + won(r.weeklyTotal - r.netWeekly) + " · 월급 " + won(r.monthlyEstimate - r.netMonthly));
        appendRow("공제 후 예상 (참고)", "주급 " + won(r.netWeekly) + " · 월급 " + won(r.netMonthly), "em");
      }
    }

    /* 연도를 바꾸면, 시급이 그 해 최저임금 그대로일 때만 새 연도의 최저임금으로 바꿔 줍니다. */
    if (el.year) {
      el.year.addEventListener("change", function () {
        var cur = CalcHub.wonValue(el.hourlyWage);
        if (cur === 10320 || cur === 10700) {
          var next = Number(el.year.value) === 2026 ? 10320 : 10700;
          el.hourlyWage.value = next.toLocaleString("ko-KR");
        }
        render();
      });
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    if (el.resetBtn) {
      el.resetBtn.addEventListener("click", function () {
        form.reset();
        render();
      });
    }

    render();
  });
})();
