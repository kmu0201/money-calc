/* 대출 이자 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("loan-form");
    if (!form || !window.FC) return;

    var el = {
      principal: byId("principal"),
      rate: byId("annual-rate"),
      months: byId("months"),
      useEarly: byId("use-early"),
      earlyFields: byId("early-fields"),
      graduatedFields: byId("graduated-fields"),
      increase: byId("increase-rate"),
      resetBtn: byId("reset-btn"),
      paidMonths: byId("paid-months"),
      repay: byId("repay-amount"),
      feeRate: byId("fee-rate"),
      feeExempt: byId("fee-exempt"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      methodLabel: byId("method-label"),
      totalInterest: byId("total-interest"),
      totalPayment: byId("total-payment"),
      interestShare: byId("interest-share"),
      scheduleBody: byId("schedule-body"),
      scheduleCaption: byId("schedule-caption"),
      sumPayment: byId("sum-payment"),
      sumPrincipal: byId("sum-principal"),
      sumInterest: byId("sum-interest"),
      earlyResult: byId("early-result"),
      earlyBalance: byId("early-balance"),
      earlyFee: byId("early-fee"),
      earlySaved: byId("early-saved"),
      earlyNet: byId("early-net"),
      earlyNote: byId("early-note")
    };

    var METHOD_LABEL = { equal: "원리금균등", equalPrincipal: "원금균등", bullet: "만기일시", graduated: "체증식" };

    function method() {
      var checked = form.querySelector('input[name="method"]:checked');
      return checked ? checked.value : "equal";
    }

    function readInput() {
      return {
        principal: CalcHub.wonValue(el.principal),
        annualRate: Number(el.rate.value) || 0,
        months: Math.min(600, Math.max(1, Math.round(Number(el.months.value) || 0))),
        method: method(),
        annualIncrease: el.increase && el.increase.value !== "" ? Number(el.increase.value) : null
      };
    }

    function syncMethodFields() {
      if (el.graduatedFields) el.graduatedFields.classList.toggle("hidden", method() !== "graduated");
    }

    function renderSchedule(schedule) {
      var rows = schedule.rows;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + r.month + "</td><td>" + won(r.payment) + "</td><td>" +
          won(r.principal) + "</td><td>" + won(r.interest) + "</td><td>" + won(r.balance) + "</td>";
        frag.appendChild(tr);
      }
      el.scheduleBody.innerHTML = "";
      el.scheduleBody.appendChild(frag);
      el.sumPayment.textContent = won(schedule.totalPayment);
      el.sumPrincipal.textContent = won(schedule.principal);
      el.sumInterest.textContent = won(schedule.totalInterest);
      el.scheduleCaption.textContent = rows.length + "회차 납입 내역 (원)";
    }

    function renderEarly(input, schedule) {
      if (!el.useEarly.checked) {
        el.earlyResult.classList.add("hidden");
        return;
      }
      var result = FC.loanEarlyRepayment({
        principal: input.principal,
        annualRate: input.annualRate,
        months: input.months,
        method: input.method,
        annualIncrease: input.annualIncrease,
        paidMonths: Number(el.paidMonths.value) || 1,
        repayAmount: CalcHub.wonValue(el.repay),
        feeRate: Number(el.feeRate.value) || 0,
        feeExempt: el.feeExempt.checked
      });
      el.earlyResult.classList.remove("hidden");
      el.earlyBalance.textContent = won(result.balanceAfterPaid);
      el.earlyFee.textContent = won(result.fee);
      el.earlySaved.textContent = won(result.interestSaved);
      el.earlyNet.textContent = won(result.netBenefit);

      var note;
      if (result.repayAmount <= 0) {
        note = "중도상환 금액을 입력하면 수수료와 이자 절감액을 계산합니다.";
      } else if (result.netBenefit >= 0) {
        note = "지금 " + won(result.repayAmount) + "원을 갚으면 수수료 " + won(result.fee) +
          "원을 내고도 이자 " + won(result.interestSaved) + "원을 아껴, 순이득은 " + won(result.netBenefit) + "원입니다.";
      } else {
        note = "지금 갚으면 아끼는 이자(" + won(result.interestSaved) + "원)보다 수수료(" + won(result.fee) +
          "원)가 커서 " + won(-result.netBenefit) + "원 손해입니다. 남은 기간이 짧을수록 이런 경우가 생깁니다.";
      }
      if (el.feeExempt.checked) note += " 수수료 면제 조건을 선택해 수수료는 0원으로 계산했습니다.";
      el.earlyNote.textContent = note;
    }

    function render() {
      var input = readInput();
      el.methodLabel.textContent = METHOD_LABEL[input.method];

      if (input.principal <= 0) {
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "대출 금액을 입력해 주세요.";
        el.totalInterest.textContent = "0";
        el.totalPayment.textContent = "0";
        el.interestShare.textContent = "0.0";
        el.scheduleBody.innerHTML = "";
        el.earlyResult.classList.add("hidden");
        return;
      }

      var schedule = FC.loanSchedule(input);

      if (input.method === "bullet") {
        el.heroLabel.textContent = "매달 내는 이자";
        el.heroValue.textContent = won(schedule.rows[0].interest);
        el.heroSub.textContent = "만기(" + input.months + "개월)에 원금 " + won(input.principal) + "원을 함께 상환합니다.";
      } else if (input.method === "equalPrincipal") {
        el.heroLabel.textContent = "첫 달 납입액";
        el.heroValue.textContent = won(schedule.firstPayment);
        el.heroSub.textContent = "매달 원금 " + won(schedule.rows[0].principal) + "원씩 갚아, 마지막 달은 " +
          won(schedule.lastPayment) + "원입니다.";
      } else if (input.method === "graduated") {
        el.heroLabel.textContent = "첫 달 납입액";
        el.heroValue.textContent = won(schedule.firstPayment);
        el.heroSub.textContent = "매년 " + schedule.annualIncrease + "%씩 늘어 마지막 해는 " +
          won(schedule.lastPayment) + "원이 됩니다. 매달 같은 금액인 원리금균등보다 초기 부담이 가볍습니다.";
      } else {
        el.heroLabel.textContent = "월 납입액";
        el.heroValue.textContent = won(schedule.firstPayment);
        el.heroSub.textContent = input.months + "개월 동안 매달 같은 금액을 냅니다. 총 상환액 " +
          won(schedule.totalPayment) + "원";
      }

      el.totalInterest.textContent = won(schedule.totalInterest);
      el.totalPayment.textContent = won(schedule.totalPayment);
      el.interestShare.textContent = schedule.totalPayment > 0
        ? ((schedule.totalInterest / schedule.totalPayment) * 100).toFixed(1)
        : "0.0";

      renderSchedule(schedule);
      renderEarly(input, schedule);
    }

    form.addEventListener("input", render);
    form.addEventListener("change", function (e) {
      if (e.target && e.target.id === "use-early") {
        el.earlyFields.classList.toggle("hidden", !el.useEarly.checked);
      }
      syncMethodFields();
      render();
    });
    /* '계산하기' 버튼 없이 입력하는 즉시 계산합니다.
       Enter 입력으로 폼이 제출되어 페이지가 새로고침되는 것만 막습니다. */
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    if (el.resetBtn) {
      el.resetBtn.addEventListener("click", function () {
        form.reset();
        el.earlyFields.classList.add("hidden");
        syncMethodFields();
        render();
      });
    }

    el.earlyFields.classList.add("hidden");
    syncMethodFields();
    render();
  });
})();
