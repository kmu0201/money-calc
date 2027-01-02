/* 증여세 · 면제한도 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("gift-form");
    if (!form || !window.FC) return;

    var el = {
      relation: byId("relation"),
      giftAmount: byId("gift-amount"),
      priorGift: byId("prior-gift"),
      marriageChild: byId("marriage-child"),
      generationSkip: byId("generation-skip"),
      skipMinorBig: byId("skip-minor-big"),
      selfReport: byId("self-report"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statDeduction: byId("stat-deduction"),
      statTaxable: byId("stat-taxable"),
      statCalcTax: byId("stat-calc-tax"),
      statSurcharge: byId("stat-surcharge"),
      statCredit: byId("stat-credit"),
      statRemaining: byId("stat-remaining"),
      detailBody: byId("detail-body"),
      bracketBody: byId("bracket-body")
    };

    var RELATION_LABEL = {
      spouse: "배우자",
      childAdult: "직계존속 → 성인 자녀",
      childMinor: "직계존속 → 미성년 자녀",
      parent: "직계비속 → 부모",
      relative: "기타 친족 (4촌 이내 혈족·3촌 이내 인척)",
      other: "타인"
    };

    function readInput() {
      var relVal = el.relation ? el.relation.value : "childAdult";
      if (!FC.RATES.gift.limits.hasOwnProperty(relVal)) relVal = "childAdult";
      var childRelation = relVal === "childAdult" || relVal === "childMinor";
      return {
        relation: relVal,
        giftAmount: CalcHub.wonValue(el.giftAmount),
        priorGift: CalcHub.wonValue(el.priorGift),
        marriageChild: childRelation && !!(el.marriageChild && el.marriageChild.checked),
        generationSkip: !!(el.generationSkip && el.generationSkip.checked),
        skipMinorBig: !!(el.skipMinorBig && el.skipMinorBig.checked),
        selfReport: !!(el.selfReport && el.selfReport.checked)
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

    function render() {
      var input = readInput();
      var childRelation = input.relation === "childAdult" || input.relation === "childMinor";
      if (el.marriageChild) el.marriageChild.disabled = !childRelation;
      if (el.skipMinorBig) el.skipMinorBig.disabled = !input.generationSkip;

      var r = FC.giftTax(input);

      el.detailBody.innerHTML = "";
      el.bracketBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.giftAmount <= 0) {
        el.verdictTitle.textContent = "증여 금액을 입력해 주세요";
        el.verdictSub.textContent = "증여할 재산 가액과 관계를 넣으면 공제 한도와 예상 증여세를 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "증여 금액을 입력해 주세요.";
        el.statDeduction.textContent = "0원";
        el.statTaxable.textContent = "0원";
        el.statCalcTax.textContent = "0원";
        el.statSurcharge.textContent = "0원";
        el.statCredit.textContent = "0원";
        el.statRemaining.textContent = "0원";
        return;
      }

      el.heroValue.textContent = won(r.finalTax);
      el.heroSub.textContent = "합산 증여가액 " + won(r.combined) + "원 · 과세표준 " + won(r.taxableBase) +
        "원" + (r.taxableBase > 0 ? " · 세율 " + r.bracketRatePct + "%" : "");

      if (r.taxableBase <= 0 || r.finalTax <= 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = r.belowMinimum ? "과세표준 50만 원 미만 — 증여세 0원" : "공제 한도 이내 — 예상 증여세 0원";
        el.verdictSub.textContent = "관계별 공제 한도 " + won(r.limit) + "원" +
          (r.marriageChild ? " + 혼인·출산 공제 " + won(r.marriageAllowance) + "원" : "") +
          " 범위 안이라 과세표준이 " + won(r.taxableBase) + "원입니다. 남은 면제 한도는 " + won(r.remainingExemption) + "원입니다.";
        el.hero.classList.add("accent");
      } else {
        el.verdictTitle.textContent = "예상 증여세 " + won(r.finalTax) + "원";
        el.verdictSub.textContent = "과세표준 " + won(r.taxableBase) + "원에 " + r.bracketRatePct + "% 세율을 적용한 산출세액 " +
          won(r.calculatedTax) + "원" + (r.surcharge > 0 ? " + 세대생략 할증 " + won(r.surcharge) + "원" : "") +
          (r.selfReportCredit > 0 ? " − 자진신고 세액공제 " + won(r.selfReportCredit) + "원" : "") +
          "입니다. 증여일이 속한 달의 말일부터 3개월 안에 신고해야 3% 공제를 받습니다.";
        el.hero.classList.add("accent");
      }

      el.statDeduction.textContent = won(r.totalDeduction) + "원";
      el.statTaxable.textContent = won(r.taxableBase) + "원";
      el.statCalcTax.textContent = won(r.calculatedTax) + "원";
      el.statSurcharge.textContent = r.surchargeRate > 0 ? "+" + won(r.surcharge) + "원" : "0원";
      el.statCredit.textContent = "−" + won(r.selfReportCredit) + "원";
      el.statRemaining.textContent = won(r.remainingExemption) + "원";

      appendRow(el.detailBody, "증여자와의 관계", RELATION_LABEL[r.relation]);
      appendRow(el.detailBody, "관계별 공제 한도 (10년 합산)", won(r.limit) + "원");
      appendRow(el.detailBody, "최근 10년 이내 사전증여액", won(r.priorGift) + "원");
      appendRow(el.detailBody, "합산 증여가액", won(r.combined) + "원", "em");
      appendRow(el.detailBody, "공제 한도 적용액", "−" + won(Math.min(r.combined, r.limit)) + "원");
      if (r.marriageChild) {
        appendRow(el.detailBody, "혼인·출산 증여재산 공제 (한도 1억, 평생 통합)", "−" + won(r.marriageDeductionApplied) + "원");
      }
      appendRow(el.detailBody, "적용 공제액 합계", "−" + won(r.totalDeduction) + "원", "em");
      appendRow(el.detailBody, "과세표준 (합산 증여가액 − 공제)", won(r.taxableBase) + "원", "em");
      if (r.taxableBase > 0) {
        appendRow(el.detailBody, "적용 세율 · 누진공제", r.bracketRatePct + "% · " + won(r.progressive) + "원");
      }
      appendRow(el.detailBody, "산출세액", won(r.calculatedTax) + "원");
      if (r.generationSkip) {
        appendRow(el.detailBody, "세대생략 할증 (" + (r.skipMinorBig ? "40%" : "30%") + ")", "+" + won(r.surcharge) + "원");
      }
      if (r.priorPaid > 0) {
        appendRow(el.detailBody, "종전 증여 기납부세액 공제 (추정)", "−" + won(r.priorPaid) + "원");
      }
      appendRow(el.detailBody, "자진신고 세액공제 (3%)", r.selfReport ? "−" + won(r.selfReportCredit) + "원" : "미적용");
      appendRow(el.detailBody, "최종 예상 납부 세액", won(r.finalTax) + "원", "em");
      appendRow(el.detailBody, "면제 잔여 한도 (10년 합산 기준)", won(r.remainingExemption) + "원", "em");

      if (r.breakdown.length === 0) {
        appendRow(el.bracketBody, "과세표준 없음 (공제 한도 이내)", "−", "0원");
      } else {
        for (var i = 0; i < r.breakdown.length; i++) {
          var b = r.breakdown[i];
          appendRow(el.bracketBody, b.label, b.ratePct + "%", won(b.tax) + "원");
        }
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

    render();
  });
})();
