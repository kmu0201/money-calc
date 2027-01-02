/* 고향사랑기부금·기부금 세액공제 계산기 페이지 스크립트 (2026년 귀속)
 *  - 계산 로직은 assets/calc-core.js 의 FC.donationTax (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (innerHTML에 값을 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("dn-form");
    if (!form || !window.FC || !FC.donationTax) return;

    var el = {
      totalSalary: byId("total-salary"),
      hometown: byId("hometown"),
      hometownDisaster: byId("hometown-disaster"),
      specialDonation: byId("special-donation"),
      generalDonation: byId("general-donation"),
      taxAmount: byId("tax-amount"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statHometownCredit: byId("stat-hometown-credit"),
      statGeneralCredit: byId("stat-general-credit"),
      statLocal: byId("stat-local"),
      statTotal: byId("stat-total"),
      statGift: byId("stat-gift"),
      benefitValue: byId("benefit-value"),
      benefitSub: byId("benefit-sub"),
      detailBody: byId("detail-body"),
      tips: byId("tips"),
      decisionNote: byId("decision-note")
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
      var taxRaw = el.taxAmount ? String(el.taxAmount.value).replace(/[^0-9]/g, "") : "";
      return {
        totalSalary: CalcHub.wonValue(el.totalSalary),
        hometown: CalcHub.wonValue(el.hometown),
        disaster: !!(el.hometownDisaster && el.hometownDisaster.value === "1"),
        specialDonation: CalcHub.wonValue(el.specialDonation),
        generalDonation: CalcHub.wonValue(el.generalDonation),
        taxAmount: taxRaw === "" ? null : Number(taxRaw)
      };
    }

    function render() {
      var r = FC.donationTax(readInput());
      el.detailBody.innerHTML = "";
      el.tips.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");

      var anyDonation = r.hometownInput + r.specialInput + r.generalInput > 0;
      el.sectionBadge.textContent = anyDonation
        ? "2026년 귀속 · 기부금 합계 " + won(r.hometownInput + r.specialInput + r.generalInput) + "원"
        : "2026년 귀속 기부금 세액공제";

      el.heroValue.textContent = won(r.credit);
      el.statHometownCredit.textContent = won(r.hometownCredit);
      el.statGeneralCredit.textContent = won(r.generalCredit);
      el.statLocal.textContent = won(r.localTax);
      el.statTotal.textContent = won(r.totalSaving);
      el.statGift.textContent = won(r.returnGift);
      el.benefitValue.textContent = won(r.totalSaving + r.returnGift);

      if (!anyDonation) {
        el.heroLabel.textContent = "예상 세액공제 (소득세)";
        el.heroSub.textContent = "고향사랑기부금이나 기부금을 넣으면 2026년 귀속 세액공제액을 계산합니다.";
        el.benefitSub.textContent = "세액공제(지방소득세 포함)와 답례품(기부금의 30%)을 합친 실질 체감 혜택을 보여드립니다.";
        el.verdictTitle.textContent = "고향사랑기부금이나 기부금을 입력해 주세요";
        el.verdictSub.textContent = "2026년 1월 1일 이후 고향사랑기부금부터 10만 원 초과~20만 원 이하 구간 공제율이 15% → 40%(지방세 포함 44%)로 올랐습니다.";
      } else if (r.taxProvided && r.taxAmount <= 0) {
        el.heroLabel.textContent = "예상 세액공제 (소득세)";
        el.heroSub.textContent = "결정세액이 0원이면 세액공제는 환급되지 않습니다.";
        el.benefitSub.textContent = "세액공제(지방소득세 포함) " + won(r.totalSaving) + "원 + 답례품 최대 " + won(r.returnGift) + "원";
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "결정세액이 0원입니다 — 세액공제 환급 효과가 없습니다";
        el.verdictSub.textContent = "낼 세금이 없으면 기부금 세액공제로 돌려받을 세금이 없습니다. 고향사랑기부금·정치자금·우리사주 기부금은 이월공제가 안 되고, 특례·일반 기부금만 한도 초과분을 10년 동안 이월해 다음 해에 쓸 수 있습니다.";
      } else if (r.taxProvided && r.excessCredit > 0) {
        el.heroLabel.textContent = "예상 세액공제 (소득세)";
        el.heroSub.textContent = "결정세액 " + won(r.taxAmount) + "원 한도로 " + won(r.usableCredit) + "원만 반영됩니다.";
        el.benefitSub.textContent = "세액공제(지방소득세 포함) " + won(r.totalSaving) + "원 + 답례품 최대 " + won(r.returnGift) + "원";
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "세액공제 " + won(r.credit) + "원 중 " + won(r.excessCredit) + "원은 결정세액 한도를 넘습니다";
        el.verdictSub.textContent = "결정세액(" + won(r.taxAmount) + "원)을 넘는 세액공제는 그해에 다 쓰지 못합니다. 특례·일반 기부금의 한도 초과분은 10년간 이월공제되지만 고향사랑기부금은 이월되지 않습니다.";
      } else {
        el.heroLabel.textContent = "예상 세액공제 (소득세)";
        el.heroSub.textContent = "지방소득세 포함 총 절세액 " + won(r.totalSaving) + "원";
        el.benefitSub.textContent = "세액공제(지방소득세 포함) " + won(r.totalSaving) + "원 + 답례품 최대 " + won(r.returnGift) + "원(기부금의 30%)";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "예상 세액공제 " + won(r.credit) + "원 (지방세 포함 " + won(r.totalSaving) + "원)";
        if (r.hometownInput > 0 && r.hometownCredit > 0) {
          el.verdictSub.textContent = "고향사랑기부금 " + won(r.hometownInput) + "원 중 10만 원까지는 전액(100/110), 10만 원 초과~20만 원 이하는 40%(지방세 포함 44%)" +
            (r.hometownInput > 200000 ? ", 20만 원 초과분은 15%(특별재난지역 30%)" : "") + "가 세액공제됩니다." +
            (r.returnGift > 0 ? " 답례품으로 최대 " + won(r.returnGift) + "원 상당을 받을 수 있습니다." : "");
        } else {
          el.verdictSub.textContent = "특례·일반 기부금 합계 " + won(r.generalBase) + "원에 대해 1,000만 원 이하 15%, 초과분 30%(지방세 포함 16.5%·33%)가 세액공제됩니다.";
        }
      }

      /* ---- 상세 내역 ---- */
      if (r.totalSalary > 0) {
        appendRow("총급여 (비과세 소득 제외)", won(r.totalSalary) + "원");
        appendRow("근로소득금액 (총급여 − 근로소득공제)", won(r.earnedIncome) + "원");
      } else {
        appendRow("총급여", "미입력 — 기부금 공제한도를 적용하지 않았습니다");
      }
      appendRow("고향사랑기부금 기부액", won(r.hometownInput) + "원");
      if (r.hometownInput > 0) {
        appendRow("　공제 대상 (연 2,000만 원 한도" + (r.hasSalary ? "·근로소득금액 한도" : "") + ")", won(r.hometownEligible) + "원");
        appendRow("　10만 원 이하 × 100/110", won(r.hometownParts.first) + "원");
        if (r.hometownEligible > 100000) appendRow("　10만 원 초과~20만 원 이하 × 40%", won(r.hometownParts.second) + "원");
        if (r.hometownEligible > 200000) appendRow("　20만 원 초과분 × " + Math.round(r.hometownParts.thirdRate * 100) + "% (지방세 포함 " + Math.round(r.hometownParts.thirdRate * 110) + "%)", won(r.hometownParts.third) + "원");
        appendRow("　고향사랑기부금 소득세 세액공제", won(r.hometownCredit) + "원", "em");
        if (r.hometownOver > 0) appendRow("　한도 초과(공제 불가, 이월 없음)", won(r.hometownOver) + "원");
      }
      if (r.specialInput + r.generalInput > 0) {
        appendRow("특례(법정)기부금 (국방헌금·위문금품 등)", won(r.specialInput) + "원");
        appendRow("　→ 공제 대상 (근로소득금액 한도)", won(r.specialEligible) + "원");
        appendRow("일반(지정)기부금 (사회복지·교육·종교 등)", won(r.generalInput) + "원");
        if (r.hasSalary) appendRow("　→ 공제한도 (남은 근로소득금액의 30%)", won(r.generalLimit) + "원");
        appendRow("　→ 한도 내 공제 대상", won(r.generalEligible) + "원");
        appendRow("특례·일반 세액공제 대상 합계", won(r.generalBase) + "원");
        appendRow("　→ 특례·일반 기부금 세액공제", won(r.generalCredit) + "원", "em");
        if (r.carryOver > 0) appendRow("　→ 한도 초과분 (10년 이월공제 가능)", won(r.carryOver) + "원");
      }
      appendRow("소득세 세액공제 합계", won(r.credit) + "원", "em");
      appendRow("지방소득세 감소분 (10%)", won(r.localTax) + "원");
      appendRow("지방소득세 포함 총 절세액", won(r.totalSaving) + "원", "em");
      if (r.hometownInput > 0) {
        appendRow("답례품 최대 (기부금의 30%)", won(r.returnGift) + "원");
        appendRow("실질 체감 혜택 (세액공제 + 답례품)", won(r.totalSaving + r.returnGift) + "원", "em");
      }
      if (r.taxProvided) {
        appendRow("결정세액 (입력값)", won(r.taxAmount) + "원");
        appendRow("실제 반영 가능한 세액공제", won(r.usableCredit) + "원");
        if (r.excessCredit > 0) appendRow("결정세액 초과로 못 쓰는 공제", won(r.excessCredit) + "원");
      }

      /* ---- 안내·주의 ---- */
      if (el.decisionNote) {
        if (r.taxProvided && r.taxAmount <= 0) {
          el.decisionNote.hidden = false;
          el.decisionNote.textContent = "결정세액이 0원이면 세액공제로 돌려받을 세금이 없습니다. 고향사랑기부금·정치자금·우리사주 기부금은 이월공제가 되지 않고, 특례·일반 기부금은 한도 초과분을 10년간 이월해 다음 해에 쓸 수 있습니다.";
        } else if (r.taxProvided && r.excessCredit > 0) {
          el.decisionNote.hidden = false;
          el.decisionNote.textContent = "결정세액을 넘는 세액공제 " + won(r.excessCredit) + "원은 그해에 다 쓰지 못합니다. 특례·일반 기부금은 한도 초과분을 10년간 이월할 수 있지만 고향사랑기부금은 이월되지 않습니다.";
        } else {
          el.decisionNote.hidden = true;
          el.decisionNote.textContent = "";
        }
      }
      if (r.hometownInput > 0) {
        appendTip("고향사랑기부금은 주민등록상 거주지를 제외한 지방자치단체에 기부할 수 있고, 개인 연 2,000만 원 한도입니다. 지방소득세까지 합친 세액공제율은 100% · 44% · 16.5%(특별재난지역 33%)이며, 세액공제는 본인만 받고 이월공제는 되지 않습니다.");
      }
      if (r.disaster && r.hometownEligible > 200000) {
        appendTip("특별재난지역 지자체에 선포일부터 3개월 이내 기부한 20만 원 초과분에 30%를 적용했습니다.");
      }
      if (!r.hasSalary && anyDonation) {
        appendTip("총급여를 비워 두면 기부금 공제한도(고향사랑 연 2,000만 원 · 근로소득금액 100%, 일반기부금 근로소득금액의 30%)를 적용하지 않은 참고 금액입니다. 총급여를 넣으면 한도까지 확인합니다.", "warn");
      }
      appendTip("세액공제는 산출세액 한도 안에서만 받습니다. ‘결정세액(낼 세금)’을 입력하면 실제로 반영되는 공제액과 쓰지 못하는 금액을 확인할 수 있습니다.");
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
