// AI 광고영상 카드 움직임(포트폴리오·제품 콘텐츠 제작 공용): 마우스를 올리면 소리 없이 미리 보기, 누르면 큰 창에서 재생.
// 영상 파일은 올리거나 눌렀을 때만 받는다(목록은 사진만).

// 영상이 안 뜰 때 다시 부르기(재생 창·미리보기 공용).
// 홈페이지와의 연결(HTTP/3)이 끊긴 채 30초쯤 묶이는 일이 드물게 있다. 그동안은 같은 주소로 다시 불러도 묶이므로,
// 데이터가 limit 넘게 전혀 안 오면 같은 파일이 있는 다른 서버 주소로 다시 요청(3번까지). 느려도 받는 중이면 그대로 둔다
window.FILMS_KEEP = (() => {
  let away = 0;   // 연결이 묶인 시각. 그 뒤 1분은 처음부터 다른 서버 주소로
  const alt = u => location.hostname === 'www.inadcompany.co.kr' ? u.replace('/static/renewal/assets/', 'https://inadd-company-website.pages.dev/film-range/') : u;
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
    if (now - k.got < k.limit * (k.n + 1)) return;
    if (!k.left && k.n > 2) return;
    if (!k.other) away = now;
    if (k.left) drop(v); else again(v, !k.other);   // 떠난 뒤 묶인 것을 알면 요청을 버림 → 다음에 올릴 때 바로 다른 주소로
  }
  const watch = v => { stop(v); v._k.held = false; v._k.seen = Date.now(); v._k.timer = setInterval(() => tick(v), 500); };
  // 처음부터 부르기
  function start(v, u, limit = 4000) { Object.assign(state(v), { u, limit, n: 0, resume: 0, left: false }); load(v, Date.now() - away < 60000); go(v); watch(v); }
  // 미리보기: 받아 둔 것이 있으면 이어서, 없으면 처음부터
  function play(v, u, limit) {
    const k = state(v);
    if (!v.getAttribute('src') || v.error || (k.n > 2 && v.readyState < 3)) return start(v, u, limit);
    Object.assign(k, { u, limit, left: false, got: Date.now(), resume: v.currentTime }); if (v.readyState > 2) k.n = 0; go(v); watch(v);
  }
  const leave = v => { if (v._k) v._k.left = true; v.pause(); };
  return { start, stop, play, leave };
})();

window.FILMS_UI = ({ lenis }) => {
  const F = window.FILMS, path = f => f.src || '/static/renewal/assets/films/' + f.s;
  const find = s => F.items.find(x => x.s === s);
  const K = window.FILMS_KEEP; let dlg, list = [], at = 0, opener, from;
  addEventListener('films:from', e => { from = e.detail; });   // 카드가 아닌 곳(첫 화면 단추)에서 열면 닫을 때 그 단추로 초점을 돌려줌
  function build() {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="fm-dlg" data-lenis-prevent aria-label="AI 광고영상">
      <div class="fm-in" tabindex="-1" autofocus><div class="fm-stage"><video controls playsinline loop controlslist="nodownload"></video></div>
      <div class="fm-bar"><p aria-live="polite"><b></b><span></span></p><div class="fm-nav"><button type="button" data-prev>이전</button><span class="mono" data-pos></span><button type="button" data-next>다음</button><button type="button" data-close>닫기</button></div>
      <small>인애드가 AI로 만든 자체 콘셉트 · 브랜드 의뢰 작업 아님</small></div></div></dialog>`);
    dlg = document.body.lastElementChild;
    dlg.querySelector('[data-prev]').onclick = () => show(at - 1);
    dlg.querySelector('[data-next]').onclick = () => show(at + 1);
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    // 바탕을 누르면 닫힘. 재생 막대를 끌다가 바탕에서 손을 뗀 경우는 제외(누르기 시작한 곳도 바탕일 때만)
    const bare = t => t === dlg || t.classList.contains('fm-in'); let down = false;
    dlg.addEventListener('pointerdown', e => { down = bare(e.target); });
    dlg.addEventListener('click', e => { if (down && bare(e.target)) dlg.close(); });
    dlg.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    // 휴대폰 뒤로 키·아이폰 가장자리 밀기 = 창만 닫기(문의 창 base.js quick 과 같은 방식: 열 때 기록 한 칸, 닫을 때 되돌림)
    addEventListener('popstate', () => { if (dlg.open && !(history.state && history.state.fm)) dlg.close(); });
    dlg.addEventListener('close', () => { if (history.state && history.state.fm) history.back(); const v = dlg.querySelector('video'); K.stop(v); v.pause(); v.removeAttribute('src'); v.load(); lenis.start(); dispatchEvent(new Event('films:close')); if (opener) opener.focus({ preventScroll: true }); });
  }
  function show(i) {
    at = (i + list.length) % list.length;
    const f = find(list[at]), v = dlg.querySelector('video');
    dlg.classList.toggle('wide', !!f.wide);
    v.poster = path(f) + '.webp'; K.start(v, path(f) + '.mp4');   // 음소거는 건드리지 않음 — 손님이 끈 소리가 다음 영상에서 다시 켜지지 않게
    dlg.querySelector('.fm-bar b').textContent = f.brand; dlg.querySelector('.fm-bar p span').textContent = f.scene + (f.sound ? '' : ' · 소리 없는 영상');
    dlg.querySelector('[data-pos]').textContent = `${at + 1} / ${list.length}`;
  }
  // 창을 연 채 새로고침한 경우 남은 표시만 지움
  if (history.state && history.state.fm) { try { const st = Object.assign({}, history.state); delete st.fm; history.replaceState(st, ''); } catch (x) {} }
  const hover = matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  return root => {
    root.querySelectorAll('[data-film]').forEach(c => {
      c.addEventListener('click', () => {
        if (!dlg) build();
        opener = from || c; from = null; stop(c); dispatchEvent(new Event('films:open')); list = [...root.querySelectorAll('[data-film]')].map(x => x.dataset.film);
        if (!(history.state && history.state.fm)) { try { history.pushState(Object.assign({}, history.state, { fm: 1 }), ''); } catch (x) {} }
        lenis.stop(); dlg.showModal(); show(list.indexOf(c.dataset.film));
      });
      if (!hover) return;
      c.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse') return;
        c._t = setTimeout(() => {
          let v = c.querySelector('video');
          if (!v) { v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; c.querySelector('img').after(v);
            v.addEventListener('playing', () => { if (c._over) c.classList.add('on'); }); v.addEventListener('emptied', () => c.classList.remove('on')); }   // 다시 부르는 동안은 사진
          c._over = true; K.play(v, path(find(c.dataset.film)) + '.mp4', 2500);
        }, 180);
      });
      c.addEventListener('pointerleave', () => stop(c));
    });
  };
  function stop(c) { clearTimeout(c._t); c._over = false; c.classList.remove('on'); const v = c.querySelector('video'); if (v) K.leave(v); }
};
