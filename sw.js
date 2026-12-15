/* 태극당 광주공장 생산·원재료 관리 — 오프라인 캐시 서비스워커
   HTML·manifest·아이콘만 캐시한다(대외비 값은 이 파일들 안에 없다).
   자료는 로그인 뒤 Apps Script(script.google.com)에서 오므로 캐시하지 않고
   그대로 네트워크로 보낸다 — 인터넷이 없으면 화면 틀만 열린다.

   ※ 같은 오리진(rkfalsrl-afk.github.io)에 냉동실 앱(tgd-freezer)이 함께 있으므로
     - 캐시 이름은 반드시 'secret-prod-' 로 시작한다
     - activate 에서는 'secret-prod-' 로 시작하는 옛 캐시만 지운다
       (냉동실 앱의 'tgd-freezer-…' 캐시는 절대 건드리지 않는다)
     - 캐시 조회도 이 앱의 캐시 안에서만 한다 */
const CACHE = 'secret-prod-app-v58-20261216';
const CACHE_PREFIX = 'secret-prod-';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      /* 파일 하나가 없어도 설치가 통째로 실패하지 않게 하나씩 담는다 */
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      /* 이 앱(secret-prod-)의 옛 버전 캐시만 정리 — 냉동실 앱 캐시 보호 */
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('secret-prod-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 이 앱의 캐시에서만 찾는다(같은 오리진의 다른 앱 캐시와 섞이지 않게) */
function matchApp(req) {
  return caches.open(CACHE).then((c) => c.match(req));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                 /* 저장·조회(POST)는 그대로 네트워크로 */
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  /* script.google.com 호출은 캐시하지 않는다 */
  if (req.mode === 'navigate') {                    /* 화면 열기 — 새 파일 우선, 없으면 캐시 */
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => matchApp(req)
          .then((hit) => hit || matchApp('./index.html'))
          .then((hit) => hit || matchApp('./')))
    );
    return;
  }
  e.respondWith(matchApp(req).then((hit) => hit || fetch(req)));
});
