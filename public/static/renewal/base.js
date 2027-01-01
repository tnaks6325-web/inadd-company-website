// 개편 A안 공통 — 머리 메뉴(회사소개·서비스 펼침·패키지·포트폴리오·인사이트·채용 + 문의하기), 휴대폰 전체 메뉴, 문의 띠·바닥,
// 관성 스크롤, 줄 단위 제목 등장, 구역마다 바탕색 전환, 시안 페이지끼리 이동.
// 페이지는 SITE.boot(ctx => { ... }) 안에서 자기 연출만 만든다. 바탕색 전환·위치 계산은 그 뒤에 여기서 한 번에 한다.
// 필요한 것: gsap, ScrollTrigger, SplitText, Lenis, common/data.js(window.INAD) 를 먼저 불러올 것.
// 운영 홈페이지(2026-11-06 이식): window.INAD_LIVE 가 켜진 페이지는 링크를 실제 주소로 그대로 열고, 간편 문의 창은 실제로 접수한다(/api/mail/contact).

// 영상이 안 뜰 때 다시 부르기(AI 광고영상 재생 창, 마우스를 올리면 나오는 미리보기, 홈 서비스 목록·상단 메뉴 장면 공용).
// 홈페이지와의 연결(HTTP/3)이 끊긴 채 30초쯤 묶이는 일이 드물게 있다. 그동안은 같은 주소로 다시 불러도 묶이므로,
// 데이터가 limit 넘게 전혀 안 오면 같은 파일이 있는 다른 서버 주소로 다시 요청(3번까지). 느려도 받는 중이면 그대로 둔다
window.FILMS_KEEP = (() => {
  let away = 0;   // 연결이 묶인 시각. 그 뒤 1분은 처음부터 다른 서버 주소로
  const HOST = 'https://inadd-company-website.pages.dev', live = () => location.hostname === 'www.inadcompany.co.kr', dead = () => Date.now() - away < 60000;
  // 영상은 나눠 보내는 통로(/film-range/, src/index.tsx)로만: 폴더가 없는 서비스 장면은 svc, 바이럴 라인업은 viral
  const alt = u => live() ? HOST + u.replace('/static/viral-products/', '/film-range/viral/').replace(/^\/static\/renewal\/assets\/(?=[^/]+$)/, '/film-range/svc/').replace('/static/renewal/assets/', '/film-range/') : u;
  const altPic = u => live() ? HOST + u : u;
  // 영상이 뜨기 전에 보이는 사진도 2.5초 안에 안 오면 다른 주소로(빈 칸이 남지 않게). 늦게라도 오면 원래 사진
  function poster(v, u, limit = 2500) {
    v.poster = dead() ? altPic(u) : u; if (dead()) return;
    const im = new Image(), t = setTimeout(() => { v.poster = altPic(u); }, limit);
    im.onload = () => { clearTimeout(t); v.poster = u; }; im.onerror = () => { clearTimeout(t); v.poster = altPic(u); }; im.src = u;
  }
  const go = v => v.play().catch(() => {});
  const stop = v => { const k = v._k; if (k) { clearInterval(k.timer); k.timer = 0; } };
  const drop = v => { stop(v); v.removeAttribute('src'); v.load(); };
  const load = (v, other) => { const k = v._k; k.other = other; k.got = Date.now(); v.src = (other ? alt(k.u) : k.u) + (k.n ? '?r=' + k.n : ''); };
  const again = (v, other) => { const k = v._k; k.n++; k.resume = v.currentTime || k.resume; load(v, other); if (!k.held) go(v); };   // held = 손님이 멈춰 둠(오류가 나면 브라우저가 스스로 멈춤으로 바꾸므로 오류 전에 봐 둔 값을 쓴다)
  function state(v) {
    if (v._k) return v._k;
    const k = v._k = { n: 0, resume: 0, other: false, timer: 0 };
    ['progress', 'loadedmetadata', 'timeupdate'].forEach(e => v.addEventListener(e, () => { k.got = Date.now(); }));
    v.addEventListener('loadedmetadata', () => { if (k.resume) v.currentTime = k.resume; });
    // 한쪽 주소가 오류면 바로 다른 쪽으로
    v.addEventListener('error', () => { if (!v.error || !k.timer) return; if (k.left) drop(v); else if (k.other) { away = 0; again(v, false); } else if (!k.n) again(v, true); });
    return k;
  }
  function tick(v) {
    const k = v._k, now = Date.now(), slept = now - k.seen > 2000; k.seen = now;   // slept = 절전·숨은 탭에서 막 돌아옴
    if (!v.error) k.held = !k.left && v.paused;
    if (k.left && v.readyState) return stop(v);   // 마우스는 떠났지만 영상이 오기 시작함 = 연결은 정상
    if (slept || document.hidden || (!k.left && (v.paused || v.error))) { k.got = now; return; }
    // 영상 정보가 이미 왔으면 연결은 살아 있음 → 첫 장면까지는 10초 기다림(사파리는 느리게 받는 동안 progress 를 보내지 않아 끊긴 것과 구분이 안 된다)
    const lim = v.readyState && v.currentTime <= k.resume ? Math.max(k.limit, 10000) : k.limit;
    if (now - k.got < lim * (k.n + 1)) return;
    if (!k.left && k.n > 2) return;
    if (!k.other) away = now;
    if (k.left) drop(v); else again(v, !k.other);   // 떠난 뒤 묶인 것을 알면 요청을 버림 → 다음에 올릴 때 바로 다른 주소로
  }
  const watch = v => { stop(v); v._k.held = false; v._k.seen = Date.now(); v._k.timer = setInterval(() => tick(v), 500); };
  // 처음부터 부르기
  function start(v, u, limit = 4000) { Object.assign(state(v), { u, limit, n: 0, resume: 0, left: false }); load(v, dead()); go(v); watch(v); }
  // 미리보기: 받아 둔 것이 있으면 이어서, 없으면 처음부터
  function play(v, u, limit) {
    const k = state(v);
    if (!v.getAttribute('src') || v.error || (k.n > 2 && v.readyState < 3) || (v.readyState < 3 && !k.other && dead())) return start(v, u, limit);
    Object.assign(k, { u, limit, left: false, got: Date.now(), resume: v.currentTime }); if (v.readyState > 2) k.n = 0; go(v); watch(v);
  }
  const leave = v => { if (v._k) v._k.left = true; v.pause(); };
  return { start, stop, play, leave, poster };
})();

