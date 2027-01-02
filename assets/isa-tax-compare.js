/* ISA 절세 효과 비교 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.isaTaxCompare (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("isa-form");
    if (!form || !window.FC || !FC.isaTaxCompare) return;

    var el = {
      accountType: byId("account-type"),
      principal: byId("principal"),
      annualRate: byId("annual-rate"),
      years: byId("years"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statProfit: byId("stat-profit"),
      statGeneral: byId("stat-general"),
      statIsa: byId("stat-isa"),
      statSaving: byId("stat-saving"),
      statRate: byId("stat-rate"),
      statBalance: byId("stat-balance"),
      detailBody: byId("detail-body")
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

    function readInput() {
      var t = el.accountType ? el.accountType.value : "general";
      return {
        accountType: t === "lowIncome" ? "lowIncome" : "general",
        principal: CalcHub.wonValue(el.principal),
        annualRate: Number(el.annualRate ? el.annualRate.value : 0) || 0,
        years: Number(el.years ? el.years.value : 3) || 3
      };
    }

    function render() {
      var blankMain = String(el.principal.value || "").trim() === "" ||
        String(el.annualRate ? el.annualRate.value : "").trim() === "" ||
        String(el.years ? el.years.value : "").trim() === "";
      if (blankMain) {
        /* 빈 입력: 0원 손익으로 계산한 결과를 보여 주지 않고 입력 안내만 표시한다 */
        el.detailBody.innerHTML = "";
        el.verdictCard.classList.remove("is-good", "is-bad");
        el.hero.classList.remove("accent", "is-loss");
        el.verdictTitle.textContent = "ISA 절세액을 계산해 보세요";
        el.verdictSub.textContent = "납입원금·연 기대수익률·운용 기간(3년 이상)을 입력하면 일반 계좌와 ISA의 세금 차이를 비교합니다.";
        el.heroValue.textContent = "–";
        el.heroSub.textContent = "세 항목을 입력하면 예상 절세액이 표시됩니다.";
        el.statProfit.textContent = "–";
        el.statGeneral.textContent = "–";
        el.statIsa.textContent = "–";
        el.statSaving.textContent = "–";
        el.statRate.textContent = "–";
        el.statBalance.textContent = "–";
        return;
      }
      var input = readInput();
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      var r = FC.isaTaxCompare(input);

      /* 비현실적 초대형 입력(1e15 이상)은 지수 표기(e+)가 나오므로 계산하지 않고 상한 안내만 보여 줍니다. */
      if (input.principal >= 1e15 || !isFinite(r.balance) || r.balance >= 1e20) {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "금액이 너무 커 계산할 수 없어요";
        el.verdictSub.textContent = "납입원금 1,000조 원(1,000,000,000,000,000원) 이상은 상한을 넘어 계산하지 않습니다. 그보다 작은 금액을 입력해 주세요.";
        el.heroValue.textContent = "–";
        el.heroSub.textContent = "입력 상한 — 1,000조 원 미만";
        el.statProfit.textContent = "–";
        el.statGeneral.textContent = "–";
        el.statIsa.textContent = "–";
        el.statSaving.textContent = "–";
        el.statRate.textContent = "–";
        el.statBalance.textContent = "–";
        appendRow("입력 상한", "1,000조 원 미만으로 입력해 주세요", "em");
        return;
      }

      if (r.loss || r.profit <= 0) {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "예상 순이익 0원 — 낼 세금이 없어요";
        el.verdictSub.textContent = "납입원금과 기대수익률을 바꿔 보세요. 손실이 난 해에는 ISA 손익통산과 비과세 한도를 다음 기간으로 넘길 수 없습니다.";
      } else if (r.saving > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = r.accountTypeName + " ISA — 세금 " + won(r.chosen.tax) + ", " + won(r.saving) + " 절세";
        el.verdictSub.textContent = "같은 순이익 " + won(r.profit) + "을 일반 계좌에서 얻으면 " + won(r.generalAccountTax) +
          "을 냅니다. ISA는 " + won(r.chosen.exemptProfit) + "까지 비과세, 초과분 " + won(r.chosen.taxableProfit) + "에만 9.9%를 적용합니다.";
      } else {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "ISA 절세 효과 없음";
        el.verdictSub.textContent = "입력한 조건에서는 일반 계좌와 세금 차이가 없습니다.";
      }

      el.hero.classList.add("accent");
      el.heroValue.textContent = CalcHub.formatWon(r.saving);
      el.heroSub.textContent = "일반 계좌 세금 " + won(r.generalAccountTax) + " → ISA 세금 " + won(r.chosen.tax) + " (" + r.accountTypeName + ", " + r.years + "년)";

      el.statProfit.textContent = won(r.profit);
      el.statGeneral.textContent = won(r.generalAccountTax);
      el.statIsa.textContent = won(r.chosen.tax);
      el.statSaving.textContent = won(r.saving);
      el.statRate.textContent = (Math.round(r.chosen.effectiveRatePct * 100) / 100) + "%";
      el.statBalance.textContent = won(r.balance);

      appendRow("ISA 유형", r.accountTypeName + " (비과세 한도 " + won(r.chosen.limit) + ")");
      appendRow("납입원금", won(r.principal));
      appendRow("연 기대수익률", r.annualRate + "% (복리 가정)");
      appendRow("운용 기간", r.years + "년 (의무가입 3년 이상)");
      appendRow("예상 순이익 (손익통산 후 과세대상)", won(r.profit), "em");
      appendRow("일반 계좌 세금 (15.4% = 소득세 14% + 지방소득세 1.4%)", won(r.generalAccountTax));
      appendRow("ISA 비과세 적용", won(r.chosen.exemptProfit));
      appendRow("ISA 과세대상 (비과세 한도 초과)", won(r.chosen.taxableProfit));
      appendRow("ISA 세금 (초과분 × 9.9% = 소득세 9% + 지방소득세 0.9%)", won(r.chosen.tax), "em");
      appendRow("ISA 절세액 (" + r.accountTypeName + ")", won(r.saving), "em");
      appendRow("유형별 비교 — 일반형 ISA 절세액", won(r.generalType.saving) + " (세금 " + won(r.generalType.tax) + ")");
      appendRow("유형별 비교 — 서민형·농어민형 ISA 절세액", won(r.lowIncomeType.saving) + " (세금 " + won(r.lowIncomeType.tax) + ")");
      appendRow("만기 후 60일 내 연금계좌 전환 시 추가 세액공제 한도", won(r.conversionCredit) + " (전환액의 10%, 최대 " + won(r.conversionCreditMax) + ")");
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
