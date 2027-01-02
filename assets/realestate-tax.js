/* 부동산 취득세 · 중개보수(복비) 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }
  function pct(n) {
    var v = Number(n) || 0;
    var s = v.toFixed(2);
    return s.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("re-form");
    if (!form || !window.FC) return;

    var el = {
      saleFields: byId("sale-fields"),
      rentFields: byId("rent-fields"),
      houseFields: byId("house-fields"),
      monthlyField: byId("monthly-rent-field"),
      firstHomeLimitField: byId("first-home-limit-field"),
      property: byId("property"),
      salePrice: byId("sale-price"),
      households: byId("households"),
      regulated: byId("regulated"),
      areaOver: byId("area-over"),
      firstHome: byId("first-home"),
      firstHomeLimit: byId("first-home-limit"),
      rentProperty: byId("rent-property"),
      deposit: byId("deposit"),
      monthlyRent: byId("monthly-rent"),
      vatType: byId("vat-type"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statTotalK: byId("stat-total-k"),
      statTotal: byId("stat-total"),
      statTaxK: byId("stat-tax-k"),
      statTax: byId("stat-tax"),
      statBrokerK: byId("stat-broker-k"),
      statBroker: byId("stat-broker"),
      statRateK: byId("stat-rate-k"),
      statRate: byId("stat-rate"),
      statSubK: byId("stat-sub-k"),
      statSub: byId("stat-sub"),
      detailBody: byId("detail-body")
    };

    var PROPERTY_LABEL = { house: "주택", officetel: "오피스텔", commercial: "상가·업무용" };

    function mode() {
      var checked = form.querySelector('input[name="mode"]:checked');
      var v = checked ? checked.value : "sale";
      return (v === "jeonse" || v === "monthly") ? v : "sale";
    }

    function propValue(selectEl) {
      var v = selectEl ? selectEl.value : "house";
      return (v === "officetel" || v === "commercial") ? v : "house";
    }

    function readInput() {
      var m = mode();
      var isSale = m === "sale";
      var vatVal = el.vatType ? el.vatType.value : "general";
      if (!FC.RATES.realestate.vat[vatVal] && vatVal !== "general") vatVal = "general";
      var householdsVal = Number(el.households ? el.households.value : 1);
      if (!(householdsVal >= 1 && householdsVal <= 4)) householdsVal = 1;
      var fhLimit = el.firstHomeLimit ? el.firstHomeLimit.value : "200";
      if (fhLimit !== "300") fhLimit = "200";
      return {
        mode: m,
        property: isSale ? propValue(el.property) : propValue(el.rentProperty),
        price: CalcHub.wonValue(el.salePrice),
        households: householdsVal,
        regulated: el.regulated ? el.regulated.value === "yes" : false,
        areaOver85: !!(el.areaOver && el.areaOver.checked),
        firstHome: !!(el.firstHome && el.firstHome.checked),
        firstHomeLimit: fhLimit,
        deposit: CalcHub.wonValue(el.deposit),
        monthlyRent: CalcHub.wonValue(el.monthlyRent),
        vatType: vatVal
      };
    }

    function makeCell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }

    function appendRow(tbody, label, value, cls) {
      var tr = document.createElement("tr");
      tr.appendChild(makeCell(label, ""));
      tr.appendChild(makeCell(value, cls || ""));
      tbody.appendChild(tr);
    }

    function syncVisibility(input) {
      var m = input.mode;
      if (el.saleFields) el.saleFields.hidden = m !== "sale";
      if (el.rentFields) el.rentFields.hidden = m === "sale";
      if (el.monthlyField) el.monthlyField.hidden = m !== "monthly";
      if (el.houseFields) el.houseFields.hidden = !(m === "sale" && input.property === "house");
      if (el.firstHomeLimitField) el.firstHomeLimitField.hidden = !(m === "sale" && input.firstHome && input.property === "house");
      if (el.firstHome) el.firstHome.disabled = !(m === "sale" && input.property === "house");
      if (el.households) el.households.disabled = !(m === "sale" && input.property === "house");
      if (el.regulated) el.regulated.disabled = !(m === "sale" && input.property === "house");
    }

    function zeroResult() {
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");
      el.heroValue.textContent = "0";
      el.heroSub.textContent = "";
      el.statTotal.textContent = "0원";
      el.statTax.textContent = "0원";
      el.statBroker.textContent = "0원";
      el.statRate.textContent = "0%";
      el.statSub.textContent = "0원";
    }

    function render() {
      var input = readInput();
      syncVisibility(input);
      var r = FC.realestate(input);

      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.mode === "sale") {
        if (r.price <= 0) {
          zeroResult();
          el.verdictTitle.textContent = "매매가를 입력해 주세요";
          el.verdictSub.textContent = "매매가와 물건 구분을 넣으면 취득세와 중개보수 상한을 함께 계산합니다.";
          el.heroLabel.textContent = "총 부대비용 (취득세 등 + 중개보수)";
          el.heroSub.textContent = "매매가를 입력해 주세요.";
          return;
        }
        el.heroLabel.textContent = "총 부대비용 (취득세 등 + 중개보수)";
        el.heroValue.textContent = won(r.totalCost);
        el.heroSub.textContent = "취득세 등 " + won(r.acquisitionTotal) + "원 + 중개보수(VAT 포함) " + won(r.brokerageTotal) + "원";
        el.hero.classList.add("accent");

        var catLabel = r.category === "standard" ? "표준세율 1~3%"
          : (r.category === "heavy8" ? "다주택 중과 8%" : (r.category === "heavy12" ? "다주택 중과 12%" : "주택 외 4%"));

        if (r.property === "house") {
          el.verdictCard.classList.add("is-good");
          el.verdictTitle.textContent = "취득세율 " + pct(r.ratePct) + "% · 중개보수 상한 " + pct(r.brokerageRatePct) + "%";
          el.verdictSub.textContent = (r.basis ? r.basis + ". " : "") +
            "취득세 등 " + won(r.acquisitionTotal) + "원, 중개보수 상한(VAT 포함) " + won(r.brokerageTotal) +
            "원으로 총 부대비용은 " + won(r.totalCost) + "원입니다.";
        } else {
          el.verdictTitle.textContent = "취득세율 4% (주택 외) · 중개보수 " + pct(r.brokerageRatePct) + "%";
          el.verdictSub.textContent = "오피스텔·상가는 공부상 업무시설이면 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%입니다. " +
            "취득세 등 " + won(r.acquisitionTotal) + "원, 중개보수 상한(VAT 포함) " + won(r.brokerageTotal) + "원입니다.";
        }

        el.statTotalK.textContent = "총 부대비용";
        el.statTotal.textContent = won(r.totalCost) + "원";
        el.statTaxK.textContent = "취득세 등 합계";
        el.statTax.textContent = won(r.acquisitionTotal) + "원";
        el.statBrokerK.textContent = "중개보수 (VAT 포함)";
        el.statBroker.textContent = won(r.brokerageTotal) + "원";
        el.statRateK.textContent = "적용 취득세율";
        el.statRate.textContent = pct(r.ratePct) + "%";
        el.statSubK.textContent = r.firstHomeApplied ? "생애최초 감면" : "부가가치세";
        el.statSub.textContent = r.firstHomeApplied ? "−" + won(r.deduction) + "원" : won(r.vatAmount) + "원";

        appendRow(el.detailBody, "매매가", won(r.price) + "원");
        appendRow(el.detailBody, "물건 구분", PROPERTY_LABEL[r.property]);
        if (r.property === "house") {
          appendRow(el.detailBody, "취득 후 세대 주택 수", r.households + "주택" + (r.regulated ? " · 조정대상지역" : " · 비조정대상지역"));
          appendRow(el.detailBody, "적용 취득세율", pct(r.ratePct) + "% (" + catLabel + ")", "em");
        } else {
          appendRow(el.detailBody, "적용 취득세율", "4% (주택 외 부동산)", "em");
        }
        appendRow(el.detailBody, "취득세 산출액", won(r.acquisitionGross) + "원");
        if (r.property === "house" && r.firstHomeApplied) {
          appendRow(el.detailBody, "생애최초 취득세 감면 (한도 " + won(r.firstHomeLimit) + "원)", "−" + won(r.deduction) + "원", "em");
        } else if (r.property === "house" && input.firstHome && !r.firstHomeApplied) {
          appendRow(el.detailBody, "생애최초 감면", "적용 안 됨 (1주택·12억 원 이하 등 요건 확인)");
        }
        appendRow(el.detailBody, "납부 취득세", won(r.acquisitionTax) + "원");
        appendRow(el.detailBody, "지방교육세", won(r.localEducationTax) + "원");
        appendRow(el.detailBody, "농어촌특별세" + (r.areaOver85 ? " (전용 85㎡ 초과)" : " (전용 85㎡ 이하)"),
          r.ruralTax > 0 ? won(r.ruralTax) + "원" : "0원" + (r.property === "house" && !r.areaOver85 ? " (비과세)" : ""));
        appendRow(el.detailBody, "취득세 등 합계", won(r.acquisitionTotal) + "원", "em");
        appendRow(el.detailBody, "중개보수 상한요율", pct(r.brokerageRatePct) + "%" + (r.property === "house" ? " (법정 상한)" : " (상한 이내 협의)"));
        if (r.brokerageCap > 0) {
          appendRow(el.detailBody, "중개보수 한도액", won(r.brokerageCap) + "원" + (r.brokerageCapApplied ? " (한도 적용)" : ""));
        }
        appendRow(el.detailBody, "중개보수 상한 (부가세 별도)", won(r.brokerage) + "원");
        appendRow(el.detailBody, "부가가치세 (" + pct(r.vatRate * 100) + "%)", won(r.vatAmount) + "원");
        appendRow(el.detailBody, "중개보수 최대 (VAT 포함)", won(r.brokerageTotal) + "원", "em");
        appendRow(el.detailBody, "총 부대비용 (취득세 등 + 중개보수)", won(r.totalCost) + "원", "em");
        return;
      }

      /* 전세 · 월세 */
      if (r.convertedDeposit <= 0) {
        zeroResult();
        el.verdictTitle.textContent = "보증금을 입력해 주세요";
        el.verdictSub.textContent = "보증금" + (r.mode === "monthly" ? "과 월세" : "") + "를 넣으면 법정 중개보수 상한을 계산합니다.";
        el.heroLabel.textContent = r.mode === "monthly" ? "중개보수 상한 (VAT 포함)" : "전세 중개보수 상한 (VAT 포함)";
        el.heroSub.textContent = "보증금을 입력해 주세요.";
        return;
      }

      el.heroLabel.textContent = r.mode === "monthly" ? "월세 중개보수 상한 (VAT 포함)" : "전세 중개보수 상한 (VAT 포함)";
      el.heroValue.textContent = won(r.brokerageTotal);
      el.heroSub.textContent = "환산보증금 " + won(r.convertedDeposit) + "원 × 상한요율 " + pct(r.ratePct) + "%" +
        (r.brokerageCapApplied ? " (한도액 " + won(r.brokerageCap) + "원 적용)" : "") +
        " × 부가세 " + pct(r.vatRate * 100) + "%";
      el.hero.classList.add("accent");
      el.verdictCard.classList.add("is-good");
      el.verdictTitle.textContent = "법정 상한요율 " + pct(r.ratePct) + "% · 중개보수 상한 " + won(r.brokerage) + "원";
      var subText = r.mode === "monthly"
        ? "환산보증금 = 보증금 + 월세 × 100" + (r.usedSeventyRule ? " → 5천만 원 미만이라 월세 × 70으로 다시 계산한 금액입니다." : "으로 계산한 금액입니다.")
        : "전세보증금이 그대로 거래금액이 됩니다.";
      el.verdictSub.textContent = subText + " 부가세(" + pct(r.vatRate * 100) + "%)를 더하면 최대 " + won(r.brokerageTotal) + "원입니다.";

      el.statTotalK.textContent = "중개보수 상한 (VAT 포함)";
      el.statTotal.textContent = won(r.brokerageTotal) + "원";
      el.statTaxK.textContent = "중개보수 상한 (VAT 별도)";
      el.statTax.textContent = won(r.brokerage) + "원";
      el.statBrokerK.textContent = "환산보증금";
      el.statBroker.textContent = won(r.convertedDeposit) + "원";
      el.statRateK.textContent = "적용 상한요율";
      el.statRate.textContent = pct(r.ratePct) + "%";
      el.statSubK.textContent = "부가가치세 (" + pct(r.vatRate * 100) + "%)";
      el.statSub.textContent = won(r.vatAmount) + "원";

      appendRow(el.detailBody, "거래 유형", r.mode === "monthly" ? "월세" : "전세");
      appendRow(el.detailBody, "물건 구분", PROPERTY_LABEL[r.property]);
      appendRow(el.detailBody, "보증금", won(r.deposit) + "원");
      if (r.mode === "monthly") {
        appendRow(el.detailBody, "월세", won(r.monthlyRent) + "원");
        appendRow(el.detailBody, "환산보증금",
          won(r.convertedDeposit) + "원" + (r.usedSeventyRule ? " (보증금 + 월세 × 70, 5천만 원 미만 재산정)" : " (보증금 + 월세 × 100)"), "em");
      } else {
        appendRow(el.detailBody, "환산보증금 (전세금)", won(r.convertedDeposit) + "원", "em");
      }
      appendRow(el.detailBody, "적용 상한요율", pct(r.ratePct) + "%" + (r.property === "house" ? " (법정 상한)" : " (상한 이내 협의)"));
      if (r.brokerageCap > 0) {
        appendRow(el.detailBody, "중개보수 한도액", won(r.brokerageCap) + "원" + (r.brokerageCapApplied ? " (한도 적용)" : ""));
      }
      appendRow(el.detailBody, "중개보수 상한 (부가세 별도)", won(r.brokerage) + "원", "em");
      appendRow(el.detailBody, "부가가치세 (" + pct(r.vatRate * 100) + "%)", won(r.vatAmount) + "원");
      appendRow(el.detailBody, "최대 중개보수 (VAT 포함)", won(r.brokerageTotal) + "원", "em");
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
