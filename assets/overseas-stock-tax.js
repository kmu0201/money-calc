/* 해외주식 양도소득세 계산기 페이지 스크립트 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function won(n) { return CalcHub.formatWon(n); }
  function signedWon(n) {
    var v = Math.round(Number(n) || 0);
    return (v > 0 ? "+" : "") + won(v);
  }
  /* 손익 입력: 천 단위 콤마와 음수(-)를 허용한다. */
  function parseSigned(v) {
    var s = String(v == null ? "" : v).replace(/,/g, "").replace(/\s/g, "");
    if (!s) return 0;
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("overseas-form");
    if (!form || !window.FC) return;

    var el = {
      rows: byId("stock-rows"),
      addBtn: byId("add-row"),
      deductFees: byId("deduct-fees"),
      additional: byId("additional"),
      resetBtn: byId("reset-btn"),
      heroValue: byId("hero-value"),
      heroSub: byId("hero-sub"),
      statProfit: byId("stat-profit"),
      statLoss: byId("stat-loss"),
      statNet: byId("stat-net"),
      statDeduction: byId("stat-deduction"),
      statBase: byId("stat-base"),
      taxNational: byId("tax-national"),
      taxLocal: byId("tax-local"),
      detailBody: byId("detail-body"),
      sumProfit: byId("sum-profit"),
      sumFee: byId("sum-fee"),
      sumNet: byId("sum-net"),
      tips: byId("tips"),
      simResult: byId("sim-result")
    };

    var rows = [];
    var seq = 0;

    /* 처음에는 빈 종목 1행만 둔다 (예시 종목·수치는 미리 채우지 않는다). */
    var DEFAULTS = [
      { currency: "KRW" }
    ];

    function makeField(labelText, inputEl, helpText, span2) {
      var wrap = document.createElement("div");
      wrap.className = "field" + (span2 ? " span-2" : "");
      var label = document.createElement("label");
      label.textContent = labelText;
      label.htmlFor = inputEl.id;
      wrap.appendChild(label);
      wrap.appendChild(inputEl);
      if (helpText) {
        var help = document.createElement("span");
        help.className = "help";
        help.textContent = helpText;
        wrap.appendChild(help);
      }
      return wrap;
    }

    function makeTextInput(id, placeholder, value) {
      var input = document.createElement("input");
      input.type = "text";
      input.inputMode = "decimal";
      input.id = id;
      input.placeholder = placeholder;
      input.autocomplete = "off";
      input.value = value == null ? "" : String(value);
      return input;
    }

    function syncCurrency(row) {
      var isFx = row.currency.value === "FX";
      if (row.rateField) row.rateField.classList.toggle("hidden", !isFx);
    }

    function updateTitles() {
      for (var i = 0; i < rows.length; i++) {
        rows[i].title.textContent = "종목 " + (i + 1);
        rows[i].remove.disabled = rows.length === 1;
      }
    }

    function createRow(data) {
      data = data || {};
      seq += 1;
      var uid = "stock-" + seq;

      var wrap = document.createElement("div");
      wrap.className = "stock-row";

      var head = document.createElement("div");
      head.className = "stock-row-head";
      var title = document.createElement("span");
      title.className = "stock-row-title";
      title.textContent = "종목";
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "stock-remove";
      remove.textContent = "삭제";
      head.appendChild(title);
      head.appendChild(remove);
      wrap.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "stock-row-grid";

      var nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.id = uid + "-name";
      nameInput.placeholder = "예: 애플(AAPL) (선택)";
      nameInput.autocomplete = "off";
      nameInput.value = data.name || "";
      grid.appendChild(makeField("종목명 (선택)", nameInput, null));

      var currency = document.createElement("select");
      currency.id = uid + "-currency";
      var optKr = document.createElement("option");
      optKr.value = "KRW";
      optKr.textContent = "원화 (₩)";
      var optFx = document.createElement("option");
      optFx.value = "FX";
      optFx.textContent = "외화 (달러 등)";
      currency.appendChild(optKr);
      currency.appendChild(optFx);
      currency.value = data.currency === "FX" ? "FX" : "KRW";
      grid.appendChild(makeField("통화", currency, null));

      var gainInput = makeTextInput(uid + "-gain", "손실은 - 입력 (예: -1,500,000)", data.gain);
      grid.appendChild(makeField("양도차익 / 차손", gainInput, "손실 종목은 음수(-)로 넣으면 자동으로 손익통산합니다.", true));

      var rateInput = makeTextInput(uid + "-rate", "예: 1,400", data.rate);
      var rateField = makeField("적용 환율 (원)", rateInput, "외화 1단위의 원화 값. 양도차익·수수료에 함께 곱합니다.");

      var feeInput = makeTextInput(uid + "-fee", "0", data.fee);
      var feeField = makeField("수수료·제비용 (같은 통화)", feeInput, "매매수수료·인지세 등(선택)");

      grid.appendChild(rateField);
      grid.appendChild(feeField);
      wrap.appendChild(grid);
      el.rows.appendChild(wrap);

      var row = {
        wrap: wrap,
        title: title,
        remove: remove,
        name: nameInput,
        currency: currency,
        gain: gainInput,
        rate: rateInput,
        fee: feeInput,
        rateField: rateField
      };
      rows.push(row);

      nameInput.addEventListener("input", render);
      gainInput.addEventListener("input", render);
      rateInput.addEventListener("input", render);
      feeInput.addEventListener("input", render);
      currency.addEventListener("change", function () {
        syncCurrency(row);
        render();
      });
      remove.addEventListener("click", function () { removeRow(row); });

      syncCurrency(row);
      updateTitles();
      return row;
    }

    function removeRow(row) {
      if (rows.length <= 1) return;
      var idx = rows.indexOf(row);
      if (idx < 0) return;
      rows.splice(idx, 1);
      if (row.wrap.parentNode && row.wrap.parentNode.removeChild) row.wrap.parentNode.removeChild(row.wrap);
      updateTitles();
      render();
    }

    function resetRows() {
      while (el.rows.firstChild) el.rows.removeChild(el.rows.firstChild);
      rows = [];
      for (var i = 0; i < DEFAULTS.length; i++) createRow(DEFAULTS[i]);
    }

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

    function render() {
      var items = [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        items.push({
          name: row.name.value,
          currency: row.currency.value === "FX" ? "FX" : "KRW",
          gain: parseSigned(row.gain.value),
          rate: parseSigned(row.rate.value),
          fee: parseSigned(row.fee.value)
        });
      }
      var additional = parseSigned(el.additional.value);

      var result = FC.overseasStockTax({
        items: items,
        deductFees: el.deductFees.checked,
        additional: additional
      });

      /* 아직 아무 값도 없으면 0원 결과 대신 입력 안내를 보여 줍니다. */
      var anyInput = rows.some(function (row) {
        return String(row.gain.value || "").trim() !== "" || String(row.fee.value || "").trim() !== "" || String(row.rate.value || "").trim() !== "";
      }) || parseSigned(el.additional.value) !== 0;
      if (!anyInput) {
        el.heroValue.textContent = "–";
        el.heroSub.textContent = "종목의 양도차익을 입력하면 연간 손익통산과 예상 납부세액을 계산합니다.";
        el.statProfit.textContent = "–";
        el.statLoss.textContent = "–";
        el.statNet.textContent = "–";
        el.statDeduction.textContent = "–";
        el.statBase.textContent = "–";
        el.taxNational.textContent = "–";
        el.taxLocal.textContent = "–";
        el.detailBody.innerHTML = "";
        el.sumProfit.textContent = "–";
        el.sumFee.textContent = "–";
        el.sumNet.textContent = "–";
        el.tips.innerHTML = "";
        el.simResult.textContent = "추가로 실현할 손익을 넣으면 예상 납부세액이 얼마나 바뀌는지 계산합니다. 손실은 음수로 입력하세요.";
        return;
      }

      /* 비현실적 초대형 입력(1e15 이상)은 지수 표기(e+)가 나오므로 계산하지 않고 상한 안내만 보여 줍니다. */
      var MAX_INPUT = 1e15;
      var tooBig = Math.abs(additional) >= MAX_INPUT || !isFinite(result.netGain) || Math.abs(result.netGain) >= 1e20 || result.totalProfit >= 1e20 || result.totalLoss >= 1e20;
      for (var bi = 0; bi < items.length; bi++) {
        if (Math.abs(items[bi].gain) >= MAX_INPUT || Math.abs(items[bi].rate) >= MAX_INPUT || Math.abs(items[bi].fee) >= MAX_INPUT) tooBig = true;
      }
      if (tooBig) {
        el.heroValue.textContent = "–";
        el.heroSub.textContent = "입력 상한 — 1,000조(1,000,000,000,000,000) 미만으로 입력해 주세요.";
        el.statProfit.textContent = "–";
        el.statLoss.textContent = "–";
        el.statNet.textContent = "–";
        el.statDeduction.textContent = "–";
        el.statBase.textContent = "–";
        el.taxNational.textContent = "–";
        el.taxLocal.textContent = "–";
        el.detailBody.innerHTML = "";
        el.sumProfit.textContent = "–";
        el.sumFee.textContent = "–";
        el.sumNet.textContent = "–";
        el.tips.innerHTML = "";
        el.simResult.textContent = "금액이 너무 커서 계산할 수 없습니다. 1,000조 이상의 값은 상한을 넘어 계산하지 않습니다.";
        return;
      }

      el.heroValue.textContent = won(result.tax);
      if (result.tax > 0) {
        el.heroSub.textContent = "과세표준 " + won(result.taxableBase) + "원 × 22% (양도소득세 " +
          won(result.nationalTax) + "원 + 지방소득세 " + won(result.localTax) + "원)";
      } else if (result.netGain > 0) {
        el.heroSub.textContent = "양도소득금액 " + won(result.netGain) + "원이 기본공제 250만 원 이하라 낼 세금이 없습니다.";
      } else if (result.netGain < 0) {
        el.heroSub.textContent = "양도차손 " + won(-result.netGain) + "원이라 낼 세금이 없습니다. 손실은 같은 해 이익과 통산됩니다.";
      } else {
        el.heroSub.textContent = "종목의 양도차익을 입력하면 예상 납부세액을 계산합니다.";
      }

      el.statProfit.textContent = won(result.totalProfit);
      el.statLoss.textContent = won(result.totalLoss);
      el.statNet.textContent = signedWon(result.netGain);
      el.statDeduction.textContent = won(result.deductionUsed);
      el.statBase.textContent = won(result.taxableBase);
      el.taxNational.textContent = won(result.nationalTax);
      el.taxLocal.textContent = won(result.localTax);

      /* 종목별 내역: 종목명 등 사용자 입력은 textContent로만 넣는다. */
      el.detailBody.innerHTML = "";
      for (var k = 0; k < result.rows.length; k++) {
        var r = result.rows[k];
        var label = r.name ? r.name : "(종목명 없음)";
        var rateText = r.currency === "FX" ? "외화 × " + won(r.rate) + "원" : "원화";
        var feeText = r.appliedFee > 0 ? "-" + won(r.appliedFee) + "원" : won(0) + "원";
        if (!result.deductFees && r.feeWon > 0) feeText = won(0) + "원 (공제 안 함)";
        appendRow(el.detailBody, [
          [label, ""],
          [rateText, ""],
          [signedWon(r.gainWon) + "원", ""],
          [feeText, ""],
          [signedWon(r.adjusted) + "원", r.adjusted >= 0 ? "em" : ""]
        ]);
      }
      el.sumProfit.textContent = signedWon(result.totalProfit - result.totalLoss) + "원";
      el.sumFee.textContent = CalcHub.negWon(result.deductFees ? result.totalFees : 0) + "원";
      el.sumNet.textContent = signedWon(result.netGain) + "원";

      /* 절세 팁 */
      el.tips.innerHTML = "";
      for (var t = 0; t < result.tips.length; t++) {
        var tip = result.tips[t];
        var p = document.createElement("p");
        p.className = tip.type === "warn" ? "note warn" : (tip.type === "good" ? "note good" : "note");
        p.style.marginTop = "8px";
        p.textContent = tip.text;
        el.tips.appendChild(p);
      }

      /* 연말 추가 실현 시뮬레이션 */
      if (result.additional === 0) {
        el.simResult.textContent = "추가로 실현할 손익을 넣으면 예상 납부세액이 얼마나 바뀌는지 계산합니다. 손실은 음수로 입력하세요.";
      } else {
        var adLabel = result.additional < 0
          ? ("추가 손실 " + won(-result.additional) + "원")
          : ("추가 이익 " + won(result.additional) + "원");
        var changeText;
        if (result.taxSaved > 0) changeText = won(result.taxSaved) + "원 절세";
        else if (result.taxSaved < 0) changeText = won(-result.taxSaved) + "원 증가";
        else changeText = "세금 변화 없음";
        el.simResult.textContent = adLabel + " 반영 → 양도소득금액 " + won(result.netAfter) +
          "원, 예상 납부세액 " + won(result.taxAfter) + "원 (" + changeText + ")";
      }
    }

    if (el.addBtn) {
      el.addBtn.addEventListener("click", function () {
        createRow({ currency: "KRW" });
        render();
      });
    }
    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    if (el.resetBtn) {
      el.resetBtn.addEventListener("click", function () {
        el.deductFees.checked = true;
        el.additional.value = "0";
        resetRows();
        render();
      });
    }

    resetRows();
    render();
  });
})();
