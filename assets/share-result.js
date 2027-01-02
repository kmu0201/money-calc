/* 생활·금융 간편계산기 — 결과 링크 복사 (공통 모듈)
 *
 *  - 결과 패널 머리말에 「🔗 결과 링크 복사」 버튼을 넣습니다.
 *    클릭하면 지금 입력한 값(텍스트·숫자·날짜·선택·체크·라디오)을 주소(URL 쿼리)에 담아
 *    복사합니다. 입력값은 서버로 전송되지 않고 브라우저 주소창 안에만 있습니다.
 *  - 그 주소를 다시 열면 쿼리 값을 검증(type·min·max·option)한 뒤 안전하게 되돌려 넣고
 *    input·change 이벤트를 발생시켜 계산기가 곧바로 같은 결과를 다시 계산합니다.
 *  - 페이지 방문 기록을 브라우저 저장소(localStorage)에 남기지 않습니다.
 *  - DOM API(textContent)만 사용합니다. HTML 문자열 주입·동적 코드 실행·외부 요청 없음.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }

  function mainForm() {
    return document.querySelector("main form") || document.querySelector("form");
  }

  function controlType(el) {
    return String(el.type || "").toLowerCase();
  }

  function usableControls(form) {
    var list = [];
    if (!form || !form.elements) return list;
    var els = form.elements;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = el.tagName;
      if (tag !== "INPUT" && tag !== "SELECT" && tag !== "TEXTAREA") continue;
      var type = controlType(el);
      if (type === "submit" || type === "button" || type === "reset" || type === "file" ||
          type === "hidden" || type === "password" || type === "image") continue;
      if (el.disabled) continue;
      if (!el.id && !el.name) continue;
      list.push(el);
    }
    return list;
  }

  /* ---------- 입력값 → URL 쿼리 ---------- */
  function buildQuery(form) {
    var params = new URLSearchParams();
    var controls = usableControls(form);
    var doneRadio = {};
    for (var i = 0; i < controls.length; i++) {
      var el = controls[i];
      var type = controlType(el);
      var key = el.id || el.name;
      if (type === "checkbox") {
        params.set(key, el.checked ? "1" : "0");
      } else if (type === "radio") {
        if (!el.name || doneRadio[el.name]) continue;
        doneRadio[el.name] = true;
        for (var j = 0; j < controls.length; j++) {
          if (controlType(controls[j]) === "radio" && controls[j].name === el.name && controls[j].checked) {
            params.set(el.name, controls[j].value);
            break;
          }
        }
      } else if (el.tagName === "SELECT" || el.tagName === "TEXTAREA" || type === "text" ||
                 type === "number" || type === "date" || type === "search" || type === "tel") {
        params.set(key, el.value == null ? "" : String(el.value));
      }
    }
    return params;
  }

  /* ---------- URL 쿼리 값 → 안전한 입력값 ---------- */
  function sanitizeValue(el, raw) {
    if (typeof raw !== "string") return null;
    var type = controlType(el);
    if (type === "number") {
      if (raw === "") return "";
      if (raw.length > 24 || !/^-?\d{1,10}(\.\d{1,6})?$/.test(raw)) return null;
      var num = Number(raw);
      if (!isFinite(num)) return null;
      if (el.min !== "" && el.min != null && num < Number(el.min)) return null;
      if (el.max !== "" && el.max != null && num > Number(el.max)) return null;
      return raw;
    }
    if (type === "date") {
      if (raw === "") return "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
      var y = Number(raw.slice(0, 4)), m = Number(raw.slice(5, 7)), d = Number(raw.slice(8, 10));
      if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
      return raw;
    }
    if (el.tagName === "SELECT") {
      for (var i = 0; i < el.options.length; i++) {
        if (el.options[i].value === raw) return raw;
      }
      return null;
    }
    var text = raw.replace(/[\u0000-\u001f\u007f]/g, "");
    if (el.hasAttribute("data-won-input")) {
      var digits = text.replace(/[^0-9]/g, "");
      if (!digits && text.trim() !== "") return null; /* 숫자가 아닌 값은 무시하고 기본값 유지 */
      if (digits.length > 15) digits = digits.slice(0, 15);
      return digits;
    }
    if (text.length > 80) text = text.slice(0, 80);
    return text;
  }

  function fire(el) {
    var type = controlType(el);
    if (type !== "checkbox" && type !== "radio" && el.tagName !== "SELECT") {
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* 해외주식 양도세처럼 행을 동적으로 추가하는 계산기: 링크에 담긴 종목 수만큼 행을 먼저 만든다. */
  function ensureDynamicRows(params) {
    var addBtn = byId("add-row");
    if (!addBtn) return;
    var wanted = 0;
    params.forEach(function (value, key) {
      var m = /^stock-(\d+)-/.exec(key);
      if (m) {
        var n = Number(m[1]);
        if (isFinite(n) && n > wanted && n <= 20) wanted = n;
      }
    });
    if (!wanted) return;
    var guard = 0;
    while (guard < 20) {
      var allThere = true;
      for (var i = 1; i <= wanted; i++) {
        if (!byId("stock-" + i + "-name")) { allThere = false; break; }
      }
      if (allThere) break;
      addBtn.click();
      guard++;
    }
  }

  function restoreFromQuery() {
    var form = mainForm();
    if (!form) return 0;
    var params = new URLSearchParams(location.search);
    if (!params.toString()) return 0;

    ensureDynamicRows(params);
    var controls = usableControls(form);
    var doneRadio = {};
    var restored = 0;

    for (var i = 0; i < controls.length; i++) {
      var el = controls[i];
      var type = controlType(el);

      if (type === "radio") {
        if (!el.name || doneRadio[el.name]) continue;
        doneRadio[el.name] = true;
        if (!params.has(el.name)) continue;
        var want = params.get(el.name);
        for (var j = 0; j < controls.length; j++) {
          var r = controls[j];
          if (controlType(r) === "radio" && r.name === el.name && r.value === want) {
            if (!r.checked) { r.checked = true; fire(r); restored++; }
            break;
          }
        }
        continue;
      }

      var key = el.id || el.name;
      if (!params.has(key)) continue;

      if (type === "checkbox") {
        var on = params.get(key) === "1";
        if (el.checked !== on) { el.checked = on; fire(el); restored++; }
        continue;
      }

      var val = sanitizeValue(el, params.get(key));
      if (val === null) continue;
      if (el.value !== val) { el.value = val; fire(el); restored++; }
    }
    return restored;
  }

  /* ---------- 클립보드 복사 ---------- */
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.className = "share-copy-proxy";
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-hidden", "true");
    ta.setAttribute("tabindex", "-1");
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.select();
      ok = !!document.execCommand("copy");
    } catch (e) { ok = false; }
    if (ta.parentNode) ta.parentNode.removeChild(ta);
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

  /* ---------- 복사됨! 안내 토스트 ---------- */
  var toastEl = null;
  var toastTimer = null;

  function showToast(message) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "share-toast";
      toastEl.className = "share-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-show");
    }, 2200);
  }

  /* ---------- 결과 패널에 버튼 주입 ---------- */
  function injectShareButton() {
    var panel = document.querySelector(".result-panel");
    if (!panel) return null;
    var head = panel.querySelector(".panel-head");
    if (!head) return null;
    var tools = document.createElement("span");
    tools.className = "result-head-tools";
    var hint = head.querySelector(".hint");
    if (hint && hint.parentNode === head) tools.appendChild(hint);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "share-result-btn";
    btn.className = "share-btn";
    btn.textContent = "🔗 결과 링크 복사";
    btn.setAttribute("aria-label", "현재 입력값으로 계산 결과 링크 복사");
    btn.title = "입력한 값을 주소에 담아 복사합니다. 입력값은 서버로 전송되지 않아요.";
    tools.appendChild(btn);
    head.appendChild(tools);

    btn.addEventListener("click", function () {
      var form = mainForm();
      if (!form) return;
      var query = buildQuery(form).toString();
      var shareUrl = location.origin + location.pathname + (query ? "?" + query : "");
      copyText(shareUrl).then(function (ok) {
        if (ok) {
          try { history.replaceState(null, "", location.pathname + (query ? "?" + query : "")); } catch (e) { /* 주소창 갱신은 선택 사항 */ }
          showToast("복사됨! 결과 링크를 열면 같은 입력값으로 다시 계산됩니다.");
        } else {
          try { history.replaceState(null, "", location.pathname + (query ? "?" + query : "")); } catch (e) {}
          showToast("자동 복사가 안 됐어요. 주소창의 링크를 직접 복사해 주세요.");
        }
      });
    });
    return btn;
  }

  function init() {
    var restored = restoreFromQuery();
    injectShareButton();
    document.documentElement.setAttribute("data-share-restored", restored ? "1" : "0");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
