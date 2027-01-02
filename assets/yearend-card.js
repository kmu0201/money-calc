/* 연말정산 카드 25% 황금비율 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.cardRatio (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (innerHTML에 값을 넣지 않음).
 *  - 막대 너비는 계산된 숫자(0~100)만 style.width에 넣습니다.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }
  function pct(ratio) { return Math.round((Number(ratio) || 0) * 100); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("yec-form");
    if (!form || !window.FC || !FC.cardRatio) return;

    var el = {
      salary: byId("total-salary"),
      children: byId("children"),
      credit: byId("credit"),
      debit: byId("debit"),
      special: byId("special"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statThreshold: byId("stat-threshold"),
      statRemaining: byId("stat-remaining"),
      statProgress: byId("stat-progress"),
      statUse: byId("stat-use"),
      statSaving: byId("stat-saving"),
      gaugeCredit: byId("gauge-credit"),
      gaugeDebit: byId("gauge-debit"),
      gaugeSpecial: byId("gauge-special"),
      gaugeMark: byId("gauge-mark"),
      gaugeCaption: byId("gauge-caption"),
      ratioHead: byId("ratio-head"),
      curCredit: byId("cur-credit"),
      curDebit: byId("cur-debit"),
      curSpecial: byId("cur-special"),
      recCredit: byId("rec-credit"),
      recDebit: byId("rec-debit"),
      recSpecial: byId("rec-special"),
      curLabel: byId("cur-label"),
      recLabel: byId("rec-label"),
      overLabel: byId("over-label"),
      ratioNote: byId("ratio-note"),
      detailBody: byId("detail-body"),
      tips: byId("tips"),
      checkCount: byId("check-count")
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

    function appendTip(text, tone) {
      var p = document.createElement("p");
      p.className = tone === "warn" ? "note warn" : (tone === "good" ? "note" : "note");
      p.style.margin = "8px 0 0";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function setWidth(node, percent) {
      if (!node) return;
      var w = Math.max(0, Math.min(100, Number(percent) || 0));
      node.style.width = (Math.round(w * 10) / 10) + "%";
    }

    function barText(s) {
      return "신용카드 " + pct(s.credit) + "% · 체크·현금 " + pct(s.debit) + "% · 전통시장·대중교통 " + pct(s.special) + "%";
    }

    function readInput() {
      return {
        totalSalary: CalcHub.wonValue(el.salary),
        children: Number(el.children ? el.children.value : 0) || 0,
        credit: CalcHub.wonValue(el.credit),
        debit: CalcHub.wonValue(el.debit),
        special: CalcHub.wonValue(el.special)
      };
    }

    function render() {
      var r = FC.cardRatio(readInput());
      el.detailBody.innerHTML = "";
      el.tips.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("is-loss");

      var progressPct = pct(r.progress);
      el.sectionBadge.textContent = r.lowIncome
        ? "총급여 7천만 원 이하 · 기본 한도 " + won(r.baseLimit) + "원"
        : "총급여 7천만 원 초과 · 기본 한도 " + won(r.baseLimit) + "원";

      el.heroValue.textContent = won(r.totalDeduction);
      el.heroSub.textContent = "공제가능금액 " + won(r.deductionBeforeLimit) + "원 · 기본 공제 " +
        won(r.baseDeduction) + "원 + 추가 공제 " + won(r.extraDeduction) + "원";

      el.statThreshold.textContent = won(r.threshold);
      el.statRemaining.textContent = won(r.remainingThreshold);
      el.statProgress.textContent = progressPct + "%";
      el.statUse.textContent = won(r.totalUse);
      el.statSaving.textContent = won(r.totalDeduction * 0.165);

      /* ---- 25% 문턱 게이지: 막대 전체 = max(총 사용액, 문턱) ---- */
      var scale = Math.max(r.totalUse, r.threshold, 1);
      setWidth(el.gaugeCredit, r.credit / scale * 100);
      setWidth(el.gaugeDebit, r.debit / scale * 100);
      setWidth(el.gaugeSpecial, r.special / scale * 100);
      if (el.gaugeMark) el.gaugeMark.style.left = Math.min(100, r.threshold / scale * 100) + "%";
      if (r.threshold <= 0) {
        el.gaugeCaption.textContent = "총급여를 입력하면 최저사용금액(25%)을 계산합니다.";
      } else if (!r.crossed) {
        el.gaugeCaption.textContent = "문턱 " + won(r.threshold) + "원 중 " + won(r.totalUse) + "원(" +
          progressPct + "%) 사용 · 문턱까지 " + won(r.remainingThreshold) + "원 남았어요.";
      } else if (r.totalUse === r.threshold) {
        el.gaugeCaption.textContent = "총 사용 " + won(r.totalUse) + "원 — 문턱 " + won(r.threshold) +
          "원에 정확히 도달했어요(" + progressPct + "%).";
      } else {
        el.gaugeCaption.textContent = "총 사용 " + won(r.totalUse) + "원 — 문턱 " + won(r.threshold) +
          "원을 " + won(r.totalUse - r.threshold) + "원 넘었어요(" + progressPct + "%).";
      }

      /* ---- 황금비율: 지금 비율 vs 추천 비율 ---- */
      if (r.totalUse <= 0) {
        el.ratioHead.textContent = "총급여와 카드 사용액을 입력하면 추천 비율이 나옵니다.";
        el.curLabel.textContent = "지금 비율: –";
        el.recLabel.textContent = "추천 비율: –";
      } else {
        el.ratioHead.textContent = "추천 황금비율 — " + barText(r.recShares);
        el.curLabel.textContent = "지금 비율: " + barText(r.currentShares);
        el.recLabel.textContent = "추천 비율: " + barText(r.recShares);
      }
      if (r.totalUse <= 0) {
        el.overLabel.textContent = "";
      } else if (!r.crossed) {
        el.overLabel.textContent = "25% 초과분이 생기면 그 초과분의 추천 비율은 체크카드·현금영수증 100%입니다.";
      } else if (r.totalUse === r.threshold) {
        el.overLabel.textContent = "문턱을 정확히 채웠어요. 25% 초과분이 생기면 그 초과분의 추천 비율은 체크카드·현금영수증 100%입니다.";
      } else {
        el.overLabel.textContent = "문턱 초과분 추천 비율: 체크·현금 " + pct(r.recOverShares.debit) + "% · 전통시장·대중교통 " +
          pct(r.recOverShares.special) + "% · 신용카드 " + pct(r.recOverShares.credit) + "% (지금 초과분: 신용 " +
          pct(r.currentOverShares.credit) + "% · 체크·현금 " + pct(r.currentOverShares.debit) + "% · 전통·교통 " +
          pct(r.currentOverShares.special) + "%)";
      }
      setWidth(el.curCredit, r.currentShares.credit * 100);
      setWidth(el.curDebit, r.currentShares.debit * 100);
      setWidth(el.curSpecial, r.currentShares.special * 100);
      setWidth(el.recCredit, r.recShares.credit * 100);
      setWidth(el.recDebit, r.recShares.debit * 100);
      setWidth(el.recSpecial, r.recShares.special * 100);

      /* ---- 판정 카드 ---- */
      if (r.totalSalary <= 0) {
        el.verdictTitle.textContent = "총급여를 입력해 주세요";
        el.verdictSub.textContent = "총급여를 넣으면 최저사용금액(총급여의 25%)과 문턱까지 남은 금액을 바로 계산합니다.";
      } else if (!r.crossed) {
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "25% 문턱까지 " + won(r.remainingThreshold) + "원 남았어요";
        el.verdictSub.textContent = "문턱 안의 지출은 어떤 카드로 써도 소득공제 0원입니다. 남은 문턱은 포인트·할인 혜택이 좋은 신용카드로 채우고, 문턱을 넘는 지출부터 체크카드·현금영수증(30%)으로 바꾸세요.";
      } else if (r.totalUse === r.threshold) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "25% 문턱에 정확히 도달 — 예상 소득공제 " + won(r.totalDeduction) + "원";
        el.verdictSub.textContent = "문턱을 딱 채웠습니다. 문턱 안의 지출은 어떤 카드로 써도 공제가 같고, 문턱을 넘는 지출부터 체크카드·현금영수증(30%)·전통시장·대중교통(40%)이 유리합니다.";
      } else if (r.gain > 0 && Math.round(r.gain) > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "25% 문턱 통과 — 카드 비율만 바꾸면 공제 +" + won(r.gain) + "원";
        el.verdictSub.textContent = "신용카드 사용액 중 문턱을 넘는 " + won(r.creditOver) +
          "원을 체크카드·현금영수증으로 옮기면 예상 소득공제가 " + won(r.totalDeduction) + "원 → " +
          won(r.optimizedDeduction) + "원으로 늘어납니다(한도 반영).";
      } else if (r.gain > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "25% 문턱 통과 — 예상 소득공제 " + won(r.totalDeduction) + "원";
        el.verdictSub.textContent = "신용카드 초과분이 " + won(r.creditOver) +
          "원으로 적어 체크카드·현금영수증으로 옮겨도 공제 증가는 1원 미만입니다. 지금 비율이면 충분합니다.";
      } else if (r.creditOver > 0) {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "25% 문턱 통과 — 예상 소득공제 " + won(r.totalDeduction) + "원";
        el.verdictSub.textContent = "신용카드 초과분이 " + won(r.creditOver) + "원 있지만 이미 한도(기본 + 추가)를 채워 옮겨도 공제는 늘지 않습니다. 앞으로는 포인트·할인 혜택 위주로 고르세요.";
      } else {
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "25% 문턱 통과 — 예상 소득공제 " + won(r.totalDeduction) + "원";
        el.verdictSub.textContent = "신용카드를 문턱 이내로 써서 황금비율에 맞습니다. 문턱을 넘는 지출은 체크카드·현금영수증(30%)과 전통시장·대중교통(40%)이 유리합니다.";
      }

      /* ---- 추천 비율 설명 + 다음에 할 일 ---- */
      if (r.totalUse <= 0) {
        el.ratioNote.textContent = "총급여와 사용액을 입력하면 지금 비율과 추천 비율을 비교해 드립니다.";
      } else if (!r.crossed) {
        el.ratioNote.textContent = "아직 문턱 전이라 모든 사용분이 공제 0원입니다. 문턱까지 " + won(r.remainingThreshold) +
          "원은 어떤 카드로 써도 공제가 같으니 포인트·할인 혜택이 좋은 신용카드로 채우고, 문턱을 넘는 순간부터 체크카드·현금영수증(30%)·전통시장·대중교통(40%)으로 바꾸세요.";
      } else if (r.totalUse === r.threshold) {
        el.ratioNote.textContent = "문턱을 정확히 채웠습니다. 문턱 안의 지출은 어떤 카드로 써도 공제가 같고, 문턱을 넘는 지출부터 체크카드·현금영수증(30%)·전통시장·대중교통(40%)이 유리합니다.";
      } else if (r.gain > 0 && Math.round(r.gain) > 0) {
        el.ratioNote.textContent = "지금은 신용카드가 문턱을 " + won(r.creditOver) +
          "원 넘어 그 부분이 15%만 인정됩니다. 같은 지출을 체크카드·현금영수증으로 옮기면 한도 안에서 공제가 " +
          won(r.gain) + "원 늘어나요. 전통시장·대중교통(40%)은 추가 한도 대상이라 더 유리합니다.";
      } else if (r.gain > 0) {
        el.ratioNote.textContent = "신용카드 초과분이 " + won(r.creditOver) +
          "원으로 적어 옮겨도 공제 증가는 1원 미만입니다. 지금 비율이면 충분합니다.";
      } else if (r.creditOver > 0) {
        el.ratioNote.textContent = "신용카드 초과분 " + won(r.creditOver) +
          "원이 있지만 이미 한도(기본 + 추가)를 채워 옮겨도 공제는 늘지 않습니다.";
      } else {
        el.ratioNote.textContent = "신용카드를 문턱 이내로 써서 황금비율에 맞습니다. 문턱을 넘는 지출은 체크카드·현금영수증(30%)과 전통시장·대중교통(40%)이 유리합니다.";
      }

      if (r.totalSalary > 0 && r.crossed) {
        if (r.remainingBase > 0) {
          appendTip("기본 한도까지 공제 " + won(r.remainingBase) + "원 여유가 있습니다. 체크카드·현금영수증(30%)으로 약 " +
            won(r.toBaseByDebit) + "원, 전통시장·대중교통(40%)으로 약 " + won(r.toBaseBySpecial) +
            "원을 더 쓰면 기본 한도를 채웁니다.", "good");
        } else if (r.remainingExtra > 0) {
          appendTip("기본 한도를 채웠고 추가 한도가 " + won(r.remainingExtra) +
            "원 남아 있습니다. 전통시장·대중교통(40%)으로 약 " + won(r.toExtraBySpecial) +
            "원을 더 쓰면 추가 한도까지 채웁니다.", "good");
        } else {
          appendTip("기본 한도와 추가 한도를 모두 채웠습니다. 더 쓴 금액은 소득공제가 늘지 않으니 카드 포인트·할인 혜택 위주로 고르세요.", "info");
        }
      } else if (r.totalSalary > 0) {
        appendTip("문턱을 채우기 전까지는 공제가 0원입니다. 신용카드 포인트·할인 혜택을 챙기면서 문턱 " +
          won(r.remainingThreshold) + "원을 채우고, 문턱을 넘긴 지출은 체크카드·현금영수증(30%)·전통시장·대중교통(40%)으로 쓰세요.", "warn");
      }

      /* ---- 상세 내역 ---- */
      appendRow("최저사용금액 (총급여의 25%)", won(r.threshold) + "원");
      appendRow("사용액 합계 (신용 + 체크·현금 + 전통·교통)", won(r.totalUse) + "원");
      appendRow("25% 문턱 달성률", progressPct + "%");
      if (r.crossed) {
        appendRow("25% 초과 사용분", won(r.overThreshold) + "원", "em");
        appendRow("문턱까지 남은 금액", "0원");
      } else {
        appendRow("25% 초과 사용분", "0원");
        appendRow("문턱까지 남은 금액", won(r.remainingThreshold) + "원", "em");
      }
      appendRow("신용카드 공제 (초과분 × 15%)", won(r.excess.credit * 0.15) + "원 · 초과분 " + won(r.excess.credit) + "원");
      appendRow("체크카드·현금영수증 공제 (초과분 × 30%)", won(r.excess.debit * 0.30) + "원 · 초과분 " + won(r.excess.debit) + "원");
      appendRow("전통시장·대중교통 공제 (초과분 × 40%)", won(r.excess.traditional * 0.40) + "원 · 초과분 " + won(r.excess.traditional) + "원");
      appendRow("공제가능금액 (한도 적용 전)", won(r.deductionBeforeLimit) + "원", "em");
      appendRow("기본 한도 (" + (r.children === 0 ? "자녀등 없음" : (r.children === 1 ? "자녀등 1명" : "자녀등 2명 이상")) + ")", won(r.baseLimit) + "원");
      appendRow("기본 공제액", won(r.baseDeduction) + "원", "em");
      appendRow("기본 한도 초과금액", won(r.limitExcess) + "원");
      appendRow("추가 공제 대상 (전통시장·대중교통 공제액)", won(r.specialDeduction) + "원");
      appendRow("추가 공제액 (한도 " + won(r.extraLimit) + "원)", won(r.extraDeduction) + "원", "em");
      appendRow("최종 예상 소득공제액", won(r.totalDeduction) + "원", "em");
      if (Math.round(r.gain) > 0) {
        appendRow("황금비율 추천: 문턱 초과 신용카드 " + won(r.creditOver) + "원을 체크·현금으로 이동", "예상 공제 " + won(r.optimizedDeduction) + "원 (+" + won(r.gain) + "원)");
      }
      appendRow("추천 비율 (신용 : 체크·현금 : 전통·교통)", pct(r.recShares.credit) + "% : " + pct(r.recShares.debit) + "% : " + pct(r.recShares.special) + "%");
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

    /* ---- 핵심 공제 체크리스트: 체크한 개수만 표시 ---- */
    var boxes = document.querySelectorAll(".yec-check-box");
    function updateCheckCount() {
      if (!el.checkCount) return;
      var n = 0;
      for (var i = 0; i < boxes.length; i++) {
        if (boxes[i].checked) n++;
      }
      el.checkCount.textContent = n + "개 확인";
    }
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].addEventListener("change", updateCheckCount);
    }
    updateCheckCount();

    render();
  });
})();
