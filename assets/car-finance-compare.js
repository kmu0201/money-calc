/* 자동차 할부·리스·장기렌트 총비용 비교 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.carFinanceCompare (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("carfin-form");
    if (!form || !window.FC || !FC.carFinanceCompare) return;

    var el = {
      price: byId("price"),
      carType: byId("car-type"),
      cc: byId("cc"),
      months: byId("months"),
      downPayment: byId("down-payment"),
      installmentRate: byId("installment-rate"),
      leaseMonthly: byId("lease-monthly"),
      rentMonthly: byId("rent-monthly"),
      residualRate: byId("residual-rate"),
      leaseEnd: byId("lease-end"),
      insuranceAnnual: byId("insurance-annual"),
      maintenanceAnnual: byId("maintenance-annual"),
      fuelAnnual: byId("fuel-annual"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statInstallment: byId("stat-installment"),
      statLease: byId("stat-lease"),
      statRent: byId("stat-rent"),
      statBestMonthly: byId("stat-best-monthly"),
      statInstallMonthly: byId("stat-install-monthly"),
      statAcqTax: byId("stat-acq-tax"),
      compareBody: byId("compare-body"),
      detailBody: byId("detail-body")
    };

    function makeCell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }
    function appendRow(body, cells, cls) {
      var tr = document.createElement("tr");
      for (var i = 0; i < cells.length; i++) {
        tr.appendChild(makeCell(cells[i], i === 0 ? "" : (cls || "")));
      }
      body.appendChild(tr);
    }

    var CAR_KEYS = { sedan: 1, compact: 1, ev: 1, hydrogen: 1, hybrid: 1, van: 1 };

    function readInput() {
      var ct = el.carType ? el.carType.value : "sedan";
      var me = el.months ? el.months.value : "48";
      var le = el.leaseEnd ? el.leaseEnd.value : "return";
      return {
        price: CalcHub.wonValue(el.price),
        carType: CAR_KEYS[ct] ? ct : "sedan",
        cc: Number(el.cc ? el.cc.value : 0) || 0,
        months: Number(me) || 48,
        downPayment: CalcHub.wonValue(el.downPayment),
        installmentRate: Number(el.installmentRate ? el.installmentRate.value : 0) || 0,
        leaseMonthly: CalcHub.wonValue(el.leaseMonthly),
        rentMonthly: CalcHub.wonValue(el.rentMonthly),
        residualRate: Number(el.residualRate ? el.residualRate.value : 45) || 0,
        leaseEnd: le === "buy" ? "buy" : "return",
        insuranceAnnual: CalcHub.wonValue(el.insuranceAnnual),
        maintenanceAnnual: CalcHub.wonValue(el.maintenanceAnnual),
        fuelAnnual: CalcHub.wonValue(el.fuelAnnual)
      };
    }

    function render() {
      var input = readInput();
      var r = FC.carFinanceCompare(input);
      el.compareBody.innerHTML = "";
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.price <= 0) {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "차량가를 입력해 주세요";
        el.verdictSub.textContent = "차량가와 기간, 월 리스료·렌트료를 넣으면 3가지 방식의 총비용을 비교합니다.";
      } else {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "총비용이 가장 낮은 방식: " + r.bestLabel + " (" + won(r.bestTco) + ")";
        var parts = [];
        if (r.diffInstallment > 0) parts.push("할부 +" + won(r.diffInstallment));
        if (r.diffLease > 0) parts.push("리스 +" + won(r.diffLease));
        if (r.diffRent > 0) parts.push("장기렌트 +" + won(r.diffRent));
        el.verdictSub.textContent = r.months + "개월 총비용(취득세·보험·자동차세·정비·유류비 반영, 만기 잔존가치 차감) 기준입니다." +
          (parts.length ? " 최저 대비 차이: " + parts.join(" · ") + "." : " 세 방식이 같은 비용입니다.");
      }

      el.hero.classList.add("accent");
      el.heroValue.textContent = CalcHub.formatWon(r.bestTco);
      el.heroSub.textContent = r.bestLabel + " · " + r.months + "개월 총비용 (월 체감 " + won(r.months > 0 ? r.bestTco / r.months : 0) + ")";

      el.statInstallment.textContent = won(r.instTco) + (r.bestKey === "installment" ? " ✓" : "");
      el.statLease.textContent = won(r.leaseTco) + (r.bestKey === "lease" ? " ✓" : "");
      el.statRent.textContent = won(r.rentTco) + (r.bestKey === "rent" ? " ✓" : "");
      el.statBestMonthly.textContent = won(r.months > 0 ? r.bestTco / r.months : 0);
      el.statInstallMonthly.textContent = won(r.instMonthly);
      el.statAcqTax.textContent = r.price > 0 ? won(r.acquisitionTax) + " (" + Math.round((r.acquisitionTax / (r.price / 1.1)) * 1000) / 10 + "%)" : won(r.acquisitionTax);

      appendRow(el.compareBody, [
        "구분", "할부 구매", "리스(" + (r.leaseEnd === "buy" ? "인수" : "반납") + ")", "장기렌트(반납)"
      ]);
      appendRow(el.compareBody, ["선수금 · 보증금", r.downPayment > 0 ? won(r.downPayment) : "–", r.downPayment > 0 ? "보증금 " + won(r.downPayment) + "(반환)" : "–", r.downPayment > 0 ? "보증금 " + won(r.downPayment) + "(반환)" : "–"]);
      appendRow(el.compareBody, ["월 납입액", won(r.instMonthly), won(r.leaseMonthly), won(r.rentMonthly)]);
      appendRow(el.compareBody, [r.months + "개월 납입 합계", won(r.instPaid), won(r.leasePaid), won(r.rentPaid)]);
      appendRow(el.compareBody, ["취득세", won(r.acquisitionTax), "리스료에 포함(가정)", "렌트료에 포함(가정)"]);
      appendRow(el.compareBody, ["자동차세(" + r.months + "개월)", won(r.carTaxSum), won(r.carTaxSum), "렌트료에 포함"]);
      appendRow(el.compareBody, ["보험료(" + r.months + "개월)", won(r.insuranceTerm), won(r.insuranceTerm), "렌트료에 포함"]);
      appendRow(el.compareBody, ["정비·소모품(" + r.months + "개월)", won(r.maintenanceTerm), won(r.maintenanceTerm), "렌트료에 포함"]);
      appendRow(el.compareBody, ["유류비(" + r.months + "개월)", won(r.fuelTerm), won(r.fuelTerm), won(r.fuelTerm)]);
      appendRow(el.compareBody, ["만기 잔존가치(인수·시세)", "− " + won(r.residualValue) + "(계속 소유)", r.leaseEnd === "buy" ? "인수 취득세 +" + won(r.leaseAcqTaxOnBuy) + "(인수금·시세 상쇄)" : "반납 · 0원", "반납 · 0원"]);
      appendRow(el.compareBody, ["총비용 (TCO)", won(r.instTco), won(r.leaseTco), won(r.rentTco)]);
      appendRow(el.compareBody, ["월 체감 비용", won(r.monthlyInstallment), won(r.monthlyLease), won(r.monthlyRent)]);

      appendRow(el.detailBody, ["차량가(부가세 포함)", won(r.price)]);
      appendRow(el.detailBody, ["차종 · 취득세율", r.typeName]);
      appendRow(el.detailBody, ["취득세 과세표준 (차량가 ÷ 1.1)", won(Math.round(r.acquisitionBase))]);
      appendRow(el.detailBody, ["취득세 (할부 구매자 부담)", won(r.acquisitionTax), "em"]);
      appendRow(el.detailBody, ["배기량 · 계약 기간", r.cc + "cc · " + r.months + "개월"]);
      appendRow(el.detailBody, ["1년차 자동차세 (지방교육세 포함)", won(r.carTaxYear1)]);
      appendRow(el.detailBody, ["자동차세 합계 (" + r.months + "개월, 차령 경감 반영)", won(r.carTaxSum)]);
      appendRow(el.detailBody, ["만기 잔존가치 (" + r.residualRate + "%)", won(r.residualValue)]);
      appendRow(el.detailBody, ["할부 원리금균등 월 납입액 (" + r.installmentRate + "%)", won(r.instMonthly)]);
      appendRow(el.detailBody, ["할부 총비용", won(r.instTco), "em"]);
      appendRow(el.detailBody, ["리스 총비용", won(r.leaseTco), "em"]);
      appendRow(el.detailBody, ["장기렌트 총비용", won(r.rentTco), "em"]);
      appendRow(el.detailBody, ["월 현금 지출 — 할부", won(r.monthlyCashInstallment)]);
      appendRow(el.detailBody, ["월 현금 지출 — 리스", won(r.monthlyCashLease)]);
      appendRow(el.detailBody, ["월 현금 지출 — 장기렌트", won(r.monthlyCashRent)]);
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) {
      el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    }
    render();
  });
})();
