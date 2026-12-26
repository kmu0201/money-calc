/* 생활·금융 간편계산기 · 서비스 워커 (PWA 오프라인 지원 + 자동 업데이트)
 *
 * 전략
 *  - 화면(HTML) 요청: network-first → 항상 최신 HTML 을 받아오고, 오프라인이거나
 *    응답이 4초 넘게 없을 때만 캐시로 떨어집니다. (배포 직후에도 옛 화면에 갇히지 않음)
 *  - 로컬 정적 자산(CSS·JS·아이콘·manifest): stale-while-revalidate → 캐시로 즉시 응답하고
 *    뒤에서 조용히 최신본으로 갱신합니다.
 *  - 다른 도메인(AdSense 등) 요청은 가로채지 않고 그대로 네트워크로 보냅니다.
 *  - 캐시 이름에 버전을 붙여, 새 워커가 설치되면 옛 캐시는 지웁니다.
 */
const VERSION = 'v1';
const CACHE = 'modudot-calculator-' + VERSION;

const CORE = [
  './',
  './about.html',
  './car.html',
  './card.html',
  './compound.html',
  './guide-car.html',
  './guide-card.html',
  './guide-compound.html',
  './guide-jeonse.html',
  './guide-loan.html',
  './guide-overseas-stock-tax.html',
  './guide-refinance.html',
  './guide-salary.html',
  './guide-severance.html',
  './guide-unemployment.html',
  './guides.html',
  './index.html',
  './jeonse.html',
  './loan.html',
  './overseas-stock-tax.html',
  './privacy.html',
  './refinance.html',
  './salary.html',
  './severance.html',
  './terms.html',
  './unemployment.html',
  './styles.css',
  './common.js',
  './pwa.js',
  './favicon.svg',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './assets/calc-core.js',
  './assets/car.js',
  './assets/card.js',
  './assets/compound.js',
  './assets/jeonse.js',
  './assets/loan.js',
  './assets/overseas-stock-tax.js',
  './assets/refinance.js',
  './assets/salary.js',
  './assets/severance.js',
  './assets/unemployment.js'
];

const NETWORK_TIMEOUT = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 하나가 실패해도 설치는 끝까지 진행 (404 하나로 앱 설치가 막히지 않게)
    await Promise.all(CORE.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('modudot-calculator-') && key !== CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

function offlinePage() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<title>생활·금융 간편계산기</title>'
      + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f8fc;'
      + 'color:#0b2545;font-family:system-ui,-apple-system,\'Apple SD Gothic Neo\',\'Malgun Gothic\',sans-serif;text-align:center;padding:24px">'
      + '<div><div style="font-size:44px">📴</div>'
      + '<h1 style="font-size:20px;margin:14px 0 8px">오프라인 상태예요</h1>'
      + '<p style="color:#5b6c83;font-size:14px;margin:0">인터넷에 연결되면 다시 열어 주세요.<br>이미 설치한 앱은 연결 없이도 대부분의 도구를 쓸 수 있어요.</p></div></body>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function cachePut(request, response) {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response);
  } catch (_) { /* 저장 실패는 무시 */ }
}

/** 화면 요청: 네트워크 우선, 실패/지연 시 캐시 → 오프라인 안내 */
async function handleNavigation(request) {
  const cache = await caches.open(CACHE);
  // GitHub Pages HTML 은 max-age=600 이라 브라우저 HTTP 캐시에 갇히기 쉬움 →
  // no-cache 로 매번 서버와 재검증(ETag 304)해 배포 즉시 새 화면이 뜨게 함
  const fetchPromise = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    if (response && response.ok) await cachePut(request, response.clone());
    return response;
  });

  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT);
  });

  try {
    const fresh = await Promise.race([fetchPromise, timeout]);
    clearTimeout(timer);
    if (fresh) return fresh; // 성공 응답은 물론 4xx/5xx 도 그대로 보여 줌
  } catch (_) { /* 네트워크 실패 → 아래 캐시로 */ }
  clearTimeout(timer);

  // 요청한 화면이 캐시에 있으면 그 화면을, 없으면 기본 화면을 보여 줌
  return (await cache.match(request, { ignoreSearch: true }))
    || (await cache.match('./index.html'))
    || (await cache.match('./'))
    || offlinePage();
}

/** 그 외 로컬 정적 자산: 캐시 먼저 주고, 뒤에서 갱신 */
async function handleAsset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);

  const network = fetch(request).then(async (response) => {
    if (response && response.ok) await cachePut(request, response.clone());
    return response;
  }).catch(() => null);

  if (cached) {
    network; // 백그라운드 갱신
    return cached;
  }
  const fresh = await network;
  return fresh || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // 외부(AdSense 등)는 그대로 통과

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)
      || url.pathname.endsWith('/manifest.json')) {
    event.respondWith(handleAsset(request));
  }
});
