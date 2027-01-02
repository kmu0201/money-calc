/* 월세 세액공제 계산기 페이지 스크립트 (2026년 귀속 — 2027년 1~2월 연말정산)
 *  - 계산 로직은 assets/calc-core.js 의 FC.rentDeduction (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)) + "원"; }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("rent-form");
    if (!form || !window.FC || !FC.rentDeduction) return;

    var el = {
      totalSalary: byId("total-salary"),
      monthlyRent: byId("monthly-rent"),
      months: byId("months"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statYearRent: byId("stat-year-rent"),
      statCapped: byId("stat-capped"),
      statRate: byId("stat-rate"),
      statTotalSaving: byId("stat-total-saving"),
      statStandard: byId("stat-standard"),
      statCap: byId("stat-cap"),
      detailBody: byId("detail-body"),
      standardNote: byId("standard-note"),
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

    function clearNode(node) {
      while (node && node.firstChild) node.removeChild(node.firstChild);
    }

    function appendTip(text, warn) {
      var p = document.createElement("p");
      p.className = warn ? "note warn" : "note";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function readInput() {
      var months = Number(el.months ? el.months.value : 12);
      if (!(months >= 0)) months = 0;
      return {
        totalSalary: CalcHub.wonValue(el.totalSalary),
        monthlyRent: CalcHub.wonValue(el.monthlyRent),
        months: months
      };
    }

    function render() {
      var r = FC.rentDeduction(readInput());

      el.detailBody.innerHTML = "";
      clearNode(el.tips);
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      el.statYearRent.textContent = CalcHub.formatWon(r.annualRent);
      el.statCapped.textContent = CalcHub.formatWon(r.cappedRent);
      el.statRate.textContent = r.eligible ? r.ratePct + "%" : "–";
      el.statTotalSaving.textContent = CalcHub.formatWon(r.totalSaving);
      el.statCap.textContent = CalcHub.formatWon(r.cap);

      if (!r.eligible) {
        el.sectionBadge.textContent = r.reason === "no_income" ? "총급여 입력" : "총급여 8,000만 원 초과";
        if (r.reason === "no_income") {
          el.verdictTitle.textContent = "총급여를 입력해 주세요";
          el.verdictSub.textContent = "총급여와 월세액을 넣으면 예상 월세 세액공제액을 계산합니다.";
        } else {
          el.verdictTitle.textContent = "월세 세액공제 대상이 아닙니다";
          el.verdictSub.textContent = "총급여가 8,000만 원을 넘으면 월세 세액공제를 받을 수 없습니다. (입력한 총급여 " + won(r.totalSalary) + ")";
          el.verdictCard.classList.add("is-bad");
        }
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "예상 세액공제액 0원";
        el.hero.classList.add("is-loss");
        el.statStandard.textContent = "–";
        el.standardNote.textContent = "총급여 8,000만 원 이하일 때만 월세 세액공제와 표준세액공제를 비교할 수 있습니다.";
      } else {
        el.sectionBadge.textContent = r.lowIncome ? "총급여 5,500만 원 이하 · 17%" : "총급여 5,500만~8,000만 원 · 15%";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "예상 월세 세액공제 " + won(r.credit);
        el.verdictSub.textContent = "연간 월세 " + won(r.annualRent) + " 중 " + won(r.cappedRent) +
          "에 " + r.ratePct + "%를 적용했습니다." + (r.capReached ? " 연 한도 " + won(r.cap) + "을 넘어 한도까지만 공제합니다." : "");
        el.hero.classList.add("accent");
        el.heroValue.textContent = CalcHub.formatWon(r.credit);
        el.heroSub.textContent = "지방소득세 포함 절세액 " + won(r.totalSaving) + " · 공제 대상 월세 " + won(r.cappedRent) + " × " + r.ratePct + "%";

        if (r.betterThanStandard) {
          el.statStandard.textContent = "월세 공제가 " + won(r.diffToStandard) + " 유리";
          el.standardNote.textContent = "월세 세액공제(" + won(r.credit) + ")가 표준세액공제(130,000원)보다 " + won(r.diffToStandard) +
            " 많아 월세 세액공제를 받는 편이 유리합니다. 다만 표준세액공제는 다른 세액공제를 하나도 받지 않을 때만 적용되므로, 의료비·연금저축 등 다른 세액공제가 있다면 함께 비교하세요.";
        } else {
          el.statStandard.textContent = "표준세액공제가 " + won(-r.diffToStandard) + " 유리";
          el.standardNote.textContent = "월세 세액공제(" + won(r.credit) + ")가 표준세액공제(130,000원)보다 " + won(-r.diffToStandard) +
            " 적습니다. 다른 세액공제가 없다면 표준세액공제를 받는 편이 유리할 수 있습니다. 표준세액공제는 다른 세액공제를 하나도 받지 않는 경우에만 적용됩니다.";
        }

        appendRow("총급여", won(r.totalSalary));
        appendRow("총급여 구간", r.lowIncome ? "5,500만 원 이하 (17%)" : "5,500만 원 초과 ~ 8,000만 원 이하 (15%)");
        appendRow("월세액 × 납부 개월", won(r.monthlyRent) + " × " + r.months + "개월 = " + won(r.annualRent));
        appendRow("공제 한도 (2026년 귀속)", won(r.cap) + (r.capReached ? " — 한도 적용" : " — 한도 이내"));
        appendRow("공제대상 월세액", won(r.cappedRent));
        appendRow("공제율", r.ratePct + "%");
        appendRow("예상 세액공제액 (소득세)", won(r.credit), "em");
        appendRow("지방소득세 (세액공제액의 10%)", won(r.localTax));
        appendRow("지방소득세 포함 절세액", won(r.totalSaving), "em");
        appendRow("표준세액공제와 차이", (r.diffToStandard >= 0 ? "+" : "-") + won(Math.abs(r.diffToStandard)));

        if (r.capReached) {
          appendTip("연간 월세 " + won(r.annualRent) + " 중 한도 " + won(r.cap) + "을 넘은 " + won(r.annualRent - r.cap) + "은 공제 대상이 아닙니다. 2027년 1월 1일 이후 지급분부터는 한도가 1,400만 원으로 늘어납니다.", true);
        }
        appendTip("회사에 제출할 서류: ① 주민등록표 등본 ② 임대차계약증서 사본 ③ 계좌이체 영수증·무통장입금증 등 월세 지급 증빙");
        appendTip("홈택스 연말정산 간소화 서비스에서 월세액 자료를 확인하고, 빠져 있으면 직접 증빙을 챙겨 회사에 제출하세요.");
      }

      if (r.eligible) {
        el.verdictSub.textContent += " 총급여 " + won(r.totalSalary) + " · 2026년 귀속 기준";
      }

      appendRow("기준", "2026년 귀속 (2027년 1~2월 연말정산) · 조세특례제한법 제95조의2");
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
