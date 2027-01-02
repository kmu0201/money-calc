/* 연말정산 환급금(13월의 월급) 통합 계산기 페이지 스크립트 (2026년 귀속 · 2027년 1~2월 연말정산)
 *  - 계산 로직은 assets/calc-core.js 의 FC.yearendRefund (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (innerHTML에 값을 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }
  function countValue(node) {
    if (!node) return 0;
    return Number(String(node.value).replace(/[^0-9]/g, "")) || 0;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("yr-form");
    if (!form || !window.FC || !FC.yearendRefund) return;

    var el = {
      totalSalary: byId("total-salary"),
      dependents: byId("dependents"),
      childCount: byId("child-count"),
      birthOrder: byId("birth-order"),
      prepaidMode: byId("prepaid-mode"),
      prepaid: byId("prepaid"),
      pensionIns: byId("pension-ins"),
      healthIns: byId("health-ins"),
      employmentIns: byId("employment-ins"),
      cardDeduction: byId("card-deduction"),
      monthlyRent: byId("monthly-rent"),
      pensionPaid: byId("pension-paid"),
      medicalAmount: byId("medical-amount"),
      medicalType: byId("medical-type"),
      hometown: byId("hometown"),
      hometownDisaster: byId("hometown-disaster"),
      specialDonation: byId("special-donation"),
      generalDonation: byId("general-donation"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      stepTaxBase: byId("step-taxbase"),
      stepCalcTax: byId("step-calctax"),
      stepCredit: byId("step-credit"),
      stepDetermined: byId("step-determined"),
      stepDiff: byId("step-diff"),
      stepCreditNote: byId("step-credit-note"),
      installmentNote: byId("installment-note"),
      installmentText: byId("installment-text"),
      detailBody: byId("detail-body"),
      tips: byId("tips")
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

    function appendTip(text, tone) {
      var p = document.createElement("p");
      p.className = tone === "warn" ? "note warn" : "note";
      p.style.margin = "8px 0 0";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function readInput() {
      return {
        totalSalary: CalcHub.wonValue(el.totalSalary),
        dependents: countValue(el.dependents),
        childCount: countValue(el.childCount),
        birthOrder: Number(el.birthOrder ? el.birthOrder.value : 0) || 0,
        prepaidMode: el.prepaidMode ? (el.prepaidMode.value || "direct") : "direct",
        prepaid: CalcHub.wonValue(el.prepaid),
        pensionInsurance: CalcHub.wonValue(el.pensionIns),
        healthInsurance: CalcHub.wonValue(el.healthIns),
        employmentInsurance: CalcHub.wonValue(el.employmentIns),
        cardDeduction: CalcHub.wonValue(el.cardDeduction),
        monthlyRent: CalcHub.wonValue(el.monthlyRent),
        pensionPaid: CalcHub.wonValue(el.pensionPaid),
        medicalAmount: CalcHub.wonValue(el.medicalAmount),
        medicalType: el.medicalType ? (el.medicalType.value || "general") : "general",
        hometown: CalcHub.wonValue(el.hometown),
        hometownDisaster: !!(el.hometownDisaster && el.hometownDisaster.value === "1"),
        specialDonation: CalcHub.wonValue(el.specialDonation),
        generalDonation: CalcHub.wonValue(el.generalDonation)
      };
    }

    function diffText(r) {
      if (!r.settled) return "–";
      if (r.diff < 0) return "환급 " + won(r.refund) + "원";
      if (r.diff > 0) return "추가 납부 " + won(r.extraPayment) + "원";
      return "0원";
    }

    function render() {
      var r = FC.yearendRefund(readInput());
      el.detailBody.innerHTML = "";
      el.tips.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("is-loss");

      el.sectionBadge.textContent = r.totalSalary > 0
        ? "2026년 귀속 · 과세표준 " + won(r.taxBase) + "원"
        : "2026년 귀속 연말정산";

      /* ---- 단계별 카드 5개 ---- */
      el.stepTaxBase.textContent = won(r.taxBase);
      el.stepCalcTax.textContent = won(r.calculatedTax);
      el.stepCredit.textContent = won(r.creditApplied);
      el.stepDetermined.textContent = won(r.determinedTax);
      el.stepDiff.textContent = diffText(r);
      if (el.stepCreditNote) {
        el.stepCreditNote.textContent = r.creditUnused > 0
          ? "산출세액 한도로 " + won(r.creditUnused) + "원 미반영"
          : (r.creditsTotal > 0 ? "세액공제 " + won(r.creditsTotal) + "원 중 반영분" : "");
      }

      /* ---- 분납 안내 ---- */
      if (el.installmentNote) {
        if (r.installmentEligible) {
          el.installmentNote.hidden = false;
          el.installmentText.textContent = "추가 납부액 " + won(r.extraPayment) + "원은 10만 원을 넘어 2~4월 급여에서 나누어 낼 수 있습니다. 최대 " +
            won(r.installmentMax) + "원(10만 원 초과금액 " + won(r.extraPayment - 100000) + "원의 50%)까지 분납을 신청할 수 있고, 나머지 " +
            won(r.extraPayment - r.installmentMax) + "원은 2월 급여에서 원천징수됩니다. 2월분 급여를 받기 전까지 회사(원천징수의무자)에 분납 신청서를 제출하세요.";
        } else {
          el.installmentNote.hidden = true;
          el.installmentText.textContent = "";
        }
      }

      /* ---- 판정 카드 + 히어로 ---- */
      if (r.totalSalary <= 0) {
        el.heroLabel.textContent = "예상 환급금 (소득세)";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "총급여를 입력하면 2026년 귀속 결정세액과 환급·추가 납부액을 계산합니다.";
        el.verdictTitle.textContent = "총급여를 입력해 주세요";
        el.verdictSub.textContent = "원천징수영수증의 총급여(비과세 제외)를 넣으면 과세표준 → 산출세액 → 세액공제 → 결정세액 → 차감징수세액 순서로 계산합니다.";
      } else if (!r.hasPrepaid) {
        el.heroLabel.textContent = "결정세액 (소득세)";
        el.heroValue.textContent = won(r.determinedTax);
        el.heroSub.textContent = "기납부세액을 입력하거나 간이세액 80·100·120% 추정을 고르면 환급·추가 납부액이 나옵니다.";
        el.verdictTitle.textContent = "결정세액 " + won(r.determinedTax) + "원 — 기납부세액을 넣으면 환급액이 나옵니다";
        el.verdictSub.textContent = "원천징수영수증의 기납부세액(소득세)을 직접 입력하거나, 기납부세액 방식을 ‘간이세액 80%·100%·120% 추정’으로 바꿔 보세요. 지방소득세 포함 약 " +
          won(r.determinedTax + r.localTax) + "원이 올해 낼 세금입니다.";
      } else if (r.diff < 0) {
        el.heroLabel.textContent = "예상 환급금 (소득세)";
        el.heroValue.textContent = won(r.refund);
        el.heroSub.textContent = "결정세액 " + won(r.determinedTax) + "원 − 기납부세액 " + won(r.prepaid) + "원 = −" + won(r.refund) +
          "원 · 지방소득세 포함 약 " + won(r.refundInclLocal) + "원";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "환급 예상 " + won(r.refund) + "원 — 13월의 월급!";
        el.verdictSub.textContent = "회사가 미리 뗀 기납부세액(" + won(r.prepaid) + "원)이 결정세액(" + won(r.determinedTax) +
          "원)보다 많습니다. 지방소득세를 포함하면 약 " + won(r.refundInclLocal) + "원을 돌려받습니다.";
      } else if (r.diff > 0) {
        el.heroLabel.textContent = "예상 추가 납부액 (소득세)";
        el.heroValue.textContent = won(r.extraPayment);
        el.heroSub.textContent = "결정세액 " + won(r.determinedTax) + "원 − 기납부세액 " + won(r.prepaid) + "원 = +" + won(r.extraPayment) +
          "원 · 지방소득세 포함 약 " + won(r.extraInclLocal) + "원";
        el.hero.classList.add("is-loss");
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "추가 납부 예상 " + won(r.extraPayment) + "원";
        el.verdictSub.textContent = "2월 급여에서 원천징수됩니다. 지방소득세를 포함하면 약 " + won(r.extraInclLocal) + "원입니다." +
          (r.installmentEligible ? " 10만 원을 넘으므로 최대 " + won(r.installmentMax) + "원까지 2~4월 분납을 신청할 수 있습니다." : "");
      } else {
        el.heroLabel.textContent = "차감징수세액";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "결정세액 " + won(r.determinedTax) + "원 = 기납부세액 " + won(r.prepaid) + "원 — 더 낼 수도, 돌려받을 수도 없습니다.";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "환급·추가 납부 0원 — 딱 맞게 냈습니다";
        el.verdictSub.textContent = "결정세액과 기납부세액이 같습니다. 지방소득세 정산만 따로 확인하세요.";
      }

      /* ---- 상세 내역 ---- */
      appendRow("총급여 (비과세 소득 제외)", won(r.totalSalary) + "원");
      appendRow("근로소득공제", "−" + won(r.earnedDeduction) + "원");
      appendRow("근로소득금액", won(r.earnedIncome) + "원", "em");
      appendRow("기본공제 (본인 포함 " + (r.totalSalary > 0 ? r.dependents : 0) + "명 × 150만 원)", "−" + won(r.basicDeduction) + "원");
      appendRow("국민연금 (연금보험료 공제)" + (r.insuranceAuto ? " · 자동 추정" : ""), "−" + won(r.pensionDeduction) + "원");
      appendRow("건강보험·장기요양 (특별소득공제)" + (r.insuranceAuto ? " · 자동 추정" : ""), "−" + won(r.healthDeduction) + "원");
      appendRow("고용보험 (특별소득공제)" + (r.insuranceAuto ? " · 자동 추정" : ""), "−" + won(r.employmentDeduction) + "원");
      appendRow("신용카드·체크카드 등 소득공제액 (한도 적용 후)", "−" + won(r.cardDeduction) + "원");
      appendRow("소득공제 합계 (근로소득금액 한도 적용)", "−" + won(r.incomeDeductionsApplied) + "원", "em");
      appendRow("과세표준", won(r.taxBase) + "원", "em");
      appendRow("산출세액 (기본세율)", won(r.calculatedTax) + "원", "em");
      appendRow("근로소득세액공제", "−" + won(r.earnedCredit) + "원");
      appendRow("자녀세액공제 (9세 이상 자녀 " + r.childCount + "명" + (r.birthOrder > 0 ? " · 출산·입양 공제 포함" : "") + ")", "−" + won(r.childCredit) + "원");
      appendRow("의료비 세액공제 (총급여 3% 초과분, 실손 차감 후)", "−" + won(r.medicalCredit) + "원");
      appendRow("월세액 세액공제" + (r.rentAnnual > 0 ? " (" + r.rentRatePct + "% · 연 1,000만 원 한도)" : ""), "−" + won(r.rentCredit) + "원");
      appendRow("연금계좌 세액공제 (연금저축·IRP, " + r.pensionRatePct + "%)", "−" + won(r.pensionCredit) + "원");
      appendRow("기부금 세액공제 (특례·일반, 15%/30%)", "−" + won(r.donationCredit) + "원");
      appendRow("고향사랑기부금 세액공제 (100/110 · 40% · 15%)", "−" + won(r.hometownCredit) + "원");
      appendRow("표준세액공제" + (r.standardEligible ? " (13만 원)" : " (특별소득·세액공제 신청으로 미적용)"), "−" + won(r.standardCredit) + "원");
      appendRow("세액공제 합계", "−" + won(r.creditApplied) + "원", "em");
      if (r.creditUnused > 0) appendRow("산출세액 한도로 반영되지 않은 세액공제", won(r.creditUnused) + "원");
      appendRow("결정세액 (소득세)", won(r.determinedTax) + "원", "em");
      appendRow("지방소득세 (결정세액의 10%)", won(r.localTax) + "원");
      appendRow("기납부세액 (" + (r.prepaidMode === "direct" ? "직접 입력" : "간이세액표 " + r.prepaidMode + "% 추정") + ")", won(r.prepaid) + "원");
      appendRow("차감징수세액 (결정세액 − 기납부세액)", diffText(r), "em");
      if (r.settled) {
        appendRow("지방소득세 포함 " + (r.diff < 0 ? "환급" : (r.diff > 0 ? "추가 납부" : "정산")) + " 참고",
          (r.diff < 0 ? won(r.refundInclLocal) + "원 환급" : (r.diff > 0 ? won(r.extraInclLocal) + "원 추가 납부" : "0원")));
      }

      /* ---- 안내·주의 ---- */
      if (r.totalSalary > 0 && r.insuranceAuto) {
        appendTip("국민연금·건강보험·고용보험 입력칸이 비어 있어 총급여로 자동 추정했습니다(2026년 요율: 국민연금 근로자 4.75%, 건강보험 3.595% + 장기요양, 고용보험 0.9%). 원천징수영수증의 금액을 직접 넣으면 더 정확합니다.");
      }
      if (r.totalSalary > 0 && !r.dependentsEntered) {
        appendTip("부양가족 수를 비워 두어 본인 1명(기본공제 150만 원)만 반영했습니다. 배우자·자녀·부모님 등 부양가족이 있으면 인원수를 넣어 주세요.", "warn");
      }
      if (r.childCount > 0) {
        appendTip("2026년 귀속 자녀세액공제는 9세 이상 자녀(2016년 12월 31일 이전 출생)가 대상이고 2017년생은 제외됩니다(2017년생은 13세가 되는 해부터 적용). 1명 25만 · 2명 55만 · 3명 이상 55만 원 + 1명당 40만 원입니다.", "warn");
      }
      if (r.creditUnused > 0) {
        appendTip("세액공제 합계가 산출세액보다 커서 " + won(r.creditUnused) + "원은 반영되지 않았습니다. 낼 세금이 적은 경우 월세·연금계좌 공제를 줄이고 표준세액공제(13만 원)를 받는 편이 나을 수 있습니다(단, 건강보험료를 특별소득공제로 받는 근로자는 표준세액공제를 받지 못합니다).", "warn");
      }
      if (r.rentAnnual > 0 && !r.rentEligible) {
        appendTip("월세액 세액공제는 총급여 8,000만 원 이하 무주택 세대주(세대주가 주택 관련 공제를 받지 않으면 세대원)만 받을 수 있습니다. 총급여 " + won(r.totalSalary) + "원으로는 대상이 아닙니다.", "warn");
      }
      if (r.pensionPaid > 9000000) {
        appendTip("연금계좌 세액공제 한도는 연금저축 600만 원 + IRP(퇴직연금 포함) 합산 900만 원까지입니다. 이를 넘는 " + won(r.pensionPaid - 9000000) + "원은 이 계산기에서 공제되지 않습니다(ISA 만기 전환금은 연금저축·IRP 계산기에서 따로 확인).", "warn");
      }
      if (r.hometownInput > 0) {
        appendTip("고향사랑기부금은 특별세액공제가 아니라서(조특법 §58) 표준세액공제와 중복으로 받을 수 있고, 한도를 넘긴 고향사랑기부금은 이월공제되지 않습니다.");
      }
      if (r.donationCarryOver > 0) {
        appendTip("한도를 넘긴 특례·일반 기부금 " + won(r.donationCarryOver) + "원은 공제되지 않고 10년간 이월공제됩니다.", "warn");
      }
      if (r.settled) {
        appendTip("차감징수세액은 소득세 기준입니다. 지방소득세는 결정세액의 10%를 따로 정산하므로, 환급(또는 추가 납부)액의 110%가 실제 통장에 들어오거나 빠져나가는 금액에 가깝습니다.");
      }
      if (r.totalSalary > 0 && r.prepaidMode !== "direct") {
        appendTip("기납부세액은 간이세액표를 바탕으로 한 추정값(× " + r.prepaidMode + "%)입니다. 실제 기납부세액은 원천징수영수증의 기납부세액 칸에서 확인해 ‘직접 입력’으로 바꿔 넣으세요.", "warn");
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
