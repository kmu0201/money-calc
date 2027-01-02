/* 평수·단위 변환기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.unitList·unitConvert·unitConvertAll·cbmCalc.
 */
(function () {
  "use strict";

  /* 기본 단위 조합만 정해 둔다. 값은 사용자가 직접 입력한다(예시 값 미리 채움 없음). */
  var DEFAULTS = {
    area: { from: "pyeong", to: "m2" },
    length: { from: "cm", to: "ft" },
    weight: { from: "kg", to: "lb" },
    temp: { from: "C", to: "F" },
    volume: { from: "m3", to: "L" }
  };
  var CAT_LABEL = { area: "평수·넓이", length: "길이", weight: "무게", temp: "온도", volume: "부피·CBM" };

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function numOf(node, fallback) {
    if (!node) return fallback || 0;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9.\-]/g, "");
    if (raw === "") return fallback || 0;
    var v = Number(raw);
    return isFinite(v) ? v : (fallback || 0);
  }
  function formatNum(v) {
    if (v == null || !isFinite(v)) return "-";
    var a = Math.abs(v);
    var digits = a >= 1000 ? 2 : (a >= 1 ? 4 : 6);
    var fixed = Number(v).toFixed(digits);
    if (fixed.indexOf(".") >= 0) fixed = fixed.replace(/0+$/, "").replace(/\.$/, "");
    var neg = fixed.charAt(0) === "-";
    if (neg) fixed = fixed.slice(1);
    var parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + (parts.length > 1 ? parts[0] + "." + parts[1] : parts[0]);
  }
  function unitShort(cat, key) {
    if (cat === "temp") {
      if (key === "C") return "℃";
      if (key === "F") return "℉";
      return "K";
    }
    var list = FC.unitList(cat);
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i].short;
    return "";
  }
  function unitName(cat, key) {
    var list = FC.unitList(cat);
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i].name;
    return key;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("unit-form");
    if (!form || !window.FC || !FC.unitConvert) return;

    var el = {
      form: form,
      valueInput: byId("unit-value"), fromSel: byId("unit-from"), toSel: byId("unit-to"),
      cbmInputs: byId("cbm-inputs"), cbmPanel: byId("cbm-panel"),
      cbmW: byId("cbm-w"), cbmD: byId("cbm-d"), cbmH: byId("cbm-h"), cbmUnit: byId("cbm-unit"),
      cbmM3: byId("cbm-m3"), cbmL: byId("cbm-l"), cbmFt3: byId("cbm-ft3"),
      resetBtn: byId("reset-btn"), sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroLabel: byId("hero-label"), heroValue: byId("hero-value"), heroUnit: byId("hero-unit"), heroSub: byId("hero-sub"),
      statFrom: byId("stat-from"), sk2: byId("stat-k2"), sv2: byId("stat-v2"), sk3: byId("stat-k3"), sv3: byId("stat-v3"), sv4: byId("stat-v4"),
      allBody: byId("all-body")
    };
    var currentCat = null;

    function getCat() {
      var r = form.querySelector('input[name="unitCat"]:checked');
      var v = r && r.value ? r.value : "area";
      if (!DEFAULTS[v]) v = "area";
      return v;
    }
    function fillSelect(sel, cat, value) {
      if (!sel) return;
      clear(sel);
      var list = FC.unitList(cat);
      for (var i = 0; i < list.length; i++) {
        var opt = document.createElement("option");
        opt.value = list[i].key;
        opt.textContent = list[i].name;
        sel.appendChild(opt);
      }
      sel.value = value;
    }
    function row(name, value, cls) {
      var tr = document.createElement("tr");
      var th = document.createElement("td");
      th.textContent = name;
      var td = document.createElement("td");
      if (cls) td.className = cls;
      td.textContent = value;
      tr.appendChild(th); tr.appendChild(td);
      el.allBody.appendChild(tr);
    }

    function renderCbm() {
      var cbmBlank = ["cbmW", "cbmD", "cbmH"].some(function (k) {
        return !el[k] || String(el[k].value == null ? "" : el[k].value).trim() === "";
      });
      if (cbmBlank) {
        el.cbmM3.textContent = "–";
        el.cbmL.textContent = "–";
        el.cbmFt3.textContent = "–";
        return;
      }
      var r = FC.cbmCalc(numOf(el.cbmW, 0), numOf(el.cbmD, 0), numOf(el.cbmH, 0), (el.cbmUnit && el.cbmUnit.value) || "cm");
      el.cbmM3.textContent = formatNum(r.m3) + " CBM";
      el.cbmL.textContent = formatNum(r.liters) + " L";
      el.cbmFt3.textContent = formatNum(r.ft3) + " ft³";
    }

    function render() {
      var cat = getCat();
      if (cat !== currentCat) {
        var d = DEFAULTS[cat];
        fillSelect(el.fromSel, cat, d.from);
        fillSelect(el.toSel, cat, d.to);
        currentCat = cat;
      }
      var fromKey = el.fromSel && el.fromSel.value ? el.fromSel.value : DEFAULTS[cat].from;
      var toKey = el.toSel && el.toSel.value ? el.toSel.value : DEFAULTS[cat].to;
      var value = numOf(el.valueInput, 0);

      el.sectionBadge.textContent = CAT_LABEL[cat];
      el.cbmInputs.classList.toggle("hidden", cat !== "volume");
      el.cbmPanel.classList.toggle("hidden", cat !== "volume");

      var result = FC.unitConvert(cat, value, fromKey, toKey);
      var fromShort = unitShort(cat, fromKey);
      var toShort = unitShort(cat, toKey);
      var fromName = unitName(cat, fromKey);
      var toName = unitName(cat, toKey);

      if (String(el.valueInput.value == null ? "" : el.valueInput.value).trim() === "") {
        /* 빈 값: 0으로 계산한 결과를 보여 주지 않고 입력 안내만 표시한다 */
        el.heroLabel.textContent = "값 입력";
        el.heroValue.textContent = "–";
        el.heroUnit.textContent = toShort;
        el.heroSub.textContent = "값을 입력하면 " + fromShort + " → " + toShort + " 변환 결과가 표시됩니다.";
        el.verdictCard.classList.remove("is-bad");
        el.verdictCard.classList.add("is-good");
        el.verdictTitle.textContent = "값을 입력해 주세요";
        el.verdictSub.textContent = "1 " + fromShort + " = " + formatNum(FC.unitConvert(cat, 1, fromKey, toKey)) + " " + toShort +
          " · 1 " + toShort + " = " + formatNum(FC.unitConvert(cat, 1, toKey, fromKey)) + " " + fromShort;
        el.statFrom.textContent = "–";
        el.sk2.textContent = "1 " + fromShort + " =";
        el.sv2.textContent = formatNum(FC.unitConvert(cat, 1, fromKey, toKey)) + " " + toShort;
        el.sk3.textContent = "1 " + toShort + " =";
        el.sv3.textContent = formatNum(FC.unitConvert(cat, 1, toKey, fromKey)) + " " + fromShort;
        clear(el.allBody);
        if (cat === "volume") renderCbm();
        return;
      }

      el.heroLabel.textContent = formatNum(value) + " " + fromShort + " → " + toShort;
      el.heroValue.textContent = formatNum(result);
      el.heroUnit.textContent = toShort;
      el.heroSub.textContent = formatNum(value) + " " + fromName + " = " + formatNum(result) + " " + toName;
      el.verdictCard.classList.remove("is-bad");
      el.verdictCard.classList.add("is-good");
      el.verdictTitle.textContent = formatNum(value) + " " + fromShort + " = " + formatNum(result) + " " + toShort;
      el.verdictSub.textContent = "1 " + fromShort + " = " + formatNum(FC.unitConvert(cat, 1, fromKey, toKey)) + " " + toShort +
        " · 1 " + toShort + " = " + formatNum(FC.unitConvert(cat, 1, toKey, fromKey)) + " " + fromShort;

      el.statFrom.textContent = formatNum(value) + " " + fromShort;
      el.sk2.textContent = "1 " + fromShort + " =";
      el.sv2.textContent = formatNum(FC.unitConvert(cat, 1, fromKey, toKey)) + " " + toShort;
      el.sk3.textContent = "1 " + toShort + " =";
      el.sv3.textContent = formatNum(FC.unitConvert(cat, 1, toKey, fromKey)) + " " + fromShort;
      el.sv4.textContent = (cat === "temp" ? "온도 공식" : "기준 " + (cat === "weight" ? "kg" : (cat === "length" ? "m" : (cat === "area" ? "㎡" : "m³"))));

      clear(el.allBody);
      var all = FC.unitConvertAll(cat, value, fromKey);
      for (var i = 0; i < all.length; i++) {
        row(all[i].name, formatNum(all[i].value) + " " + all[i].short, all[i].key === toKey ? "em" : "");
      }
      if (cat === "volume") renderCbm();
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () {
      form.reset();
      currentCat = null;
      render();
    });
    var chips = document.querySelectorAll(".uc-chip");
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var cat = chip.getAttribute("data-uc-cat") || "area";
        var list = form.querySelectorAll('input[name="unitCat"]');
        for (var i = 0; i < list.length; i++) list[i].checked = list[i].value === cat;
        currentCat = null;
        var d = DEFAULTS[cat] || DEFAULTS.area;
        fillSelect(el.fromSel, cat, chip.getAttribute("data-uc-from") || d.from);
        fillSelect(el.toSel, cat, chip.getAttribute("data-uc-to") || d.to);
        /* 예시 칩은 눌렀을 때만 값을 채운다 */
        if (el.valueInput) el.valueInput.value = String(chip.getAttribute("data-uc-value") || "");
        currentCat = cat;
        render();
      });
    });
    render();
  });
})();
