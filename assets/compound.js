/* 예적금 복리 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }
  function won2(n) { return Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("savings-form");
    if (!form || !window.FC) return;

    var el = {
      principalField: byId("principal-field"),
      monthlyField: byId("monthly-field"),
      principal: byId("principal"),
      monthly: byId("monthly"),
      rate: byId("rate"),
      months: byId("months"),
      tax: byId("tax"),
      badge: byId("product-badge"),
      maturity: byId("maturity"),
      maturitySub: byId("maturity-sub"),
      grossInterest: byId("gross-interest"),
      taxAmount: byId("tax-amount"),
      netInterest: byId("net-interest"),
      effectiveRate: byId("effective-rate"),
      compare: byId("tax-compare"),
      detail: byId("detail-body")
    };

    function type() {
      var checked = form.querySelector('input[name="type"]:checked');
      return checked ? checked.value : "deposit";
    }
    function compound() {
      var checked = form.querySelector('input[name="compound"]:checked');
      return checked ? checked.value === "monthly" : false;
    }

    function row(label, value, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + value + "</td></tr>";
    }

    function render() {
      var isDeposit = type() === "deposit";
      el.principalField.classList.toggle("hidden", !isDeposit);
      el.monthlyField.classList.toggle("hidden", isDeposit);

      var input = {
        type: isDeposit ? "deposit" : "savings",
        principal: CalcHub.wonValue(el.principal),
        monthly: CalcHub.wonValue(el.monthly),
        annualRate: Number(el.rate.value) || 0,
        months: Math.max(1, Math.round(Number(el.months.value) || 0)),
        compound: compound(),
        tax: el.tax.value
      };
      var s = FC.savings(input);
      var blankMain = String(isDeposit ? el.principal.value : el.monthly.value || "").trim() === "" ||
        String(el.rate.value || "").trim() === "" || String(el.months.value || "").trim() === "";

      el.badge.textContent = (isDeposit ? "예금" : "적금") + " · " + (s.compound ? "월복리" : "단리");
      el.maturity.textContent = won(s.maturity);
      el.maturitySub.textContent = blankMain
        ? (isDeposit ? "예치 원금·연 이자율·가입 기간을 입력하면 만기 수령액을 계산합니다."
          : "월 납입액·연 이자율·가입 기간을 입력하면 만기 수령액을 계산합니다.")
        : "납입 " + won(s.totalDeposit) + "원 + 세후 이자 " + won(s.netInterest) +
          "원 · " + input.months + "개월";
      el.grossInterest.textContent = won(s.grossInterest);
      el.taxAmount.textContent = won(s.tax);
      el.netInterest.textContent = won(s.netInterest);
      el.effectiveRate.textContent = s.effectiveRate.toFixed(2);

      var best = s.compare[0];
      for (var i = 1; i < s.compare.length; i++) {
        if (s.compare[i].maturity > best.maturity) best = s.compare[i];
      }
      el.compare.innerHTML = s.compare.map(function (c) {
        return '<div class="tax-option' + (c.key === best.key ? " is-best" : "") + '">' +
          '<span class="name">' + c.name + " (" + (c.taxRate * 100).toFixed(1) + "%)</span>" +
          '<span class="val">' + won(c.maturity) + "원</span></div>";
      }).join("");

      el.detail.innerHTML =
        row("납입 총액", won(s.totalDeposit) + "원") +
        row("세전 이자", won(s.grossInterest) + "원") +
        row("과세 대상 이자", won(s.grossInterest) + "원") +
        row("적용 세율", (s.chosen.taxRate * 100).toFixed(1) + "%") +
        row("세금", CalcHub.negWon(s.tax) + "원") +
        row("세후 이자", won(s.netInterest) + "원", "em") +
        row("만기 수령액", won(s.maturity) + "원", "em") +
        row("연 실효수익률", s.effectiveRate.toFixed(2) + "%");
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    /* '계산하기' 버튼 없이 입력하는 즉시 계산합니다.
       Enter 입력으로 폼이 제출되어 페이지가 새로고침되는 것만 막습니다. */
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    var resetBtn = byId("reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        form.reset();
        render();
      });
    }

    render();
  });
})();
