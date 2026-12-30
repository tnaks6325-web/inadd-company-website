// 개편 서비스 페이지(2026-11-07 운영 이식) — 화면 움직임. 글은 서버가 미리 채워 두므로(svc-fill.js → svc-*.gen.html) 여기서는 그리지 않는다.
// 시안 lab/svc.html 의 움직임 부분 그대로 + 견적 조합기(구독)·첫 화면 장면 크기 맞춤·성과 사례 넘기기.
SITE.boot(ctx => {
  const { $, $$, lenis } = ctx;
  const k = ($('[data-svc]') || {}).dataset ? $('[data-svc]').dataset.svc : '';

  if (k === 'subscription' && window.ESTR) ESTR.mount(ctx, { id: 'sub', source: 'subscription' });

  // 첫 화면 장면: 운영 서비스 페이지의 장면(가로 680 × 세로 620 기준)을 상자 크기에 맞춰 줄인다
  const box = $('[data-hero-media]');
  const root = box && box.querySelector('.vp, .ip, .ss, .rc, .oys, .pon');
  if (root) {
    const BASE = { vp: [806, .68], ip: [691, .5] };
    const key = Object.keys(BASE).find(c => root.classList.contains(c));
    const fit = () => {
      const w = box.clientWidth, h = box.clientHeight, b = key && BASE[key];
      root.style.setProperty('--s', b ? (w / b[0] * b[1]).toFixed(3) : Math.min(w / 680, h / 620).toFixed(3));
    };
    fit(); addEventListener('resize', fit);
  }

  // 첫 화면: 제목 줄이 올라오고, 장면이 아래에서 열림, 스크롤하면 장면이 천천히 올라감
  // 제목 줄은 글꼴이 오면 다시 나뉘므로 타임라인 밖에서 같은 시각(.35초 뒤)에 따로 움직임(base.js lines)
  const t0 = ctx.now();
  // 휴대폰 전용 줄 나눔(svc-data titleMo, '|' = 줄바꿈) — PC 줄 나눔대로면 휴대폰에서 한 단어 줄이 생기는 제목만(2026-11-23 올리브영). 쪼개기(SplitText) 전에 바꿔야 함
  const ht = document.querySelector('[data-hero-title][data-title-mo]');
  if (ht && ctx.mobile) ht.innerHTML = ht.dataset.titleMo.split('|').join('<br />');
  ctx.lines('[data-hero-title]', ls => gsap.from(ls, { yPercent: 110, duration: 1.1, stagger: .09, ease: 'power4.out', delay: ctx.wait(t0, .35) }));
  gsap.timeline({ delay: .35 })
    .to('[data-hero-media]', { clipPath: 'inset(0% 0 0 0)', duration: 1.3, ease: 'power4.inOut' }, 0)
    .from('[data-hero-fade]', { opacity: 0, y: 16, duration: .8, stagger: .08, ease: 'power3.out' }, .5);
  const heroImg = $('[data-hero-media] > img');   // 사진 한 장짜리 첫 화면(구독)
  if (heroImg) gsap.from(heroImg, { scale: 1.15, duration: 1.6, delay: .35, ease: 'power3.out' });
  // 첫 화면 영상(제품 콘텐츠 제작): 대표 6편의 6초 토막을 차례로 재생하고 옆으로 넘김. 영상은 지금 것과 다음 것만 받는다.
  // 재생이 막힌 기기(아이폰 저전력 모드 등)·움직임 줄이기 설정에서는 사진으로 두고, 넘기는 건 재생이 막힌 기기만
  const reel = $('[data-hero-films]');
  if (reel) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let busy = false, seen = true, held = false, player = false, timer;
    const idle = () => calm || held || player || !seen;
    const vid = c => c.querySelector('video');
    const load = c => { const v = vid(c); if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'auto'; } return v; };
    const wait = ms => { clearTimeout(timer); timer = setTimeout(next, ms); };
    const play = () => {
      if (busy || idle()) return;
      const c = reel.firstElementChild, v = load(c);
      wait(8000);   // 통신이 느려 8초 안에 시작하지 못하면 다음 편으로(시작하면 바로 풀림)
      v.play().then(() => { clearTimeout(timer); c.classList.add('play'); load(reel.children[1]); }).catch(() => skip(c));
    };
    // 재생이 막혔거나 영상을 못 받은 편은 사진으로 5초 보여 주고 다음 편으로. 못 받은 영상은 다음 바퀴에 다시 받음
    function skip(c) {
      const v = vid(c); if (v.error) { c.classList.remove('play'); v.removeAttribute('src'); v.load(); }
      else if (!v.paused) return;
      if (c !== reel.firstElementChild || idle()) return;
      wait(5000);
    }
    const stop = () => { clearTimeout(timer); vid(reel.firstElementChild).pause(); };
    function next() {
      if (busy || idle()) return; busy = true; clearTimeout(timer);
      const c = reel.firstElementChild, n = reel.children[1];
      n.classList.add('on'); c.classList.remove('on');
      $('[data-hero-name]').textContent = n.dataset.name;
      gsap.to(reel, { x: -(n.offsetLeft - c.offsetLeft), duration: .9, ease: 'power3.inOut', onComplete: () => {
        reel.append(c); gsap.set(reel, { x: 0 }); c.classList.remove('play'); vid(c).pause(); vid(c).currentTime = 0; busy = false; play();
      } });
    }
    $$('video', reel).forEach(v => { v.addEventListener('ended', next); v.addEventListener('error', () => { if (v.getAttribute('src')) skip(v.parentElement); });
      // 재생 도중 끊긴 경우도 8초까지만 기다림
      const cur = () => v.parentElement === reel.firstElementChild && !busy && !idle();
      v.addEventListener('waiting', () => { if (cur()) wait(8000); }); v.addEventListener('playing', () => { if (cur()) clearTimeout(timer); }); });
    $('[data-hero-open]').addEventListener('click', () => { const s = $('.on', reel).dataset.s; window.dispatchEvent(new CustomEvent('films:from', { detail: $('[data-hero-open]') })); $(`[data-films] [data-film="${s}"]`).click(); });
    const hold = $('[data-hero-hold]'); hold.hidden = calm;
    hold.addEventListener('click', () => { held = !held; hold.textContent = held ? '이어서 재생' : '멈춤'; held ? stop() : play(); });
    addEventListener('films:open', () => { player = true; stop(); }); addEventListener('films:close', () => { player = false; play(); });
    // 사파리는 가려진(clip-path) 채로 시작한 영상을 자동 재생하지 않아, 열린 뒤 한 번 더 재생
    play(); setTimeout(play, 1700);
    ScrollTrigger.create({ trigger: '.sv-hero', start: 'top bottom', end: 'bottom top', onToggle: st => { seen = st.isActive; if (seen) play(); else stop(); } });
  }
  if (heroImg) gsap.to(heroImg, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.sv-hero', start: 'top top', end: 'bottom top', scrub: true } });

  // 고민 줄: 마우스를 직접 움직였을 때만 차오름(스크롤로 지나갈 때는 반응 없음)
  const prows = $$('.prow');
  if (prows.length) {
    gsap.from(prows, { yPercent: 30, opacity: 0, duration: .7, stagger: .06, ease: 'power3.out', scrollTrigger: { trigger: '[data-hrows]', start: 'top 85%' } });
    if (matchMedia('(hover:hover)').matches) {
      let act = null;
      const set = r => { if (r === act) return; if (act) act.classList.remove('on'); act = r; if (r) r.classList.add('on'); };
      addEventListener('mousemove', e => set(e.target.closest ? e.target.closest('.prow') : null));
      lenis.on('scroll', () => set(null));
    }
  }

  // AI 광고영상 대표 6편(제품 콘텐츠 제작)
  const picks = $('[data-films]'); if (picks) window.FILMS_UI(ctx)(picks);

  // 특징 사진: 아래에서 열리고 살짝 시차
  $$('[data-ph]').forEach(ph => {
    gsap.to(ph, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'power4.inOut', scrollTrigger: { trigger: ph, start: 'top 85%' } });
    gsap.fromTo(ph.querySelectorAll('img, video'), { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: ph, scrub: true } });
  });
  // 특징 사진에 영상이 붙어 있으면(바이럴 라인업): 마우스를 0.3초 올려 두면 첫 장면부터 한 번 재생하고 마지막 장면에서 멈춘다.
  // 마우스를 떼면 사진으로 돌아간다. 터치 기기·움직임 줄이기 설정에서는 사진만. 영상 파일은 컴퓨터에서 카드가 가까워질 때 받는다.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $$('[data-ph] video[data-src]').forEach(v => {
      const ph = v.parentElement, K = window.FILMS_KEEP; let wait, over = false;   // K = 안 뜰 때 다시 부르기(films.js, 제품 콘텐츠 제작에만 있음)
      if (K) { v.addEventListener('playing', () => { if (over) ph.classList.add('play'); }); v.addEventListener('emptied', () => ph.classList.remove('play')); }
      const load = () => { if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'auto'; } };
      ScrollTrigger.create({ trigger: ph, start: 'top 150%', once: true, onEnter: load });
      ph.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse') return;
        if (!K) load(); clearTimeout(wait);
        wait = setTimeout(() => { v.currentTime = 0; if (K) { over = true; if (!v.paused && v.readyState > 2) ph.classList.add('play'); K.play(v, v.dataset.src, 2500); return; } v.play().then(() => ph.classList.add('play')).catch(() => {}); }, 300);
      });
      ph.addEventListener('pointerleave', () => {
        clearTimeout(wait); over = false; ph.classList.remove('play');
        wait = setTimeout(() => { if (K) K.leave(v); else v.pause(); }, 450);
      });
    });
  }
  $$('.pt').forEach(p => gsap.from(p.querySelectorAll('.mono, h3, p'), { opacity: 0, y: 18, duration: .7, stagger: .06, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 85%' } }));

  // 숫자: 처음에는 실제 값을 그대로 둔다(움직임이 안 돌아도 빈칸이 되지 않게). 화면에 들어오는 순간 0부터 다시 올라감
  $$('.nums [data-num]').forEach(el => {
    const raw = el.dataset.num, n = Number(raw);
    if (!isFinite(n)) return;
    const dec = (raw.split('.')[1] || '').length, o = { v: 0 };
    const fmt = v => (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US'));
    el.textContent = fmt(n);
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => { o.v = 0; gsap.to(o, { v: n, duration: 1.6, ease: 'power3.out', onUpdate: () => el.textContent = fmt(o.v), onComplete: () => el.textContent = fmt(n) }); } });
  });

  // 성과 사례: 매체 탭 + 한 장씩 넘기기(휴대폰은 밀어서). 포트폴리오의 광고 성과 카드에서 #ref-<id> 로 들어오면 그 사례를 펼친다
  const cs = $('[data-cases]');
  if (cs) {
    const slides = $$('[data-case]', cs), tabs = $$('[data-case-tab]', cs), cnt = $('[data-case-n]', cs);
    let g = 'all', cur = 0;
    const vis = () => slides.filter(s => g === 'all' || s.dataset.group === g);
    const show = i => {
      const v = vis(); cur = (i + v.length) % v.length;
      slides.forEach(s => s.classList.toggle('on', s === v[cur]));
      if (cnt) cnt.textContent = `${String(cur + 1).padStart(2, '0')} / ${String(v.length).padStart(2, '0')}`;
      ScrollTrigger.refresh();
    };
    tabs.forEach(t => t.addEventListener('click', () => { tabs.forEach(x => x.classList.toggle('on', x === t)); g = t.dataset.caseTab; show(0); }));
    $('[data-case-prev]', cs).addEventListener('click', () => show(cur - 1));
    $('[data-case-next]', cs).addEventListener('click', () => show(cur + 1));
    let x0 = null;
    cs.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    cs.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    const fromHash = () => {
      const i = slides.findIndex(s => '#' + s.id === location.hash);
      if (i < 0) return;
      tabs.forEach(x => x.classList.toggle('on', x.dataset.caseTab === 'all')); g = 'all'; show(i);
      setTimeout(() => lenis.scrollTo('#reference', { immediate: true, offset: -40 }), 350);
    };
    addEventListener('hashchange', fromHash); fromHash();
    show(Math.max(0, slides.findIndex(s => s.classList.contains('on'))));
  }

  // 진행 순서: 세로선이 스크롤에 맞춰 차오르고, 지나간 단계 번호가 채워짐
  if ($('[data-steps]')) {
    gsap.to('[data-rail]', { height: '100%', ease: 'none', scrollTrigger: { trigger: '[data-steps]', start: 'top 60%', end: 'bottom 60%', scrub: true } });
    $$('.st').forEach(st => ScrollTrigger.create({ trigger: st, start: 'top 60%', onEnter: () => st.classList.add('done'), onLeaveBack: () => st.classList.remove('done') }));
  }

  // 진행 조건 줄 등장
  if ($('.ptab')) gsap.from('.ptab .r:not(.h), #terms .terms > div', { opacity: 0, y: 14, duration: .6, stagger: .04, ease: 'power3.out', scrollTrigger: { trigger: '#terms .price', start: 'top 80%' } });

  // 질문: 눌러서 펼침(하나 펼치면 나머지는 접힘)
  $$('.fq button').forEach(b => b.addEventListener('click', () => {
    const fq = b.parentElement, open = !fq.classList.contains('open');
    $$('.fq.open').forEach(o => { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); });
    if (open) { fq.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    setTimeout(() => ScrollTrigger.refresh(), 550);
  }));

  // 다른 서비스 띠 등장
  gsap.from('.others a', { opacity: 0, y: 20, duration: .6, stagger: .05, ease: 'power3.out', scrollTrigger: { trigger: '.others', start: 'top 88%' } });
});
