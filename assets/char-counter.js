/* 글자수 세기 (자소서·보고서·바이트) 페이지 스크립트
 *  - 100% 브라우저 안에서만 계산합니다. 입력한 글은 서버로 전송되지 않습니다.
 *  - 계산 로직은 assets/calc-core.js 의 FC.charCount (순수 함수)에 있습니다.
 *  - 화면 표시는 textContent로만 합니다 (값을 innerHTML에 넣지 않음).
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("cc-form");
    var ta = byId("cc-text");
    if (!form || !ta || !window.FC || !FC.charCount) return;

    var el = {
      status: byId("cc-status"),
      copyBtn: byId("copy-btn"),
      clearBtn: byId("clear-btn"),
      targetChars: byId("target-chars"),
      targetBasis: byId("target-basis"),
      bar: byId("cc-bar"),
      barFill: byId("cc-bar-fill"),
      progressText: byId("cc-progress-text"),
      presets: document.querySelectorAll(".cc-preset"),
      charsWithSpace: byId("cc-chars-with-space"),
      hero: byId("cc-hero"),
      heroSub: byId("cc-hero-sub"),
      statNoSpace: byId("stat-no-space"),
      statUtf8: byId("stat-utf8"),
      statEucKr: byId("stat-euckr"),
      statWords: byId("stat-words"),
      statLines: byId("stat-lines"),
      statSentences: byId("stat-sentences"),
      statReading: byId("stat-reading"),
      detailBody: byId("detail-body")
    };

    var statusTimer = null;

    function clearNode(node) {
      while (node && node.firstChild) node.removeChild(node.firstChild);
    }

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

    function num(n) { return CalcHub.formatWon(n); }

    function readingText(seconds) {
      if (seconds <= 0) return "0초";
      if (seconds < 60) return "약 " + seconds + "초";
      var m = Math.floor(seconds / 60);
      var s = seconds % 60;
      return "약 " + m + "분" + (s > 0 ? " " + s + "초" : "");
    }

    function setStatus(message, isError) {
      if (!el.status) return;
      el.status.textContent = message;
      if (isError) el.status.classList.add("is-error");
      else el.status.classList.remove("is-error");
      if (statusTimer) clearTimeout(statusTimer);
      if (message) {
        statusTimer = setTimeout(function () { el.status.textContent = ""; }, 2600);
      }
    }

    /* 클립보드 복사: 최신 API → 실패하면 옛 execCommand 방식 */
    function legacyCopy(text) {
      var proxy = document.createElement("textarea");
      proxy.className = "share-copy-proxy";
      proxy.value = text;
      proxy.setAttribute("readonly", "");
      proxy.setAttribute("aria-hidden", "true");
      proxy.setAttribute("tabindex", "-1");
      document.body.appendChild(proxy);
      var ok = false;
      try {
        proxy.select();
        ok = !!document.execCommand("copy");
      } catch (e) { ok = false; }
      if (proxy.parentNode) proxy.parentNode.removeChild(proxy);
      return ok;
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(
          function () { return true; },
          function () { return legacyCopy(text); }
        );
      }
      return Promise.resolve(legacyCopy(text));
    }

    function currentTarget() {
      var t = Number(el.targetChars ? el.targetChars.value : 0);
      if (!isFinite(t) || t <= 0) return 0;
      return Math.min(Math.round(t), 100000);
    }

    function renderProgress(r) {
      var target = currentTarget();
      var basis = el.targetBasis && el.targetBasis.value === "noSpace" ? "noSpace" : "withSpace";
      var basisLabel = basis === "noSpace" ? "공백 제외" : "공백 포함";
      var current = basis === "noSpace" ? r.charsNoSpace : r.charsWithSpace;

      if (!el.progressText || !el.bar || !el.barFill) return;
      if (target <= 0) {
        el.progressText.textContent = "목표 글자수를 1자 이상 입력해 주세요";
        el.progressText.classList.remove("is-over");
        el.barFill.style.width = "0%";
        el.barFill.classList.remove("is-over");
        el.bar.setAttribute("aria-valuenow", "0");
        el.bar.setAttribute("aria-valuetext", "목표 글자수 없음");
        return;
      }
      var pct = Math.min(100, (current / target) * 100);
      el.barFill.style.width = (Math.round(pct * 10) / 10) + "%";
      var over = current > target;
      if (over) {
        el.barFill.classList.add("is-over");
        el.progressText.classList.add("is-over");
        el.progressText.textContent = basisLabel + " " + num(current) + " / " + num(target) + "자 · " + num(current - target) + "자 초과";
      } else {
        el.barFill.classList.remove("is-over");
        el.progressText.classList.remove("is-over");
        el.progressText.textContent = basisLabel + " " + num(current) + " / " + num(target) + "자 · " + num(target - current) + "자 남음 (" + Math.floor(pct) + "%)";
      }
      el.bar.setAttribute("aria-valuenow", String(Math.floor(pct)));
      el.bar.setAttribute("aria-valuetext", basisLabel + " " + current + "자 / 목표 " + target + "자");
    }

    function syncPresets() {
      var target = currentTarget();
      for (var i = 0; i < el.presets.length; i++) {
        var btn = el.presets[i];
        var v = Number(btn.getAttribute("data-target"));
        if (v === target) btn.classList.add("is-active");
        else btn.classList.remove("is-active");
      }
    }

    function render() {
      var text = ta.value == null ? "" : String(ta.value);
      var r = FC.charCount(text);

      el.charsWithSpace.textContent = num(r.charsWithSpace);
      el.heroSub.textContent = "공백 제외 " + num(r.charsNoSpace) + "자 · UTF-8 " + num(r.utf8Bytes) + "바이트 · EUC-KR " + num(r.eucKrBytes) + "바이트";

      el.statNoSpace.textContent = num(r.charsNoSpace) + "자";
      el.statUtf8.textContent = num(r.utf8Bytes) + "바이트";
      el.statEucKr.textContent = num(r.eucKrBytes) + "바이트";
      el.statWords.textContent = num(r.words) + "개";
      el.statLines.textContent = num(r.lines) + "줄";
      el.statSentences.textContent = num(r.sentences) + "문장";
      el.statReading.textContent = readingText(r.readingSeconds);

      el.detailBody.innerHTML = "";
      appendRow("글자 수 (공백 포함)", num(r.charsWithSpace) + "자", "em");
      appendRow("글자 수 (공백 제외)", num(r.charsNoSpace) + "자", "em");
      appendRow("UTF-8 바이트", num(r.utf8Bytes) + "바이트 — 한글 3 · 영문/숫자 1 · 이모지 4");
      appendRow("EUC-KR (한글 2바이트) 근사", num(r.eucKrBytes) + "바이트 — 영문·숫자·기본 기호·공백 1 · 그 외 문자 2");
      appendRow("단어 수 (공백으로 구분)", num(r.words) + "개");
      appendRow("줄 수 (줄바꿈 기준)", num(r.lines) + "줄");
      appendRow("문장 수 (. ! ? 기준 근사)", num(r.sentences) + "문장");
      appendRow("예상 읽기 시간 (분당 500자·공백 제외)", readingText(r.readingSeconds));

      syncPresets();
      renderProgress(r);
    }

    ta.addEventListener("input", render);

    if (el.targetChars) {
      el.targetChars.addEventListener("input", function () { syncPresets(); renderProgress(FC.charCount(ta.value)); });
      el.targetChars.addEventListener("change", function () { syncPresets(); renderProgress(FC.charCount(ta.value)); });
    }
    if (el.targetBasis) {
      el.targetBasis.addEventListener("change", function () { renderProgress(FC.charCount(ta.value)); });
    }
    for (var i = 0; i < el.presets.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var v = btn.getAttribute("data-target");
          if (el.targetChars) el.targetChars.value = v;
          syncPresets();
          renderProgress(FC.charCount(ta.value));
        });
      })(el.presets[i]);
    }

    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });

    if (el.copyBtn) {
      el.copyBtn.addEventListener("click", function () {
        if (ta.value === "") {
          setStatus("복사할 내용이 없어요.", true);
          return;
        }
        copyText(ta.value).then(function (ok) {
          if (ok) setStatus("복사됨! 글자수 세기 내용을 클립보드에 담았어요.", false);
          else {
            ta.focus();
            ta.select();
            setStatus("자동 복사가 안 됐어요. 전체 선택했으니 직접 복사해 주세요 (Ctrl+C / 길게 누르기).", true);
          }
        });
      });
    }

    if (el.clearBtn) {
      el.clearBtn.addEventListener("click", function () {
        ta.value = "";
        setStatus("내용을 지웠어요.", false);
        render();
        ta.focus();
      });
    }

    render();
  });
})();
