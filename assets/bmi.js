/* BMI·기초대사량(BMR)·하루 권장 칼로리(TDEE) 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.bmiCalc (순수 함수)에 있습니다.
 */
(function () {
  "use strict";

  var CAT_ROWS = [
    { range: "18.5 미만", name: "저체중", cls: "low", max: 18.5 },
    { range: "18.5 ~ 22.9", name: "정상", cls: "normal", max: 23 },
    { range: "23 ~ 24.9", name: "과체중(위험체중)", cls: "over", max: 25 },
    { range: "25 ~ 29.9", name: "비만 1단계", cls: "obese1", max: 30 },
    { range: "30 ~ 34.9", name: "비만 2단계", cls: "obese2", max: 35 },
    { range: "35 이상", name: "비만 3단계", cls: "obese3", max: Infinity }
  ];

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function numOf(node, fallback) {
    if (!node) return fallback || 0;
    var raw = String(node.value == null ? "" : node.value).replace(/[^0-9.\-]/g, "");
    if (raw === "") return fallback || 0;
    var v = Number(raw);
    return isFinite(v) ? v : (fallback || 0);
  }
  function selVal(node, fallback) {
    if (!node) return fallback;
    var v = String(node.value == null ? "" : node.value);
    return v === "" ? fallback : v;
  }
  function f1(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("bmi-form");
    if (!form || !window.FC || !FC.bmiCalc) return;

    var el = {
      form: form,
      height: byId("bmi-height"), weight: byId("bmi-weight"), age: byId("bmi-age"), activity: byId("bmi-activity"),
      resetBtn: byId("reset-btn"), sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroValue: byId("hero-value"), heroSub: byId("hero-sub"),
      statCategory: byId("stat-category"), statBmr: byId("stat-bmr"), statTdee: byId("stat-tdee"), statCut: byId("stat-cut"),
      bmiTable: byId("bmi-table"), resultNote: byId("result-note")
    };

    function getGender() {
      var r = form.querySelector('input[name="bmiGender"]:checked');
      return r && r.value === "female" ? "female" : "male";
    }
    function renderTable(activeCls) {
      clear(el.bmiTable);
      for (var i = 0; i < CAT_ROWS.length; i++) {
        var c = CAT_ROWS[i];
        var tr = document.createElement("tr");
        if (c.cls === activeCls) tr.className = "is-current";
        var td1 = document.createElement("td");
        td1.textContent = c.range;
        var td2 = document.createElement("td");
        td2.textContent = c.name;
        tr.appendChild(td1); tr.appendChild(td2);
        el.bmiTable.appendChild(tr);
      }
    }

    function render() {
      var h = numOf(el.height, 0), w = numOf(el.weight, 0);
      var input = {
        heightCm: h, weightKg: w, age: numOf(el.age, 30),
        gender: getGender(), activityLevel: selVal(el.activity, "light")
      };
      var r = FC.bmiCalc(input);
      var valid = h >= 50 && w >= 10;

      if (!valid) {
        el.verdictCard.classList.remove("is-good");
        el.verdictCard.classList.add("is-bad");
        el.verdictTitle.textContent = "키와 체중을 입력해 주세요";
        el.verdictSub.textContent = "키(cm)와 체중(kg)을 넣으면 BMI·기초대사량·하루 권장 칼로리를 계산합니다.";
        el.heroValue.textContent = "0";
        el.heroSub.textContent = "";
        el.statCategory.textContent = "-"; el.statBmr.textContent = "0"; el.statTdee.textContent = "0"; el.statCut.textContent = "0";
        el.resultNote.textContent = "";
        renderTable("");
        return;
      }

      el.verdictCard.classList.remove("is-bad");
      el.verdictCard.classList.add("is-good");
      el.verdictTitle.textContent = "BMI " + f1(r.bmi) + " · " + r.category;
      el.verdictSub.textContent = "정상 체중 범위 " + f1(r.normalMin) + "~" + f1(r.normalMax) + "kg (" + r.heightCm + "cm 기준) · " + (r.gender === "male" ? "남성" : "여성") + " " + r.age + "세 · " + r.activityName;
      el.heroValue.textContent = f1(r.bmi);
      el.heroSub.textContent = r.category + " · 정상 체중 " + f1(r.normalMin) + "~" + f1(r.normalMax) + "kg";
      el.statCategory.textContent = r.category;
      el.statBmr.textContent = CalcHub.formatWon(r.bmr);
      el.statTdee.textContent = CalcHub.formatWon(r.tdee);
      el.statCut.textContent = CalcHub.formatWon(r.cut);
      el.resultNote.textContent = "기초대사량 " + CalcHub.formatWon(r.bmr) + "kcal × 활동계수 " + r.activityFactor + " = 하루 권장 " + CalcHub.formatWon(r.tdee) +
        "kcal · 가볍게 감량(−250kcal) " + CalcHub.formatWon(r.mildCut) + "kcal · 감량(−500kcal) " + CalcHub.formatWon(r.cut) + "kcal (최소 " + r.floorCalories + "kcal 기준).";
      renderTable(r.categoryClass);
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    var chips = document.querySelectorAll(".bmi-chip");
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var g = chip.getAttribute("data-bmi-gender") === "female" ? "female" : "male";
        var list = form.querySelectorAll('input[name="bmiGender"]');
        for (var i = 0; i < list.length; i++) list[i].checked = list[i].value === g;
        if (el.height) el.height.value = chip.getAttribute("data-bmi-h");
        if (el.weight) el.weight.value = chip.getAttribute("data-bmi-w");
        if (el.age) el.age.value = chip.getAttribute("data-bmi-age");
        render();
      });
    });
    render();
  });
})();
