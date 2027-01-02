/* 주택청약 가점 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.subscriptionScore (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function fmt1(n) {
    var v = Math.round(Number(n) * 10) / 10;
    return (v % 1 === 0) ? String(v) : v.toFixed(1);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("sub-form");
    if (!form || !window.FC || !FC.subscriptionScore) return;

    var el = {
      noHouseYears: byId("no-house-years"),
      under30: byId("under30-single"),
      dependents: byId("dependents"),
      accountYears: byId("account-years"),
      spouseYears: byId("spouse-account-years"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statNoHouse: byId("stat-nohouse"),
      statDependent: byId("stat-dependent"),
      statAccount: byId("stat-account"),
      statTotal: byId("stat-total"),
      statNext: byId("stat-next"),
      statDependents: byId("stat-dependents"),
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
        noHouseYears: Number(el.noHouseYears ? el.noHouseYears.value : 0) || 0,
        under30Single: !!(el.under30 && el.under30.checked),
        dependents: Number(el.dependents ? el.dependents.value : 0) || 0,
        accountYears: Number(el.accountYears ? el.accountYears.value : 0) || 0,
        spouseAccountYears: el.spouseYears && String(el.spouseYears.value).trim() !== ""
          ? Number(el.spouseYears.value) || 0 : 0
      };
    }

    function render() {
      var blankMain = [el.noHouseYears, el.dependents, el.accountYears].every(function (node) {
        return !node || String(node.value == null ? "" : node.value).trim() === "";
      });
      if (blankMain) {
        /* 빈 입력: 0년·0명을 넣은 것처럼 점수를 만들어 내지 않고 입력할 항목을 안내한다 */
        el.detailBody.innerHTML = "";
        el.verdictCard.classList.remove("is-good", "is-bad");
        el.hero.classList.remove("accent");
        el.verdictTitle.textContent = "청약 가점을 계산해 보세요";
        el.verdictSub.textContent = "무주택기간·부양가족 수·청약통장 가입기간을 입력하면 84점 만점 기준 청약 가점을 계산합니다.";
        el.heroValue.textContent = "–";
        el.heroSub.textContent = "세 항목을 입력하면 점수가 매겨집니다.";
        el.statNoHouse.textContent = "–";
        el.statDependent.textContent = "–";
        el.statAccount.textContent = "–";
        el.statTotal.textContent = "–";
        el.statNext.textContent = "–";
        el.statDependents.textContent = "–";
        return;
      }
      var input = readInput();
      var r = FC.subscriptionScore(input);
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.add("accent");

      el.verdictCard.classList.add("is-good");
      el.verdictTitle.textContent = "청약 가점 " + r.totalScore + "점 / 84점";
      if (r.under30Single) {
        el.verdictSub.textContent = "만 30세 미만 미혼 무주택자는 무주택기간이 0점이에요. 30세가 되거나 혼인신고를 하면 그날부터 무주택기간이 쌓입니다.";
      } else if (r.totalScore >= 60) {
        el.verdictSub.textContent = "84점 만점에 " + r.totalScore + "점이에요. 서울 인기 지역·주요 단지에서도 경쟁해 볼 수 있는 점수대입니다. 단지·회차별 커트라인은 공고문에서 확인하세요.";
      } else if (r.totalScore >= 45) {
        el.verdictSub.textContent = "84점 만점에 " + r.totalScore + "점이에요. 수도권·지방 중소도시에서는 충분히 노려볼 수 있고, 서울 인기 단지는 더 높은 점수가 필요할 수 있습니다.";
      } else {
        el.verdictSub.textContent = "84점 만점에 " + r.totalScore + "점이에요. 무주택기간·부양가족·통장 가입기간 중 늘릴 수 있는 항목을 확인해 보세요.";
      }

      el.heroValue.textContent = String(r.totalScore);
      el.heroSub.textContent = "무주택 " + r.noHouseScore + " + 부양가족 " + r.dependentScore + " + 청약통장 " + r.accountScore + " = " + r.totalScore + "점";

      el.statNoHouse.textContent = r.noHouseScore + "점 / 32점";
      el.statDependent.textContent = r.dependentScore + "점 / 35점";
      el.statAccount.textContent = r.accountScore + "점 / 17점" + (r.spouseBonus > 0 ? " (배우자 +" + r.spouseBonus + ")" : "");
      el.statTotal.textContent = r.totalScore + "점 / 84점";
      el.statDependents.textContent = r.dependentsToMax > 0
        ? "1명마다 +5점 (최대 +" + (r.dependentsToMax * 5) + "점)"
        : "최고 점수 (6명 이상)";

      var nextScore = null;
      if (r.under30Single) {
        el.statNext.textContent = "30세 또는 혼인 시부터 기산";
      } else {
        var next = FC.subscriptionScore({
          noHouseYears: input.noHouseYears + 1,
          dependents: input.dependents,
          accountYears: input.accountYears + 1,
          spouseAccountYears: input.spouseAccountYears,
          under30Single: false
        });
        nextScore = next.totalScore;
        el.statNext.textContent = next.totalScore + "점 (+" + (next.totalScore - r.totalScore) + "점)";
      }

      appendRow("무주택기간", r.under30Single
        ? "만 30세 미만 미혼 무주택자 → 0점"
        : fmt1(r.noHouseYears) + "년 → " + r.noHouseScore + "점 / 32점" + (r.noHouseNextYears != null ? " (다음 점수까지 " + fmt1(r.noHouseNextYears) + "년)" : " (최고 점수)"), "em");
      appendRow("부양가족 수", r.dependents + "명(본인 제외) → " + r.dependentScore + "점 / 35점" + (r.dependents < 6 ? " (1명마다 +5점)" : " (6명 이상 최고)"));
      appendRow("청약통장 가입기간", fmt1(r.accountYears) + "년 → " + r.ownAccountScore + "점" + (r.accountNextYears != null ? " (다음 점수까지 " + fmt1(r.accountNextYears) + "년)" : " (최고 점수)"), "em");
      if (r.spouseBonus > 0) {
        appendRow("배우자 통장 합산", fmt1(r.spouseAccountYears) + "년 × 50% = " + fmt1(r.spouseAccountYears * 0.5) + "년 → +" + r.spouseBonus + "점 (최대 3점, 통장 점수 17점 한도)");
      } else {
        appendRow("배우자 통장 합산", "입력 안 함 (배우자 가입기간의 50%에 해당하는 점수를 최대 3점까지 합산 가능)");
      }
      appendRow("청약 가점 합계", r.noHouseScore + " + " + r.dependentScore + " + " + r.accountScore + " = " + r.totalScore + "점 / 84점", "em");
      appendRow("84점 만점 대비", r.totalScore + "점 (" + (Math.round(r.percent * 10) / 10) + "%)");
      appendRow("1년 뒤 예상 점수 (무주택·통장 각 +1년)", nextScore == null ? "30세 또는 혼인신고일부터 무주택기간 기산" : nextScore + "점 (+" + (nextScore - r.totalScore) + "점)");
      appendRow("부양가족 1명 추가 시", r.dependentsToMax > 0 ? "+5점 (부양가족 6명 이상이면 최고 35점)" : "이미 최고 점수 (35점)");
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
