/* 연차 일수 · 연차수당 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.annualLeave (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }

  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function todayLocal() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("al-form");
    if (!form || !window.FC || !FC.annualLeave) return;

    var el = {
      hireDate: byId("hire-date"),
      refDate: byId("ref-date"),
      wageType: byId("wage-type"),
      monthlyFields: byId("monthly-fields"),
      hourlyFields: byId("hourly-fields"),
      monthlyWage: byId("monthly-wage"),
      hourlyWage: byId("hourly-wage"),
      dailyHours: byId("daily-hours"),
      unusedDays: byId("unused-days"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statService: byId("stat-service"),
      statAccrued: byId("stat-accrued"),
      statDailyWage: byId("stat-daily-wage"),
      statHourlyWage: byId("stat-hourly-wage"),
      statUnused: byId("stat-unused"),
      statAllowance: byId("stat-allowance"),
      detailBody: byId("detail-body")
    };

    /* 기준일 기본값: 오늘 날짜 */
    if (el.refDate && !el.refDate.value) el.refDate.value = todayLocal();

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
      var wageType = el.wageType && el.wageType.value === "hourly" ? "hourly" : "monthly";
      var unusedRaw = el.unusedDays ? String(el.unusedDays.value).trim() : "";
      return {
        hireDate: el.hireDate ? el.hireDate.value : "",
        refDate: el.refDate ? el.refDate.value : "",
        wageType: wageType,
        monthlyWage: CalcHub.wonValue(el.monthlyWage),
        hourlyWage: CalcHub.wonValue(el.hourlyWage),
        dailyHours: Number(el.dailyHours ? el.dailyHours.value : 8),
        unusedDays: unusedRaw === "" ? null : Number(unusedRaw)
      };
    }

    function serviceText(r) {
      var parts = [];
      if (r.serviceYears > 0) parts.push(r.serviceYears + "년");
      if (r.serviceMonths > 0) parts.push(r.serviceMonths + "개월");
      parts.push(r.serviceDaysRest + "일");
      return parts.join(" ") + " (" + r.serviceDays + "일)";
    }

    function render() {
      var input = readInput();
      if (el.monthlyFields) el.monthlyFields.hidden = input.wageType !== "monthly";
      if (el.hourlyFields) el.hourlyFields.hidden = input.wageType !== "hourly";

      var r = FC.annualLeave(input);
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (!r.ok) {
        el.verdictTitle.textContent = r.error === "before_hire" ? "기준일이 입사일보다 앞에 있어요" : "입사일과 기준일을 넣어 주세요";
        el.verdictSub.textContent = r.error === "before_hire"
          ? "기준일을 입사일 이후 날짜로 바꿔 주세요."
          : "입사일과 기준일(기본 오늘)을 넣으면 재직 기간과 발생 연차, 예상 연차수당을 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "입사일을 입력해 주세요.";
        el.statService.textContent = "–";
        el.statAccrued.textContent = "–";
        el.statDailyWage.textContent = "–";
        el.statHourlyWage.textContent = "–";
        el.statUnused.textContent = "–";
        el.statAllowance.textContent = "–";
        return;
      }

      var unpaid = r.unusedDays;
      if (r.underOneYear) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "1년 미만 — 매월 개근 시 1일씩 " + r.accruedDays + "일 발생";
        el.verdictSub.textContent = "입사 후 " + r.totalServiceMonths + "개월이 지나 " + r.accruedDays +
          "일이 발생했습니다(최초 1년 동안 최대 11일, 근로기준법 제60조 제2항). 1년이 되면 15일이 새로 생깁니다.";
      } else if (r.extraDays > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "발생 연차 " + r.accruedDays + "일 — 15일 + 가산 " + r.extraDays + "일";
        el.verdictSub.textContent = "계속 근로 " + r.serviceYears + "년차입니다. 최초 1년을 초과하는 계속 근로연수 매 2년마다 1일이 가산됩니다" +
          (r.capped ? " (최대 25일 한도)." : " (근로기준법 제60조 제4항).");
      } else {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "발생 연차 " + r.accruedDays + "일";
        el.verdictSub.textContent = "1년간 80% 이상 출근한 근로자에게 15일이 발생합니다(근로기준법 제60조 제1항). 3년 이상 근무하면 매 2년마다 1일씩 가산됩니다.";
      }

      if (r.allowance > 0) {
        el.hero.classList.add("accent");
      } else {
        el.hero.classList.remove("accent");
      }
      el.heroValue.textContent = CalcHub.formatWon(r.allowance);
      el.heroSub.textContent = (r.unusedProvided ? "미사용 " + unpaid + "일" : "발생 " + r.accruedDays + "일 전액 미사용 가정") +
        " × 1일 통상임금 " + won(r.dailyWage) + (r.warning === "over_accrued" ? " · 입력한 미사용 일수가 발생 연차보다 많습니다" : "");

      el.statService.textContent = serviceText(r);
      el.statAccrued.textContent = r.accruedDays + "일" + (r.extraDays > 0 ? " (가산 " + r.extraDays + "일)" : "");
      el.statDailyWage.textContent = won(r.dailyWage);
      el.statHourlyWage.textContent = r.wageType === "monthly"
        ? won(Math.round(r.hourlyWage)) + " (월급 ÷ 209)"
        : won(Math.round(r.hourlyWage));
      el.statUnused.textContent = unpaid + "일";
      el.statAllowance.textContent = won(r.allowance);

      appendRow("입사일", r.hireDate);
      appendRow("기준일", r.refDate);
      appendRow("재직 기간", serviceText(r), "em");
      appendRow("발생 연차 일수 (입사일 기준)", r.accruedDays + "일", "em");
      if (r.underOneYear) {
        appendRow("산정 근거 (1년 미만)", "1개월 개근 시 1일 × " + r.totalServiceMonths + "개월 = " + r.accruedDays + "일 (최대 11일, 근로기준법 제60조 제2항)");
      } else {
        appendRow("산정 근거 (1년 이상)", "기본 15일 + 가산 " + r.extraDays + "일 = " + r.accruedDays + "일" +
          (r.extraDays > 0 ? " — 최초 1년 초과 " + (r.serviceYears - 1) + "년 ÷ 2년마다 1일" : "") +
          (r.capped ? " (최대 25일 한도)" : ""));
      }
      if (r.wageType === "monthly") {
        appendRow("월 통상임금", won(r.monthlyWage));
        appendRow("통상시급 (월 통상임금 ÷ 209시간)", won(Math.round(r.hourlyWage)) + " (소수점 이하 유지: " + (Math.round(r.hourlyWage * 100) / 100) + "원)");
        appendRow("1일 통상임금 (통상시급 × 8시간)", won(r.dailyWage), "em");
      } else {
        appendRow("시급 (통상임금)", won(r.hourlyWage) + " / 시간");
        appendRow("1일 소정근로시간", r.dailyHours + "시간");
        appendRow("1일 통상임금 (시급 × " + r.dailyHours + "시간)", won(r.dailyWage), "em");
      }
      appendRow("미사용 연차 일수", r.unusedProvided
        ? unpaid + "일"
        : "입력 안 함 → 발생 연차 전액(" + r.accruedDays + "일) 미사용으로 계산");
      appendRow("예상 연차수당 (미사용 일수 × 1일 통상임금)", won(r.allowance), "em");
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
        if (el.refDate && !el.refDate.value) el.refDate.value = todayLocal();
        render();
      });
    }

    render();
  });
})();
