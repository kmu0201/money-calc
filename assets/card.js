/* 2026 연말정산 카드 소득공제 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("card-form");
    if (!form || !window.FC) return;

    var el = {
      salary: byId("total-salary"),
      children: byId("children"),
      credit: byId("credit"),
      debit: byId("debit"),
      traditional: byId("traditional"),
      transit: byId("transit"),
      culture: byId("culture"),
      cultureField: byId("culture-field"),
      hero: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statThreshold: byId("stat-threshold"),
      statUse: byId("stat-use"),
      statOver: byId("stat-over"),
      statLimit: byId("stat-limit"),
      statSaving: byId("stat-saving"),
      detailBody: byId("detail-body"),
      tips: byId("tips"),
      sectionBadge: byId("section-badge")
    };

    function row(label, value, cls) {
      return "<tr><td>" + label + "</td><td class=\"" + (cls || "") + "\">" + value + "</td></tr>";
    }

    function render() {
      var input = {
        totalSalary: CalcHub.wonValue(el.salary),
        children: Number(el.children.value) || 0,
        credit: CalcHub.wonValue(el.credit),
        debit: CalcHub.wonValue(el.debit),
        traditional: CalcHub.wonValue(el.traditional),
        transit: CalcHub.wonValue(el.transit),
        culture: CalcHub.wonValue(el.culture)
      };
      var r = FC.cardDeduction(input);

      if (el.cultureField) el.cultureField.classList.toggle("hidden", !r.lowIncome);

      el.sectionBadge.textContent = r.lowIncome
        ? "총급여 7천만 원 이하 · 기본 한도 " + won(r.baseLimit) + "원"
        : "총급여 7천만 원 초과 · 기본 한도 " + won(r.baseLimit) + "원";

      el.hero.textContent = won(Math.round(r.totalDeduction));
      el.heroSub.textContent = String(el.salary.value || "").trim() === ""
        ? "총급여와 카드 사용액을 입력하면 예상 소득공제액을 계산합니다."
        : "공제가능금액 " + won(Math.round(r.deductionBeforeLimit)) + "원 · 기본 공제 " +
          won(Math.round(r.baseDeduction)) + "원 + 추가 공제 " + won(Math.round(r.extraDeduction)) + "원";

      el.statThreshold.textContent = won(Math.round(r.threshold));
      el.statUse.textContent = won(Math.round(r.totalUse));
      el.statOver.textContent = won(Math.round(r.overThreshold));
      el.statLimit.textContent = won(r.baseLimit + r.extraLimit);
      el.statSaving.textContent = won(Math.round(r.totalDeduction * 0.165));

      el.detailBody.innerHTML =
        row("최저사용금액 (총급여의 25%)", won(Math.round(r.threshold)) + "원") +
        row("공제대상 사용액 합계", won(Math.round(r.totalUse)) + "원") +
        row("최저사용금액 초과분", won(Math.round(r.overThreshold)) + "원") +
        row("신용카드 공제 (초과분 × 15%)", won(Math.round(r.excess.credit * 0.15)) + "원 <span class=\"muted small\">· 초과분 " + won(Math.round(r.excess.credit)) + "원</span>") +
        row("체크카드·현금영수증 공제 (초과분 × 30%)", won(Math.round(r.excess.debit * 0.30)) + "원 <span class=\"muted small\">· 초과분 " + won(Math.round(r.excess.debit)) + "원</span>") +
        row("문화체육 공제 (초과분 × 30%)", won(Math.round(r.excess.culture * 0.30)) + "원 <span class=\"muted small\">· 초과분 " + won(Math.round(r.excess.culture)) + "원</span>") +
        row("전통시장 공제 (초과분 × 40%)", won(Math.round(r.excess.traditional * 0.40)) + "원 <span class=\"muted small\">· 초과분 " + won(Math.round(r.excess.traditional)) + "원</span>") +
        row("대중교통 공제 (초과분 × 40%)", won(Math.round(r.excess.transit * 0.40)) + "원 <span class=\"muted small\">· 초과분 " + won(Math.round(r.excess.transit)) + "원</span>") +
        row("공제가능금액 (한도 적용 전)", won(Math.round(r.deductionBeforeLimit)) + "원", "em") +
        row("기본 한도", (r.children === 0 ? "자녀등 없음" : (r.children === 1 ? "자녀등 1명" : "자녀등 2명 이상")) + " · " + won(r.baseLimit) + "원") +
        row("기본 공제액", won(Math.round(r.baseDeduction)) + "원", "em") +
        row("기본 한도 초과금액", won(Math.round(r.limitExcess)) + "원") +
        row("추가 공제 대상 (전통시장·대중교통·문화체육 공제액)", won(Math.round(r.specialDeduction)) + "원") +
        row("추가 공제 한도", won(r.extraLimit) + "원") +
        row("추가 공제액", won(Math.round(r.extraDeduction)) + "원", "em") +
        row("최종 예상 소득공제액", won(Math.round(r.totalDeduction)) + "원", "em");

      var html = "";
      for (var i = 0; i < r.tips.length; i++) {
        var t = r.tips[i];
        var cls = t.type === "warn" ? "note warn" : (t.type === "good" ? "note" : "note");
        html += "<p class=\"" + cls + "\" style=\"margin:8px 0 0;\">" + t.text + "</p>";
      }
      el.tips.innerHTML = html;
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    /* '계산하기' 버튼 없이 입력하는 즉시 계산합니다. Enter로 인한 새로고침만 막습니다. */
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
