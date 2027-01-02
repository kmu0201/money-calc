/* 자동차 취득세·월 유지비 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("car-form");
    if (!form || !window.FC) return;

    var el = {
      type: byId("car-type"),
      price: byId("price"),
      stdValue: byId("std-value"),
      extraCost: byId("extra-cost"),
      age: byId("car-age"),
      cc: byId("cc"),
      ccField: byId("cc-field"),
      annualKm: byId("annual-km"),
      efficiency: byId("efficiency"),
      efficiencyLabel: byId("efficiency-label"),
      efficiencyUnit: byId("efficiency-unit"),
      fuelPrice: byId("fuel-price"),
      fuelPriceLabel: byId("fuel-price-label"),
      fuelPriceUnit: byId("fuel-price-unit"),
      insurance: byId("insurance"),
      maintenance: byId("maintenance"),
      badge: byId("type-badge"),
      hero: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statAcq: byId("stat-acq"),
      statInitial: byId("stat-initial"),
      statAnnual: byId("stat-annual"),
      statCarTax: byId("stat-cartax"),
      acqBody: byId("acq-body"),
      costBody: byId("cost-body"),
      exemptionNote: byId("exemption-note"),
      vanNote: byId("van-note")
    };

    function row(label, value, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + value + "</td></tr>";
    }

    var TYPE_NOTES = {
      sedan: "비영업용 승용차 세율 7%(지방세법 제12조 제1항 제2호 가목). 자동차 취득세에는 지방교육세·농어촌특별세가 붙지 않습니다.",
      compact: "경차 감면: 산출 취득세가 75만 원 이하이면 면제, 초과하면 75만 원 공제(2027-12-31까지, 지방세특례제한법 제67조 제1항). 취득일부터 1년 안에 영업용으로 쓰면 추징됩니다.",
      van: "비영업용 승합·화물차 세율 5%(지방세법 제12조 제1항 제2호 다목). 자동차세는 차종·적재량별 별도 세율이 적용되어 아래 금액은 승용차 세율 기준 참고값입니다.",
      ev: "전기차 감면: 2027년 취득분은 산출 취득세가 90만 원 이하이면 면제, 초과하면 90만 원 공제(2028~2029년 70만 원, 2029-12-31까지 연장 — 지방세특례제한법 제66조 제4항, 법률 제22178호).",
      hydrogen: "수소전기차 감면: 산출 취득세가 140만 원 이하이면 면제, 초과하면 140만 원 공제(2027-12-31까지, 지방세특례제한법 제66조 제5항).",
      hybrid: "하이브리드 취득세 감면은 2024-12-31 종료되었습니다. 일반 비영업용 승용차와 같은 7%가 적용됩니다."
    };

    function typeValue() {
      var v = el.type && el.type.value ? el.type.value : "sedan";
      return FC.CAR_TYPES[v] ? v : "sedan";
    }

    function render() {
      var type = typeValue();
      var flat = type === "ev" || type === "hydrogen";
      if (el.ccField) el.ccField.classList.toggle("hidden", flat);

      if (el.efficiencyLabel) {
        el.efficiencyLabel.textContent = type === "ev" ? "전비 (km/kWh)" : (type === "hydrogen" ? "연료 효율 (km/kg)" : "연비 (km/L)");
      }
      if (el.efficiencyUnit) {
        el.efficiencyUnit.textContent = type === "ev" ? "km/kWh" : (type === "hydrogen" ? "km/kg" : "km/L");
      }
      if (el.fuelPriceLabel) {
        el.fuelPriceLabel.textContent = type === "ev" ? "전기요금 (원/kWh)" : (type === "hydrogen" ? "수소 가격 (원/kg)" : "유가 (원/L)");
      }
      if (el.fuelPriceUnit) {
        el.fuelPriceUnit.textContent = type === "ev" ? "원/kWh" : (type === "hydrogen" ? "원/kg" : "원/L");
      }

      var input = {
        carType: type,
        price: CalcHub.wonValue(el.price),
        standardValue: CalcHub.wonValue(el.stdValue),
        extraCost: CalcHub.wonValue(el.extraCost),
        age: Number(el.age.value) || 1,
        cc: Number(el.cc.value) || 0,
        annualKm: Number(el.annualKm.value) || 0,
        efficiency: Number(el.efficiency.value) || 0,
        fuelPrice: Number(el.fuelPrice.value) || 0,
        insurance: CalcHub.wonValue(el.insurance),
        maintenance: CalcHub.wonValue(el.maintenance)
      };
      var r = FC.carCost(input);

      el.badge.textContent = r.typeName;
      el.hero.textContent = won(Math.round(r.monthlyTotal));
      el.heroSub.textContent = String(el.price.value || "").trim() === ""
        ? "차량 매입가를 입력하면 취득세와 월 유지비를 계산합니다."
        : "연간 " + won(Math.round(r.annualTotal)) + "원 · 초기 구매 총비용 " + won(Math.round(r.initialTotal)) + "원";
      el.statAcq.textContent = won(r.acquisitionTax);
      el.statInitial.textContent = won(Math.round(r.initialTotal));
      el.statAnnual.textContent = won(Math.round(r.annualTotal));
      el.statCarTax.textContent = won(r.annualCarTax);

      var exemptionText = r.exemptionLimit > 0
        ? won(r.exemption) + "원 (한도 " + won(r.exemptionLimit) + "원)"
        : "해당 없음";
      el.acqBody.innerHTML =
        row("차량 매입가", won(r.price) + "원") +
        row("시가표준액", r.standardValue > 0 ? won(r.standardValue) + "원" : "미입력") +
        row("취득세 과세표준", won(r.taxableBase) + "원") +
        row("적용 세율", (r.rate * 100).toFixed(0) + "%") +
        row("산출 취득세", won(r.grossTax) + "원") +
        row("감면액", exemptionText) +
        row("납부 취득세", won(r.acquisitionTax) + "원", "em") +
        row("공채·부대비용", won(r.extraCost) + "원") +
        row("초기 구매 총비용", won(Math.round(r.initialTotal)) + "원", "em");

      var taxDetail = r.flatTax
        ? "정액 " + won(r.baseAnnualTax) + "원 + 지방교육세 " + won(Math.round(r.educationTax)) + "원 (차령 경감 없음)"
        : "본세 " + won(Math.round(r.baseAnnualTax)) + "원 × " + (100 - r.discountRate * 100).toFixed(0) + "%(차령 경감 " + (r.discountRate * 100).toFixed(0) + "%) + 지방교육세 30%";
      el.costBody.innerHTML =
        row("연료비 (연간)", won(Math.round(r.fuelCost)) + "원 <span class=\"muted small\">· " + (r.annualKm ? won(r.annualKm) : 0) + "km ÷ " + r.efficiency + " × " + won(r.fuelPrice) + "원</span>") +
        row("자동차세 (연간)", won(r.annualCarTax) + "원 <span class=\"muted small\">· " + taxDetail + "</span>") +
        row("자동차보험료 (연간)", won(r.insurance) + "원") +
        row("정비·소모품비 (연간)", won(r.maintenance) + "원") +
        row("연간 유지비 합계", won(Math.round(r.annualTotal)) + "원", "em") +
        row("월 평균 유지비", won(Math.round(r.monthlyTotal)) + "원", "em");

      if (el.exemptionNote) el.exemptionNote.textContent = TYPE_NOTES[type];
      if (el.vanNote) el.vanNote.classList.toggle("hidden", !r.isVan);
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    /* '계산하기' 버튼 없이 입력하는 즉시 계산합니다. Enter로 인한 새로고침만 막습니다. */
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
