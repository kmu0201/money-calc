/* 전기요금 누진세 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.electricityBill (순수 함수)에 있습니다.
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n) + "원"; }
  function fmtKwh(n) {
    var v = Math.round(Number(n) * 10) / 10;
    return v.toLocaleString("ko-KR", { maximumFractionDigits: 1 }) + "kWh";
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("elec-form");
    if (!form || !window.FC || !FC.electricityBill) return;

    var el = {
      usage: byId("usage"),
      voltage: byId("voltage"),
      season: byId("season"),
      resetBtn: byId("reset-btn"),
      verdictCard: byId("verdict-card"),
      verdictTitle: byId("verdict-title"),
      verdictSub: byId("verdict-sub"),
      hero: byId("hero"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statBase: byId("stat-base"),
      statUsage: byId("stat-usage"),
      statExtra: byId("stat-extra"),
      statVat: byId("stat-vat"),
      statFund: byId("stat-fund"),
      statNext: byId("stat-next"),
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

    var VOLTAGES = { low: "주택용 저압", high: "주택용 고압" };
    var SEASONS = { other: "기타 계절(1~6·9~11월)", summer: "하계(7~8월)", winter: "동계(12~2월)" };

    function readInput() {
      var v = el.voltage ? el.voltage.value : "low";
      var s = el.season ? el.season.value : "other";
      return {
        usage: Number(el.usage ? el.usage.value : 0) || 0,
        voltage: VOLTAGES[v] ? v : "low",
        season: SEASONS[s] ? s : "other"
      };
    }

    function render() {
      var input = readInput();
      var r = FC.electricityBill(input);
      el.detailBody.innerHTML = "";
      el.verdictCard.classList.remove("is-good", "is-bad");
      el.hero.classList.remove("accent", "is-loss");

      el.verdictCard.classList.add("is-good");
      if (r.usage <= 0) {
        el.verdictTitle.textContent = "월 사용량을 넣어 주세요";
        el.verdictSub.textContent = "한 달 동안 쓴 전기 사용량(kWh)을 넣으면 누진 구간별로 나눠 청구금액을 계산합니다.";
      } else if (r.isSuper) {
        el.verdictTitle.textContent = "3단계 + 슈퍼유저 구간 — " + fmtKwh(r.tierUsage[3]) + "이 슈퍼유저 단가";
        el.verdictSub.textContent = "하계·동계에 1,000kWh를 넘은 부분에는 3단계 단가 대신 슈퍼유저 단가(" + r.tierRates[3] + "원/kWh)가 붙어 요금이 크게 늘어났습니다.";
      } else if (r.nextBoundary == null) {
        el.verdictTitle.textContent = "3단계 구간 — 이미 가장 비싼 누진 구간이에요";
        el.verdictSub.textContent = "1·2단계 구간을 모두 넘어 3단계 단가(" + r.tierRate + "원/kWh)와 기본요금 " + won(r.baseFee) + "이 적용됩니다.";
      } else if (r.nextRemaining === 0) {
        el.verdictTitle.textContent = r.tierLabel + " 경계 — 1kWh만 더 쓰면 다음 구간";
        el.verdictSub.textContent = "다음 1kWh부터 기본요금이 " + won(r.nextBaseFee) + ", 단가가 " + r.nextTierRate + "원/kWh로 올라갑니다.";
      } else {
        el.verdictTitle.textContent = r.tierLabel + " 적용 — 다음 구간까지 " + fmtKwh(r.nextRemaining) + " 남았어요";
        el.verdictSub.textContent = fmtKwh(r.nextRemaining) + "을 더 쓰면 기본요금이 " + won(r.nextBaseFee) + ", 단가가 " + r.nextTierRate + "원/kWh로 올라갑니다.";
      }

      if (r.usage <= 0) {
        /* 빈 값·0kWh 에서는 기본요금만 붙은 1,020원 대신 0원과 입력 안내를 보여 줍니다. */
        el.hero.classList.add("accent");
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "월 사용량(kWh)을 입력하면 예상 전기요금을 계산합니다.";
        el.statBase.textContent = "–";
        el.statUsage.textContent = "–";
        el.statExtra.textContent = "–";
        el.statVat.textContent = "–";
        el.statFund.textContent = "–";
        el.statNext.textContent = "–";
        appendRow("월 사용량", "아직 입력하지 않았습니다");
        appendRow("예상 전기요금", "0원", "em");
        return;
      }

      el.hero.classList.add("accent");
      el.heroValue.textContent = CalcHub.formatWon(r.bill);
      el.heroSub.textContent = VOLTAGES[r.voltage] + " · " + SEASONS[r.season] + " · " + fmtKwh(r.usage) + " (부가세·전력기금 포함)";

      el.statBase.textContent = won(r.baseFee);
      el.statUsage.textContent = won(r.usageCharge);
      el.statExtra.textContent = won(r.climateCharge + r.fuelCharge);
      el.statVat.textContent = won(r.vat);
      el.statFund.textContent = won(r.fund);
      if (r.nextBoundary == null) {
        el.statNext.textContent = "최고 구간";
      } else if (r.nextRemaining === 0) {
        el.statNext.textContent = "1kWh 더 쓰면 다음 구간";
      } else {
        el.statNext.textContent = fmtKwh(r.nextRemaining) + " 남음";
      }

      appendRow("기본요금 (" + r.tierLabel + ")", won(r.baseFee));
      appendRow("1단계 " + fmtKwh(r.tierUsage[0]) + " × " + r.tierRates[0] + "원", won(r.tierAmounts[0]));
      if (r.tierUsage[1] > 0) appendRow("2단계 " + fmtKwh(r.tierUsage[1]) + " × " + r.tierRates[1] + "원", won(r.tierAmounts[1]));
      if (r.tierUsage[2] > 0) appendRow("3단계 " + fmtKwh(r.tierUsage[2]) + " × " + r.tierRates[2] + "원", won(r.tierAmounts[2]));
      if (r.tierUsage[3] > 0) appendRow("슈퍼유저 " + fmtKwh(r.tierUsage[3]) + " × " + r.tierRates[3] + "원", won(r.tierAmounts[3]));
      appendRow("전력량요금 합계 (원 미만 절사)", won(r.usageCharge), "em");
      appendRow("기후환경요금 (" + fmtKwh(r.usage) + " × " + r.climateRate + "원)", won(r.climateCharge));
      appendRow("연료비조정요금 (" + fmtKwh(r.usage) + " × +" + r.fuelRate + "원)", won(r.fuelCharge));
      appendRow("전기요금계", won(r.subtotal), "em");
      appendRow("부가가치세 (10%, 원 미만 반올림)", won(r.vat));
      appendRow("전력산업기반기금 (2.7%, 10원 미만 절사)", won(r.fund));
      appendRow("청구금액 (10원 미만 절사)", won(r.bill), "em");
      if (r.nextBoundary != null && r.nextRemaining > 0) {
        appendRow("다음 누진 구간까지", fmtKwh(r.nextRemaining) + " — 다음 구간 기본요금 " + won(r.nextBaseFee) + " · 단가 " + r.nextTierRate + "원/kWh");
      } else if (r.nextBoundary != null) {
        appendRow("다음 누진 구간", "이미 경계 — 다음 1kWh부터 기본요금 " + won(r.nextBaseFee) + " · 단가 " + r.nextTierRate + "원/kWh");
      }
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
