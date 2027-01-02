/* 전월세 전환율 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("rent-form");
    if (!form || !window.FC) return;

    var el = {
      toMonthly: byId("to-monthly-fields"),
      toJeonse: byId("to-jeonse-fields"),
      depositJeonse: byId("deposit-jeonse"),
      depositMonthly: byId("deposit-monthly"),
      monthlyRent: byId("monthly-rent"),
      depositMonthly2: byId("deposit-monthly-2"),
      monthlyRent2: byId("monthly-rent-2"),
      baseRate: byId("base-rate"),
      customRate: byId("custom-rate"),
      rateBadge: byId("rate-badge"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      legalRate: byId("legal-rate"),
      appliedRate: byId("applied-rate"),
      annualInterest: byId("annual-interest"),
      compareBlock: byId("compare-block"),
      givenRent: byId("given-rent"),
      effectiveRate: byId("effective-rate"),
      legalRent: byId("legal-rent"),
      overLegal: byId("over-legal"),
      compareNote: byId("compare-note"),
      detailBody: byId("detail-body")
    };

    function direction() {
      var checked = form.querySelector('input[name="direction"]:checked');
      return checked ? checked.value : "toMonthly";
    }

    function detailRow(label, value, cls) {
      return '<tr><td>' + label + '</td><td class="' + (cls || "") + '">' + value + "</td></tr>";
    }

    function render() {
      var dir = direction();
      el.toMonthly.classList.toggle("hidden", dir !== "toMonthly");
      el.toJeonse.classList.toggle("hidden", dir !== "toJeonse");

      var custom = el.customRate.value === "" ? null : Number(el.customRate.value);
      var input = {
        direction: dir,
        baseRate: Number(el.baseRate.value) || 0,
        depositJeonse: CalcHub.wonValue(el.depositJeonse),
        depositMonthly: dir === "toMonthly" ? CalcHub.wonValue(el.depositMonthly) : CalcHub.wonValue(el.depositMonthly2),
        monthlyRent: dir === "toMonthly" ? CalcHub.wonValue(el.monthlyRent) : CalcHub.wonValue(el.monthlyRent2),
        customRate: custom
      };

      var r = FC.rentConversion(input);
      el.rateBadge.textContent = "법정 전환율 " + r.statutoryRate.toFixed(2) + "%";
      el.legalRate.textContent = r.statutoryRate.toFixed(2);
      el.appliedRate.textContent = r.appliedRate.toFixed(2);

      if (dir === "toMonthly") {
        var toMonthlyBlank = String(el.depositJeonse.value || "").trim() === "" ||
          String(el.depositMonthly.value || "").trim() === "";
        el.heroLabel.textContent = "법정 월세 상한";
        el.heroValue.textContent = won(r.legalMonthly);
        el.heroSub.textContent = toMonthlyBlank
          ? "전세 보증금과 월세 계약의 보증금을 입력하면 법정 월세 상한을 계산합니다."
          : (r.convertedAmount > 0
            ? "전환 대상 " + won(r.convertedAmount) + "원 · 법정 전환율 " + r.statutoryRate.toFixed(2) + "% 기준"
            : "전세 보증금이 월세 보증금보다 커야 계산됩니다.");
        el.annualInterest.textContent = won(r.convertedAmount * (r.statutoryRate / 100));

        var rows = detailRow("전환 대상 금액", won(r.convertedAmount) + "원") +
          detailRow("법정 전환율", r.statutoryRate.toFixed(2) + "%") +
          detailRow("법정 월세 상한", won(r.legalMonthly) + "원", "em");
        if (custom != null) {
          rows += detailRow("직접 입력 전환율", r.appliedRate.toFixed(2) + "%") +
            detailRow("그 전환율의 월세", won(r.appliedMonthly) + "원") +
            detailRow("법정 상한과 차이", won(r.appliedMonthly - r.legalMonthly) + "원");
        }
        el.detailBody.innerHTML = rows;

        if (input.monthlyRent > 0 && r.convertedAmount > 0) {
          el.compareBlock.classList.remove("hidden");
          el.givenRent.textContent = won(input.monthlyRent) + "원";
          el.effectiveRate.textContent = r.effectiveRate.toFixed(2) + "%";
          el.legalRent.textContent = won(r.legalMonthly) + "원";
          el.overLegal.textContent = (r.overLegal > 0 ? "+" : "") + won(r.overLegal) + "원";
          if (r.overLegal > 0) {
            el.compareNote.className = "note warn";
            el.compareNote.textContent = "제시된 월세가 법정 상한보다 월 " + won(r.overLegal) +
              "원 많습니다. 초과분은 효력이 없으므로 감액을 요구할 수 있고, 협의가 어려우면 주택임대차분쟁조정위원회에 조정을 신청할 수 있습니다.";
          } else {
            el.compareNote.className = "note";
            el.compareNote.textContent = "제시된 월세는 법정 상한 이내입니다. 상한까지 " + won(-r.overLegal) +
              "원의 여유가 있습니다. (실제 전환율 " + r.effectiveRate.toFixed(2) + "%)";
          }
        } else {
          el.compareBlock.classList.add("hidden");
        }
      } else {
        el.heroLabel.textContent = "법정 전환율 기준 전세 환산액";
        el.heroValue.textContent = won(r.jeonseAmount);
        el.heroSub.textContent = String(el.depositMonthly2.value || "").trim() === "" || String(el.monthlyRent2.value || "").trim() === ""
          ? "월세 계약의 보증금과 월세를 입력하면 전세 환산액을 계산합니다."
          : (r.isValid
            ? "같은 전환율(" + r.appliedRate.toFixed(2) + "%)로 월세를 보증금으로 되돌린 참고 금액입니다. 법정 상한이 아닙니다."
            : "월세를 입력하면 전세 환산액을 계산합니다.");
        el.annualInterest.textContent = won(r.annualInterest);
        el.compareBlock.classList.add("hidden");

        el.detailBody.innerHTML =
          detailRow("월세 보증금", won(input.depositMonthly) + "원") +
          detailRow("월세 × 12개월", won(r.annualInterest) + "원") +
          detailRow("적용 전환율", r.appliedRate.toFixed(2) + "%") +
          detailRow("전세 환산액", won(r.jeonseAmount) + "원", "em") +
          detailRow("법정 전환율 기준", won(r.jeonseAtLegal) + "원");
      }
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
