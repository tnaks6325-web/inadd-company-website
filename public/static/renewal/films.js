// AI 광고영상 카드 움직임(포트폴리오·제품 콘텐츠 제작 공용): 마우스를 올리면 소리 없이 미리 보기, 누르면 큰 창에서 재생.
// 영상 파일은 올리거나 눌렀을 때만 받는다(목록은 사진만).
// 영상이 안 뜰 때 다시 부르기(FILMS_KEEP)는 모든 페이지가 쓰는 base.js 에 있다.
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
