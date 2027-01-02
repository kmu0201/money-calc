/* 학점(GPA) 계산기·변환기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.gpaCalc·FC.gpaConvert (순수 함수)에 있습니다.
 */
(function () {
  "use strict";

  var MAX_ROWS = 12;
  var GRADES = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F"];

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function numOf(node) {
    if (!node) return null;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9.\-]/g, "");
    if (raw === "") return null;
    var v = Number(raw);
    return isFinite(v) ? v : null;
  }
  function selVal(node) {
    if (!node) return "";
    return String(node.value == null ? "" : node.value);
  }
  function fmt2(n) { return (Math.round(Number(n) * 100) / 100).toFixed(2); }
  function fmt1(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("gpa-form");
    if (!form || !window.FC || !FC.gpaCalc) return;

    var el = {
      form: form, rows: byId("gpa-rows"), addBtn: byId("gpa-add"), resetBtn: byId("reset-btn"),
      sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroLabel: byId("hero-label"), heroValue: byId("hero-value"), heroUnit: byId("hero-unit"), heroSub: byId("hero-sub"),
      stat45: byId("stat-gpa45"), stat43: byId("stat-gpa43"), stat100: byId("stat-score100"), statCredits: byId("stat-credits"),
      detailBody: byId("detail-body"), resultNote: byId("result-note")
    };

    function getRadio(name, fallback) {
      var r = form.querySelector('input[name="' + name + '"]:checked');
      var v = r && r.value ? r.value : "";
      if (name === "gpaScale") return v === "4.3" ? "4.3" : "4.5";
      if (name === "gpaMode") return v === "score" ? "score" : "grade";
      return v || fallback;
    }

    function readRows() {
      var rows = [];
      for (var i = 1; i <= MAX_ROWS; i++) {
        var creditNode = byId("gpa-credit-" + i);
        if (!creditNode) continue;
        var credit = numOf(creditNode);
        if (credit == null || credit <= 0) continue;
        var gradeNode = byId("gpa-grade-" + i);
        var scoreNode = byId("gpa-score-" + i);
        rows.push({ credit: credit, grade: selVal(gradeNode), score: numOf(scoreNode) });
      }
      return rows;
    }

    function toggleModeFields(mode) {
      for (var i = 1; i <= MAX_ROWS; i++) {
        var g = byId("gpa-grade-" + i);
        var s = byId("gpa-score-" + i);
        if (g) g.classList.toggle("hidden", mode === "score");
        if (s) s.classList.toggle("hidden", mode !== "score");
      }
    }

    function renderDetail(r, scaleNum) {
      clear(el.detailBody);
      for (var i = 0; i < r.detail.length; i++) {
        var d = r.detail[i];
        var tr = document.createElement("tr");
        var cells = ["과목 " + (i + 1), d.credit + "학점", d.label, fmt2(d.point)];
        for (var j = 0; j < cells.length; j++) {
          var td = document.createElement("td");
          if (j === 3) td.className = "em";
          td.textContent = cells[j];
          tr.appendChild(td);
        }
        el.detailBody.appendChild(tr);
      }
      var summaryRows = [
        ["가중 평균", r.totalCredits + "학점", "GPA", fmt2(r.weighted) + " / " + scaleNum],
        ["단순 평균", r.count + "과목", "GPA", fmt2(r.simple) + " / " + scaleNum]
      ];
      for (var k = 0; k < summaryRows.length; k++) {
        var tr2 = document.createElement("tr");
        for (var m = 0; m < summaryRows[k].length; m++) {
          var td2 = document.createElement("td");
          if (m === 3) td2.className = "em";
          td2.textContent = summaryRows[k][m];
          tr2.appendChild(td2);
        }
        el.detailBody.appendChild(tr2);
      }
    }

    function render() {
      var scale = getRadio("gpaScale");
      var mode = getRadio("gpaMode");
      var scaleNum = Number(scale);
      toggleModeFields(mode);

      var r = FC.gpaCalc({ scale: scale, mode: mode, rows: readRows() });
      el.sectionBadge.textContent = scale + " 만점 · " + (mode === "score" ? "100점 점수 입력" : "등급 입력");
      el.heroLabel.textContent = "가중 평균 GPA (" + scale + " 만점 기준)";

      if (r.count === 0 || r.totalCredits <= 0) {
        el.verdictCard.classList.remove("is-good");
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "과목 성적을 입력해 주세요";
        el.verdictSub.textContent = "학점(1 이상)과 " + (mode === "score" ? "100점 점수" : "등급") + "을 입력하면 GPA를 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroUnit.textContent = "/ " + scale;
        el.heroSub.textContent = "";
        el.stat45.textContent = "0"; el.stat43.textContent = "0"; el.stat100.textContent = "0"; el.statCredits.textContent = "0";
        el.resultNote.textContent = "";
        clear(el.detailBody);
        return;
      }

      el.verdictCard.classList.remove("is-bad");
      el.verdictCard.classList.add("is-good");
      el.verdictTitle.textContent = "가중 평균 GPA " + fmt2(r.weighted) + " / " + scale;
      el.verdictSub.textContent = "4.5 만점 " + fmt2(r.gpa45) + " · 4.3 만점 " + fmt2(r.gpa43) + " · 100점 환산 " + fmt1(r.score100) + "점 · 취득 " + r.totalCredits + "학점(" + r.count + "과목)";
      el.heroValue.textContent = fmt2(r.weighted);
      el.heroUnit.textContent = "/ " + scale;
      el.heroSub.textContent = "4.5 만점 " + fmt2(r.gpa45) + " · 4.3 만점 " + fmt2(r.gpa43) + " · 100점 환산 " + fmt1(r.score100) + "점";
      el.stat45.textContent = fmt2(r.gpa45);
      el.stat43.textContent = fmt2(r.gpa43);
      el.stat100.textContent = fmt1(r.score100) + "점";
      el.statCredits.textContent = r.totalCredits + "학점";
      el.resultNote.textContent = "가중 평균 GPA " + fmt2(r.weighted) + " (단순 평균 " + fmt2(r.simple) + ") · 100점 환산은 GPA ÷ 만점 × 100 단순 비례 기준입니다.";
      renderDetail(r, scaleNum);
    }

    function makeRow(i) {
      var row = document.createElement("div");
      row.className = "gpa-row";
      var f1 = document.createElement("div");
      f1.className = "field";
      var inp = document.createElement("input");
      inp.type = "number"; inp.id = "gpa-credit-" + i; inp.value = "3";
      inp.min = "0"; inp.max = "6"; inp.step = "0.5";
      inp.setAttribute("inputmode", "decimal");
      inp.setAttribute("aria-label", i + "번 과목 학점");
      inp.setAttribute("placeholder", "학점");
      f1.appendChild(inp);
      row.appendChild(f1);

      var f2 = document.createElement("div");
      f2.className = "field";
      var sel = document.createElement("select");
      sel.id = "gpa-grade-" + i;
      sel.setAttribute("aria-label", i + "번 과목 등급");
      for (var k = 0; k < GRADES.length; k++) {
        var opt = document.createElement("option");
        opt.value = GRADES[k];
        opt.textContent = GRADES[k];
        sel.appendChild(opt);
      }
      f2.appendChild(sel);
      var sc = document.createElement("input");
      sc.type = "number"; sc.id = "gpa-score-" + i; sc.className = "gpa-score hidden";
      sc.value = "85"; sc.min = "0"; sc.max = "100"; sc.step = "0.1";
      sc.setAttribute("inputmode", "decimal");
      sc.setAttribute("aria-label", i + "번 과목 100점 점수");
      sc.setAttribute("placeholder", "100점 점수");
      f2.appendChild(sc);
      row.appendChild(f2);

      var del = document.createElement("button");
      del.type = "button"; del.className = "gpa-del"; del.setAttribute("data-row", String(i));
      del.setAttribute("aria-label", i + "번 과목 삭제");
      del.textContent = "✕";
      row.appendChild(del);
      return row;
    }

    function nextIndex() {
      for (var i = 1; i <= MAX_ROWS; i++) {
        if (!byId("gpa-credit-" + i)) return i;
      }
      return 0;
    }

    if (el.addBtn) {
      el.addBtn.addEventListener("click", function () {
        var idx = nextIndex();
        if (!idx || !el.rows) return;
        var row = makeRow(idx);
        el.rows.appendChild(row);
        var del = row.querySelector ? row.querySelector(".gpa-del") : null;
        if (del) del.addEventListener("click", function () { if (el.rows && row.parentNode) el.rows.removeChild(row); render(); });
        render();
      });
    }
    var staticDels = document.querySelectorAll(".gpa-del");
    Array.prototype.forEach.call(staticDels, function (btn) {
      btn.addEventListener("click", function () {
        var idx = btn.getAttribute("data-row");
        var c = byId("gpa-credit-" + idx);
        var row = c ? c.closest(".gpa-row") : null;
        if (row && row.parentNode) row.parentNode.removeChild(row);
        render();
      });
    });

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    render();
  });
})();
