/* 해외직구 관세·부가세 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.dutyCalc (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (innerHTML 미사용).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }
  function usd(n) {
    return "$" + (Math.round(Number(n) * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function pct(n) {
    return (Math.round(Number(n) * 1000) / 10) + "%";
  }
  /* 빈 값은 NaN으로 두어 "값이 없으면 계산하지 않음"을 구분한다. */
  function parseAmount(v) {
    var s = String(v == null ? "" : v).replace(/[,\s]/g, "");
    if (s === "") return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("duty-form");
    if (!form || !window.FC || !FC.dutyCalc) return;

    var el = {
      price: byId("duty-price"),
      currency: byId("duty-currency"),
      shipping: byId("duty-shipping"),
      insurance: byId("duty-insurance"),
      method: byId("duty-method"),
      origin: byId("duty-origin"),
      category: byId("duty-category"),
      rate: byId("duty-rate"),
      resetBtn: byId("reset-btn"),
      unitPrice: byId("unit-price"),
      unitShipping: byId("unit-shipping"),
      unitInsurance: byId("unit-insurance"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statLimit: byId("stat-limit"),
      statGoods: byId("stat-goods"),
      statCifUsd: byId("stat-cif-usd"),
      statTaxable: byId("stat-taxable"),
      statDuty: byId("stat-duty"),
      statVat: byId("stat-vat"),
      detailBody: byId("detail-body"),
      basisList: byId("basis-list"),
      warnList: byId("warn-list")
    };

    function setUnits(currency) {
      var unit = currency === "KRW" ? "원" : "USD";
      if (el.unitPrice) el.unitPrice.textContent = unit;
      if (el.unitShipping) el.unitShipping.textContent = unit;
      if (el.unitInsurance) el.unitInsurance.textContent = unit;
    }

    function clearNode(node) {
      while (node && node.firstChild) node.removeChild(node.firstChild);
    }

    function showIdle(title, sub) {
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.verdictTitle.textContent = title;
      el.verdictSub.textContent = sub || "";
      el.hero.classList.remove("is-loss");
      el.heroValue.textContent = "–";
      el.heroSub.textContent = "물품가격과 과세환율을 넣으면 면세 여부와 예상 세액을 계산합니다.";
      el.statLimit.textContent = "–";
      el.statGoods.textContent = "–";
      el.statCifUsd.textContent = "–";
      el.statTaxable.textContent = "–";
      el.statDuty.textContent = "–";
      el.statVat.textContent = "–";
      clearNode(el.detailBody);
      clearNode(el.basisList);
      clearNode(el.warnList);
    }

    function appendDetail(label, value, cls) {
      var tr = document.createElement("tr");
      var td1 = document.createElement("td");
      td1.textContent = label;
      var td2 = document.createElement("td");
      if (cls) td2.className = cls;
      td2.textContent = value;
      tr.appendChild(td1);
      tr.appendChild(td2);
      el.detailBody.appendChild(tr);
    }

    function appendList(list, items) {
      clearNode(list);
      for (var i = 0; i < items.length; i++) {
        var li = document.createElement("li");
        li.textContent = items[i];
        list.appendChild(li);
      }
    }

    function render() {
      var currency = el.currency.value === "KRW" ? "KRW" : "USD";
      setUnits(currency);

      var price = parseAmount(el.price.value);
      var rate = parseAmount(el.rate.value);
      var shipping = parseAmount(el.shipping.value);
      var insurance = parseAmount(el.insurance.value);

      if (!isFinite(price)) {
        showIdle("물품가격을 입력해 주세요",
          "발송국 내 세금과 내륙운임이 포함된 결제 금액을 넣으세요. 우리나라로 오는 국제운송비·보험료는 따로 입력합니다.");
        return;
      }
      if (!isFinite(rate) || rate <= 0) {
        showIdle("과세환율을 입력해 주세요",
          "관세청 유니패스 주간환율의 이번 주 과세환율(1달러 = 원)을 넣어야 계산할 수 있습니다. 시장 환율이 아니라 관세청 고시 과세환율을 쓰고, 수입신고일이 속한 주의 환율을 적용합니다.");
        return;
      }

      /* 비현실적 초대형 입력(1e15 이상)은 지수 표기(e+)가 나오므로 계산하지 않고 상한 안내만 보여 줍니다. */
      var MAX_INPUT = 1e15;
      if (price >= MAX_INPUT || rate >= MAX_INPUT || shipping >= MAX_INPUT || insurance >= MAX_INPUT) {
        showIdle("금액이 너무 커 계산할 수 없어요",
          "1,000조(1,000,000,000,000,000) 이상의 값은 상한을 넘어 계산하지 않습니다. 그보다 작은 금액을 입력해 주세요.");
        return;
      }

      var r = FC.dutyCalc({
        price: price,
        currency: currency,
        shipping: isFinite(shipping) ? shipping : 0,
        insurance: isFinite(insurance) ? insurance : 0,
        method: el.method.value === "postal" ? "postal" : "express",
        origin: el.origin.value === "us" ? "us" : "general",
        category: el.category.value || (FC.DUTY_CATEGORIES[0] ? FC.DUTY_CATEGORIES[0].key : ""),
        exchangeRate: rate
      });

      if (!r.ok) {
        showIdle("입력값을 확인해 주세요",
          r.error === "unknown_category" ? "품목군을 골라 주세요." : "물품가격·운송비·보험료를 0 이상의 숫자로 입력해 주세요.");
        return;
      }

      if (!isFinite(r.taxableValueKrw) || r.taxableValueKrw >= 1e20 || r.collected >= 1e20) {
        showIdle("금액이 너무 커 계산할 수 없어요",
          "환산한 과세가격이 1,000조 원을 넘습니다. 물품가격·운송비·환율을 그보다 작게 입력해 주세요.");
        return;
      }

      var cifUsd = r.goodsUsd + r.shippingUsd + r.insuranceUsd;
      var cat = FC.DUTY_CATEGORIES.filter(function (c) { return c.key === r.category; })[0] || null;
      var isPostal = r.method === "postal";
      var isZero = !!cat && cat.basic === 0;
      var ruleText;
      if (r.exempt) {
        ruleText = "면세 한도 이하 — 관세·부가세 0원";
      } else if (r.generalDeclaration) {
        ruleText = "일반수입신고 대상 — 기본관세율 " + pct(r.dutyRate) + " + 부가세 10%";
      } else if (isPostal) {
        ruleText = isZero
          ? "우편물 간이통관 — 관세율 0% 품목이라 부가세 10%만"
          : "우편물 간이통관 — 간이세율 " + pct(r.dutyRate) + " (관세+부가세 통합)";
      } else {
        ruleText = "특송물품 간이신고 — 기본관세율 " + pct(r.dutyRate) + " + 부가세 10%";
      }

      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("is-loss");

      if (r.exempt) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "면세 — 관세·부가세 0원";
        el.verdictSub.textContent = "물품가격 미화 " + usd(r.goodsUsd) + " ≤ 면세 기준 미화 " + r.freeLimitUsd + "달러(" +
          (r.freeLimitUsd === 200 ? "미국산 특송 한미 FTA 특례" : "소액물품 자가사용") + "). 국제운송비·보험료를 뺀 물품가격으로 판정합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "면세 한도 이하 자가사용 물품 — 관세·부가가치세 0원";
      } else {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = r.collected > 0
          ? "과세 — 예상 총 납부액 " + won(r.collected)
          : "과세 — 세액 " + won(r.total) + ", 1만원 미만 징수 제외로 실제 납부 0원";
        el.verdictSub.textContent = ruleText + " · 과세가격 " + won(r.taxableValueKrw) + " (면세 기준 초과분만이 아니라 물품가격 전체가 과세 대상)";
        el.heroValue.textContent = CalcHub.formatWon(r.collected);
        if (r.total > 0 && r.collected === 0) {
          el.heroSub.textContent = "세액 합계 " + won(r.total) + "이 1만원 미만이라 세관이 징수하지 않습니다 (관세법 제40조).";
        } else {
          el.heroSub.textContent = "관세 " + won(r.duty) + " + 부가세 " + won(r.vat) + " · 과세가격 " + won(r.taxableValueKrw) + " 기준";
        }
      }

      el.statLimit.textContent = "미화 " + r.freeLimitUsd + "달러" + (r.freeLimitUsd === 200 ? " (미국산 특송)" : "");
      el.statGoods.textContent = usd(r.goodsUsd);
      el.statCifUsd.textContent = usd(cifUsd);
      el.statTaxable.textContent = r.exempt ? "–" : won(r.taxableValueKrw);
      if (r.exempt) {
        el.statDuty.textContent = "0원";
        el.statVat.textContent = "0원";
      } else if (isPostal && !isZero) {
        el.statDuty.textContent = "간이세율 " + pct(r.dutyRate) + " · " + won(r.duty);
        el.statVat.textContent = "간이세율에 포함";
      } else {
        el.statDuty.textContent = "관세 " + pct(r.dutyRate) + " · " + won(r.duty);
        el.statVat.textContent = won(r.vat);
      }

      /* 상세 내역 */
      clearNode(el.detailBody);
      appendDetail("물품가격 (운임·보험료 제외)", usd(r.goodsUsd));
      appendDetail("국제운송비", usd(r.shippingUsd));
      appendDetail("보험료", usd(r.insuranceUsd));
      appendDetail("과세가격 CIF (물품 + 운송비 + 보험료)", usd(cifUsd));
      appendDetail("적용 과세환율", won(rate) + " / 1달러");
      if (r.exempt) {
        appendDetail("과세가격 (원)", "면세 — 과세 없음");
        appendDetail("관세", "0원");
        appendDetail("부가가치세", "0원");
        appendDetail("총 납부액", "0원", "em");
      } else {
        var rateLabel;
        if (r.generalDeclaration) rateLabel = "기본관세율 " + pct(r.dutyRate) + " + 부가세 10% (일반수입신고)";
        else if (isPostal && isZero) rateLabel = "관세 0% (간이세율 적용 제외) + 부가세 10%";
        else if (isPostal) rateLabel = "우편 간이세율 " + pct(r.dutyRate) + " (관세·부가세 통합)";
        else rateLabel = "특송 기본관세율 " + pct(r.dutyRate) + " + 부가세 10%";
        appendDetail("과세가격 (원)", won(r.taxableValueKrw), "em");
        appendDetail("적용 세율", rateLabel);
        appendDetail(isPostal && !isZero ? "간이세율 (관세·부가세 통합)" : "관세", won(r.duty));
        appendDetail("부가가치세", isPostal && !isZero ? "간이세율에 포함" : won(r.vat));
        appendDetail("세액 합계", won(r.total));
        appendDetail("실제 징수액", r.total > 0 && r.collected === 0
          ? "0원 (1만원 미만 징수 제외)"
          : won(r.collected), "em");
      }

      appendList(el.basisList, r.basis);
      appendList(el.warnList, r.warnings);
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
