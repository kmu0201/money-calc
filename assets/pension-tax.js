/* 연금저축·IRP 세액공제 계산기 페이지 스크립트 (2026년 귀속 · 소득세법 §59의3)
 *  - 계산 로직은 assets/calc-core.js 의 FC.pensionTax (순수 함수)에 있습니다.
 *  - 사용자 입력·계산 결과는 textContent로만 화면에 표시합니다 (innerHTML에 값을 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(Math.round(Number(n) || 0)); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("pn-form");
    if (!form || !window.FC || !FC.pensionTax) return;

    var el = {
      totalSalary: byId("total-salary"),
      pensionSavings: byId("pension-savings"),
      irp: byId("irp"),
      isaConversion: byId("isa-conversion"),
      resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroLabel: byId("hero-label"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statEligible: byId("stat-eligible"),
      statRate: byId("stat-rate"),
      statCredit: byId("stat-credit"),
      statLocal: byId("stat-local"),
      statRemaining: byId("stat-remaining"),
      remainingNote: byId("remaining-note"),
      detailBody: byId("detail-body"),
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

    function appendTip(text, tone) {
      var p = document.createElement("p");
      p.className = tone === "warn" ? "note warn" : "note";
      p.style.margin = "8px 0 0";
      p.textContent = text;
      el.tips.appendChild(p);
    }

    function readInput() {
      return {
        totalSalary: CalcHub.wonValue(el.totalSalary),
        pensionSavings: CalcHub.wonValue(el.pensionSavings),
        irp: CalcHub.wonValue(el.irp),
        isaConversion: CalcHub.wonValue(el.isaConversion)
      };
    }

    function render() {
      var r = FC.pensionTax(readInput());
      el.detailBody.innerHTML = "";
      el.tips.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");

      el.sectionBadge.textContent = r.hasSalary
        ? (r.lowRate ? "총급여 5,500만 원 이하 · 공제율 15%" : "총급여 5,500만 원 초과 · 공제율 12%")
        : "2026년 귀속 연금계좌 세액공제";

      el.heroValue.textContent = won(r.totalSaving);
      el.statEligible.textContent = won(r.eligible);
      el.statRate.textContent = r.ratePct + "%";
      el.statCredit.textContent = won(r.credit);
      el.statLocal.textContent = won(r.totalSaving);
      el.statRemaining.textContent = won(r.remaining);

      el.heroLabel.textContent = "예상 절세액 (지방소득세 포함)";
      if (r.eligible <= 0) {
        el.heroSub.textContent = "연금저축·IRP 납입액을 넣으면 2026년 귀속 세액공제(절세)액을 계산합니다.";
        el.remainingNote.textContent = r.totalCap + r.isaAddLimit > 0
          ? "2026년 한도는 연금저축 600만 원, 연금저축 + IRP 합산 900만 원입니다. 채우면 지방소득세 포함 최대 " + won(9000000 * 1.1 * r.rate) + "원(총급여 5,500만 원 이하)을 절세합니다."
          : "";
        el.verdictTitle.textContent = r.hasSalary ? "연금저축·IRP 납입액을 입력해 주세요" : "총급여와 납입액을 입력해 주세요";
        el.verdictSub.textContent = "2026년 12월 31일까지 낸 돈만 2026년 귀속 세액공제 대상입니다. 총급여 5,500만 원 이하 15%, 초과 12%(지방소득세 포함 16.5%·13.2%)를 세금에서 뺍니다.";
      } else if (!r.hasSalary) {
        el.heroSub.textContent = "총급여를 입력하면 공제율 15%·12% 구간을 정확히 적용합니다. 지금은 15%로 계산했습니다.";
        el.remainingNote.textContent = "남은 한도 " + won(r.remaining) + "원 — 더 채우면 최대 " + won(r.moreSaving) + "원 절세";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "예상 절세액 " + won(r.totalSaving) + "원 (15% 기준)";
        el.verdictSub.textContent = "총급여 5,500만 원을 넘으면 공제율이 15% → 12%로 내려가 절세액이 줄어듭니다. 원천징수영수증의 총급여를 넣어 확인하세요.";
      } else if (!r.full) {
        el.heroSub.textContent = "납입액 " + won(r.eligible) + "원 × " + r.ratePct + "% = 소득세 " + won(r.credit) + "원 + 지방소득세 " + won(r.localTax) + "원";
        el.remainingNote.textContent = "올해 " + won(r.remaining) + "원 더 채우면 최대 " + won(r.moreSaving) + "원 더 절세합니다" +
          (r.savingsRoom > 0 ? " (연금저축 한도 " + won(r.savingsRoom) + "원 남음)" : (r.combinedRoom > 0 ? " (IRP·퇴직연금 계좌로 채우세요)" : " (ISA 만기 전환 추가 한도)")) + ".";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "예상 절세액 " + won(r.totalSaving) + "원 — 남은 한도 " + won(r.remaining) + "원";
        el.verdictSub.textContent = "납입액 중 " + won(r.eligible) + "원이 공제 대상입니다(" + r.ratePct + "%). 한도를 채우면 최대 " + won(r.totalSaving + r.moreSaving) + "원까지 절세할 수 있습니다.";
      } else {
        el.heroSub.textContent = "납입액 " + won(r.eligible) + "원 × " + r.ratePct + "% = 소득세 " + won(r.credit) + "원 + 지방소득세 " + won(r.localTax) + "원";
        el.remainingNote.textContent = "올해 한도를 모두 채웠습니다 — 더 납입해도 2026년 귀속 세액공제는 늘지 않습니다.";
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "한도 완료 — 예상 절세액 " + won(r.totalSaving) + "원";
        el.verdictSub.textContent = "연금저축 600만 원·합산 900만 원 한도" + (r.isaAddLimit > 0 ? " + ISA 전환 추가 한도 " + won(r.isaAddLimit) + "원" : "") + "을 모두 채웠습니다.";
      }

      /* ---- 상세 내역 ---- */
      appendRow("총급여 (비과세 소득 제외)", r.hasSalary ? won(r.totalSalary) + "원" : "미입력");
      appendRow("적용 공제율 (총급여 " + (r.lowRate ? "5,500만 원 이하" : "5,500만 원 초과") + ")", r.ratePct + "% · 지방소득세 포함 " + r.rateTotalPct + "%");
      appendRow("연금저축 납입액", won(r.pensionSavings) + "원");
      appendRow("　→ 연금저축 공제 대상 (연 600만 원 한도)", won(r.savingsEligible) + "원");
      appendRow("IRP·퇴직연금(DC 포함) 본인 추가 납입액", won(r.irp) + "원");
      appendRow("　→ 연금저축 + IRP 합산 공제 대상 (연 900만 원 한도)", won(r.baseEligible) + "원");
      if (r.isaConversion > 0) {
        appendRow("ISA 만기 전환금액 (만기 후 60일 이내 입금)", won(r.isaConversion) + "원");
        appendRow("　→ 전환금액의 10%, 최대 300만 원 추가 한도", won(r.isaAddLimit) + "원");
        appendRow("　→ 전환금액 중 공제 대상 (추가 한도까지)", won(r.isaEligible) + "원");
      }
      appendRow("공제 대상 납입액 합계", won(r.eligible) + "원", "em");
      if (r.excess > 0) appendRow("한도를 넘겨 공제되지 않는 납입액", won(r.excess) + "원");
      appendRow("소득세 세액공제 (" + won(r.eligible) + " × " + r.ratePct + "%)", won(r.credit) + "원", "em");
      appendRow("지방소득세 감소분 (세액공제액의 10%)", won(r.localTax) + "원");
      appendRow("지방소득세 포함 절세액", won(r.totalSaving) + "원", "em");
      appendRow("남은 공제 한도 (합산 900만 원" + (r.isaAddLimit > 0 ? " + ISA 추가 " + won(r.isaAddLimit) + "원" : "") + ")", won(r.remaining) + "원");
      if (r.remaining > 0) {
        appendRow("남은 한도를 채울 때 추가 절세액 (지방세 포함)", won(r.moreSaving) + "원");
      }

      /* ---- 안내·주의 ---- */
      if (r.excess > 0) {
        appendTip("한도를 넘긴 " + won(r.excess) + "원은 2026년 귀속 세액공제를 받지 못합니다. 다만 한도를 넘겨 낸 돈은 나중에 연금으로 받을 때 세금이 매겨지지 않는 원금으로 남습니다.", "warn");
      }
      if (r.savings > 6000000 && r.irp <= 0) {
        appendTip("연금저축은 연 600만 원까지만 공제됩니다. 남은 한도 " + won(r.remaining) + "원은 IRP(개인형 퇴직연금)나 DC형 퇴직연금 본인 추가 납입으로 채우면 공제를 더 받을 수 있습니다.");
      }
      if (r.eligible > 0) {
        appendTip("세액공제는 산출세액 한도 안에서만 받습니다. 낼 세금이 없으면 공제가 다 쓰이지 않을 수 있고, 낸 원금이 그대로 환급되는 것은 아닙니다.");
      }
      if (r.hasSalary && r.lowRate) {
        appendTip("총급여 5,500만 원 이하라 공제율 15%(지방소득세 포함 16.5%)가 적용됩니다. 총급여가 5,500만 원을 넘으면 납입액 전체에 12%(13.2%)가 적용됩니다.");
      } else if (r.hasSalary) {
        appendTip("총급여가 5,500만 원을 넘어 공제율 12%(지방소득세 포함 13.2%)가 적용됩니다. 2027년 1월 1일 이후 납입분부터는 청년의 퇴직연금(IRP) 납입액에 한해 소득과 관계없이 15%가 적용됩니다.");
      }
      appendTip("2026년 12월 31일 안에 계좌에 입금된 금액까지 2026년 귀속입니다. 해가 바뀐 뒤 낸 돈은 2026년분으로 돌릴 수 없습니다.");
      appendTip("ISA 만기 잔액을 만기일부터 60일 이내 연금계좌로 옮기면 전환금액의 10%(최대 300만 원)만큼 한도가 추가됩니다. 이 한도는 전환한 해에만 쓰고, 직전 과세기간에 적용한 금액은 300만 원에서 뺍니다.");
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
