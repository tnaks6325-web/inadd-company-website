// AI 광고영상 카드 움직임(포트폴리오·제품 콘텐츠 제작 공용): 마우스를 올리면 소리 없이 미리 보기, 누르면 큰 창에서 재생.
// 영상 파일은 올리거나 눌렀을 때만 받는다(목록은 사진만).
window.FILMS_UI = ({ lenis }) => {
  const F = window.FILMS, path = f => f.src || '/static/renewal/assets/films/' + f.s;
  const find = s => F.items.find(x => x.s === s);
  let dlg, list = [], at = 0, opener, from, watch, back, resume = 0, away = 0;   // away = 연결이 묶인 시각. 그 뒤 1분은 처음부터 다른 서버 주소로
  // 홈페이지와의 연결(HTTP/3)이 끊긴 채 30초쯤 묶이는 일이 드물게 있다. 그동안은 같은 주소로 다시 불러도 묶이므로,
  // 데이터가 4초 넘게 전혀 안 오면 같은 파일이 있는 다른 서버 주소로 다시 요청(3번까지). 느려도 받는 중이면 그대로 둔다
  const alt = u => location.hostname === 'www.inadcompany.co.kr' ? u.replace('/static/renewal/assets/', 'https://inadd-company-website.pages.dev/film-range/') : u;
  function keep(v, u) {
    clearInterval(watch); resume = 0; let n = 0, other = Date.now() - away < 60000;
    const load = o => { other = o; v._got = Date.now(); v.src = (o ? alt(u) : u) + (n ? '?r=' + n : ''); };
    const again = o => { n++; resume = v.currentTime || resume; load(o); v.play().catch(() => {}); };
    load(other); v.play().catch(() => {});
    watch = setInterval(() => {
      if (v.paused || v.error || document.hidden) { v._got = Date.now(); return; }
      if (n > 2 || Date.now() - v._got < 4000 * (n + 1)) return;
      if (!other) away = Date.now(); again(!other);
    }, 500);
    back = () => { if (other) { away = 0; again(false); } else if (!n) again(true); };   // 한쪽 주소가 오류면 바로 다른 쪽으로
  }
  addEventListener('films:from', e => { from = e.detail; });   // 카드가 아닌 곳(첫 화면 단추)에서 열면 닫을 때 그 단추로 초점을 돌려줌
  function build() {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="fm-dlg" data-lenis-prevent aria-label="AI 광고영상">
      <div class="fm-in" tabindex="-1" autofocus><div class="fm-stage"><video controls playsinline loop controlslist="nodownload"></video></div>
      <div class="fm-bar"><p aria-live="polite"><b></b><span></span></p><div class="fm-nav"><button type="button" data-prev>이전</button><span class="mono" data-pos></span><button type="button" data-next>다음</button><button type="button" data-close>닫기</button></div>
      <small>인애드가 AI로 만든 자체 콘셉트 · 브랜드 의뢰 작업 아님</small></div></div></dialog>`);
    dlg = document.body.lastElementChild;
    const vd = dlg.querySelector('video');
    ['progress', 'loadedmetadata', 'timeupdate'].forEach(e => vd.addEventListener(e, () => { vd._got = Date.now(); }));
    vd.addEventListener('loadedmetadata', () => { if (resume) vd.currentTime = resume; });
    vd.addEventListener('error', () => { if (vd.error && dlg.open) back(); });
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
    dlg.addEventListener('close', () => { if (history.state && history.state.fm) history.back(); clearInterval(watch); const v = dlg.querySelector('video'); v.pause(); v.removeAttribute('src'); v.load(); lenis.start(); dispatchEvent(new Event('films:close')); if (opener) opener.focus({ preventScroll: true }); });
  }
  function show(i) {
    at = (i + list.length) % list.length;
    const f = find(list[at]), v = dlg.querySelector('video');
    dlg.classList.toggle('wide', !!f.wide);
    v.poster = path(f) + '.webp'; keep(v, path(f) + '.mp4');   // 음소거는 건드리지 않음 — 손님이 끈 소리가 다음 영상에서 다시 켜지지 않게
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
          if (!v) { v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.src = path(find(c.dataset.film)) + '.mp4'; c.querySelector('img').after(v); }
          v.play().then(() => c.classList.add('on')).catch(() => {});
        }, 180);
      });
      c.addEventListener('pointerleave', () => stop(c));
    });
  };
  function stop(c) { clearTimeout(c._t); c.classList.remove('on'); const v = c.querySelector('video'); if (v) v.pause(); }
};
