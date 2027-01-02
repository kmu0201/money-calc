/* 모두닷 서비스 공통 스크립트 — 서비스 워커 등록 (오프라인 캐시)
 *
 *  - 헤더의 [↓ 설치] 는 https://modudot.com/install 로 가는 고정 링크입니다.
 *    설치 안내·설치 팝업(환경별 안내)은 그 페이지가 담당합니다.
 *  - ./sw.js 를 등록해 오프라인에서도 열리고, 새 배포는 자동으로 받아옵니다.
 *    이 파일이 ?v=버전 쿼리로 로드되면 같은 버전을 sw.js 주소에도 붙여,
 *    Cloudflare 엣지 캐시에 옛 sw.js 가 남아 있어도 새 워커가 바로 설치되게 합니다.
 */
(function () {
  "use strict";

  var self = document.currentScript;

  /* ---------- 서비스 워커 등록 ---------- */
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      var q = "";
      try {
        var m = self && self.src && /[?&]v=(\d+)/.exec(self.src);
        if (m) q = "?v=" + m[1];
      } catch (_) { /* 버전을 못 읽으면 기본 주소로 등록 */ }
      navigator.serviceWorker.register("./sw.js" + q, { updateViaCache: "none" }).catch(function () {});
    });
  }
})();
