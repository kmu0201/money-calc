/* 부가세(VAT 10%) 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.vatCalc (순수 함수)에 있습니다.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)) + "원"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("vat-form");
    if (!form || !window.FC || !FC.vatCalc) return;

    var el = {
      form: form,
      amount: byId("vat-amount"), amountLabel: byId("vat-amount-label"), amountHelp: byId("vat-amount-help"),
      resetBtn: byId("reset-btn"), sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroLabel: byId("hero-label"), heroValue: byId("hero-value"), heroSub: byId("hero-sub"),
      statSupply: byId("stat-supply"), statVat: byId("stat-vat"), statTotal: byId("stat-total"),
      detailBody: byId("detail-body")
    };

    function getMode() {
      var r = form.querySelector('input[name="vatMode"]:checked');
      return r && r.value === "inclusive" ? "inclusive" : "exclusive";
    }
    function row(label, value, cls) {
      var tr = document.createElement("tr");
      var th = document.createElement("td");
      th.textContent = label;
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = value;
      tr.appendChild(th); tr.appendChild(td);
      el.detailBody.appendChild(tr);
    }

    function render() {
      var mode = getMode();
      var amount = CalcHub.wonValue(el.amount);
      var r = FC.vatCalc({ mode: mode, amount: amount });

      el.sectionBadge.textContent = mode === "inclusive" ? "합계금액 → 공급가액 역산" : "공급가액 → 부가세 별도";
      el.amountLabel.textContent = mode === "inclusive" ? "합계금액 (부가세 포함)" : "공급가액 (부가세 별도)";
      el.amountHelp.textContent = mode === "inclusive"
        ? "합계금액을 1.1로 나눠 공급가액과 부가세를 역산합니다."
        : "공급가액에 10%를 더해 부가세와 합계금액을 계산합니다.";

      if (amount <= 0) {
        el.verdictCard.classList.remove("is-good");
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "금액을 입력해 주세요";
        el.verdictSub.textContent = "1원 이상의 금액을 넣으면 부가세를 계산합니다.";
        el.heroLabel.textContent = mode === "inclusive" ? "공급가액 (부가세 제외)" : "합계금액 (부가세 포함)";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "";
        el.statSupply.textContent = "0"; el.statVat.textContent = "0"; el.statTotal.textContent = "0";
        clear(el.detailBody);
        return;
      }

      el.verdictCard.classList.remove("is-bad");
      el.verdictCard.classList.add("is-good");
      if (mode === "inclusive") {
        el.heroLabel.textContent = "공급가액 (합계금액에서 역산)";
        el.heroValue.textContent = CalcHub.formatWon(r.supply);
        el.heroSub.textContent = "합계 " + won(r.total) + " − 부가세 " + won(r.vat) + " = 공급가액 " + won(r.supply);
        el.verdictTitle.textContent = "공급가액 " + won(r.supply) + " + 부가세 " + won(r.vat);
        el.verdictSub.textContent = "합계금액 " + won(r.total) + " ÷ 1.1 = " + CalcHub.formatWon(r.total / 1.1) + " → 공급가액 반올림 " + won(r.supply) + ", 세액은 차액 " + won(r.vat) + "입니다.";
        row("합계금액 (부가세 포함)", won(r.total));
        row("계산: 합계 ÷ 1.1", CalcHub.formatWon(r.total / 1.1) + "원");
        row("공급가액 (반올림)", won(r.supply), "em");
        row("부가세 (합계 − 공급가액)", won(r.vat), "em");
      } else {
        el.heroLabel.textContent = "합계금액 (부가세 포함)";
        el.heroValue.textContent = CalcHub.formatWon(r.total);
        el.heroSub.textContent = "공급가액 " + won(r.supply) + " + 부가세 " + won(r.vat) + " = 합계 " + won(r.total);
        el.verdictTitle.textContent = "공급가액 " + won(r.supply) + " + 부가세 " + won(r.vat);
        el.verdictSub.textContent = "공급가액 " + won(r.supply) + " × 10% = 부가세 " + won(r.vat) + " · 합계금액 " + won(r.total) + "입니다.";
        row("공급가액 (부가세 별도)", won(r.supply));
        row("부가세 (공급가액 × 10%)", won(r.vat), "em");
        row("합계금액 (공급가액 + 부가세)", won(r.total), "em");
        row("계산식", CalcHub.formatWon(r.supply) + " × 1.1 = " + CalcHub.formatWon(r.total) + "원");
      }
      el.statSupply.textContent = CalcHub.formatWon(r.supply);
      el.statVat.textContent = CalcHub.formatWon(r.vat);
      el.statTotal.textContent = CalcHub.formatWon(r.total);
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    var chips = document.querySelectorAll(".vat-chip");
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var m = chip.getAttribute("data-vat-mode") === "inclusive" ? "inclusive" : "exclusive";
        var list = form.querySelectorAll('input[name="vatMode"]');
        for (var i = 0; i < list.length; i++) list[i].checked = list[i].value === m;
        el.amount.value = CalcHub.formatWon(Number(chip.getAttribute("data-vat-amount")) || 0);
        render();
      });
    });
    render();
  });
})();