(() => {
  const LIVE = !!window.INAD_LIVE;
  const D = window.INAD, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const CHEV = '<svg viewBox="0 0 12 8" fill="none"><path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  const MENU = [
    { g: '광고 운영', items: [['performance', '광고 운영부터 전환 데이터 분석까지']] },
    { g: '입소문·후기', items: [['viral', '커뮤니티 기반 자연확산'], ['influencer', '1,520+ 크리에이터 네트워크'], ['seeding', '샘플 배포·후기 수집'], ['review', '브랜드 신뢰·전환율 향상']] },
    { g: '채널·노출', items: [['oliveyoung', 'H&B 채널 랭킹 최적화'], ['ppl', '콘텐츠 속 자연스러운 노출']] },
    { g: '콘텐츠 제작', col: 1, items: [['product', '제품 기획 이미지·AI 광고영상']] },   // col: 그 열에 이어 붙임(메뉴가 3열 한 줄을 넘지 않게 — 낮은 노트북 화면에서 아래로 잘리지 않도록)
  ];
  // 패키지 메뉴(2026-12-23 대표: 마케팅팀 구독을 서비스에서 빼 독립 메뉴로) — 매달 진행하는 구독이 맨 위, 그 아래 한 번 진행하는 목적별 패키지
  const PACK = [{ href: '/marketing/subscription', name: '마케팅팀 구독', line: '매달 맡기는 전담팀' }, ...D.packages.map(p => ({ href: '/package#' + p.k, name: p.name, line: p.line }))];
  // 바깥 링크(새 창). 채용은 특정 공고 말고 잡코리아 회사 채용 페이지 — 진행 중 공고가 맨 위에 와서 공고를 새로 올려도 홈페이지는 그대로(2026-12-14 대표 결정)
  const JOBS = 'https://www.jobkorea.co.kr/company/49001197/recruit', INSTA = 'https://www.instagram.com/inadcompany.official/';
  const SVC = Object.fromEntries(D.services.map((s, i) => [s.k, { ...s, i }]));

  // 실제 주소 → 시안 파일. 없는 곳은 안내만 띄운다.
  const ROUTES = { '/': 'home.html', '/about': 'about-3.html', '/development': 'tech.html', '/works': 'works.html', '/insight': 'insight.html', '/contact': 'contact.html' };
  function labHref(h) {
    if (!h || !h.startsWith('/')) return null;
    if (h.startsWith('/#')) return 'home.html' + h.slice(1);
    const [path, hash = ''] = h.split('#');
    if (ROUTES[path]) return ROUTES[path] + (hash ? '#' + hash : '');
    let m = path.match(/^\/marketing\/([a-z]+)$/); if (m && SVC[m[1]]) return 'svc.html?k=' + m[1] + (hash ? '#' + hash : '');
    m = path.match(/^\/insight\/(.+)$/); if (m) return 'insight-detail.html?id=' + encodeURIComponent(m[1]);
    return null;
  }

  // 머리 메뉴·펼침 판·휴대폰 메뉴 등 화면 틀(HTML 글자). 운영에서는 서버가 같은 글자를 미리 넣어 두므로(검색 로봇이 링크를 읽게) 이미 있으면 다시 넣지 않는다
  function chromeHTML(nav) {
    return `
<div class="grain"></div>
<div class="curtain" data-curtain></div>
<header class="hd" data-hd>
  <a class="logo" href="/">IN AD COMPANY</a>
  <nav>
    <a href="/about" class="${nav === 'about' || nav === 'tech' ? 'is-cur' : ''}" data-mini-t>회사소개</a>
    <a href="/#services" class="${nav === 'services' ? 'is-cur' : ''}" data-mega-t>서비스 ${CHEV}</a>
    <a href="/package" class="${nav === 'package' ? 'is-cur' : ''}" data-pack-t>패키지</a>
    <a href="/works" class="${nav === 'works' ? 'is-cur' : ''}">포트폴리오</a>
    <a href="/insight" class="${nav === 'insight' ? 'is-cur' : ''}">인사이트</a>
    <a href="${JOBS}" target="_blank" rel="noopener">채용</a>
  </nav>
  <div class="r"><a class="cta" href="/contact">문의하기</a><button class="mbtn" type="button" data-mopen>메뉴</button></div>
</header>
<div class="mini" data-mini>
  <a href="/about" class="${nav === 'about' ? 'is-cur' : ''}">회사 이야기<em>대표 인터뷰 · 사무실</em></a>
  <a href="/development" class="${nav === 'tech' ? 'is-cur' : ''}">아워테크<em>자체 자동화 기술</em></a>
</div>
<div class="mini" data-pack>${PACK.map(p => `
  <a href="${p.href}">${p.name}<em>${p.line}</em></a>`).join('')}
</div>
<div class="mega" data-mega>
  <div class="mega-in">
    <div class="mega-groups">${MENU.reduce((cols, m, i) => { const c = (m.col || i + 1) - 1; (cols[c] = cols[c] || []).push(m); return cols; }, []).map(col => `<div class="mgc">${col.map(m => `<div class="mg"><span class="mono">${m.g}</span>${m.items.map(([k, d]) => `<a href="${SVC[k].href}" data-mi="${SVC[k].i}"><b>${SVC[k].name}</b><em>${d}</em></a>`).join('')}</div>`).join('')}</div>`).join('')}</div>
    <div class="mega-view"><div class="mega-pic" data-mpic></div><div class="mega-cap"><span class="mono" data-mcap-n></span><span data-mcap-t></span></div></div>
    <div class="mega-foot"><span>상황에 맞는 서비스를 모르겠다면, 문의 한 번이면 같이 골라 드립니다.</span><a href="/contact">문의하기</a></div>
  </div>
</div>
<div class="mnav" data-mnav>
  <div class="mnav-top"><b>IN AD COMPANY</b><button type="button" data-mclose>닫기</button></div>
  <div class="mnav-list">
    <div><a class="big" href="/about">회사소개</a><a href="/development" class="msub${nav === 'tech' ? ' is-cur' : ''}">아워테크 · 자체 자동화 기술</a></div>
    <div data-macc><button class="big" type="button" data-macc-t>서비스 ${CHEV}</button><div class="mnav-sub"><div>${MENU.map(m => `<span class="mono">${m.g}</span>${m.items.map(([k]) => `<a href="${SVC[k].href}">${SVC[k].name}</a>`).join('')}`).join('')}</div></div></div>
    <div data-macc><button class="big" type="button" data-macc-t>패키지 ${CHEV}</button><div class="mnav-sub"><div>${PACK.map(p => `<a href="${p.href}">${p.name}</a>`).join('')}</div></div></div>
    <div><a class="big" href="/works">포트폴리오</a></div>
    <div><a class="big" href="/insight">인사이트</a></div>
    <div><a class="big" href="${JOBS}" target="_blank" rel="noopener">채용</a></div>
  </div>
  <div class="mnav-go"><a href="/contact">문의하기</a><p>${D.hours}</p></div>
</div>
<div class="toast" data-toast></div>`;
  }
  function chrome() {
    const nav = document.body.dataset.nav || '';
    if (!LIVE && !document.querySelector('link[rel="icon"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="/static/logo.png" />');
    if (!$('[data-hd]')) document.body.insertAdjacentHTML('afterbegin', chromeHTML(nav));
    // 문의 띠 + 바닥: <section data-site-end data-num data-title data-desc data-bg>
    $$('[data-site-end]').forEach(fillEnd);
  }

  // 문의 띠 + 바닥(HTML 글자). ds = 구역의 data-* (num·title·desc), floatCta = 떠 있는 문의 버튼이 내려앉을 자리를 둘지
  function endHTML(ds, floatCta) {
    return `
    <span class="mono" style="color:var(--mute-s)">${ds.num || 'CONTACT'}</span>
    <p class="cta-t" data-reveal style="margin-top:30px">${ds.title || '브랜드의 다음 장면,<br />같이 만들겠습니다'}</p>
    <div class="cta-row">
      <p style="color:var(--mute);font-size:16px;line-height:1.7">${ds.desc || '인애드컴퍼니 전문가가 브랜드 상황을 보고 무료로 진단해 드립니다.'}<br /><span class="mono" style="letter-spacing:.04em">${D.hours}</span></p>
      ${floatCta ? '<span class="fcta-dock" data-fcta-dock></span>' : `<a class="btn" href="/contact">문의하기 ${ARROW}</a>`}
    </div>
    <div class="ft">
      <div><b>ADDRESS</b>경기도 안산시 단원구 고잔로 51<br />타워아이즈빌 2층 204호</div>
      <div><b>CONTACT</b>${D.email}<br />평일 09:30 – 18:00<br /><a class="ft-ext" href="${INSTA}" target="_blank" rel="noopener">인스타그램</a></div>
      <div><b>SERVICES</b><a href="${PACK[0].href}">${PACK[0].name}</a> · <a href="/package">패키지</a><br />${MENU.map(m => m.items.map(([k]) => `<a href="${SVC[k].href}">${SVC[k].name.replace(/ 마케팅$/, '')}</a>`).join(' · ')).join('<br />')}</div>
      <div><b>COMPANY</b><a href="/about">회사소개</a> · <a href="/works">포트폴리오</a><br /><a href="/insight">인사이트</a> · <a href="/development">아워테크</a><br /><a href="${JOBS}" target="_blank" rel="noopener">채용</a></div>
    </div>
    <p class="ft-legal">상호 : (주)인애드컴퍼니 · 대표 : 김수만 · 사업자등록번호 : 311-87-02345 · 연락처 : 010-9186-9944</p>
    <div class="word" data-word>IN AD COMPANY</div>`;
  }

  // 문의 띠 + 바닥 채우기. 페이지가 boot 안에서 끝 구역을 새로 만들면 boot 가 끝날 때 한 번 더 채운다(SITE.fillEnd 로 직접 불러도 됨)
  function fillEnd(el) {
      if (!el || el.dataset.filled) return;
      el.dataset.filled = '1';
      el.classList.add('s-cta', 'wrap'); el.id = el.id || 'contact'; if (!el.dataset.bg) el.dataset.bg = 'ink';
      el.innerHTML = endHTML(el.dataset, 'floatCta' in document.body.dataset);
  }

  function menus(lenis) {
    const hd = $('[data-hd]'), mega = $('[data-mega]'), mini = $('[data-mini]'), pack = $('[data-pack]'), packT = $('[data-pack-t]'), megaT = $('[data-mega-t]'), miniT = $('[data-mini-t]');
    // 펼침 판 오른쪽 장면(서비스란과 같은 세로 영상)
    // 표지·영상 주소는 그 장면을 처음 보여 줄 때 넣는다 — 예전에는 모든 페이지가 열리자마자 닫힌 메뉴의 표지 9장(약 0.8MB)을 받았음(2026-12-09).
    // 마우스가 머리 메뉴에 들어오면 처음 보여 줄 장면만 미리 받아 둠
    const mvids = D.services.map(() => { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' }); $('[data-mpic]').appendChild(v); return v; });
    const K = window.FILMS_KEEP, msrc = i => D.services[i].reelMenu || `/static/renewal/assets/svc-${i + 1}-v`;
    const marm = i => { const v = mvids[i]; if (!v._pic) { v._pic = 1; K.poster(v, msrc(i) + '.webp'); if (D.services[i].reelMenu) v.classList.add('reel'); } };
    const mplay = i => K.play(mvids[i], msrc(i) + '.mp4', 2500);
    const mdef = () => { const cur = SVC[new URLSearchParams(location.search).get('k')]; return cur ? cur.i : SVC.performance.i; };
    if (matchMedia('(hover:hover)').matches) hd.addEventListener('mouseenter', () => marm(mdef()), { once: true });
    let mshown = -1;
    function mshow(i) {
      if (i === mshown) return;
      marm(i);
      const prev = mshown; mshown = i;
      mvids.forEach((v, k) => v.classList.toggle('on', k === i));
      gsap.fromTo(mvids[i], { clipPath: prev < i ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0% 0 0% 0)', duration: .7, ease: 'power3.inOut', overwrite: true,
        onComplete: () => mvids.forEach((v, k) => { if (k !== mshown) { gsap.set(v, { clipPath: 'inset(100% 0 0 0)' }); K.leave(v); } }) });
      mplay(i);
      $('[data-mcap-n]').textContent = `0${i + 1} — ${D.services[i].en}`;
      $('[data-mcap-t]').innerHTML = D.services[i].line + (D.services[i].note ? `<small class="reel-note">${D.services[i].note}</small>` : '');
      $$('.mg a').forEach(a => a.classList.toggle('on', +a.dataset.mi === i));
    }
    $$('.mg a').forEach(a => a.addEventListener('mouseenter', () => { mega.classList.add('dim'); mshow(+a.dataset.mi); }));
    $('.mega-groups').addEventListener('mouseleave', () => { mega.classList.remove('dim'); $$('.mg a').forEach(a => a.classList.remove('on')); });
    // 열고 닫기: 메뉴 글자와 판 사이를 오가는 동안 닫히지 않게 잠깐 기다림
    const panels = { mega: { el: mega, t: megaT, open: false }, mini: { el: mini, t: miniT, open: false }, pack: { el: pack, t: packT, open: false } };
    const closeAll = () => Object.keys(panels).forEach(n => closeP(n));
    let closeTimer, openAt = 0;
    function openP(name) {
      clearTimeout(closeTimer);
      Object.keys(panels).forEach(n => n !== name && closeP(n, true));
      const P = panels[name]; if (P.open) return; P.open = true; openAt = lenis.scroll;
      P.t.classList.add('is-open');
      if (name !== 'mega') P.el.style.left = (P.t.getBoundingClientRect().left - 20) + 'px';
      gsap.set(P.el, { visibility: 'visible' });
      gsap.to(P.el, { clipPath: 'inset(0 0 0% 0)', duration: name === 'mega' ? .7 : .45, ease: 'power3.inOut', overwrite: true });
      if (name === 'mega') {
        hd.classList.add('is-mega');
        if (mshown < 0) mshow(mdef()); else mplay(mshown);
        gsap.fromTo('.mg .mono, .mg a, .mega-view, .mega-foot', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .03, ease: 'power3.out', delay: .2, overwrite: true });
      }
    }
    function closeP(name, now) {
      const P = panels[name]; if (!P.open) return; P.open = false;
      P.t.classList.remove('is-open');
      gsap.to(P.el, { clipPath: 'inset(0 0 100% 0)', duration: now ? .25 : .45, ease: 'power3.inOut', overwrite: true, onComplete: () => { gsap.set(P.el, { visibility: 'hidden' }); if (name === 'mega') { hd.classList.remove('is-mega'); mvids.forEach(K.leave); } } });
    }
    const later = () => { clearTimeout(closeTimer); closeTimer = setTimeout(closeAll, 180); };
    if (matchMedia('(hover:hover)').matches) {
      megaT.addEventListener('mouseenter', () => openP('mega'));
      miniT.addEventListener('mouseenter', () => openP('mini'));
      packT.addEventListener('mouseenter', () => openP('pack'));
      [megaT, miniT, packT, mega, mini, pack].forEach(el => { el.addEventListener('mouseleave', later); el.addEventListener('mouseenter', () => clearTimeout(closeTimer)); });
      $$('.hd nav a:not([data-mega-t]):not([data-mini-t]):not([data-pack-t]), .hd .logo, .hd .cta').forEach(a => a.addEventListener('mouseenter', closeAll));
    }
    megaT.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); panels.mega.open ? closeP('mega') : openP('mega'); });
    addEventListener('keydown', e => { if (e.key === 'Escape') { closeAll(); mclose(); } });
    // 스크롤: 내리면 머리 메뉴가 숨고, 올리면 다시 나타남. 펼침 판은 실제로 60px 넘게 움직였을 때만 닫힘
    let hdHidden = false;
    lenis.on('scroll', ({ scroll, direction }) => {
      if (Math.abs(scroll - openAt) > 60) closeAll();
      const hide = scroll > 160 && direction === 1;
      // 숨고 나타나는 움직임은 화면의 점 단위로 맞춤(snap) — 소수점 위치에서 색이 바뀌면 크롬이 줄을 어긋나게 그린 채 두어, 아래 가장자리에 뒤가 비치는 가는 선이 남음. 숨는 거리는 줄 높이의 1.1배를 올림한 정수
      if (hide !== hdHidden) { hdHidden = hide; gsap.to(hd, { y: hide ? -Math.ceil(hd.offsetHeight * 1.1) : 0, snap: { y: 1 / (devicePixelRatio || 1) }, duration: .5, ease: 'power3.out', overwrite: true }); }
    });
    // 맨 위가 아니면 머리 메뉴 바탕을 칠함(휴대폰 is-solid, PC is-plain·is-bar — base.css). 맨 위 첫 화면은 예전처럼 투명.
    // PC는 글자색을 먼저 맞춘 뒤 바탕을 켜고, 끌 때는 바탕이 다 사라진 뒤 반전 섞기로 돌아가 글자가 깜빡이지 않게 함
    let hdOn = false, hdT;
    const hdSolid = () => {
      const on = scrollY > 8;
      if (on === hdOn) return; hdOn = on;
      hd.classList.toggle('is-solid', on);
      clearTimeout(hdT);
      if (on) { hd.classList.add('is-plain'); void hd.offsetWidth; hd.classList.add('is-bar'); }
      else { hd.classList.remove('is-bar'); hdT = setTimeout(() => hd.classList.remove('is-plain'), 260); }
    };
    addEventListener('scroll', hdSolid, { passive: true });
    hdSolid();
    // 휴대폰 전체 메뉴
    const mnav = $('[data-mnav]');
    function mopen() { lenis.stop(); gsap.set(mnav, { visibility: 'visible' }); gsap.to(mnav, { clipPath: 'inset(0 0 0% 0)', duration: .6, ease: 'power3.inOut', overwrite: true }); gsap.fromTo('.mnav-list > div, .mnav-go', { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: .06, duration: .6, ease: 'power3.out', delay: .25 }); }
    function mclose() { if (mnav.style.visibility !== 'visible') return; gsap.to(mnav, { clipPath: 'inset(0 0 100% 0)', duration: .45, ease: 'power3.inOut', overwrite: true, onComplete: () => { gsap.set(mnav, { visibility: 'hidden' }); lenis.start(); } }); }
    $('[data-mopen]').addEventListener('click', mopen);
    $('[data-mclose]').addEventListener('click', mclose);
    $$('[data-macc-t]').forEach(b => b.addEventListener('click', () => b.parentElement.classList.toggle('open')));
    // 같은 페이지 안 패키지로 가는 줄은 페이지가 안 바뀌므로 메뉴를 직접 닫음. 휴대폰 메뉴가 멈춰 둔 스크롤은 먼저 풀어야 그 구역으로 이동함
    $$('[data-pack] a, [data-mnav] a[href*="#"]').forEach(a => a.addEventListener('click', () => { closeAll(); mclose(); lenis.start(); }));
  }

  let QC = null; // 간편 문의 창 열기(quick)
  function links(lenis) {
    const toast = $('[data-toast]'), curtain = $('[data-curtain]'); let toastT;
    // 들어올 때 덮개가 위로 걷힘
    gsap.to(curtain, { yPercent: -100, duration: .8, ease: 'power4.inOut', delay: .05 });
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
      const h = a.getAttribute('href');
      if (h.startsWith('#')) { if (h.length > 1 && $(h)) { e.preventDefault(); lenis.scrollTo(h, { duration: 1.6, offset: -90 }); } return; }
      if (!h.startsWith('/')) return;
      if (a.target === '_blank') return; // 새 창으로 여는 링크(문의 접수 뒤 소개서 보기 등)는 브라우저에 맡김
      e.preventDefault();
      if (h === '/contact' && QC) { QC(a.dataset.qcPick); return; }
      if (LIVE) {
        // 같은 페이지 안의 구역(/#services 등)은 스크롤, 그 밖은 덮개를 내리고 실제 주소로 이동
        const [path, hash] = h.split('#');
        if (hash && (path || '/') === location.pathname && $('#' + hash)) { lenis.scrollTo('#' + hash, { duration: 1.6, offset: -90 }); return; }
        let gone = false; const go = () => { if (!gone) { gone = true; location.href = h; } };
        gsap.fromTo(curtain, { yPercent: 100 }, { yPercent: 0, duration: .6, ease: 'power4.inOut', onComplete: go });
        setTimeout(go, 700);
        return;
      }
      const to = labHref(h);
      if (!to) { toast.textContent = `시안에 아직 없는 페이지예요 → ${h}`; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 1600); return; }
      const here = location.pathname.split('/').pop() + location.search;
      const [file, hash] = to.split('#');
      if (file === here && hash) { lenis.scrollTo('#' + hash, { duration: 1.6, offset: -90 }); return; }
      // 덮개 움직임이 끝나면 이동. 화면이 가려져 움직임이 멈춰도 0.7초 뒤엔 반드시 이동
      let gone = false; const go = () => { if (!gone) { gone = true; location.href = to; } };
      gsap.fromTo(curtain, { yPercent: 100 }, { yPercent: 0, duration: .6, ease: 'power4.inOut', onComplete: go });
      setTimeout(go, 700);
    });
    // 뒤로 가기로 돌아왔을 때 덮개가 남아 있지 않게
    addEventListener('pageshow', e => { if (e.persisted) gsap.set(curtain, { yPercent: -100 }); });
  }

  // 떠 있는 문의 버튼(2026-11-06 대표: 지금 위치에 항상 띄워 둠) — <body data-float-cta> 인 페이지(홈)에서 시작 화면이 끝나면 나타나 계속 떠 있음.
  // 머리 메뉴 문의하기는 숨김. 견적 구역에서만 잠깐 숨김(PC는 오른쪽 계산서 합계를, 휴대폰은 아래 계산서 띠를 가려서 — 대표 결정 1번).
  // 디자인 확정: ( 08 ) 문의 구역 버튼과 같은 모양, 색은 구역 바탕의 반대, 올리면 버터빛 + 버터 테두리(base.css .fcta)
  function floatCta() {
    if (!('floatCta' in document.body.dataset)) return;
    document.body.insertAdjacentHTML('beforeend', `<a class="fcta" href="/contact" data-fcta><span class="fc-t">문의하기 ${ARROW}</span></a>`);
    const el = $('[data-fcta]'), est = $('[data-est-receipt]'), dock = $('[data-fcta-dock]');
    $('[data-hd]').classList.add('fc-on');
    setTimeout(() => el.classList.add('on'), $('[data-loader]') ? 2000 : 300);
    if (est) ScrollTrigger.create({ trigger: est, start: 'top 75%', end: 'bottom 25%', onToggle: s => el.classList.toggle('off', s.isActive) });
    // 서비스 첫 화면의 '문의하기' 버튼이 화면에 보이는 동안은 떠 있는 버튼을 숨김(휴대폰만 — base.css .fcta.hero-off).
    // 휴대폰 첫 화면에서 떠 있는 버튼이 숫자 줄('2쌍' 등)을 덮던 문제(2026-12-01). 같은 버튼이 두 개 보일 이유도 없음
    const heroBtn = $('.sv-act a.btn[href="/contact"], .pk-idx');   // 패키지 페이지는 첫 화면 목록의 금액을 가리지 않게
    if (heroBtn && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => el.classList.toggle('hero-off', e.isIntersecting)).observe(heroBtn);
    // ( 08 ) 문의 구역에 닿으면 떠 있던 버튼이 그 자리에 내려앉아 구역과 함께 올라감(2026-11-06 대표: 문의 구역의 원래 버튼 대신)
    // 자리(dock)는 떠 있을 때와 같은 가로 위치에 두고, 자리의 아래 끝이 버튼의 아래 끝 높이에 오는 순간 바꿔 끼워 끊김 없이 보이게 함
    if (dock) {
      gsap.set(dock, { width: el.offsetWidth, height: el.offsetHeight });
      const gap = () => parseFloat(getComputedStyle(el).bottom) || 0;
      ScrollTrigger.create({ trigger: dock, start: () => 'bottom bottom-=' + gap(), invalidateOnRefresh: true,
        onEnter: () => { dock.appendChild(el); el.classList.add('docked'); },
        onLeaveBack: () => { document.body.appendChild(el); el.classList.remove('docked'); } });
    }
  }


  // 간편 문의 창(2026-11-06 대표: 지금 홈페이지처럼 간편하고 빠른 입력) — /contact 링크를 누르면 페이지를 옮기지 않고 오른쪽(휴대폰은 아래)에서 이 창이 열림.
  // 지금 홈페이지 팝업(src/renderer.tsx #cmodal)과 같은 구성: 필수는 메일 주소·문의 내용 둘, 회사·이름·연락처·관심 서비스는 '추가 정보(선택)'에 접어 둠,
  // 메일 '@' 뒤 도메인 추천·오타 안내, 연락처 하이픈 자동. 문의 페이지(contact.html) 자체에서는 만들지 않음(그 페이지의 전체 양식을 씀).
  // 시안이라 보내기를 눌러도 아무것도 보내지 않음. 닫았다 다시 열어도 적던 내용은 남고, 보낸 뒤에만 비움.
  const QC_SVC = ['마케팅팀 구독', ...D.packages.map(p => p.name), '퍼포먼스 마케팅', '바이럴 마케팅', '인플루언서·유튜브', '체험단', '고객 리뷰', '올리브영', 'PPL', '제품 콘텐츠 제작', '미디어 믹스', '기타'];
  // 서비스 페이지에서 연 문의 창(2026-12-23, 우선 인플루언서만): 관심 서비스를 미리 표시하고 연락처를 접힌 칸 밖으로 꺼낸다.
  // 관심 서비스가 접힌 칸 안에 있어 인플루언서 문의 대부분이 '서비스 미선택'으로 들어오던 문제
  const QC_PAGE = { influencer: { pick: '인플루언서·유튜브', phone: true, msg: '제품 링크, 생각하시는 예산, 원하는 시기를 적어 주시면 후보를 더 빨리 추려 드립니다. 한 줄도 괜찮습니다.' } };
  const QC_DOM = ['naver.com', 'gmail.com', 'daum.net', 'hanmail.net', 'nate.com', 'kakao.com'];
  const TICK = '<svg viewBox="0 0 12 12" fill="none"><path d="M2 6.2l2.6 2.6L10 3.4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function quick(lenis) {
    if (/contact\.html$/.test(location.pathname)) return null;
    document.body.insertAdjacentHTML('beforeend', `
<div class="qc" data-qc role="dialog" aria-modal="true" aria-labelledby="qc-t" hidden>
  <div class="qc-dim" data-qc-x></div>
  <div class="qc-box" data-lenis-prevent>
    <div class="qc-top"><span class="mono">( CONTACT )</span><button type="button" class="qc-x" data-qc-x>닫기</button></div>
    <form class="qc-form" data-qc-form>
      <h3 class="qc-t" id="qc-t">문의하기</h3>
      <p class="qc-d">메일 주소와 문의 내용만 적어 주시면 됩니다.<br />1영업일 이내 담당자가 메일로 연락드립니다.</p>
      <div class="qc-f"><label for="qc-email">메일 주소<em>*</em></label><input id="qc-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="hello@yourcompany.com" required /><div class="qc-sug" data-qc-sug></div><p class="qc-fe" id="qc-fe-email" data-qc-fe="email" role="alert" hidden></p></div>
      <div class="qc-f"><label for="qc-msg">문의 내용<em>*</em></label><textarea id="qc-msg" name="message" rows="4" placeholder="브랜드 상황, 마케팅 목표 등 편하게 적어 주세요. 한 줄도 괜찮습니다." required></textarea><p class="qc-fe" id="qc-fe-message" data-qc-fe="message" role="alert" hidden></p></div>
      <div class="qc-more" data-qc-more>
        <button type="button" class="qc-more-t" aria-expanded="false" aria-controls="qc-more-b"><span>추가 정보 입력 <small>(선택)</small></span>${CHEV}</button>
        <div class="qc-more-b" id="qc-more-b"><div>
          <div class="qc-row">
            <div class="qc-f"><label for="qc-company">회사 / 브랜드명</label><input id="qc-company" name="company" autocomplete="organization" placeholder="브랜드명 또는 회사명" /></div>
            <div class="qc-f"><label for="qc-name">이름</label><input id="qc-name" name="name" autocomplete="name" placeholder="홍길동" /></div>
            <div class="qc-f"><label for="qc-phone">연락처</label><input id="qc-phone" name="phone" type="tel" inputmode="numeric" maxlength="13" autocomplete="tel" placeholder="010-0000-0000" /></div>
          </div>
          <div class="qc-f"><label>관심 서비스<small>(여러 개 고를 수 있어요)</small></label><div class="qc-pick">${QC_SVC.map(l => `<label class="qc-ck"><input type="checkbox" name="service" value="${l}" /><span class="box">${TICK}</span><span>${l}</span></label>`).join('')}</div></div>
        </div></div>
      </div>
      <div class="qc-agree">
        <label class="qc-ck"><input type="checkbox" name="privacy" required /><span class="box">${TICK}</span><span>개인정보 수집 및 이용에 동의합니다.<em>*</em></span></label>
        <button type="button" data-qc-prv aria-expanded="false" aria-controls="qc-prv">내용 보기</button>
      </div>
      <p class="qc-fe" id="qc-fe-privacy" data-qc-fe="privacy" role="alert" hidden></p>
      <div class="qc-prv" id="qc-prv"><div>
        <p><b>수집 항목</b> (필수) 메일 주소, 문의 내용 / (선택) 회사·브랜드명, 이름, 연락처, 관심 서비스</p>
        <p><b>수집 목적</b> 마케팅 상담 회신 및 회사소개서 발송</p>
        <p><b>보유 기간</b> 동의일로부터 1년 보관 후 파기</p>
        <p>동의를 거부할 수 있으며, 거부 시 문의 접수가 제한될 수 있습니다. <a href="/privacy" target="_blank" rel="noopener">개인정보처리방침 전문</a></p>
      </div></div>
      <p class="qc-err" data-qc-err role="alert" hidden>접수가 완료되지 않았습니다. 입력하신 내용은 그대로 있으니 잠시 후 다시 눌러 주시거나, <a href="tel:010-9186-9944">010-9186-9944</a>로 전화 주세요.</p>
      <p class="qc-note">문의를 접수하시면 회사소개서도 함께 보내드립니다.<br />메일 입력이 어려우시면 <b>${D.email}</b> 로 바로 보내셔도 됩니다. <button type="button" class="qc-copy" data-qc-copy>주소 복사</button></p>
      <div class="qc-act"><button type="submit" class="qc-send">보내기 ${ARROW}</button></div>
    </form>
    <div class="qc-done" data-qc-done hidden>
      <span class="mono">( RECEIVED )</span>
      <h3 class="qc-t">문의가 접수되었습니다</h3>
      <p class="qc-d">담당자가 <b>1영업일 이내</b> 메일로 연락드립니다.<br />입력하신 메일로 회사소개서도 함께 보내드립니다.</p>
      ${LIVE ? '<p class="qc-d">급한 문의: <a href="tel:010-9186-9944">010-9186-9944</a></p>' : '<p class="qc-lab">시안이라 실제로는 보내지 않았어요.</p>'}
      <!-- 2026-11-20 대표: 소개서는 문의 접수 뒤에만 — 메일을 기다리지 않고 여기서 바로 열어 볼 수 있게(새 창, 접수 화면은 그대로) -->
      <div class="qc-done-act"><a class="qc-bro" href="/company-profile" target="_blank" rel="noopener" data-qc-bro>회사소개서 바로 보기</a><button type="button" class="qc-send" data-qc-x>확인</button></div>
    </div>
  </div>
</div>`);
    // 접수 뒤 소개서 바로 보기 — 방문 기록(GA4) brochure_open 한 번씩
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-qc-bro]')) { try { if (typeof window.gtag === 'function') window.gtag('event', 'brochure_open', { source: 'contact_done' }); } catch (x) {} } });
    const qc = $('[data-qc]'), form = $('[data-qc-form]'), done = $('[data-qc-done]'), box = $('.qc-box', qc), email = $('#qc-email'), sug = $('[data-qc-sug]');
    let isOpen = false, hideT, openedAt = 0;
    // 열자마자 들어온 누름은 무시(2026-12-11). 휴대폰에서 떠 있는 '문의하기' 자리에 창의 '보내기'가 그대로 겹쳐,
    // 두 번 누르면 빈 창이 전송돼 칸마다 오류(GA4 form_error 3건)가 찍히거나, 0.5초 안이면 바깥 어두운 부분이 눌려 창이 바로 닫혔다.
    // 창이 올라오는 0.6초 + 여유 = 1초 동안 '보내기'와 바깥 누름만 막는다(닫기 단추·Esc·글 입력은 그대로).
    const OPEN_GUARD_MS = 1000;
    const justOpened = () => performance.now() - openedAt < OPEN_GUARD_MS;
    // pick: 어느 상품에서 눌렀는지(링크의 data-qc-pick) — 관심 서비스에 미리 체크. 다른 상품에서 다시 열면 앞서 자동으로 켠 것만 끔
    let picked = null;
    function pickSvc(name, quiet) {
      const f = name && $$('input[name="service"]', form).find(x => x.value === name); if (!f) return;
      if (picked && picked !== f) picked.checked = false;
      f.checked = true; picked = f; showPicked();
      if (quiet) return;
      more.classList.add('open'); $('.qc-more-t', more).setAttribute('aria-expanded', 'true');
    }
    // 고른 서비스를 접힌 줄에 글로 보여 줌 — 자동으로 표시한 것도 손님이 보고 바꿀 수 있게
    const PG = QC_PAGE[($('main[data-svc]') || { dataset: {} }).dataset.svc];
    function showPicked() {
      if (!PG) return;
      const on = $$('input[name="service"]:checked', form).map(x => x.value);
      $('.qc-more-t small', form).textContent = on.length ? `관심 서비스: ${on.join(', ')}` : '(선택)';
    }
    if (PG) {
      const ph = $('#qc-phone').closest('.qc-f');
      $('label', ph).insertAdjacentHTML('beforeend', '<small>(선택) 적어 주시면 더 빨리 연락드립니다</small>');
      if (PG.phone) $('[data-qc-more]').before(ph);
      $('#qc-msg').placeholder = PG.msg;
      form.addEventListener('change', e => { if (e.target.name === 'service') showPicked(); });
    }
    function open(pick) {
      // 한 번 자동으로 표시한 뒤 손님이 끄면 다시 켜지 않음(접수가 끝나면 처음부터)
      if (pick) pickSvc(pick); else if (PG && !picked) pickSvc(PG.pick, true);
      clearTimeout(hideT);
      if (isOpen) return; isOpen = true; openedAt = performance.now();
      // 휴대폰 뒤로 키·아이폰 가장자리 밀기 = 창 닫기(2026-11-23). 열 때 같은 주소로 기록 한 칸을 쌓고, 뒤로 가면(popstate) 그 칸이 빠지며 창만 닫힘
      if (!(history.state && history.state.qc)) { try { history.pushState(Object.assign({}, history.state, { qc: 1 }), ''); } catch (x) {} }
      // 휴대폰 전체 메뉴에서 눌렀으면 메뉴를 닫고 열림(메뉴가 닫히며 스크롤을 다시 켜므로 잠시 뒤 한 번 더 멈춤)
      if ($('[data-mnav]').style.visibility === 'visible') { $('[data-mclose]').click(); setTimeout(() => isOpen && lenis.stop(), 500); }
      qc.hidden = false; lenis.stop();
      requestAnimationFrame(() => requestAnimationFrame(() => qc.classList.add('on')));
      // 마우스로 쓰는 화면만 메일 칸에 바로 커서(휴대폰은 키보드가 갑자기 올라오지 않게)
      if (matchMedia('(pointer:fine)').matches && done.hidden) setTimeout(() => email.focus({ preventScroll: true }), 450);
    }
    function close(fromBack) {
      if (!isOpen) return; isOpen = false;
      // 닫기 단추·Esc·확인으로 닫으면 열 때 쌓은 기록 칸을 되돌려, 그다음 뒤로가기가 진짜 이전 페이지로 가게
      if (fromBack !== true && history.state && history.state.qc) history.back();
      qc.classList.remove('on'); lenis.start();
      hideT = setTimeout(() => {
        qc.hidden = true;
        if (!done.hidden) { done.hidden = true; form.hidden = false; }
      }, 600);
    }
    $$('[data-qc-x]', qc).forEach(b => b.addEventListener('click', () => { if (b.classList.contains('qc-dim') && justOpened()) return; close(); }));
    addEventListener('popstate', () => { if (isOpen && !(history.state && history.state.qc)) close(true); });
    // 창을 연 채 다른 페이지로 갔다가 새로 불러온 경우 남은 표시만 지움(창은 닫힌 채 시작)
    if (history.state && history.state.qc && !isOpen) { try { const st = Object.assign({}, history.state); delete st.qc; history.replaceState(st, ''); } catch (x) {} }
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    const more = $('[data-qc-more]');
    $('.qc-more-t', more).addEventListener('click', e => e.currentTarget.setAttribute('aria-expanded', more.classList.toggle('open')));
    // 메일 주소 복사(2026-11-06 대표: 누르면 열리는 기본 메일 앱은 거의 안 써서 복사로 제공). 복사 기능이 막힌 브라우저는 주소를 선택해 둠
    $('[data-qc-copy]').addEventListener('click', async e => {
      const b = e.currentTarget, done = () => { b.textContent = '복사했어요'; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = '주소 복사'; }, 2000); };
      try { await navigator.clipboard.writeText(D.email); done(); }
      catch (x) { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); try { document.execCommand('copy'); done(); } catch (y) {} }
    });
    $('[data-qc-prv]').addEventListener('click', e => { const o = $('.qc-prv', qc).classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); e.currentTarget.textContent = o ? '닫기' : '내용 보기'; });

    // 메일 칸: 휴대폰 키보드가 끼워 넣는 안 보이는 글자·전각 기호 정리, '@' 뒤 도메인 추천, 1~2글자 틀린 도메인은 고칠 주소 제안(지금 홈페이지와 같음)
    const clean = v => v.replace(/[​-‍﻿]/g, '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/。/g, '.').replace(/[\s ]/g, '');
    const dist = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
    function suggest() {
      const v = email.value.trim(), at = v.indexOf('@'); sug.innerHTML = '';
      if (at < 1) return;
      const local = v.slice(0, at), typed = v.slice(at + 1).toLowerCase();
      if (QC_DOM.includes(typed)) return;
      const near = typed.length >= 4 && QC_DOM.find(d => { const n = dist(typed, d); return n > 0 && n <= 2; });
      if (near) { sug.innerHTML = `<button type="button" class="qc-fix" data-v="${local}@${near}">혹시 <b>${local}@${near}</b> 인가요?</button>`; return; }
      sug.innerHTML = QC_DOM.filter(d => d.startsWith(typed)).slice(0, 4).map(d => `<button type="button" data-v="${local}@${d}">@${d}</button>`).join('');
    }
    email.addEventListener('input', () => {
      const c = clean(email.value); if (c !== email.value) email.value = c;
      email.setCustomValidity(/[ㄱ-ㆎ가-힣]/.test(email.value) ? '메일 주소는 영문으로 입력해 주세요. (한글이 들어 있습니다)' : '');
      suggest();
    });
    // 추천 주소를 고르면 직접 입력한 것과 같게 input 을 일으킴 — 글자 정리·한글 검사·추천 갱신, 칸 아래 빈칸 안내 갱신까지 같이 돔
    sug.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; email.value = b.dataset.v; email.focus(); email.dispatchEvent(new Event('input', { bubbles: true })); });

    // 연락처: 숫자만 눌러도 010-1234-5678 모양(지금 홈페이지와 같은 규칙)
    const fmt = v => { let d = v.replace(/\D/g, '').slice(0, 11);
      if (/^1[5-9]\d{2}/.test(d)) return d.length <= 4 ? d : d.slice(0, 4) + '-' + d.slice(4, 8);
      if (d.startsWith('02')) { d = d.slice(0, 10); return d.length <= 2 ? d : d.length <= 5 ? d.slice(0, 2) + '-' + d.slice(2) : d.length <= 9 ? d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5) : d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6); }
      return d.length <= 3 ? d : d.length <= 6 ? d.slice(0, 3) + '-' + d.slice(3) : d.length <= 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7); };
    // 문의 창·견적 신청 칸 등 이 페이지의 모든 연락처 칸(type=tel)에 적용
    document.addEventListener('input', e => { const t = e.target; if (!t || t.tagName !== 'INPUT' || t.type !== 'tel') return; const f = fmt(t.value); if (f !== t.value) t.value = f; });

    // 빈 칸·틀린 칸 안내를 브라우저 말풍선 대신 칸 바로 아래 글로(2026-12-14). 앱 안 브라우저 등은 말풍선이 안 보이거나 금방 사라져
    // '보내기'가 고장 난 것처럼 보이고 같은 빈 전송을 되풀이했다(GA4 form_error). 막는 칸은 그대로 브라우저 검사(required·email)를 쓰고,
    // invalid 의 기본 동작(말풍선)만 끈다 — GTM 이 문서 단계에서 듣는 form_error 기록은 그대로 남음. 고치면 바로 사라짐.
    const FE_MSG = {
      email: f => !f.value.trim() ? '메일 주소를 적어 주세요.' : f.validity.customError ? f.validationMessage : '메일 주소 형식을 확인해 주세요. (예: name@company.com)',
      message: () => '문의 내용을 적어 주세요. 한 줄도 괜찮습니다.',
      privacy: () => '개인정보 수집·이용에 동의해 주세요.',
    };
    const feOf = f => f && f.name && $(`[data-qc-fe="${f.name}"]`, form);
    let feFirst = null;
    form.addEventListener('invalid', e => {
      const f = e.target, p = feOf(f); if (!p || !FE_MSG[f.name]) return;
      e.preventDefault();
      p.textContent = FE_MSG[f.name](f); p.hidden = false;
      f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', p.id);
      // 칸마다 invalid 가 한 번씩 오므로 첫 칸만 기억했다가 한 번에 그 칸으로 이동
      if (!feFirst) { feFirst = f; requestAnimationFrame(() => { const t = feFirst; feFirst = null; t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }
    }, true);
    // 고치는 대로 안내 지움, 아직 틀리면 지금 상태에 맞는 글로 바꿈(validity 만 읽음 — checkValidity() 는 invalid 를 다시 일으켜 form_error 가 찍힘)
    const feClear = e => { const f = e.target, p = feOf(f); if (!p || p.hidden || !f.validity) return;
      if (!f.validity.valid) { p.textContent = FE_MSG[f.name](f); return; }
      p.hidden = true; f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); };
    form.addEventListener('input', feClear); form.addEventListener('change', feClear);

    const showDone = () => {
      form.reset(); sug.innerHTML = ''; more.classList.remove('open'); picked = null; showPicked();
      $$('[data-qc-fe]', form).forEach(p => { p.hidden = true; }); $$('[aria-invalid]', form).forEach(f => { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); });
      form.hidden = true; done.hidden = false; box.scrollTop = 0;
      gsap.fromTo(done, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .6, ease: 'power3.out' });
    };
    // 운영: 문의 접수 한 번만 보낸다(손님에게 갈 접수 확인 + 회사소개서 메일 1통은 서버가 withBrochure 표시를 보고 보냄). 접수가 성공한 뒤에만 네이버 광고 전환을 센다.
    // 연타로 같은 문의가 여러 번 가지 않게 접수 중에는 버튼을 막는다. 실패하면 적은 내용은 그대로 두고 버튼 위에 안내.
    const err = $('[data-qc-err]'), send = $('.qc-act .qc-send'), sendHTML = send.innerHTML; let busy = false;
    // 열자마자 '보내기'에 닿은 누름은 전송·빈칸 검사로 넘기지 않음(위 OPEN_GUARD_MS 설명)
    send.addEventListener('click', e => { if (justOpened()) e.preventDefault(); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!LIVE) return showDone();
      if (busy) return;
      busy = true; err.hidden = true; send.disabled = true; send.textContent = '접수 중...';
      const fd = new FormData(form), payload = {}, services = [];
      fd.forEach((v, k) => { if (k === 'service') services.push(v); else if (k !== 'privacy' && v) payload[k] = v; });
      if (services.length) payload.services = services.join(', ');
      const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      try {
        const res = await post('/api/mail/contact', { ...payload, withBrochure: true });
        if (!res.ok) throw new Error('mail failed');
      } catch (x) {
        busy = false; send.disabled = false; send.innerHTML = sendHTML; err.hidden = false;
        err.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      try { if (typeof window.trackNaverLead === 'function') window.trackNaverLead(); } catch (x) {}
      // 전환 신호 — 접수 성공 뒤에만(2026-12-14). GTM이 generate_lead 로 메타 Lead·GA4_폼작성완료·구글애즈 전환을 보냄. gtm.element* 는 GTM 양식 변수(Form Classes 등)가 양식 제출 때처럼 읽게 하려고 넣음
      try { (window.dataLayer = window.dataLayer || []).push({ event: 'generate_lead', form_type: 'inquiry', form_location: 'quick', 'gtm.element': form, 'gtm.elementId': form.id || '', 'gtm.elementClasses': form.className || '' }); } catch (x) {}
      busy = false; send.disabled = false; send.innerHTML = sendHTML;
      showDone();
    });
    // 주소 끝이 #contact 이면 바로 열림(운영 팝업과 같음)
    if (LIVE && location.hash === '#contact') setTimeout(() => open(), 600);
    return open;
  }


  // 제목을 줄 단위로 나눠 움직이는 공통 도우미. make(줄들) 이 만든 움직임을 돌려주면 된다.
  // 글꼴(Pretendard)이 도착하기 전에 나누면 대체 글꼴 폭으로 줄이 정해져 '체험단 ··· / 패키지 라인업'처럼 엉뚱한 곳에서 끊기고
  // (운영에서 페이지마다 'SplitText called before fonts loaded' 경고 2~10회, 화면 비교 검사의 제목 줄바꿈 헛경보 원인 — 2026-11-09),
  // 휴대폰을 돌리거나 창 폭이 바뀌어도 줄이 그대로였다. autoSplit: 글꼴이 오거나 폭이 바뀌면 다시 나누고, 움직임은 진행 시점을 이어 감.
  // 대기(delay)가 있는 첫 화면 움직임은 wait(시작 시각, 초)로 남은 대기만 넣는다 — 다시 나눌 때 대기가 처음부터 다시 세지지 않게.
  const now = () => gsap.ticker.time;
  const wait = (t0, d) => Math.max(0, d - (now() - t0));
  const SPLITS = new Map(); // 나눈 제목 → 나누기(아래 setNums 가 씀)
  function lines(target, make) {
    const s = SplitText.create(target, { type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true, onSplit: self => make(self.lines, self) });
    s.elements.forEach(el => SPLITS.set(el, s));
    return s;
  }
  // [attr] 글자를 v 로. 줄로 나뉜 제목 안이면 나누기를 잠깐 풀고 바꾼 뒤 다시 나눔 — 그래야 글꼴이 와서 다시 나눌 때도 새 값이 유지됨
  function setNums(attr, v) {
    const done = new Set();
    $$(`[${attr}]`).forEach(el => {
      const host = [...SPLITS.keys()].find(h => h.contains(el));
      if (!host) { el.textContent = v; return; }
      if (done.has(host)) return;
      done.add(host);
      const s = SPLITS.get(host);
      s.revert(); $$(`[${attr}]`, host).forEach(e => { e.textContent = v; }); s.split();
    });
  }

  // 줄 단위로 아래에서 올라오는 제목: data-reveal
  function reveals() {
    $$('[data-reveal]').forEach(el => lines(el, ls => gsap.from(ls, { yPercent: 110, duration: 1.1, stagger: .08, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 85%' } })));
    $$('[data-word]').forEach(w => gsap.from(w, { yPercent: 60, ease: 'none', scrollTrigger: { trigger: w, start: 'top bottom', end: 'bottom bottom', scrub: true } }));
  }

  // 바탕색 바꾸기 — 고정(pin) 구역들을 다 만든 뒤에 만들어야 위치가 맞는다
  // 바탕색 — 구역마다 제 색(data-bg)을 칠해 두고 경계가 글과 함께 올라오게(2026-11-13 대표: 화면 전체가 한꺼번에 바뀌어 어지럽다는 피드백 → 1번 안).
  // 고정(pin) 구역들을 다 만든 뒤에 만들어야 위치가 맞는다. 위쪽 메뉴는 그 아래 구역 색, 떠 있는 문의 버튼은 버튼 뒤 구역 색에 맞춰 바로 바꿈
  function backgrounds() {
    const BG = { ink: ['#0B0C10', '#F5F4F0'], paper: ['#E9E8E4', '#0B0C10'] };
    const secs = $$('[data-bg]');
    const first = secs[0];
    if (first) gsap.set('body', { backgroundColor: BG[first.dataset.bg][0], color: BG[first.dataset.bg][1], '--pg': BG[first.dataset.bg][0], '--fg': BG[first.dataset.bg][1] });
    const cta = $('.fcta');
    // 떠 있는 문의 버튼 색: 스크롤할 때마다 버튼 가운데 바로 뒤에 있는 구역을 직접 찾아 그 반대색으로(2026-11-23).
    // 예전에는 구역마다 'top bottom-=버튼높이' 구간을 미리 계산했는데, 안드로이드 크롬은 주소창이 접힌 높이(예: 839px)로 계산해
    // 실제 화면(783px)과 어긋나 첫 화면에서 다음 구역 색(어두운 바탕 위 어두운 버튼)이 됨 → 실제 위치를 직접 비교
    if (cta) {
      const areas = secs.map(sec => [sec, sec.parentElement && sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec]);
      let cur = null;
      const pick = () => {
        const r = cta.getBoundingClientRect(), y = r.top + r.height / 2;
        for (const [sec, t] of areas) {
          const q = t.getBoundingClientRect();
          if (q.top <= y && q.bottom > y) { if (cur !== sec) { cur = sec; const [bg, fg] = BG[sec.dataset.bg]; gsap.set(cta, { '--pg': bg, '--fg': fg }); } return; }
        }
      };
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: pick, onRefresh: pick });
      pick();
    }
    secs.forEach(sec => {
      const [bg, fg] = BG[sec.dataset.bg];
      // 화면에 붙잡히는 구역(연혁·클라이언트의 말 등)은 붙잡힌 동안 전체(pin-spacer)를 기준으로 — 붙잡힌 동안 뒤가 비어 보이지 않게 공간에도 같은 색
      const t = sec.parentElement && sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec;
      [sec, t].forEach(e => { e.style.backgroundColor = bg; e.style.color = fg; e.style.setProperty('--pg', bg); e.style.setProperty('--fg', fg); });
      ScrollTrigger.create({ trigger: t, start: 'top 64px', end: 'bottom 64px', onToggle: s => s.isActive && gsap.set('body', { backgroundColor: bg, color: fg, '--pg': bg, '--fg': fg }) });
    });
  }

  // 화면 높이(붙잡는 길이 계산용) — 터치 기기는 너비가 바뀔 때만 새로 잼(주소창 접힘으로 높이만 바뀌는 건 무시)
  // (미리 채우기 스크립트는 창 없이 이 파일을 읽으므로 창이 있을 때만)
  const W0 = typeof window !== 'undefined' && typeof window.innerWidth === 'number';
  let VW = W0 ? innerWidth : 0, VH = W0 ? innerHeight : 0;
  const COARSE = W0 && matchMedia('(pointer:coarse)').matches;
  const setVh = () => { if (COARSE) document.documentElement.style.setProperty('--vh', (VH / 100) + 'px'); };
  setVh();
  if (W0) addEventListener('resize', () => { if (innerWidth !== VW || !COARSE) { VW = innerWidth; VH = innerHeight; setVh(); } });
  const vh = () => VH || innerHeight;

  window.SITE = {
    vh, SVC, ARROW,   // 서비스 페이지 미리 채우기(svc-fill.js)가 같은 서비스 목록·화살표를 쓴다
    labHref,
    fillEnd,
    chromeHTML,
    endHTML,
    boot(page) {
      gsap.registerPlugin(ScrollTrigger, SplitText);
      chrome();
      // 휴대폰 주소창이 접히고 펴질 때(세로 높이만 바뀜) 붙잡히는 구역 길이를 다시 재지 않게 — 다시 재면 아래 내용이 위아래로 튐(2026-11-13 아이폰 녹화: 견적 구역 흔들림)
      ScrollTrigger.config({ ignoreMobileResize: true });
      const lenis = new Lenis({ lerp: 0.085 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
      window.__lenis = lenis;
      menus(lenis);
      links(lenis);
      QC = quick(lenis);
      // 회사 숫자(관리자 '홈 · 회사 숫자' — 2026-11-09 대표: 업력·함께한 브랜드도 관리자 값으로 연결). 운영에서만 불러오고, 실패하면 data.js 값 그대로
      const stats = LIVE ? fetch('/api/admin/public/home').then(r => r.json()).then(d => (d && d.stats) || {}).catch(() => ({})) : Promise.resolve({});
      const ctx = { lenis, D, $, $$, mobile: matchMedia('(max-width:860px)').matches, SVC, MENU, ARROW, lines, now, wait, stats, vh };
      if (page) page(ctx);
      // 업력(data-years)·함께한 브랜드(data-brand-n) 글자를 관리자 값으로(줄로 나뉜 제목 안도 — setNums)
      stats.then(st => {
        if (+st.experience > 0) setNums('data-years', +st.experience);
        if (+st.partners > 0) setNums('data-brand-n', (+st.partners).toLocaleString('ko-KR'));
      });
      $$('[data-site-end]').forEach(fillEnd);
      floatCta();
      reveals();
      backgrounds();
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      // 주소에 #이 있으면 그 구역으로
      if (location.hash && $(location.hash)) setTimeout(() => lenis.scrollTo(location.hash, { immediate: true }), 300);
    },
  };
})();
