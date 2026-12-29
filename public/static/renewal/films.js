// AI 광고영상 카드 움직임(포트폴리오·제품 콘텐츠 제작 공용): 마우스를 올리면 소리 없이 미리 보기, 누르면 큰 창에서 재생.
// 영상 파일은 올리거나 눌렀을 때만 받는다(목록은 사진만).
window.FILMS_UI = ({ lenis }) => {
  const F = window.FILMS, path = f => f.src || '/static/renewal/assets/films/' + f.s;
  const find = s => F.items.find(x => x.s === s);
  let dlg, list = [], at = 0, opener;
  function build() {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="fm-dlg" data-lenis-prevent aria-label="AI 광고영상">
      <div class="fm-in" tabindex="-1" autofocus><div class="fm-stage"><video controls playsinline loop controlslist="nodownload"></video></div>
      <div class="fm-bar"><p><b></b><span></span></p><div class="fm-nav"><button type="button" data-prev>이전</button><span class="mono" data-pos></span><button type="button" data-next>다음</button><button type="button" data-close>닫기</button></div>
      <small>인애드가 AI로 만든 자체 콘셉트 · 브랜드 의뢰 작업 아님</small></div></div></dialog>`);
    dlg = document.body.lastElementChild;
    dlg.querySelector('[data-prev]').onclick = () => show(at - 1);
    dlg.querySelector('[data-next]').onclick = () => show(at + 1);
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.classList.contains('fm-in')) dlg.close(); });
    dlg.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    dlg.addEventListener('close', () => { const v = dlg.querySelector('video'); v.pause(); v.removeAttribute('src'); v.load(); lenis.start(); if (opener) opener.focus({ preventScroll: true }); });
  }
  function show(i) {
    at = (i + list.length) % list.length;
    const f = find(list[at]), v = dlg.querySelector('video');
    dlg.classList.toggle('wide', !!f.wide);
    v.poster = path(f) + '.webp'; v.src = path(f) + '.mp4'; v.muted = !f.sound;
    v.play().catch(() => {});
    dlg.querySelector('.fm-bar b').textContent = f.brand; dlg.querySelector('.fm-bar p span').textContent = f.scene + (f.sound ? '' : ' · 소리 없는 영상');
    dlg.querySelector('[data-pos]').textContent = `${at + 1} / ${list.length}`;
  }
  const hover = matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  return root => {
    root.querySelectorAll('[data-film]').forEach(c => {
      c.addEventListener('click', () => {
        if (!dlg) build();
        opener = c; stop(c); list = [...root.querySelectorAll('[data-film]')].map(x => x.dataset.film);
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
