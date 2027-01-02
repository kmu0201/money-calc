/* 퍼센트·증감률·할인율 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.percentOf·percentChange·discountPrice·stackedDiscount·ratioPct·valueFromPct.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function numOf(node, fallback) {
    if (!node) return fallback || 0;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9.\-]/g, "");
    if (raw === "") return fallback || 0;
    var v = Number(raw);
    return isFinite(v) ? v : (fallback || 0);
  }
  function fmt(n, digits) {
    var v = Number(n) || 0;
    var d = digits == null ? 2 : digits;
    var fixed = v.toFixed(d);
    var parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
  }
  function pctText(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return (v > 0 ? "+" : "") + fmt(v, 2).replace(/\.00$/, "") + "%";
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("percent-form");
    if (!form || !window.FC || !FC.percentOf) return;

    var el = {
      form: form,
      pctValue: byId("pct-value"), pctRate: byId("pct-rate"),
      changeFrom: byId("change-from"), changeTo: byId("change-to"),
      discPrice: byId("disc-price"), discRate: byId("disc-rate"), discExtra: byId("disc-extra"),
      ratioPart: byId("ratio-part"), ratioWhole: byId("ratio-whole"), ratioPct: byId("ratio-pct"),
      panelOf: byId("panel-of"), panelChange: byId("panel-change"),
      panelDiscount: byId("panel-discount"), panelRatio: byId("panel-ratio"),
      resetBtn: byId("reset-btn"), sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroLabel: byId("hero-label"), heroValue: byId("hero-value"), heroUnit: byId("hero-unit"), heroSub: byId("hero-sub"),
      sk1: byId("stat-k1"), sv1: byId("stat-v1"), sk2: byId("stat-k2"), sv2: byId("stat-v2"),
      sk3: byId("stat-k3"), sv3: byId("stat-v3"), sk4: byId("stat-k4"), sv4: byId("stat-v4"),
      detailBody: byId("detail-body")
    };

    function getMode() {
      var r = form.querySelector('input[name="pctMode"]:checked');
      var v = r && r.value ? r.value : "of";
      if (["of", "change", "discount", "ratio"].indexOf(v) < 0) v = "of";
      return v;
    }
    function row(label, value) {
      var tr = document.createElement("tr");
      var th = document.createElement("td");
      th.textContent = label;
      var td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(th); tr.appendChild(td);
      el.detailBody.appendChild(tr);
    }
    function setStats(a, b, c, d) {
      el.sk1.textContent = a[0]; el.sv1.textContent = a[1];
      el.sk2.textContent = b[0]; el.sv2.textContent = b[1];
      el.sk3.textContent = c[0]; el.sv3.textContent = c[1];
      el.sk4.textContent = d[0]; el.sv4.textContent = d[1];
    }
    function verdict(level, title, sub) {
      el.verdictCard.classList.remove("is-good", "is-bad");
      if (level === "good") el.verdictCard.classList.add("is-good");
      else if (level === "bad") el.verdictCard.classList.add("is-bad");
      el.verdictTitle.textContent = title;
      el.verdictSub.textContent = sub;
    }
    function hero(label, value, unit, sub) {
      el.heroLabel.textContent = label;
      el.heroValue.textContent = value;
      el.heroUnit.textContent = unit || "";
      el.heroSub.textContent = sub || "";
    }

    function isBlank(node) { return !node || String(node.value == null ? "" : node.value).trim() === ""; }
    function blankState(badge, hint) {
      el.sectionBadge.textContent = badge;
      hero("값 입력", "–", "", hint);
      verdict("plain", "값을 입력해 주세요", hint);
      setStats(["원래 값", "–"], ["N%", "–"], ["N% 금액", "–"], ["더한 값", "–"]);
    }

    function render() {
      var mode = getMode();
      el.panelOf.classList.toggle("hidden", mode !== "of");
      el.panelChange.classList.toggle("hidden", mode !== "change");
      el.panelDiscount.classList.toggle("hidden", mode !== "discount");
      el.panelRatio.classList.toggle("hidden", mode !== "ratio");
      clear(el.detailBody);

      if (mode === "of") {
        if (isBlank(el.pctValue) || isBlank(el.pctRate)) { blankState("값의 N%", "값과 퍼센트를 입력하면 N% 금액과 더한 값·뺀 값을 계산합니다."); return; }
        el.sectionBadge.textContent = "값의 N%";
        var v = numOf(el.pctValue), p = numOf(el.pctRate);
        var part = FC.percentOf(v, p);
        var plus = FC.percentAdd(v, p), minus = v - part;
        hero("값의 " + fmt(p, 2).replace(/\.00$/, "") + "%", fmt(part, 2), "원", fmt(v, 0) + "원의 " + fmt(p, 2).replace(/\.00$/, "") + "% = " + fmt(part, 2) + "원");
        verdict("good", "값의 N% = " + fmt(part, 2) + "원", fmt(v, 0) + " × " + fmt(p, 2).replace(/\.00$/, "") + "% = " + fmt(part, 2) + "원 · 더하면 " + fmt(plus, 2) + "원, 빼면 " + fmt(minus, 2) + "원");
        setStats(["원래 값", fmt(v, 0) + "원"], ["N%", fmt(p, 2).replace(/\.00$/, "") + "%"], ["N% 금액", fmt(part, 2) + "원"], ["더한 값", fmt(plus, 2) + "원"]);
        row("원래 값", fmt(v, 2) + "원");
        row("퍼센트", fmt(p, 2) + "%");
        row("N% 금액", fmt(part, 2) + "원");
        row("N% 더한 값", fmt(plus, 2) + "원");
        row("N% 뺀 값", fmt(minus, 2) + "원");
      } else if (mode === "change") {
        if (isBlank(el.changeFrom) || isBlank(el.changeTo)) { blankState("증감률", "원래 값과 변한 값을 입력하면 증감률과 증감액을 계산합니다."); return; }
        el.sectionBadge.textContent = "증감률";
        var f = numOf(el.changeFrom), t = numOf(el.changeTo);
        var ch = FC.percentChange(f, t);
        if (ch == null) {
          hero("증감률", "0", "%", "원래 값이 0이면 증감률을 계산할 수 없습니다.");
          verdict("bad", "원래 값이 0입니다", "증감률은 원래 값을 0으로 나눌 수 없어 계산하지 않습니다.");
          setStats(["원래 값", fmt(f, 0) + "원"], ["변한 값", fmt(t, 0) + "원"], ["증감액", fmt(t - f, 0) + "원"], ["배수", "-"]);
          return;
        }
        var diff = t - f;
        var ratio = f !== 0 ? t / f : 0;
        hero("증감률", (ch > 0 ? "+" : "") + fmt(ch, 2), "%", fmt(f, 0) + "원 → " + fmt(t, 0) + "원 · " + (ch > 0 ? "증가" : (ch < 0 ? "감소" : "변화 없음")) + " " + fmt(Math.abs(diff), 0) + "원");
        verdict(ch > 0 ? "good" : (ch < 0 ? "bad" : "good"), pctText(ch) + " " + (ch > 0 ? "증가" : (ch < 0 ? "감소" : "변화 없음")),
          "증감액 " + (diff > 0 ? "+" : "") + fmt(diff, 0) + "원 · 배수 " + fmt(ratio, 3) + "배 · 공식 (이후 − 이전) ÷ 이전 × 100");
        setStats(["원래 값", fmt(f, 0) + "원"], ["변한 값", fmt(t, 0) + "원"], ["증감액", (diff > 0 ? "+" : "") + fmt(diff, 0) + "원"], ["배수", fmt(ratio, 3) + "배"]);
        row("원래 값", fmt(f, 2) + "원");
        row("변한 값", fmt(t, 2) + "원");
        row("증감액", fmt(diff, 2) + "원");
        row("증감률", pctText(ch));
        row("배수", fmt(ratio, 4) + "배");
      } else if (mode === "discount") {
        if (isBlank(el.discPrice) || isBlank(el.discRate)) { blankState("할인율", "원래 가격과 할인율을 입력하면 최종 가격과 할인액을 계산합니다."); return; }
        el.sectionBadge.textContent = "할인율";
        var price = Math.max(0, numOf(el.discPrice)), r1 = Math.max(0, numOf(el.discRate)), r2 = Math.max(0, numOf(el.discExtra));
        var once = FC.discountPrice(price, r1);
        var finalPrice = FC.stackedDiscount(price, [r1, r2]);
        var totalDisc = price - finalPrice;
        var effRate = price > 0 ? totalDisc / price * 100 : 0;
        hero("할인 후 최종 가격", fmt(finalPrice, 0), "원", fmt(price, 0) + "원에서 " + fmt(r1, 2).replace(/\.00$/, "") + "%" + (r2 > 0 ? " + " + fmt(r2, 2).replace(/\.00$/, "") + "% 중복" : "") + " 할인 · 할인액 " + fmt(totalDisc, 0) + "원");
        verdict("good", "최종 " + fmt(finalPrice, 0) + "원 (총 " + fmt(effRate, 2).replace(/\.00$/, "") + "% 할인)", "할인액 " + fmt(totalDisc, 0) + "원 · 첫 할인 후 " + fmt(once, 0) + "원" + (r2 > 0 ? " · 추가 할인 " + fmt(once - finalPrice, 0) + "원" : ""));
        setStats(["원래 가격", fmt(price, 0) + "원"], ["할인액", fmt(totalDisc, 0) + "원"], ["최종 가격", fmt(finalPrice, 0) + "원"], ["총 할인율", fmt(effRate, 2).replace(/\.00$/, "") + "%"]);
        row("원래 가격", fmt(price, 0) + "원");
        row("1차 할인 (" + fmt(r1, 2) + "%)", fmt(price - once, 0) + "원 → " + fmt(once, 0) + "원");
        if (r2 > 0) row("2차 할인 (" + fmt(r2, 2) + "%)", fmt(once - finalPrice, 0) + "원 → " + fmt(finalPrice, 0) + "원");
        row("총 할인액", fmt(totalDisc, 0) + "원");
        row("최종 가격", fmt(finalPrice, 0) + "원");
        row("총 할인율", fmt(effRate, 2) + "% (단순 합 " + fmt(r1 + r2, 2) + "%와 다름)");
      } else {
        if (isBlank(el.ratioPart) || isBlank(el.ratioWhole)) { blankState("비율", "부분 금액과 전체 금액을 입력하면 비율을 계산합니다."); return; }
        el.sectionBadge.textContent = "비율";
        var part = Math.max(0, numOf(el.ratioPart)), whole = Math.max(0, numOf(el.ratioWhole)), pctIn = Math.max(0, numOf(el.ratioPct));
        var ratioPctVal = FC.ratioPct(part, whole);
        var wholeFrom = FC.valueFromPct(part, pctIn);
        if (ratioPctVal == null) {
          hero("비율", "0", "%", "전체 금액이 0이면 비율을 계산할 수 없습니다.");
          verdict("bad", "전체 금액이 0입니다", "부분과 전체 금액을 입력하면 비율을 계산합니다.");
          setStats(["부분", fmt(part, 0) + "원"], ["전체", fmt(whole, 0) + "원"], ["비율", "-"], ["전체 역산", "-"]);
          return;
        }
        hero("부분이 전체의", fmt(ratioPctVal, 2), "%", fmt(part, 0) + "원 ÷ " + fmt(whole, 0) + "원 × 100 = " + fmt(ratioPctVal, 2) + "%");
        verdict("good", fmt(part, 0) + "원은 " + fmt(whole, 0) + "원의 " + fmt(ratioPctVal, 2).replace(/\.00$/, "") + "%",
          "부분 ÷ 전체 × 100" + (wholeFrom != null ? " · " + fmt(part, 0) + "원이 " + fmt(pctIn, 2).replace(/\.00$/, "") + "%라면 전체는 " + fmt(wholeFrom, 0) + "원" : ""));
        setStats(["부분", fmt(part, 0) + "원"], ["전체", fmt(whole, 0) + "원"], ["비율", fmt(ratioPctVal, 2).replace(/\.00$/, "") + "%"], [fmt(pctIn, 2).replace(/\.00$/, "") + "%일 때 전체", wholeFrom == null ? "-" : fmt(wholeFrom, 0) + "원"]);
        row("부분", fmt(part, 0) + "원");
        row("전체", fmt(whole, 0) + "원");
        row("비율", fmt(ratioPctVal, 2) + "%");
        row("전체 역산", fmt(part, 0) + "원 ÷ " + fmt(pctIn, 2) + "% = " + (wholeFrom == null ? "-" : fmt(wholeFrom, 2) + "원"));
      }
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    render();
  });
})();
