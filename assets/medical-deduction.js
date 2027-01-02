/* 의료비 세액공제 계산기 페이지 스크립트 (2026년 귀속 · 소득세법 §59의4②, 시행령 §118의5)
 *  - 계산 로직은 assets/calc-core.js 의 FC.medicalDeduction (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (innerHTML에 값을 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("md-form");
    if (!form || !window.FC || !FC.medicalDeduction) return;

    var el = {
      totalSalary: byId("total-salary"),
      general: byId("general"),
      special: byId("special"),
      premature: byId("premature"),
      infertility: byId("infertility"),
      glasses: byId("glasses"),
      glassesPersons: byId("glasses-persons"),
      postpartum: byId("postpartum"),
      postpartumCount: byId("postpartum-count"),
      reimbursement: byId("reimbursement"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statThreshold: byId("stat-threshold"),
      statMedicalTotal: byId("stat-medical-total"),
      statEligible: byId("stat-eligible"),
      statCredit: byId("stat-credit"),
      statTotal: byId("stat-total"),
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
        general: CalcHub.wonValue(el.general),
        special: CalcHub.wonValue(el.special),
        premature: CalcHub.wonValue(el.premature),
        infertility: CalcHub.wonValue(el.infertility),
        glasses: CalcHub.wonValue(el.glasses),
        glassesPersons: Number(el.glassesPersons ? el.glassesPersons.value : 1) || 1,
        postpartum: CalcHub.wonValue(el.postpartum),
        postpartumCount: Number(el.postpartumCount ? el.postpartumCount.value : 1) || 1,
        reimbursement: CalcHub.wonValue(el.reimbursement)
      };
    }

    function render() {
      var r = FC.medicalDeduction(readInput());
      el.detailBody.innerHTML = "";
      el.tips.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");

      el.sectionBadge.textContent = r.totalSalary > 0
        ? "총급여 3% 문턱 " + won(r.threshold) + "원"
        : "2026년 귀속 의료비 세액공제";

      el.heroValue.textContent = won(r.credit);
      el.statThreshold.textContent = won(r.threshold);
      el.statMedicalTotal.textContent = won(r.medicalTotal);
      el.statEligible.textContent = won(r.totalEligible);
      el.statCredit.textContent = won(r.credit);
      el.statTotal.textContent = won(r.totalSaving);

      if (r.totalSalary <= 0 && r.medicalTotal <= 0) {
        el.heroLabel.textContent = "예상 의료비 세액공제 (소득세)";
        el.heroSub.textContent = "총급여와 의료비를 넣으면 총급여 3% 초과분에 대한 세액공제액을 계산합니다.";
        el.verdictTitle.textContent = "총급여와 의료비를 입력해 주세요";
        el.verdictSub.textContent = "의료비 세액공제는 총급여의 3%를 넘는 의료비부터 15%(난임 30%·미숙아 20%)를 세금에서 빼 줍니다. 실손의료보험금은 먼저 빼고 넣으세요.";
      } else if (r.totalSalary <= 0) {
        el.heroLabel.textContent = "예상 의료비 세액공제 (소득세)";
        el.heroSub.textContent = "총급여를 입력하면 3% 문턱(" + won(r.threshold) + "원)과 공제 대상 금액을 정확히 계산합니다.";
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "총급여를 입력해 주세요";
        el.verdictSub.textContent = "총급여의 3%가 공제 시작 문턱이라 총급여 없이는 세액공제액을 확정할 수 없습니다.";
      } else if (r.credit <= 0) {
        el.heroLabel.textContent = "예상 의료비 세액공제 (소득세)";
        el.heroSub.textContent = "총급여 3% 문턱 " + won(r.threshold) + "원에 아직 " + won(r.thresholdUnmet) + "원 모자랍니다.";
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "아직 총급여 3% 문턱에 " + won(r.thresholdUnmet) + "원 못 미칩니다";
        el.verdictSub.textContent = "총급여 " + won(r.totalSalary) + "원의 3%는 " + won(r.threshold) + "원입니다. 실손보험금을 뺀 의료비가 이 금액을 넘어야 초과분부터 15%를 돌려받습니다.";
      } else if (r.generalCapCut > 0) {
        el.heroLabel.textContent = "예상 의료비 세액공제 (소득세)";
        el.heroSub.textContent = "지방소득세 포함 약 " + won(r.totalSaving) + "원 · 일반 의료비는 연 700만 원 한도 적용";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "의료비 세액공제 " + won(r.credit) + "원 (지방세 포함 " + won(r.totalSaving) + "원)";
        el.verdictSub.textContent = "일반 부양가족 의료비는 공제 대상금액이 연 700만 원으로 제한되어 " + won(r.generalCapCut) +
          "원은 한도 초과로 빠졌습니다. 본인·65세 이상·6세 이하·장애인 의료비는 한도가 없습니다.";
      } else {
        el.heroLabel.textContent = "예상 의료비 세액공제 (소득세)";
        el.heroSub.textContent = "지방소득세 포함 약 " + won(r.totalSaving) + "원 · 공제 대상 의료비 " + won(r.totalEligible) + "원";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "의료비 세액공제 " + won(r.credit) + "원 (지방세 포함 " + won(r.totalSaving) + "원)";
        el.verdictSub.textContent = "총급여 3% 문턱 " + won(r.threshold) + "원을 넘은 " + won(r.totalEligible) + "원에 대해 15%" +
          (r.prematureEligible > 0 || r.infertilityEligible > 0 ? "·난임 30%·미숙아 20%" : "") + "를 세금에서 뺍니다.";
      }

      /* ---- 상세 내역 ---- */
      appendRow("총급여 (비과세 소득 제외)", won(r.totalSalary) + "원");
      appendRow("총급여 3% 문턱 (이 금액 초과분부터 공제)", won(r.threshold) + "원");
      appendRow("의료비 지출 합계 (입력값 기준)", won(r.medicalTotal) + "원");
      if (r.glasses > 0) appendRow("안경·콘택트렌즈 (" + r.glassesPersons + "명 × 50만 원 한도)", won(r.glassesCapped) + "원 인정");
      if (r.postpartum > 0) appendRow("산후조리원 (" + r.postpartumCount + "회 × 200만 원 한도)", won(r.postpartumCapped) + "원 인정");
      if (r.reimbursement > 0) appendRow("실손의료보험금 등 차감", "−" + won(r.reimbursement) + "원");
      appendRow("① 일반 부양가족 의료비 (문턱 차감 후)", won(r.generalAfterThreshold) + "원");
      if (r.cutGeneral > 0) appendRow("　→ 총급여 3% 문턱 차감", "−" + won(r.cutGeneral) + "원");
      if (r.generalCapCut > 0) appendRow("　→ 700만 원 한도 초과 (공제 제외)", "−" + won(r.generalCapCut) + "원");
      appendRow("　→ ① 공제 대상", won(r.generalEligible) + "원");
      appendRow("② 본인·65세 이상·6세 이하·장애인", won(r.specialInput) + "원");
      if (r.cutSpecial > 0) appendRow("　→ 문턱 부족분을 ②에서 차감", "−" + won(r.cutSpecial) + "원");
      appendRow("　→ ② 공제 대상 (한도 없음)", won(r.specialEligible) + "원");
      if (r.premature > 0) {
        appendRow("③ 미숙아·선천성이상아 (20%)", won(r.prematureInput) + "원");
        if (r.cutPremature > 0) appendRow("　→ 문턱 부족분을 ③에서 차감", "−" + won(r.cutPremature) + "원");
        appendRow("　→ ③ 공제 대상 (한도 없음)", won(r.prematureEligible) + "원");
      }
      if (r.infertility > 0) {
        appendRow("④ 난임시술비 (30%)", won(r.infertilityInput) + "원");
        if (r.cutInfertility > 0) appendRow("　→ 문턱 부족분을 ④에서 차감", "−" + won(r.cutInfertility) + "원");
        appendRow("　→ ④ 공제 대상 (한도 없음)", won(r.infertilityEligible) + "원");
      }
      appendRow("공제 대상 의료비 합계", won(r.totalEligible) + "원", "em");
      appendRow("세액공제 (일반·특정 대상 15%)", won(r.creditGeneral) + "원");
      if (r.prematureEligible > 0) appendRow("세액공제 (미숙아·선천성이상아 20%)", won(r.creditPremature) + "원");
      if (r.infertilityEligible > 0) appendRow("세액공제 (난임시술비 30%)", won(r.creditInfertility) + "원");
      appendRow("소득세 세액공제 합계", won(r.credit) + "원", "em");
      appendRow("지방소득세 감소분 (세액공제액의 10%)", won(r.localTax) + "원");
      appendRow("지방소득세 포함 절세액", won(r.totalSaving) + "원", "em");

      /* ---- 안내·주의 ---- */
      if (r.totalSalary > 0 && r.totalSalary > 80000000) {
        appendTip("총급여가 " + won(r.totalSalary) + "원으로 높을수록 3% 문턱이 커집니다. 대신 본인·65세 이상·6세 이하·장애인·산정특례 의료비와 난임시술비는 700만 원 한도가 없습니다.");
      }
      if (r.reimbursement > 0) {
        appendTip("실손의료보험금은 지급 원인이 된 의료비를 지출한 과세연도의 의료비에서 차감합니다. 실제 수령한 금액을 빼지 않으면 과다공제로 가산세가 붙을 수 있습니다.");
      }
      if (r.thresholdUnmet > 0 && r.medicalTotal > 0) {
        appendTip("아직 총급여 3% 문턱까지 " + won(r.thresholdUnmet) + "원 남았습니다. 연말까지 병원비·약값을 쓸 계획이라면 미리 결제하는 것도 방법입니다(지출연도 기준).", "warn");
      }
      appendTip("의료비 지출액은 총급여 3% 문턱만 본인 것이고, 실제 세액공제는 산출세액 한도 안에서 받습니다. 낼 세금이 없으면 공제되지 않습니다.");
      appendTip("안경·콘택트렌즈(1인당 연 50만 원)와 산후조리원(출산 1회당 200만 원)은 이 계산기에서 일반 부양가족 의료비로 합산합니다.");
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
