/* 급여명세서 역검증기 페이지 스크립트 (2027·2026 4대보험·소득세 예상 vs 실제)
 *  - 계산 로직은 assets/calc-core.js 의 FC.payslipCheck (순수 함수)에 있습니다.
 *  - 사용자 입력·결과는 textContent로만 표시합니다 (innerHTML에 값을 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)) + "원"; }
  function signedWon(n) {
    var v = Math.round(Number(n) || 0);
    if (v > 0) return "+" + CalcHub.formatWon(v) + "원";
    if (v < 0) return "-" + CalcHub.formatWon(-v) + "원";
    return "0원";
  }
  function numInput(node, fallback) {
    if (!node) return fallback;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9.\-]/g, "");
    if (raw === "") return fallback;
    var v = Number(raw);
    return isFinite(v) && v >= 0 ? v : fallback;
  }
  function optWon(node) {
    if (!node) return null;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9]/g, "");
    if (!raw) return null;
    return Number(raw);
  }
  function selVal(node, fallback) {
    if (!node) return fallback;
    var v = String(node.value == null ? "" : node.value);
    return v === "" ? fallback : v;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("payslip-form");
    if (!form || !window.FC || !FC.payslipCheck) return;

    var el = {
      form: form,
      monthlyField: byId("monthly-field"),
      monthlyGross: byId("monthly-gross"),
      hourlyWage: byId("hourly-wage"),
      monthlyHours: byId("monthly-hours"),
      nontaxable: byId("nontaxable"),
      dependents: byId("dependents"),
      children: byId("children"),
      withholdingRate: byId("withholding-rate"),
      overtimeHours: byId("overtime-hours"),
      nightHours: byId("night-hours"),
      actualPension: byId("actual-pension"),
      actualHealth: byId("actual-health"),
      actualLtc: byId("actual-ltc"),
      actualEmployment: byId("actual-employment"),
      actualIncomeTax: byId("actual-income-tax"),
      actualLocalTax: byId("actual-local-tax"),
      actualHoliday: byId("actual-holiday"),
      actualOvertime: byId("actual-overtime"),
      actualNight: byId("actual-night"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statInsurance: byId("stat-insurance"),
      statTax: byId("stat-tax"),
      statDeduction: byId("stat-deduction"),
      statCount: byId("stat-count"),
      compareBody: byId("compare-body"),
      resultNote: byId("result-note"),
      tips: byId("tips")
    };

    function radioVal(name, fallback) {
      var r = form.querySelector('input[name="' + name + '"]:checked');
      if (r && r.value) return r.value;
      return fallback;
    }

    function readInput() {
      return {
        year: radioVal("year", "2027") === "2026" ? 2026 : 2027,
        payMode: radioVal("payMode", "monthly") === "hourly" ? "hourly" : "monthly",
        monthlyGross: CalcHub.wonValue(el.monthlyGross),
        hourlyWage: CalcHub.wonValue(el.hourlyWage),
        monthlyHours: numInput(el.monthlyHours, 209),
        nontaxableMonthly: CalcHub.wonValue(el.nontaxable),
        dependents: Math.round(numInput(el.dependents, 1)),
        children: Math.round(numInput(el.children, 0)),
        withholdingRate: Number(selVal(el.withholdingRate, "100")),
        overtimeHours: numInput(el.overtimeHours, 0),
        nightHours: numInput(el.nightHours, 0),
        actual: {
          pension: optWon(el.actualPension),
          health: optWon(el.actualHealth),
          ltc: optWon(el.actualLtc),
          employment: optWon(el.actualEmployment),
          incomeTax: optWon(el.actualIncomeTax),
          localTax: optWon(el.actualLocalTax),
          holidayPay: optWon(el.actualHoliday),
          overtimePay: optWon(el.actualOvertime),
          nightPay: optWon(el.actualNight)
        }
      };
    }

    function cell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }

    function appendTip(text) {
      var p = document.createElement("p");
      p.className = "note";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function appendRow(row) {
      var tr = document.createElement("tr");
      tr.appendChild(cell(row.label, ""));
      tr.appendChild(cell(won(row.expected), ""));
      tr.appendChild(cell(row.actual == null ? "—" : won(row.actual), row.actual == null ? "ps-none" : ""));
      tr.appendChild(cell(row.diff == null ? "—" : signedWon(row.diff), ""));
      var statusText, cls;
      if (row.status === "match") { statusText = "✅ 일치"; cls = "ps-match"; }
      else if (row.status === "warn") { statusText = "⚠️ 확인 필요 (" + signedWon(row.diff) + ")"; cls = "ps-warn"; }
      else { statusText = row.note ? "미입력 · " + row.note : "미입력"; cls = "ps-none"; }
      tr.appendChild(cell(statusText, cls));
      el.compareBody.appendChild(tr);
    }

    function render() {
      var input = readInput();
      var r = FC.payslipCheck(input);

      if (el.monthlyField) el.monthlyField.classList.toggle("hidden", r.payMode === "hourly");
      el.sectionBadge.textContent = r.yearLabel + " 요율 · " + (r.payMode === "hourly" ? "시급 × 근로시간 기준" : "월 급여 기준");

      el.verdictCard.classList.remove("is-good", "is-bad");
      if (r.summary.level === "good") el.verdictCard.classList.add("is-good");
      else if (r.summary.level === "warn") el.verdictCard.classList.add("is-bad");
      el.verdictTitle.textContent = r.summary.headline;
      el.verdictSub.textContent = r.summary.text;

      el.heroValue.textContent = CalcHub.formatWon(r.expected.netPay);
      el.heroSub.textContent = "세전 " + won(r.expected.gross) + " · 예상 공제 " + won(r.expected.totalDeduction) +
        " · 통상시급 " + won(r.hourlyWage) + " (" + r.monthlyHours + "시간 기준)";

      el.statInsurance.textContent = CalcHub.formatWon(r.expected.insuranceTotal);
      el.statTax.textContent = CalcHub.formatWon(r.expected.incomeTax + r.expected.localTax);
      el.statDeduction.textContent = CalcHub.formatWon(r.expected.totalDeduction);
      el.statCount.textContent = r.counts.match + "·" + r.counts.warn + "·" + r.counts.none;

      clear(el.compareBody);
      clear(el.tips);
      for (var i = 0; i < r.rows.length; i++) appendRow(r.rows[i]);

      el.resultNote.textContent = "예상액: " + r.yearLabel + " 국민연금 " + won(r.expected.pension) + " · 건강보험 " + won(r.expected.health) +
        " · 장기요양 " + won(r.expected.ltc) + " · 고용보험 " + won(r.expected.employment) +
        " · 소득세 " + won(r.expected.incomeTax) + " · 지방소득세 " + won(r.expected.localTax) + ".";

      appendTip("4대보험은 10원 미만 절사·하한을 반영했습니다. 소득세·지방소득세는 연간 근로소득세를 12개월로 나눈 근사치라 간이세액표·원천징수 비율(80/100/120%)에 따라 ±10% 안팎 차이가 날 수 있습니다.");
      if (r.belowMinimum) {
        appendTip("통상시급 " + won(r.hourlyWage) + "은 " + r.yearLabel + " 최저임금 " + won(r.minimumWage) + "보다 낮습니다. 최저임금 미달 여부를 확인해 보세요.");
      }
      if (r.counts.none > 0) {
        appendTip("미입력 항목은 대조하지 않았습니다. 연장·야간수당을 대조하려면 해당 근로시간도 함께 입력하세요.");
      }
      if (r.summary.level === "warn") {
        appendTip("차액은 명세서 − 예상액 기준입니다. (+)는 더 많이 뗀 것, (−)는 덜 뗀 것입니다. 법적 단정이 아니므로 급여 담당자에게 확인하세요.");
      }
    }

    function setWon(node, v) {
      if (!node) return;
      node.value = v == null ? "" : (v === "" ? "" : CalcHub.formatWon(v));
    }
    function setRadio(name, value) {
      var list = form.querySelectorAll('input[name="' + name + '"]');
      for (var i = 0; i < list.length; i++) list[i].checked = list[i].value === value;
    }
    function applyPreset(name) {
      if (name === "normal" || name === "over") {
        setRadio("year", "2027");
        setRadio("payMode", "monthly");
        setWon(el.monthlyGross, 3500000);
        setWon(el.hourlyWage, "");
        if (el.monthlyHours) el.monthlyHours.value = "209";
        setWon(el.nontaxable, 200000);
        if (el.dependents) el.dependents.value = "1";
        if (el.children) el.children.value = "0";
        if (el.withholdingRate) el.withholdingRate.value = "100";
        if (el.overtimeHours) el.overtimeHours.value = "0";
        if (el.nightHours) el.nightHours.value = "0";
        setWon(el.actualPension, name === "over" ? 210000 : 165000);
        setWon(el.actualHealth, 118630);
        setWon(el.actualLtc, 16489);
        setWon(el.actualEmployment, 33000);
        setWon(el.actualIncomeTax, 119770);
        setWon(el.actualLocalTax, 11970);
        setWon(el.actualHoliday, 133971);
        setWon(el.actualOvertime, "");
        setWon(el.actualNight, "");
      } else if (name === "hourly") {
        setRadio("year", "2027");
        setRadio("payMode", "hourly");
        setWon(el.hourlyWage, 10700);
        if (el.monthlyHours) el.monthlyHours.value = "209";
        setWon(el.nontaxable, 200000);
        if (el.dependents) el.dependents.value = "1";
        if (el.children) el.children.value = "0";
        if (el.withholdingRate) el.withholdingRate.value = "100";
        if (el.overtimeHours) el.overtimeHours.value = "10";
        if (el.nightHours) el.nightHours.value = "4";
        setWon(el.actualPension, 115150);
        setWon(el.actualHealth, 82820);
        setWon(el.actualLtc, 11511);
        setWon(el.actualEmployment, 23030);
        setWon(el.actualIncomeTax, 20360);
        setWon(el.actualLocalTax, 2030);
        setWon(el.actualHoliday, 85600);
        setWon(el.actualOvertime, 160500);
        setWon(el.actualNight, 21400);
      }
      render();
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    var chips = document.querySelectorAll(".ps-chip");
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () { applyPreset(chip.getAttribute("data-ps-preset")); });
    });

    render();
  });
})();
