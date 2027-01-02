/* 대환(갈아타기) 손익분기 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }
  function signedWon(n) {
    var v = Math.round(Number(n) || 0);
    return (v > 0 ? "+" : "") + won(v);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("refinance-form");
    if (!form || !window.FC) return;

    var el = {
      principal: byId("principal"),
      oldRate: byId("old-rate"),
      months: byId("months"),
      newRate: byId("new-rate"),
      feeRate: byId("fee-rate"),
      feeMode: byId("fee-mode"),
      feeYears: byId("fee-years"),
      extraCost: byId("extra-cost"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statMonthly: byId("stat-monthly"),
      statOldInterest: byId("stat-old-interest"),
      statNewInterest: byId("stat-new-interest"),
      statCost: byId("stat-cost"),
      statBreakEven: byId("stat-breakeven"),
      detailBody: byId("detail-body"),
      yearlyBody: byId("yearly-body")
    };

    var METHOD_LABEL = { equal: "원리금균등", equalPrincipal: "원금균등", bullet: "만기일시" };

    function method() {
      var checked = form.querySelector('input[name="method"]:checked');
      return checked ? checked.value : "equal";
    }

    function readInput() {
      return {
        principal: CalcHub.wonValue(el.principal),
        oldRate: Number(el.oldRate.value) || 0,
        newRate: Number(el.newRate.value) || 0,
        months: Math.min(600, Math.max(1, Math.round(Number(el.months.value) || 0))),
        method: method(),
        feeRate: Number(el.feeRate.value) || 0,
        feeMode: el.feeMode.value === "exempt" ? "exempt" : "prorated",
        feeYears: Number(el.feeYears.value) || 3,
        extraCost: CalcHub.wonValue(el.extraCost)
      };
    }

    /* 결과 표는 사용자 입력을 섞지 않지만, 숫자도 textContent로만 넣는다. */
    function makeCell(text, cls) {
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = text;
      return td;
    }

    function appendRow(tbody, cells) {
      var tr = document.createElement("tr");
      for (var i = 0; i < cells.length; i++) tr.appendChild(makeCell(cells[i][0], cells[i][1]));
      tbody.appendChild(tr);
    }

    function feeRatioText(r) {
      if (r.feeMode === "exempt") return "면제 적용(0원)";
      if (r.feeRatio >= 1) {
        return "잔여 " + r.months + "개월 ≥ 약정 " + r.feeYears + "년 → 수수료율 100%";
      }
      return "잔여 " + r.months + "개월 ÷ 약정 " + r.feeYears + "년 → " + (r.feeRatio * 100).toFixed(1) + "%";
    }

    function breakEvenText(r) {
      if (r.breakEvenMonth === null) return "기간 내 회수 불가";
      if (r.breakEvenMonth === 0) return "즉시 (비용 없음)";
      return r.breakEvenMonth + "개월 차";
    }

    function monthlyLabel(r, which) {
      if (r.method === "bullet") return which === "old" ? "기존 유지 월 이자" : "대환 후 월 이자";
      if (r.method === "equalPrincipal") return which === "old" ? "기존 유지 첫 달 납입액" : "대환 후 첫 달 납입액";
      return which === "old" ? "기존 유지 월 납입액" : "대환 후 월 납입액";
    }

    function render() {
      var input = readInput();
      var r = FC.refinance(input);

      el.detailBody.innerHTML = "";
      el.yearlyBody.innerHTML = "";

      if (r.principal <= 0) {
        el.verdictCard.classList.remove("is-good", "is-bad");
        el.verdictTitle.textContent = "대출 조건을 입력해 주세요";
        el.verdictSub.textContent = "남은 대출 원금을 넣으면 갈아타는 게 유리한지 판정합니다.";
        el.hero.classList.remove("accent", "is-loss");
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "남은 대출 원금을 입력해 주세요.";
        el.statMonthly.textContent = "0";
        el.statOldInterest.textContent = "0";
        el.statNewInterest.textContent = "0";
        el.statCost.textContent = "0";
        el.statBreakEven.textContent = "-";
        return;
      }

      /* 판정 카드와 순절감액 강조 */
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");
      if (r.verdict === "switch") {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "갈아타는 게 유리합니다";
        el.verdictSub.textContent = "총이자 " + won(r.interestSaving) + "원이 줄어 전환비용 " + won(r.switchingCost) +
          "원을 빼고도 " + won(r.netSaving) + "원이 남습니다. " +
          (r.breakEvenMonth === 0
            ? "전환비용이 없어 첫 달부터 바로 이득입니다."
            : "누적 절감액이 " + r.breakEvenMonth + "개월 차에 전환비용을 넘어섭니다.");
        el.hero.classList.add("accent");
      } else if (r.verdict === "stay") {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "유지하는 게 유리합니다";
        if (r.interestSaving >= 0) {
          el.verdictSub.textContent = "총이자 절감액 " + won(r.interestSaving) + "원이 전환비용 " + won(r.switchingCost) +
            "원보다 " + won(-r.netSaving) + "원 적습니다. 남은 기간에 비용을 회수하지 못하거나 오히려 손해입니다.";
        } else {
          el.verdictSub.textContent = "신규 금리가 기존보다 높아 이자가 오히려 " + won(-r.interestSaving) + "원 늘어납니다. 전환비용 " +
            won(r.switchingCost) + "원까지 합치면 " + won(-r.netSaving) + "원 손해입니다.";
        }
        el.hero.classList.add("is-loss");
      } else {
        el.verdictTitle.textContent = "갈아타나 유지하나 같습니다";
        el.verdictSub.textContent = "총이자 절감액과 전환비용이 같아 순차이가 0원입니다.";
      }

      el.heroValue.textContent = signedWon(r.netSaving);
      el.heroSub.textContent = "총이자 절감 " + won(r.interestSaving) + "원 − 전환비용 " + won(r.switchingCost) +
        "원 · " + METHOD_LABEL[r.method];

      el.statMonthly.textContent = signedWon(r.monthlySaving);
      el.statOldInterest.textContent = won(r.oldTotalInterest);
      el.statNewInterest.textContent = won(r.newTotalInterest);
      el.statCost.textContent = won(r.switchingCost);
      el.statBreakEven.textContent = breakEvenText(r);

      /* 상세 내역 */
      appendRow(el.detailBody, [[monthlyLabel(r, "old"), ""], [won(r.oldMonthly) + "원", ""]]);
      appendRow(el.detailBody, [[monthlyLabel(r, "new"), ""], [won(r.newMonthly) + "원", ""]]);
      appendRow(el.detailBody, [["월 납입금 절감액" + (r.method === "equal" ? "" : " (첫 달 기준)"), ""], [signedWon(r.monthlySaving) + "원", "em"]]);
      appendRow(el.detailBody, [["기존 유지 총이자", ""], [won(r.oldTotalInterest) + "원", ""]]);
      appendRow(el.detailBody, [["대환 후 총이자", ""], [won(r.newTotalInterest) + "원", ""]]);
      appendRow(el.detailBody, [["총이자 절감액", ""], [won(r.interestSaving) + "원", "em"]]);
      appendRow(el.detailBody, [["중도상환수수료 (" + feeRatioText(r) + ")", ""], [won(r.fee) + "원", ""]]);
      appendRow(el.detailBody, [["인지세·기타 부대비용", ""], [won(r.extraCost) + "원", ""]]);
      appendRow(el.detailBody, [["전환비용 합계", ""], [won(r.switchingCost) + "원", ""]]);
      appendRow(el.detailBody, [["순절감액 (이자 절감 − 전환비용)", ""], [signedWon(r.netSaving) + "원", r.netSaving >= 0 ? "em" : ""]]);

      /* 연도별 누적 비교 */
      for (var i = 0; i < r.yearly.length; i++) {
        var y = r.yearly[i];
        appendRow(el.yearlyBody, [
          [y.year + "년차 (" + y.fromMonth + "~" + y.toMonth + "개월)", ""],
          [won(y.oldInterest), ""],
          [won(y.newInterest), ""],
          [won(y.savedInterest), ""],
          [signedWon(y.cumulativeNet) + "원", y.cumulativeNet >= 0 ? "em" : ""]
        ]);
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
