/* 프리랜서 원천징수 환급 · 종합소득세 계산기 페이지 스크립트
 *  - 지급 연도(2026년 3.3% / 2027년 이후 2.2%)별 원천징수세율은 FC.freelanceTax가 계산합니다.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("freelance-form");
    if (!form || !window.FC) return;

    var el = {
      income: byId("income"),
      payYear: byId("pay-year"),
      keepRate: byId("keep-rate"),
      industry: byId("industry"),
      customFields: byId("custom-rate-fields"),
      customBasic: byId("custom-basic"),
      customExcess: byId("custom-excess"),
      dependents: byId("dependents"),
      stdCredit: byId("std-credit"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statTotalTax: byId("stat-total-tax"),
      statPrepaid: byId("stat-prepaid"),
      statPrepaidLabel: byId("stat-prepaid-label"),
      statIncomeAmount: byId("stat-income-amount"),
      statTaxable: byId("stat-taxable"),
      statExpense: byId("stat-expense"),
      statEffective: byId("stat-effective"),
      detailBody: byId("detail-body")
    };

    /* 지급 연도 기본값은 현재 날짜 기준: 2026년까지는 2026년 지급분(3.3%), 2027년부터는 2027년 이후 지급분(2.2%) */
    var currentYear = new Date().getFullYear();
    if (el.payYear && el.payYear.value !== "2026" && el.payYear.value !== "2027") {
      el.payYear.value = currentYear >= 2027 ? "2027" : "2026";
    }

    function rateLabel(n) { return (Math.round(Number(n) * 10) / 10) + "%"; }

    function readInput() {
      var industryVal = el.industry ? el.industry.value : "programmer";
      if (!FC.RATES.freelance.industries[industryVal]) industryVal = "programmer";
      var dependentsVal = Number(el.dependents ? el.dependents.value : 0);
      if (!(dependentsVal >= 0)) dependentsVal = 0;
      var payYearVal = Number(el.payYear ? el.payYear.value : 0);
      if (payYearVal !== 2026 && payYearVal !== 2027) payYearVal = currentYear >= 2027 ? 2027 : 2026;
      return {
        income: CalcHub.wonValue(el.income),
        payYear: payYearVal,
        specialWithholding: !!(el.keepRate && el.keepRate.checked),
        industry: industryVal,
        customBasic: Number(el.customBasic ? el.customBasic.value : 0),
        customExcess: el.customExcess && el.customExcess.value !== "" ? Number(el.customExcess.value) : null,
        dependents: dependentsVal,
        stdCredit: !!(el.stdCredit && el.stdCredit.checked)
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
      if (el.customFields) el.customFields.hidden = input.industry !== "custom";
      var r = FC.freelanceTax(input);
      var whRate = rateLabel(r.withholdingRatePct);
      if (el.statPrepaidLabel) el.statPrepaidLabel.textContent = "기납부세액 (" + whRate + ")";

      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.income <= 0) {
        el.verdictTitle.textContent = "총 수입금액을 입력해 주세요";
        el.verdictSub.textContent = "1년 동안 받은 세전 수입금액을 넣으면 지급 연도별 원천징수(" + whRate + ")와 종합소득세를 비교합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "총 수입금액(세전)을 입력해 주세요.";
        el.statTotalTax.textContent = "0원";
        el.statPrepaid.textContent = "0원";
        el.statIncomeAmount.textContent = "0원";
        el.statTaxable.textContent = "0원";
        el.statExpense.textContent = "0원";
        el.statEffective.textContent = "0.00%";
        return;
      }

      if (r.settlement > 0) {
        el.heroValue.textContent = "+" + won(r.refund);
        el.heroSub.textContent = "예상 환급액 · 결정세액 " + won(r.totalTax) + "원 − 기납부 " + whRate + " " + won(r.prepaidTotal) + "원";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = won(r.refund) + "원 환급 예상";
        el.verdictSub.textContent = r.payYear + "년 지급분 원천징수 " + whRate + " " + won(r.prepaidTotal) + "원이 결정세액 " + won(r.totalTax) +
          "원보다 많습니다. 5월 종합소득세 신고로 돌려받을 수 있습니다.";
        el.hero.classList.add("accent");
      } else if (r.settlement < 0) {
        el.heroValue.textContent = "-" + won(r.additional);
        el.heroSub.textContent = "예상 추가 납부액 · 결정세액 " + won(r.totalTax) + "원 − 기납부 " + whRate + " " + won(r.prepaidTotal) + "원";
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = won(r.additional) + "원 추가 납부 예상";
        el.verdictSub.textContent = "결정세액 " + won(r.totalTax) + "원이 기납부 " + whRate + " " + won(r.prepaidTotal) +
          "원보다 큽니다. 5월 신고 때 차액을 납부해야 합니다.";
        el.hero.classList.add("is-loss");
      } else {
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "결정세액과 기납부 " + whRate + "가 같습니다";
        el.verdictTitle.textContent = "환급·추가 납부 없음";
        el.verdictSub.textContent = "결정세액 " + won(r.totalTax) + "원과 기납부세액 " + won(r.prepaidTotal) + "원이 같습니다.";
      }

      el.statTotalTax.textContent = won(r.totalTax) + "원";
      el.statPrepaid.textContent = won(r.prepaidTotal) + "원";
      el.statIncomeAmount.textContent = won(r.incomeAmount) + "원";
      el.statTaxable.textContent = won(r.taxableBase) + "원";
      el.statExpense.textContent = won(r.expense) + "원";
      el.statEffective.textContent = r.effectiveRatePct.toFixed(2) + "%";

      appendRow(el.detailBody, "총 수입금액 (세전)", won(r.income) + "원");
      appendRow(el.detailBody, "지급 연도", r.payYear + "년 지급분");
      appendRow(el.detailBody, "적용 원천징수세율", whRate + " · " + r.withholdingBasis);
      appendRow(el.detailBody, "업종", r.industryName + " (" + r.industryCode + ")");
      appendRow(el.detailBody, "단순경비율", "기본 " + r.basicRatePct + "% (4천만 원까지)" +
        (r.excessRatePct !== r.basicRatePct ? " · 초과분 " + r.excessRatePct + "%" : ""));
      appendRow(el.detailBody, "필요경비 (수입 × 경비율)", won(r.expense) + "원");
      appendRow(el.detailBody, "소득금액 (수입 − 필요경비)", won(r.incomeAmount) + "원", "em");
      appendRow(el.detailBody, "기본공제 (본인 150만 + 추가 " + r.dependents + "명 × 150만)", "−" + won(r.deductionApplied) + "원");
      appendRow(el.detailBody, "과세표준 (소득금액 − 기본공제)", won(r.taxableBase) + "원", "em");
      appendRow(el.detailBody, "산출세액 (종합소득세율)", won(r.calculatedTax) + "원");
      appendRow(el.detailBody, "표준세액공제", r.standardCredit > 0 ? "−" + won(r.standardCredit) + "원" : "0원");
      appendRow(el.detailBody, "결정 국세 (소득세)", won(r.nationalTax) + "원");
      appendRow(el.detailBody, "개인지방소득세 (국세의 10%)", won(r.localTax) + "원");
      appendRow(el.detailBody, "결정세액 합계 (국세 + 지방세)", won(r.totalTax) + "원", "em");
      appendRow(el.detailBody, "기납부 소득세 (수입 × " + rateLabel(r.withholdingIncomeRatePct) + ")", won(r.prepaidIncome) + "원");
      appendRow(el.detailBody, "기납부 개인지방소득세 (수입 × " + rateLabel(r.withholdingLocalRatePct) + ")", won(r.prepaidLocal) + "원");
      appendRow(el.detailBody, "기납부세액 합계 (" + whRate + ")", won(r.prepaidTotal) + "원");
      appendRow(el.detailBody, r.settlement >= 0 ? "예상 환급액" : "예상 추가 납부액",
        r.settlement >= 0 ? "+" + won(r.refund) + "원" : "−" + won(r.additional) + "원", "em");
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
