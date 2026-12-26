/* 모두닷 PWA 공통 스크립트 — 앱 설치 버튼 + 서비스 워커 등록
 *
 *  - 설치 가능(Android Chrome·Edge 의 beforeinstallprompt)하면 헤더 아래 설치 바를 보여 주고,
 *    누르면 브라우저 설치 창을 띄웁니다.
 *  - iOS Safari 는 beforeinstallprompt 가 없으므로 공유 → 홈 화면에 추가 안내를 펼칩니다.
 *  - 이미 앱(standalone)으로 실행 중이면 설치 바를 숨깁니다.
 *  - 서비스 워커(./sw.js)를 등록해 오프라인에서도 열리고, 새 배포는 자동으로 받아옵니다.
 */
(function () {
  "use strict";

  var bar = document.getElementById("pwaInstallBar");
  var btn = document.getElementById("pwaInstallBtn");
  var tip = document.getElementById("pwaInstallTip");
  var deferred = null;
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    || window.navigator.standalone === true;

  function hideBar() {
    if (bar) bar.hidden = true;
    if (tip) tip.hidden = true;
  }

  if (bar && btn) {
    if (standalone) {
      hideBar();
    } else {
      window.addEventListener("beforeinstallprompt", function (e) {
        e.preventDefault();
        deferred = e;
        btn.setAttribute("data-mode", "prompt");
        btn.textContent = "📲 앱 설치";
        bar.hidden = false;
      });

      window.addEventListener("appinstalled", function () {
        deferred = null;
        hideBar();
      });

      // iOS Safari 는 beforeinstallprompt 가 없어서 공유 → 홈 화면에 추가 안내를 직접 보여 줌
      var ua = navigator.userAgent || "";
      var isIOS = /iPad|iPhone|iPod/.test(ua)
        || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Whale|NAVER/i.test(ua);
      if (isIOS && isSafari) {
        btn.setAttribute("data-mode", "ios");
        btn.textContent = "📲 앱 설치";
        bar.hidden = false;
      }

      btn.addEventListener("click", function () {
        if (deferred) {
          var ev = deferred;
          deferred = null;
          ev.prompt();
          if (ev.userChoice && typeof ev.userChoice.then === "function") {
            ev.userChoice.then(hideBar, hideBar);
          } else {
            hideBar();
          }
          return;
        }
        if (btn.getAttribute("data-mode") === "ios" && tip) tip.hidden = !tip.hidden;
      });
    }
  }

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(function () {});
    });
  }
})();
