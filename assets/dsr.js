/* 스트레스 DSR · 주담대 한도 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }
  function pct(n, digits) { return Number(n || 0).toFixed(digits == null ? 2 : digits); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("dsr-form");
    if (!form || !window.FC) return;

    var el = {
      annualIncome: byId("annual-income"),
      loanType: byId("loan-type"),
      region: byId("region"),
      rate: byId("rate"),
      years: byId("years"),
      existingDebt: byId("existing-debt"),
      dsrLimit: byId("dsr-limit"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statStressRate: byId("stat-stress-rate"),
      statStressAdd: byId("stat-stress-add"),
      statMonthlyActual: byId("stat-monthly-actual"),
      statMonthlyStress: byId("stat-monthly-stress"),
      statDsrNow: byId("stat-dsr-now"),
      statAnnualCap: byId("stat-annual-cap"),
      statNoStress: byId("stat-no-stress"),
      detailBody: byId("detail-body")
    };

    function method() {
      var checked = form.querySelector('input[name="method"]:checked');
      var v = checked ? checked.value : "equal";
      return v === "equalPrincipal" ? "equalPrincipal" : "equal";
    }

    function readInput() {
      var typeVal = el.loanType ? el.loanType.value : "mortgageVariable";
      if (!FC.RATES.dsr.types[typeVal]) typeVal = "mortgageVariable";
      var regionVal = el.region ? el.region.value : "capital";
      if (regionVal !== "local") regionVal = "capital";
      var limitVal = Number(el.dsrLimit ? el.dsrLimit.value : 40);
      if (limitVal !== 50) limitVal = 40;
      return {
        annualIncome: CalcHub.wonValue(el.annualIncome),
        loanType: typeVal,
        region: regionVal,
        rate: Number(el.rate.value) || 0,
        years: Number(el.years.value) || 30,
        method: method(),
        existingAnnual: CalcHub.wonValue(el.existingDebt),
        limitPct: limitVal
      };
    }

    /* 결과 표는 숫자와 고정 문구만 넣는다. 사용자 입력을 섞지 않고 textContent만 사용한다. */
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

    function methodLabel(m) {
      return m === "equalPrincipal" ? "원금균등" : "원리금균등";
    }

    function render() {
      var input = readInput();
      var r = FC.dsr(input);

      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      if (r.annualIncome <= 0) {
        el.verdictTitle.textContent = "연소득을 입력해 주세요";
        el.verdictSub.textContent = "연소득(세전)을 넣으면 DSR 기준 최대 대출 한도와 월 상환액을 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "연소득(세전)을 입력해 주세요.";
        el.statStressRate.textContent = "0.00%";
        el.statStressAdd.textContent = "+0.00%p";
        el.statMonthlyActual.textContent = "0원";
        el.statMonthlyStress.textContent = "0원";
        el.statDsrNow.textContent = "0.0%";
        el.statAnnualCap.textContent = "0원";
        el.statNoStress.textContent = "0원";
        return;
      }

      el.heroValue.textContent = won(r.maxLoan);
      el.heroSub.textContent = "연소득 " + won(r.annualIncome) + "원 · DSR " + r.limitPct + "% · " +
        methodLabel(r.method) + " · " + r.years + "년 · 심사 금리 " + pct(r.stressRate) + "%";

      if (r.maxLoan > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "DSR 기준 최대 대출 한도는 " + won(r.maxLoan) + "원입니다";
        var sub = "실제 금리 " + pct(r.rate) + "%에 스트레스 가산 " + pct(r.stressAdd) + "%p를 더한 " +
          pct(r.stressRate) + "%로 계산했습니다. 스트레스 미적용 한도(" + won(r.maxLoanNoStress) +
          "원)보다 " + won(r.stressReduction) + "원 적습니다.";
        if (r.existingAnnual + r.maxLoan <= r.threshold) {
          sub += " 총대출액이 1억 원 이하인 차주는 차주단위 DSR 적용 대상이 아닐 수 있습니다.";
        }
        el.verdictSub.textContent = sub;
        el.hero.classList.add("accent");
      } else {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "DSR 한도 안에서 신규 대출 여력이 없습니다";
        el.verdictSub.textContent = "기존 보유 대출의 연 원리금 상환액(" + won(r.existingAnnual) +
          "원)이 연소득의 " + r.limitPct + "%(" + won(r.annualIncome * r.limitRate) +
          "원)를 넘습니다. 기존 대출을 정리하거나 한도를 조정해 보세요.";
        el.hero.classList.add("is-loss");
      }

      el.statStressRate.textContent = pct(r.stressRate) + "%";
      el.statStressAdd.textContent = "+" + pct(r.stressAdd) + "%p";
      el.statMonthlyActual.textContent = won(r.monthlyActual) + "원";
      el.statMonthlyStress.textContent = won(r.monthlyStress) + "원";
      el.statDsrNow.textContent = pct(r.dsrExistingPct, 1) + "%";
      el.statAnnualCap.textContent = won(r.annualCapacity) + "원";
      el.statNoStress.textContent = won(r.maxLoanNoStress) + "원";

      var stageText = !r.isMortgage
        ? "신용대출·기타대출 — 기준 " + pct(r.stressBase, 1) + "%p × 100% (3단계)"
        : (r.localMortgage
          ? "지방 비규제 주담대 — 기준 " + pct(r.stressBase, 1) + "%p × 기본 50% (2단계, 2027-06-30까지 유지)"
          : "수도권·규제지역 주담대 — 기준 " + pct(r.stressBase, 1) + "%p × 기본 100% (3단계)");

      appendRow(el.detailBody, [["연소득(세전)", ""], [won(r.annualIncome) + "원", ""]]);
      appendRow(el.detailBody, [["DSR 한도", ""], [r.limitPct + "% (" + (r.limitPct === 50 ? "제2금융권" : "은행권") + ")", ""]]);
      appendRow(el.detailBody, [["연간 원리금 상환 한도 (연소득 × DSR)", ""], [won(r.annualIncome * r.limitRate) + "원", ""]]);
      appendRow(el.detailBody, [["기존 보유 대출 연 원리금 상환액", ""], ["−" + won(r.existingAnnual) + "원", ""]]);
      appendRow(el.detailBody, [["신규 대출에 쓸 수 있는 연 원리금 여력", ""], [won(r.annualCapacity) + "원 (월 " + won(r.annualCapacityMonthly) + "원)", "em"]]);
      appendRow(el.detailBody, [["대출 유형", ""], [r.loanLabel, ""]]);
      appendRow(el.detailBody, [["적용 지역", ""], [r.isMortgage ? (r.region === "local" ? "지방 비규제지역" : "수도권·규제지역") : "지역 구분 없음(주담대 외)", ""]]);
      appendRow(el.detailBody, [["스트레스 금리 기준", ""], [stageText, ""]]);
      appendRow(el.detailBody, [["대출유형별 적용비율", ""], [pct(r.typeRatio * 100, 0) + "%", ""]]);
      appendRow(el.detailBody, [["적용 스트레스 가산금리", ""], ["+" + pct(r.stressAdd) + "%p", "em"]]);
      appendRow(el.detailBody, [["심사 금리 (실제 금리 + 가산)", ""], [pct(r.rate) + "% + " + pct(r.stressAdd) + "%p = " + pct(r.stressRate) + "%", ""]]);
      appendRow(el.detailBody, [["만기 · 상환 방식", ""], [r.years + "년 (" + r.months + "개월) · " + methodLabel(r.method), ""]]);
      appendRow(el.detailBody, [["예상 최대 대출 한도 (만원 단위 절사)", ""], [won(r.maxLoan) + "원", "em"]]);
      appendRow(el.detailBody, [["스트레스 미적용 한도 (실제 금리 기준)", ""], [won(r.maxLoanNoStress) + "원", ""]]);
      appendRow(el.detailBody, [["월 상환액 (실제 금리 기준" + (r.method === "equal" ? "" : " · 첫 달") + ")", ""], [won(r.monthlyActual) + "원", ""]]);
      appendRow(el.detailBody, [["월 상환액 (스트레스 금리 기준" + (r.method === "equal" ? "" : " · 첫 달") + ")", ""], [won(r.monthlyStress) + "원", ""]]);
      appendRow(el.detailBody, [["기존 대출 DSR", ""], [pct(r.dsrExistingPct, 1) + "%", ""]]);
      appendRow(el.detailBody, [["최대 대출 후 스트레스 DSR", ""], [pct(r.totalDsrPct, 1) + "% (연간 한도 대비 여유 " + won(r.remainingAnnual) + "원)", ""]]);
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
