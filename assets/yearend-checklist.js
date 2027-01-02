/* 연말정산 간소화 누락 서류 체크리스트 페이지 스크립트
 *  - 체크 상태를 브라우저 로컬 저장소(localStorage)에 저장·복원합니다. 서버로 전송하지 않습니다.
 *  - 인쇄 버튼은 브라우저 인쇄 대화상자(window.print)를 엽니다.
 *  - 화면 표시는 textContent·DOM API만 사용합니다.
 */
(function () {
  "use strict";

  var STORE_KEY = "modudot_yearend_checklist_v1";

  function byId(id) { return document.getElementById(id); }

  document.addEventListener("DOMContentLoaded", function () {
    var countEl = byId("ck-count");
    var barEl = byId("ck-bar");
    var savedEl = byId("ck-saved");
    var resetBtn = byId("ck-reset");
    var printBtn = byId("ck-print");

    var boxes = Array.prototype.slice.call(document.querySelectorAll(".ck-box"));
    var total = boxes.length > 0 ? boxes.length : 18;

    function readSaved() {
      try {
        var raw = window.localStorage.getItem(STORE_KEY);
        if (!raw) return [];
        var arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    }

    function save() {
      try {
        var ids = [];
        for (var i = 0; i < boxes.length; i++) {
          if (boxes[i].checked) ids.push(boxes[i].getAttribute("data-ck") || boxes[i].id);
        }
        window.localStorage.setItem(STORE_KEY, JSON.stringify(ids));
      } catch (e) { /* 저장소를 쓸 수 없으면 저장하지 않고 계속 진행 */ }
    }

    function update() {
      var done = 0;
      for (var i = 0; i < boxes.length; i++) {
        if (boxes[i].checked) done++;
        if (boxes[i].closest) {
          var label = boxes[i].closest(".ck-item");
          if (label && label.classList) label.classList.toggle("is-done", boxes[i].checked);
        }
      }
      if (countEl) countEl.textContent = done + " / " + total + "개 확인";
      if (barEl) barEl.style.width = Math.round((done / total) * 100) + "%";
      if (savedEl) {
        savedEl.textContent = done > 0 ? "저장됨 — 이 브라우저에만 보관" : "체크하면 자동 저장됩니다";
      }
    }

    var savedIds = readSaved();
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var key = box.getAttribute("data-ck") || box.id;
      if (savedIds.indexOf(key) !== -1) box.checked = true;
      box.addEventListener("change", function () {
        save();
        update();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        for (var j = 0; j < boxes.length; j++) boxes[j].checked = false;
        try { window.localStorage.removeItem(STORE_KEY); } catch (e) {}
        update();
      });
    }

    if (printBtn) {
      printBtn.addEventListener("click", function () {
        if (typeof window.print === "function") window.print();
      });
    }

    update();
  });
})();
