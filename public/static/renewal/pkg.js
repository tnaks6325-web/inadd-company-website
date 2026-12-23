// 광고 패키지 페이지(/package) 화면 움직임. 글은 서버가 미리 채워 둔다(pkg-fill.js → package.gen.html).
SITE.boot(ctx => {
  const { $$ } = ctx;
  const t0 = ctx.now();
  ctx.lines('[data-hero-title]', ls => gsap.from(ls, { yPercent: 110, duration: 1.1, stagger: .09, ease: 'power4.out', delay: ctx.wait(t0, .35) }));
  gsap.from('[data-hero-fade]', { opacity: 0, y: 16, duration: .8, stagger: .1, ease: 'power3.out', delay: .8 });
  $$('.pk-sec').forEach(sec => gsap.from(sec.querySelectorAll('.ptab .r:not(.h), .terms > div'), { opacity: 0, y: 14, duration: .6, stagger: .04, ease: 'power3.out', scrollTrigger: { trigger: sec.querySelector('.price'), start: 'top 85%' } }));
});
