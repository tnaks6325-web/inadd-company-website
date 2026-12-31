// 광고 패키지 페이지(/package) 화면 움직임. 글은 서버가 미리 채워 둔다(pkg-fill.js → package.gen.html).
SITE.boot(ctx => {
  const { $$ } = ctx;
  const t0 = ctx.now();
  ctx.lines('[data-hero-title]', ls => gsap.from(ls, { yPercent: 110, duration: 1.1, stagger: .09, ease: 'power4.out', delay: ctx.wait(t0, .35) }));
  gsap.from('[data-hero-fade]', { opacity: 0, y: 16, duration: .8, stagger: .1, ease: 'power3.out', delay: .8 });
  $$('.pk-sec').forEach(sec => gsap.from(sec.querySelectorAll('.ptab .r:not(.h), .pk-plan > div:not(.h), .terms > div'), { opacity: 0, y: 14, duration: .6, stagger: .04, ease: 'power3.out', scrollTrigger: { trigger: sec.querySelector('.price'), start: 'top 85%' } }));
  // 단품·세트 표나 패키지 문의 버튼이 화면에 있는 동안은 떠 있는 '문의하기'를 숨김(금액·버튼을 덮지 않게 — pkg.css .pk-off)
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
      const f = document.querySelector('.fcta'); if (f) f.classList.toggle('pk-off', seen.size > 0);
    });
    $$('.pk-plan, .pk-btn').forEach(el => io.observe(el));
  }
});
