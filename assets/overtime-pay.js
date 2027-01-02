/* 연장·야간·휴일근로수당 계산기 페이지 스크립트 (근로기준법 제56조, 기준일 2027-01-01)
 *  - 계산 로직은 assets/calc-core.js 의 FC.overtimePay (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)) + "원"; }
  function hoursText(v) { return (Math.round(Number(v) * 100) / 100) + "시간"; }
  function multText(v) { return (Math.round(Number(v) * 100) / 100) + "배"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("overtime-form");
    if (!form || !window.FC || !FC.overtimePay) return;

    var el = {
      wageMode: byId("wage-mode"),
      fiveMore: byId("five-more"),
      hourlyWage: byId("hourly-wage"),
      monthlyWage: byId("monthly-wage"),
      overtimeHours: byId("overtime-hours"),
      nightHours: byId("night-hours"),
      holiday8: byId("holiday-8"),
      holidayOver: byId("holiday-over"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statHourly: byId("stat-hourly"),
      statPremium: byId("stat-premium"),
      statBase: byId("stat-base"),
      statTotalHours: byId("stat-total-hours"),
      detailBody: byId("detail-body"),
      fiveNote: byId("five-note"),
      tips: byId("tips")
    };

    function numValue(node) {
      var v = Number(node ? node.value : 0);
      return isFinite(v) && v > 0 ? v : 0;
    }

    function makeCell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }

    function appendRow(label, hours, mult, amount, cls) {
      var tr = document.createElement("tr");
      tr.appendChild(makeCell(label, ""));
      tr.appendChild(makeCell(hours, ""));
      tr.appendChild(makeCell(mult, ""));
      tr.appendChild(makeCell(amount, cls || ""));
      el.detailBody.appendChild(tr);
    }

    function clearNode(node) {
      while (node && node.firstChild) node.removeChild(node.firstChild);
    }

    function appendTip(text) {
      var p = document.createElement("p");
      p.className = "note";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function readInput() {
      var mode = el.wageMode && el.wageMode.value === "monthly" ? "monthly" : "hourly";
      return {
        wageMode: mode,
        hourlyWage: CalcHub.wonValue(el.hourlyWage),
        monthlyWage: CalcHub.wonValue(el.monthlyWage),
        fiveOrMore: !(el.fiveMore && el.fiveMore.value === "no"),
        overtimeHours: numValue(el.overtimeHours),
        nightHours: numValue(el.nightHours),
        holidayHours8: numValue(el.holiday8),
        holidayHoursOver: numValue(el.holidayOver)
      };
    }

    function render() {
      var r = FC.overtimePay(readInput());

      el.detailBody.innerHTML = "";
      clearNode(el.tips);

      el.statHourly.textContent = CalcHub.formatWon(r.hourlyDisplay);
      el.statPremium.textContent = CalcHub.formatWon(r.premiumPay);
      el.statBase.textContent = CalcHub.formatWon(r.basePay);
      el.statTotalHours.textContent = hoursText(r.totalHours);

      el.sectionBadge.textContent = r.fiveOrMore ? "5인 이상 · 가산수당 적용" : "5인 미만 · 가산수당 미적용";

      appendRow("연장근로", hoursText(r.overtimeHours), multText(r.rates.overtime), won(r.amounts.overtime), "em");
      appendRow("야간근로 가산", hoursText(r.nightHours), r.fiveOrMore ? "가산 " + multText(r.rates.night) : "가산 없음", won(r.amounts.night));
      appendRow("휴일근로 (8시간 이내)", hoursText(r.holidayHours8), multText(r.rates.holiday8), won(r.amounts.holiday8), "em");
      appendRow("휴일근로 (8시간 초과)", hoursText(r.holidayHoursOver), multText(r.rates.holidayOver), won(r.amounts.holidayOver), "em");
      appendRow("합계", hoursText(r.totalHours), "–", won(r.totalPay), "em");

      if (!r.fiveOrMore) {
        el.verdictCard.classList.remove("is-good");
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "5인 미만 사업장 — 가산수당 없음";
        el.verdictSub.textContent = "근로한 시간 × 통상시급(1배)만 계산합니다. 합계 " + won(r.totalPay) +
          " (가산수당 0원)";
        el.heroValue.textContent = CalcHub.formatWon(r.totalPay);
        el.heroSub.textContent = "가산 대상 " + hoursText(r.totalHours) + " × 통상시급 " + won(r.hourlyDisplay) + " × 1.0배 (5인 미만)";
        el.hero.classList.remove("accent");
        el.hero.classList.add("is-loss");
        el.fiveNote.textContent = "상시 5인 미만 사업장에는 근로기준법 제56조의 연장·야간·휴일 가산수당 의무가 없습니다. 다만 근로한 시간에 대한 기본 임금(1배)은 지급해야 하며, 최저임금·주휴수당·연차 유급휴가는 적용됩니다.";
      } else if (r.totalHours <= 0 || r.hourlyWage <= 0) {
        el.verdictCard.classList.remove("is-good", "is-bad");
        el.verdictTitle.textContent = r.hourlyWage <= 0 ? "시급·월급을 입력해 주세요" : "가산 대상 근로시간을 입력해 주세요";
        el.verdictSub.textContent = "연장·야간·휴일근로 시간을 넣으면 항목별 가산수당과 총액을 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = r.hourlyWage <= 0
          ? "시급이나 월급을 입력하면 가산수당을 계산합니다."
          : "통상시급 " + won(r.hourlyDisplay) + " 기준";
        el.hero.classList.remove("is-loss");
        el.hero.classList.add("accent");
        el.fiveNote.textContent = "상시 5인 이상 사업장은 근로기준법 제56조에 따라 연장 1.5배, 야간 0.5배 가산, 휴일 8시간 이내 1.5배·초과 2배를 적용합니다.";
      } else {
        el.verdictCard.classList.remove("is-bad");
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "총 지급액 " + won(r.totalPay);
        el.verdictSub.textContent = "기본 임금 상당 " + won(r.basePay) + " + 가산수당 " + won(r.premiumPay) +
          " · 통상시급 " + won(r.hourlyDisplay) + (r.wageMode === "monthly" ? " (월 " + won(r.monthlyWage) + " ÷ 209시간)" : "");
        el.heroValue.textContent = CalcHub.formatWon(r.totalPay);
        el.heroSub.textContent = "기본 임금 " + won(r.basePay) + " + 가산수당 " + won(r.premiumPay) + " · 가산 대상 " + hoursText(r.totalHours);
        el.hero.classList.remove("is-loss");
        el.hero.classList.add("accent");
        el.fiveNote.textContent = "상시 5인 이상 사업장은 근로기준법 제56조에 따라 연장 1.5배, 야간 0.5배 가산, 휴일 8시간 이내 1.5배·초과 2배를 적용합니다. 야간 시간은 가산 0.5배만 더하며, 기본 임금은 연장·휴일 항목에 포함됩니다.";

        if (r.nightHours > 0 && (r.overtimeHours > 0 || r.holidayHours8 > 0 || r.holidayHoursOver > 0)) {
          appendTip("야간근로가 연장·휴일근로와 겹치면 가산이 중첩됩니다. 위 내역은 야간 시간에 0.5배 가산을 더한 금액입니다.");
        }
        if (r.holidayHoursOver > 0) {
          appendTip("휴일근로 8시간 초과분 " + hoursText(r.holidayHoursOver) + "에는 2배가 적용됩니다. 8시간 이내와 초과분을 나눠 입력했는지 확인하세요.");
        }
        appendTip("2027년 설날은 2월 7일(일)이고 연휴는 2월 6일(토)~2월 8일(월), 대체공휴일은 2월 9일(화)입니다. 위 예시 칩으로 바로 계산해 볼 수 있습니다.");
      }

      if (r.wageMode === "monthly") {
        appendRow("적용 통상시급", "–", "월 " + CalcHub.formatWon(r.monthlyWage) + " ÷ 209", won(r.hourlyDisplay) + " / 시간", "");
      }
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

    var chips = document.querySelectorAll(".ot-chip");
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var setVal = function (node, v) {
          if (node) node.value = String(v);
        };
        if (el.wageMode) el.wageMode.value = "hourly";
        setVal(el.hourlyWage, CalcHub.formatWon(Number(chip.getAttribute("data-ot-hourly")) || 0));
        setVal(el.monthlyWage, CalcHub.formatWon(Number(chip.getAttribute("data-ot-monthly")) || 0));
        setVal(el.overtimeHours, Number(chip.getAttribute("data-ot-ot")) || 0);
        setVal(el.nightHours, Number(chip.getAttribute("data-ot-night")) || 0);
        setVal(el.holiday8, Number(chip.getAttribute("data-ot-h8")) || 0);
        setVal(el.holidayOver, Number(chip.getAttribute("data-ot-hover")) || 0);
        if (el.fiveMore) el.fiveMore.value = "yes";
        render();
      });
    });

    render();
  });
})();
