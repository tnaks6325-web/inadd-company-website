// 개편 포트폴리오(/works) — 화면 움직임. 시안 lab/works.html 의 스크립트를 옮긴 것(바꾸면 두 곳).
// 본문·12단계·사례 카드는 서버가 미리 채운다(works-body.gen.html + src/routes/renewal/works.tsx 그로스 카드 + src/main.tsx 관리자 사례).
// 여기서는 첫 화면 사진판·브랜드 벽(사진+클라이언트의 말)·탭·더 보기·움직임만. 서버가 사례를 못 채웠으면 공개 목록을 직접 불러온다.
SITE.boot(ctx => {
  const { D, $, $$, lenis, mobile } = ctx;
  const camp = D.stats.find(s => s.en === 'CAMPAIGNS'), since = D.stats.find(s => s.en === 'SINCE');
  const campText = camp.n.toLocaleString('en-US') + camp.unit;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // 서비스 표기의 &·/·, 기호를 가운뎃점으로 통일(운영 데이터는 그대로 두고 보여 줄 때만) — 서버 works.tsx svcText 와 같게
  const svc = t => String(t || '').replace(/\s*[&\/,]\s*/g, ' · ');
  const FILTERS = [['all', '전체'], ['performance', '그로스'], ['viral', '바이럴'], ['influencer', '인플루언서'], ['seeding', '체험단'], ['review', '리뷰'], ['oliveyoung', '올리브영'], ['ppl', 'PPL']];

  // 클라이언트의 말 — 대표 카카오톡 실제 메시지(voices-data.js, 홈 '클라이언트의 말'과 같은 원본). 브랜드 담당자가 보낸 말만, 문장은 그대로.
  // [대화 id, 담당자 메시지 순번, (한 메시지에 앞뒤 업무 이야기가 붙어 있으면) 여기서부터 자름]. 가상 예시(example)는 쓰지 않는다.
  // 2026-11-07 대표: 예전 '고객 후기' 문장(출처 확인 불가)을 이걸로 교체. 홈에 공개 승인된 8개(1·2·5·6·7·8·12·15)만 — 다른 대화는 넣지 않는다
  const QUOTES = [[1, 1], [7, 1], [6, 0], [12, 0], [5, 1], [2, 0], [8, 0, '확실히'], [15, 0, '좀 늦었지만']];
  const VOICE = QUOTES.map(([id, i, from]) => {
    const v = (window.VOICES || []).find(x => x.id === id && !x.example); if (!v) return null;
    const them = v.msgs.filter(m => m.side === 'them' && m.t);
    let t = [].concat(i).map(n => them[n] && them[n].t).filter(Boolean).join('\n');
    if (from && t.includes(from)) t = t.slice(t.indexOf(from));
    return { t, cat: v.cat };
  }).filter(Boolean);

  // ── 숫자 ──
  $$('[data-camp]').forEach(el => el.textContent = campText);
  $('[data-since]').innerHTML = `${since.n}년부터 누적 캠페인 ${campText}<br /><span class="mono" style="letter-spacing:.04em">PORTFOLIO · REAL BRANDS</span>`;

  // ── 2. 12단계: 금액 없이 단계만, 스크롤에 맞춰 윗선이 차오르고 글이 진해짐(휴대폰은 2열·이름만) ──
  const fl = $('[data-flow]'), fss = $$('.wk-fs', fl);
  const AXIS = 'scaleX';
  gsap.set($$('.wk-fs i', fl), { [AXIS]: 0 });
  const flowTl = gsap.timeline({ scrollTrigger: { trigger: fl, start: 'top 78%', end: mobile ? 'bottom 55%' : 'bottom 50%', scrub: .6,
    onUpdate: st => { const n = st.progress * fss.length; fss.forEach((el, i) => el.classList.toggle('on', n > i + .4)); } } });
  fss.forEach((el, i) => flowTl.to($('i', el), { [AXIS]: 1, duration: 1, ease: 'none' }, i));

  // ── 3. 브랜드 벽: 실제 사진 47장(포트폴리오 대표 사진) + 클라이언트의 말 카드, 두 줄이 반대로 흐름 ──
  const items = [];
  for (let i = 0; i < 47; i++) {
    items.push(`<img src="/static/works-hero/brands/b${String(i).padStart(2, '0')}.webp" alt="" loading="lazy" width="220" height="220" />`);
    const q = i % 6 === 2 && VOICE[(i - 2) / 6]; // 사진 6장마다 1장(8개)
    if (q) items.push(`<div class="wk-rv"><span class="mono">클라이언트의 말</span><p class="bub">${esc(q.t).replace(/\n/g, '<br />')}</p><span>${esc(q.cat)}</span></div>`);
  }
  const half = Math.ceil(items.length / 2);
  $('[data-row="0"]').innerHTML = items.slice(0, half).join('');
  $('[data-row="1"]').innerHTML = items.slice(half).join('');
  $$('.wk-row').forEach((r, i) => gsap.fromTo(r, { x: i ? () => -(r.scrollWidth - innerWidth) : 0 }, { x: i ? 0 : () => -(r.scrollWidth - innerWidth), ease: 'none', scrollTrigger: { trigger: '.wk-wall', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } }));
  // 브랜드 수는 관리자 '함께한 브랜드'(base.js setNums). 벽 제목 숫자 세기는 제목 줄 나누기 뒤 늘 빈 요소를 잡아 한 번도 움직이지 않던 코드라 뺌(2026-11-09, 화면은 그대로 고정 숫자)

  // ── 사례 카드: 서버가 채웠으면 그대로, 못 채웠으면 공개 목록을 불러와 같은 모양으로 그림(src/routes/renewal/works.tsx WorkCards 와 같게) ──
  const grid = $('[data-grid]');
  const coverCard = w => `<article class="wk-card" data-cat="${esc((w.tags || []).join(' '))}">
      <div class="wk-pic"><img src="${esc(w.cover)}" alt="${esc(w.brand)}" loading="lazy" onerror="this.style.opacity=0" /><p class="ov"><span class="mono">CASE</span>${esc(svc(w.services))}</p></div>
      <div class="wk-meta2"><b>${esc(w.brand)}</b><span>${esc(svc(w.services))}</span></div></article>`;
  const logoCell = w => `<li data-cat="${esc((w.tags || []).join(' '))}"><img src="${esc(w.thumb)}" alt="${esc(w.brand)}" loading="lazy" onerror="this.style.opacity=0" /><span>${esc(w.brand)}</span></li>`;
  const loaded = $('article.wk-card', grid) ? Promise.resolve() : fetch('/api/admin/public/works').then(r => r.json()).then(data => {
    // 대표이미지(cover) 있는 항목만, featuredRank 순(없으면 등록 순) — works.tsx visibleWorks 와 같은 기준
    const list = (data.items || []).map((item, index) => ({ item, index })).filter(e => e.item.cover)
      .sort((a, b) => ((Number(a.item.featuredRank) || 999) - (Number(b.item.featuredRank) || 999)) || a.index - b.index).map(e => e.item);
    grid.insertAdjacentHTML('beforeend', list.map(coverCard).join(''));
    // 함께한 브랜드 로고도 서버가 못 채웠으면 여기서(works.tsx RenewalLogoCells 와 같은 모양)
    const lg = $('[data-logos]');
    if (lg && !$('li', lg)) lg.innerHTML = (data.items || []).filter(w => !w.cover && w.thumb).map(logoCell).join('');
  }).catch(() => {});

  // ── 1. 첫 화면 제목·문구(사진판과 따로 바로 시작) ──
  // 제목 줄은 글꼴이 오면 다시 나뉘므로 따로 움직이고(base.js lines), 문구는 처음 나눈 줄 수로 같은 시각(제목 끝 .7초 전)에 시작
  const t0 = ctx.now(); let titleN = 1;
  ctx.lines('[data-hero-title]', ls => { titleN = ls.length; return gsap.from(ls, { yPercent: 110, duration: 1.1, stagger: .09, ease: 'power4.out', delay: ctx.wait(t0, .9) }); });
  gsap.set('[data-hero-sub]', { opacity: 0, y: 16 });
  gsap.to('[data-hero-sub]', { opacity: 1, y: 0, duration: .8, stagger: .1, ease: 'power3.out', delay: .9 + 1.1 + .09 * (titleN - 1) - .7 });
  gsap.to('[data-mosaic]', { scale: .9, yPercent: 8, opacity: .35, ease: 'none', scrollTrigger: { trigger: '.wk-hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.wk-hero-in', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.wk-hero', start: 'top top', end: 'bottom top', scrub: true } });

  loaded.then(() => {
    // ── 1. 첫 화면 사진판: 사례 대표 사진이 하나씩 열리고, 몇 초마다 한 칸씩 다른 사례로 바뀜(아래에서 덮듯이) ──
    const covers = $$('article.wk-card', grid).map(c => ({ cover: ($('img', c) || {}).src, brand: ($('.wk-meta2 b', c) || {}).textContent || '' })).filter(w => w.cover);
    if (covers.length) {
      const COLS = mobile ? 3 : 6, ROWS = mobile ? 4 : 3, NT = COLS * ROWS;
      let nextCover = NT % covers.length;
      $('[data-mosaic]').innerHTML = Array.from({ length: NT }, (_, i) => { const w = covers[i % covers.length]; return `<div class="wk-tile"><img src="${esc(w.cover)}" alt="" /><span class="mono">${esc(w.brand)}</span></div>`; }).join('');
      const tiles = $$('.wk-tile');
      const swap = () => {
        if (document.hidden) return;
        const t = tiles[Math.floor(Math.random() * tiles.length)], w = covers[nextCover]; nextCover = (nextCover + 1) % covers.length;
        const img = new Image(); img.src = w.cover; img.alt = '';
        img.onload = () => {
          img.style.cssText = 'position:absolute;inset:0;clip-path:inset(100% 0 0 0)'; t.appendChild(img);
          gsap.to(img, { clipPath: 'inset(0% 0 0 0)', duration: 1, ease: 'power4.inOut', onComplete: () => { [...t.querySelectorAll('img')].slice(0, -1).forEach(x => x.remove()); img.style.position = ''; img.style.clipPath = ''; $('.mono', t).textContent = w.brand; } });
        };
      };
      setTimeout(() => setInterval(swap, 1400), 3200);
      gsap.timeline({ delay: .2 })
        .to(tiles, { clipPath: 'inset(0% 0 0 0)', duration: 1.1, ease: 'power4.inOut', stagger: { each: .045, from: 'random' } })
        .to($$('.wk-tile img'), { scale: 1, duration: 2.2, ease: 'power3.out', stagger: .03 }, '<.2');
    }

    // ── 4. 사례 목록: 밑줄 탭으로 거르고 16개씩 더 보기 ──
    const cards = $$('.wk-card', grid);
    const count = f => cards.filter(c => f === 'all' || (c.dataset.cat || '').split(' ').includes(f)).length;
    const VZ = window.VISUALS, FM = window.FILMS;
    $('[data-tabs]').innerHTML = FILTERS.filter(([f]) => f === 'all' || count(f) > 0).map(([f, n], i) => `<button type="button" class="${i ? '' : 'on'}" data-f="${f}">${n}<sup>${count(f)}</sup></button>`).join('')
      // 2026-11-25 대표: 제품 기획 이미지 · 제품 연출컷(처음 이름 '같은 제품, 다른 장면') · 제품 3D 영상(2026-12-29 'AI 광고영상'으로 바꾸고 films-data.js 전체 목록)을 각각 따로 된 탭으로(같은 견본 칸에서 해당 부분만 보여 줌)
      + (VZ ? [['img', '제품 기획 이미지', VZ.items.length], ['pair', '제품 연출컷', VZ.pairs.length], ['3d', 'AI 광고영상', FM.items.length]]
        .map(([v, n, k], i) => `<button type="button" class="vz-tab${i ? '' : ' vz-first'}" data-f="visuals" data-v="${v}">${n}<sup>${k}</sup></button>`).join('') : '');
    const STEP = mobile ? 8 : 16; let limit = STEP, cur = 'all';
    const moreBtn = $('[data-more]'), endNote = $('[data-end]');
    function apply(animate) {
      let shown = 0, total = 0; const fresh = [];
      cards.forEach(c => {
        const match = cur === 'all' || (c.dataset.cat || '').split(' ').includes(cur);
        if (match) total++;
        const show = match && shown < limit;
        if (show) { if (c.hidden) fresh.push(c); c.hidden = false; shown++; } else c.hidden = true;
      });
      moreBtn.textContent = `더보기 (${shown} / ${total})`;
      moreBtn.style.display = total > shown ? '' : 'none';
      endNote.style.display = total <= shown ? 'block' : 'none';
      if (animate && fresh.length) gsap.fromTo(fresh, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .04, ease: 'power3.out', overwrite: true });
      ScrollTrigger.refresh();
    }
    const vzBox = $('[data-visuals]'), moreBox = moreBtn.parentNode;
    // 제품 기획 이미지·제품 연출컷·AI 광고영상 탭: 사례 카드·더 보기 대신 견본 칸에서 고른 부분만 보여 줌(처음 열 때 그림을 채움)
    function showVisuals(on, part) {
      if (!vzBox) return;
      if (part) vzBox.dataset.part = part;
      grid.hidden = on; moreBox.hidden = on; vzBox.hidden = !on;
      if (on) { buildVisuals(); ScrollTrigger.refresh(); }
    }
    $$('[data-tabs] button').forEach(b => b.addEventListener('click', () => {
      $$('[data-tabs] button').forEach(x => x.classList.toggle('on', x === b));
      // 휴대폰처럼 탭 줄이 옆으로 넘치면 누른 탭을 가운데로 끌어와 끝이 잘려 보이지 않게
      const t = b.parentNode; if (t.scrollWidth > t.clientWidth) t.scrollTo({ left: Math.max(0, t.scrollLeft + b.getBoundingClientRect().left - t.getBoundingClientRect().left - (t.clientWidth - b.offsetWidth) / 2), behavior: 'smooth' });
      const goTop = () => { const top = $('#cases').getBoundingClientRect().top + scrollY; if (scrollY > top + 200) lenis.scrollTo('#cases', { duration: 1, offset: 40 }); };
      if (b.dataset.f === 'visuals') { showVisuals(true, b.dataset.v); goTop(); return; }
      showVisuals(false);
      cur = b.dataset.f; limit = STEP;
      cards.forEach(c => c.hidden = true);
      apply(true);
      const top = $('#cases').getBoundingClientRect().top + scrollY;
      if (scrollY > top + 200) lenis.scrollTo('#cases', { duration: 1, offset: 40 });
    }));
    moreBtn.addEventListener('click', () => { limit += STEP; apply(true); });

    // ── 4-2. 제품 기획 이미지(visuals-data.js) — 업종 밑줄 탭, 견본 격자, 제품 연출컷(같은 제품 두 장면 밀어 비교), AI 광고영상 ──
    const VPATH = '/static/renewal/assets/visuals/';
    let vzBuilt = false, vzCat = 'beauty';
    const vzCard = ([, s, brand, scene]) => `<figure class="vz-card"><div class="vz-pic"><img src="${VPATH}${s}.webp" alt="${esc(brand)} ${esc(scene)} 제품 기획 이미지(인애드 자체 콘셉트)" loading="lazy" width="960" height="1283" /><span class="mono">CONCEPT</span></div><figcaption><b>${esc(brand)}</b><span>${esc(scene)}</span></figcaption></figure>`;
    function drawCat(animate) {
      const g = $('[data-vz-grid]');
      g.innerHTML = VZ.items.filter(it => it[0] === vzCat).map(vzCard).join('');
      $$('[data-vz-cats] button').forEach(x => x.classList.toggle('on', x.dataset.c === vzCat));
      if (animate) gsap.fromTo($$('.vz-card', g), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .04, ease: 'power3.out' });
      ScrollTrigger.refresh();
    }
    function buildVisuals() {
      if (vzBuilt || !VZ) return; vzBuilt = true;
      $('[data-vz-cats]').innerHTML = VZ.cats.map(([c, n]) => `<button type="button" data-c="${c}">${n}<sup>${VZ.items.filter(it => it[0] === c).length}</sup></button>`).join('');
      $$('[data-vz-cats] button').forEach(b => b.addEventListener('click', () => { vzCat = b.dataset.c; drawCat(true); }));
      drawCat(true);
      // 같은 제품 두 장면: 가운데 손잡이를 밀어 비교(2026-11-20 대표: '처음/다시 기획' 표기 없음)(짝이 둘이면 아래 버튼으로 바꿈)
      const P = VZ.pairs;
      $('[data-vz-pair]').innerHTML = `<div class="vz-sub"><span class="mono">PRODUCT STYLED SHOT</span><b>제품 연출컷</b></div>
        <div class="vz-cmp" data-cmp style="--x:50%"><img data-new alt="" /><div class="vz-old"><img data-old alt="" /></div><i class="vz-knob" aria-hidden="true"></i>
          <input type="range" min="0" max="100" value="50" aria-label="두 장면 밀어서 비교" data-range /></div>
        <div class="vz-pick">${P.map((p, i) => `<button type="button" data-p="${i}" class="${i ? '' : 'on'}">${esc(p[2])} · ${esc(p[3])}</button>`).join('')}</div>`;
      const cmp = $('[data-cmp]'), setPair = i => { $('[data-old]', cmp).src = VPATH + P[i][0] + '.webp'; $('[data-new]', cmp).src = VPATH + P[i][1] + '.webp'; $('[data-new]', cmp).alt = `${P[i][2]} ${P[i][3]} 제품 기획 이미지`; $('[data-old]', cmp).alt = `${P[i][2]} ${P[i][3]} 제품 기획 이미지(다른 장면)`; };
      setPair(0);
      $('[data-range]', cmp).addEventListener('input', e => cmp.style.setProperty('--x', e.target.value + '%'));
      $$('[data-p]').forEach(b => b.addEventListener('click', () => { $$('[data-p]').forEach(x => x.classList.toggle('on', x === b)); setPair(+b.dataset.p); }));
      // AI 광고영상: 업종 밑줄 탭 + 카드(누르면 큰 창 재생, films.js)
      const film = window.FILMS_UI(ctx);
      const drawFilms = cat => {
        const g = $('[data-fm-grid]');
        g.innerHTML = FM.items.filter(f => cat === 'all' || f.cat === cat).map(f => window.FILM_CARD(f.s)).join(''); g.scrollLeft = 0;
        $$('[data-fm-cats] button').forEach(x => { x.classList.toggle('on', x.dataset.c === cat); x.setAttribute('aria-pressed', x.dataset.c === cat); });
        film(g); upMove(); ScrollTrigger.refresh();
      };
      $('[data-vz-reel]').innerHTML = `<div class="vz-cats" data-fm-cats>${[['all', '전체'], ...FM.cats].map(([c, n]) => `<button type="button" data-c="${c}">${n}<sup>${c === 'all' ? FM.items.length : FM.items.filter(f => f.cat === c).length}</sup></button>`).join('')}</div><div class="fm-row" data-fm-grid></div><div class="fm-mv"><button type="button" data-fm-prev>이전 영상</button><button type="button" data-fm-next>다음 영상</button></div>`;
      // 한 줄 목록 넘기기(PC 버튼, 휴대폰은 손가락으로): 끝에 닿으면 버튼을 흐리게, 넘길 게 없으면 숨김
      const row = $('[data-fm-grid]'), prev = $('[data-fm-prev]'), next = $('[data-fm-next]');
      const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      const move = d => row.scrollBy({ left: d * row.clientWidth * .8, behavior: calm ? 'auto' : 'smooth' });
      const upMove = () => { const max = row.scrollWidth - row.clientWidth; prev.setAttribute('aria-disabled', row.scrollLeft < 4); next.setAttribute('aria-disabled', row.scrollLeft > max - 4); prev.parentNode.classList.toggle('none', max < 4); };
      prev.addEventListener('click', () => move(-1)); next.addEventListener('click', () => move(1));
      row.addEventListener('scroll', upMove, { passive: true }); new ResizeObserver(upMove).observe(row);   // 다른 견본 탭을 먼저 열면 이 줄이 숨은 채 만들어지므로, 보이게 될 때도 다시 잰다
      $$('[data-fm-cats] button').forEach(b => b.addEventListener('click', () => drawFilms(b.dataset.c)));
      drawFilms('all');
    }
    // 다른 페이지(견적 혜택의 '견본 보기', 제품 콘텐츠 제작 서비스)에서 #visuals·#visuals-pair·#visuals-3d 로 들어오면 그 탭을 열어 둠
    const vzHash = { '#visuals': 'img', '#visuals-pair': 'pair', '#visuals-3d': '3d' }[location.hash];
    if (VZ && vzHash) { const b = $(`[data-tabs] [data-v="${vzHash}"]`); $$('[data-tabs] button').forEach(x => x.classList.toggle('on', x === b)); showVisuals(true, vzHash); requestAnimationFrame(() => lenis.scrollTo('#cases', { immediate: true, offset: 40 })); }
    // 붙어 있는 탭이 머리 메뉴에 가리지 않게: 메뉴가 보이는 동안(올릴 때)은 메뉴 높이만큼 내려 붙음 — base.js 머리 메뉴 숨김 기준(160px·내릴 때)과 같게
    const tabsEl = $('[data-tabs]'), hdEl = $('[data-hd]');
    if (hdEl) lenis.on('scroll', ({ scroll, direction }) => { tabsEl.style.top = (scroll > 160 && direction === 1) ? '0px' : hdEl.offsetHeight + 'px'; });
    apply(false);
    ScrollTrigger.batch(cards.filter(c => !c.hidden), { start: 'top 92%', once: true, onEnter: b => gsap.from(b, { y: 50, opacity: 0, duration: .9, stagger: .06, ease: 'power3.out' }) });

    // ── 5. 함께한 브랜드 로고: 처음엔 몇 줄만(PC 8칸×4줄, 휴대폰 3칸×5줄), 버튼으로 모두 펼침. 칸은 스크롤에 맞춰 차례로 떠오름 ──
    const lgCells = $$('[data-logos] li'), lgBtn = $('[data-logos-more]');
    // 크기 맞춤 목록(works-logos.json)에 없는 로고(새로 추가된 로고 사례 등)는 여기서 여백을 잘라 면적을 맞춤.
    // scripts/works-logos-trim.py 와 같은 계산: (1,1) 픽셀을 바탕색으로 보고 차이 24 넘는 곳만 남김, 4% 여백, 너비 = sqrt(0.15×가로세로비)
    const fitLogo = img => {
      try {
        const W0 = img.naturalWidth, H0 = img.naturalHeight; if (!W0 || !H0) return;
        const k = Math.min(1, 600 / W0), w = Math.max(2, Math.round(W0 * k)), h = Math.max(2, Math.round(H0 * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
        const d = cx.getImageData(0, 0, w, h).data, o = (w + 1) * 4, clear = d[o + 3] < 24;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const on = clear ? d[i + 3] > 24 : d[i + 3] > 24 && Math.max(Math.abs(d[i] - d[o]), Math.abs(d[i + 1] - d[o + 1]), Math.abs(d[i + 2] - d[o + 2])) > 24;
          if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < 0) return;
        const pad = Math.max(2, Math.round(0.04 * Math.max(x1 - x0, y1 - y0)));
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad + 1); y1 = Math.min(h, y1 + pad + 1);
        const cw = x1 - x0, ch = y1 - y0, out = document.createElement('canvas'); out.width = cw; out.height = ch;
        out.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
        const r = cw / ch, wid = Math.min(Math.sqrt(0.15 * r), 0.78, 0.62 * (2 / 3) * r);
        img.src = out.toDataURL('image/png'); img.style.width = (wid * 100).toFixed(1) + '%'; img.classList.add('fit');
      } catch (e) { /* 다른 주소 그림(캔버스로 못 읽음) 등은 원래 크기로 둠 */ }
    };
    lgCells.forEach(li => {
      const im = $('img', li); if (!im || im.classList.contains('fit')) return;
      const go = () => { if (im.dataset.fitted) return; im.dataset.fitted = '1'; fitLogo(im); };
      if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
    });
    if (!lgCells.length) $('.wk-logos').hidden = true;
    else {
      const LG = mobile ? 15 : 32;
      lgCells.forEach((c, i) => c.hidden = i >= LG);
      if (lgCells.length > LG) lgBtn.textContent = `브랜드 ${lgCells.length}개 모두 보기`; else lgBtn.parentNode.style.display = 'none';
      $('.wk-logos-h .mono').textContent = `( 03 ) BRANDS · ${lgCells.length}`;
      ScrollTrigger.batch(lgCells.filter(c => !c.hidden), { start: 'top 92%', once: true, onEnter: b => gsap.from(b, { y: 24, opacity: 0, duration: .7, stagger: .035, ease: 'power3.out' }) });
      lgBtn.addEventListener('click', () => {
        const fresh = lgCells.filter(c => c.hidden); fresh.forEach(c => c.hidden = false);
        lgBtn.parentNode.style.display = 'none';
        gsap.fromTo(fresh, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .015, ease: 'power3.out' });
        ScrollTrigger.refresh();
      });
    }

    // 카드 반응: 마우스를 직접 움직일 때만(스크롤로 카드가 마우스 밑을 지날 때는 반응 없음)
    if (matchMedia('(hover:hover)').matches) {
      let act = null, at = 0;
      const set = c => { if (c === act) return; if (act) act.classList.remove('on'); act = c; at = lenis.scroll; if (c) c.classList.add('on'); };
      addEventListener('mousemove', e => set(e.target.closest && e.target.closest('.wk-card')));
      // 스크롤이 멈추며 남는 미세한 움직임은 무시하고, 실제로 30px 넘게 움직이면 끔
      lenis.on('scroll', ({ scroll }) => { if (act && Math.abs(scroll - at) > 30) set(null); });
    }
  });
});
