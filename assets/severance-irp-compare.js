/* 퇴직금 일시금 vs IRP 연금 수령 세금 비교 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.severanceIrpCompare (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }
  function pct(n) { return (Math.round(Number(n) * 100) / 100) + "%"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("irp-form");
    if (!form || !window.FC || !FC.severanceIrpCompare) return;

    var el = {
      severancePay: byId("severance-pay"),
      serviceYears: byId("service-years"),
      pensionYears: byId("pension-years"),
      annualReturn: byId("annual-return"),
      startAge: byId("start-age"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statLumpTax: byId("stat-lump-tax"),
      statIrpTax: byId("stat-irp-tax"),
      statReduction: byId("stat-reduction"),
      statPensionTotal: byId("stat-pension-total"),
      statEarnings: byId("stat-earnings"),
      statNetGain: byId("stat-net-gain"),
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
      return {
        severancePay: CalcHub.wonValue(el.severancePay),
        serviceYears: Number(el.serviceYears ? el.serviceYears.value : 0) || 0,
        pensionYears: Number(el.pensionYears ? el.pensionYears.value : 10) || 10,
        annualReturn: Number(el.annualReturn ? el.annualReturn.value : 0) || 0,
        startAge: Number(el.startAge ? el.startAge.value : 60) || 60
      };
    }

    function render() {
      var input = readInput();
      var r = FC.severanceIrpCompare(input);
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.gross <= 0) {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "퇴직금을 입력해 주세요";
        el.verdictSub.textContent = "퇴직금(세전)과 근속연수를 넣으면 일시금과 IRP 연금 수령의 세금을 비교합니다.";
      } else if (r.taxSaved > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "IRP 연금 수령 — 퇴직소득세 " + r.reductionPct + "% 감면, " + won(r.taxSaved) + " 절세";
        el.verdictSub.textContent = "연금 수령 기간이 " + r.pensionYears + "년이라 퇴직소득세를 " + r.reductionPct + "% 감면받습니다. " +
          "운용수익 " + won(r.earnings) + "에는 연금소득세 " + pct(r.pensionTaxRate * 100) + "(" + won(r.earningsTax) + ")가 붙습니다." +
          (r.overPensionLimit ? " 연 1,500만 원을 넘는 해에는 다른 사적연금과 합산해 종합과세될 수 있습니다." : "");
      } else {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "퇴직금이 없어 비교할 세금이 없어요";
        el.verdictSub.textContent = "퇴직금을 입력하면 일시금 세금과 IRP 연금 수령 세금을 비교합니다.";
      }

      el.hero.classList.add("accent");
      el.heroValue.textContent = CalcHub.formatWon(r.taxSaved);
      el.heroSub.textContent = "퇴직소득세 기준 — 일시금 " + won(r.lumpSumTax) + " → 연금 " + won(r.deferredTotal) + " (" + r.reductionPct + "% 감면)";

      el.statLumpTax.textContent = won(r.lumpSumTax);
      el.statIrpTax.textContent = won(r.deferredTotal);
      el.statReduction.textContent = r.reductionPct + "% 감면";
      el.statPensionTotal.textContent = won(r.totalPension);
      el.statEarnings.textContent = won(r.earnings);
      el.statNetGain.textContent = (r.netGain >= 0 ? "+" : "−") + won(Math.abs(r.netGain));

      appendRow("퇴직금(세전)", won(r.gross));
      appendRow("근속연수", r.serviceYears + "년 (1년 미만은 1년으로 계산)");
      appendRow("근속연수 공제", won(r.base.yearsDeduction));
      appendRow("퇴직소득금액 (퇴직금 − 근속연수 공제)", won(r.base.retirementIncome));
      appendRow("환산급여 (퇴직소득금액 ÷ 근속연수 × 12)", won(r.base.convertedSalary));
      appendRow("환산급여 공제", won(r.base.convertedDeduction));
      appendRow("과세표준 (환산급여 − 환산급여 공제)", won(r.base.taxBase));
      appendRow("퇴직소득세 산출세액 (기본세율 × 근속연수 ÷ 12)", won(r.base.tax), "em");
      appendRow("지방소득세 (퇴직소득세의 10%)", won(r.base.localTax));
      appendRow("일시금 퇴직소득세 합계", won(r.lumpSumTax), "em");
      appendRow("IRP 연금 수령 기간 / 감면율", r.pensionYears + "년 / " + r.reductionPct + "% 감면 (" + Math.round(r.ratio * 100) + "% 과세)");
      appendRow("IRP 이연퇴직소득세 (감면 적용)", won(r.deferredTax));
      appendRow("IRP 지방소득세", won(r.deferredLocal));
      appendRow("IRP 퇴직소득세 합계 (감면 후)", won(r.deferredTotal), "em");
      appendRow("연금 수령 총액 (연 수익률 " + r.annualReturn + "%, " + r.startAge + "세 시작)", won(r.totalPension));
      appendRow("그중 운용수익", won(r.earnings));
      appendRow("운용수익 연금소득세 (" + r.startAge + "세 · " + pct(r.pensionTaxRate * 100) + ")", won(r.earningsTax));
      appendRow("IRP 연금 세금 합계 (이연퇴직소득세 + 운용수익세)", won(r.irpTaxTotal));
      appendRow("세후 총수령 — 일시금", won(r.lumpSumNet));
      appendRow("세후 총수령 — IRP 연금", won(r.irpNet));
      appendRow("세후 총수령 차이 (IRP 연금 − 일시금)", (r.netGain >= 0 ? "+" : "−") + won(Math.abs(r.netGain)), "em");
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
