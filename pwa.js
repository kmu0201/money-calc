/* 모두닷 서비스 공통 스크립트 — 서비스 워커 등록 전용 (오프라인 캐시)
 *
 *  - ./sw.js 를 등록해 오프라인에서도 열리고, 새 배포는 자동으로 받아옵니다.
 *  - 앱 설치 UI 는 모두닷 통합 앱(modudot.com)에서만 제공합니다.
 */
(function () {
  "use strict";

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(function () {});
    });
  }
})();
