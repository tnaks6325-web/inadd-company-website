// 개편 서비스 페이지(2026-11-07 운영 이식) — 시안 lab/svc.html 이 화면에서 그리던 부분을 함수로 뺀 것.
// 서버 미리 채우기(scripts/renewal-home-prerender.mjs)가 서비스 8개 HTML(src/routes/renewal/svc-*.gen.html)을 이 함수로 만든다. 화면에서는 다시 그리지 않고 svc.js 가 움직임만 붙인다.
// 비워 두는 자리: <!--svc-hero-->(첫 화면 장면)·<!--svc-cases-->(성과 사례)는 서버(src/routes/renewal/svc.tsx)가 운영 부품을 끼우고,
// data-svc-kpi(맨 위 숫자)·data-svc-faq(자주 묻는 질문)는 관리자 화면 값으로 서버(src/main.tsx)가 바꿔 넣는다. 여기 글은 관리자 값이 없을 때의 기본값.
(() => {
  const HERO_IMG = { subscription: '/static/renewal/assets/svc-8-v.webp' }   // 2026-12-23 대표: 채용 글처럼 보여 신입 마케터 사진 → 월간 계획 회의 장면
  const HERO_ALT = { subscription: '마케팅팀 구독 — 월간 마케팅 계획을 화면에 띄우고 회의하는 팀' }
  // 사진 설명(alt)은 화면에 안 보이고 검색엔진·화면읽기 프로그램만 읽는다. 사진이 깨지면 설명 글이 사진 자리에 드러나므로 사진째 숨긴다
  const IMG_FAIL = ` onerror="this.style.visibility='hidden'"`
  // 첫 화면 영상(제품 콘텐츠 제작): 대표 6편의 6초 토막이 차례로 넘어감. 세로 영상을 자르지 않고 다음 편이 옆에 살짝 보임(움직임은 svc.js)
  const HERO_FILMS = { product: 1 }
  const heroFilms = () => `<div class="sv-films" data-hero-films>${window.FILMS.hero.map((s, i) => { const f = window.FILMS.items.find(x => x.s === s), p = '/static/renewal/assets/films/hero/' + s; return `<div class="sv-film${i ? '' : ' on'}" data-s="${s}" data-name="${f.brand} · ${f.scene}"><img src="${p}.webp" alt=""${i > 2 ? ' loading="lazy"' : ''} width="608" height="1080" /><video data-src="${p}.mp4" muted playsinline preload="none" aria-hidden="true"></video></div>` }).join('')}</div>`
  const CASES = { performance: 1, subscription: 1 }
  const TERMS_LIVE = k => k !== 'performance' && k !== 'product'   // 진행 조건은 운영 원본(src/routes/svc-terms.tsx SVC_TERMS)을 서버가 끼운다. 퍼포먼스 운영 조건만 여기 글(운영 페이지와 같음)   // 매체별 광고 성과 사례(운영 svc-performance-ref.tsx)를 넣는 서비스
  const esc = s => String(s).replace(/"/g, '&quot;')

  // 질문 한 줄 — 서버(src/main.tsx svcFaqItem)가 관리자 값으로 바꿔 넣을 때도 같은 모양(바꾸면 둘 다)
  window.SVC_FAQ_ITEM = (f, i) => `<div class="fq"><button type="button" aria-expanded="false"><span class="mono">Q${String(i + 1).padStart(2, '0')}</span><b>${f.q}</b><span class="pl"></span></button><div class="a"><div><p>${f.a}</p></div></div></div>`

  window.SVC_FILL = function (k) {
    const D = window.INAD, SVC = window.SITE.SVC, ARROW = window.SITE.ARROW
    const S = SVC[k], P = (window.SVC_PAGES || {})[k]
    if (!S || !P) throw new Error('서비스 내용 없음: ' + k)
    const no = i => String(i + 1).padStart(2, '0')
    const html = []
    let secNo = 0, lastBg = 'ink'
    const label = en => `( ${String(++secNo).padStart(2, '0')} ) ${en}`
    const sec = (bg, inner, attrs = '') => { lastBg = bg; html.push(`\n  <section class="sec wrap"${attrs} data-bg="${bg}">${inner}\n  </section>`) }

    // ── 1. 첫 화면 ──
    const H = P.hero || {}, img = HERO_IMG[k], films = HERO_FILMS[k]
    html.push(`
  <section class="sv-hero wrap has-real" data-bg="ink">
    <div class="l">
      <div>
        <div class="crumb mono">${k === 'subscription' ? `<a href="/package">PACKAGE</a><span>/</span><span>${S.en}</span>` : `<a href="/#services">SERVICES</a><span>/</span><span>${no(S.i)} ${S.en}</span>`}</div>
        <div style="margin-top:calc(9 * var(--vh))">
          <span class="sv-kicker">${H.kicker || S.name}</span>
          <h1 class="sv-title" data-hero-title${H.titleMo ? ` data-title-mo="${H.titleMo}"` : ''}>${H.title || S.name}</h1>
          <p class="sv-sub" data-hero-fade>${H.sub || S.line}</p>
          <div class="sv-act" data-hero-fade>
            <a class="btn" href="/contact">문의하기 ${ARROW}</a>
            ${k === 'subscription' ? '<a class="lk" href="#estimate">견적 직접 맞춰 보기</a>' : ''}
            ${P.price || TERMS_LIVE(k) ? `<a class="lk" href="#terms">${(P.price && P.price.title) || '진행 조건'} 보기</a>` : ''}
            ${CASES[k] ? '<a class="lk" href="#reference">성과 사례 보기</a>' : ''}${P.cases ? '<a class="lk" href="#cases">집행 사례 보기</a>' : ''}
          </div>
        </div>
      </div>
      ${H.kpi && H.kpi.length ? `<div class="kpis" data-hero-fade data-svc-kpi="${k}"><!--kpi-->${H.kpi.map(x => `<div><b>${x.num}</b><span>${x.label}</span></div>`).join('')}<!--/kpi--></div>` : ''}
    </div>
    <div class="sv-media${films ? ' is-films' : ' is-real'}" data-hero-media>
      ${films ? `${heroFilms()}<div class="sv-now"><span class="sv-concept">CONCEPT · 인애드 자체 제작 견본</span><b data-hero-name>${(f => f.brand + ' · ' + f.scene)(window.FILMS.items.find(x => x.s === window.FILMS.hero[0]))}</b><button type="button" data-hero-open>소리와 함께 보기</button><button type="button" data-hero-hold>멈춤</button></div>` : img ? `<img src="${img}" alt="${esc(HERO_ALT[k] || '')}"${IMG_FAIL} />` : '<!--svc-hero-->'}
      ${films ? '' : `<span class="mono tag">${k === 'subscription' ? S.en : `${no(S.i)} — ${S.en}`}</span>`}
    </div>
  </section>`)

    // ── 1-1. 집행 사례(인플루언서) — 사례 카드는 서버(svc-influencer-cases.tsx)가 끼운다 ──
    if (P.cases) sec('ink', `
    <div class="sec-h"><span class="mono">${label('CASES')}</span><div><h2 data-reveal>${P.cases.title}</h2>${P.cases.lead ? `<p>${P.cases.lead}</p>` : ''}</div></div>
    <!--svc-infl-cases-->`, ' id="cases"')

    // ── 2. 고민 ──
    if (P.pains && P.pains.items && P.pains.items.length) sec('paper', `
    <div class="sec-h"><span class="mono">${label('WHEN')}</span><div><h2 data-reveal>${P.pains.title}</h2></div></div>
    <div class="prows" data-hrows>${P.pains.items.map((x, i) => `<div class="prow"><span class="mono">${no(i)}</span><div><b class="t">${x.t}</b>${x.d ? `<span class="d">${x.d}</span>` : ''}</div></div>`).join('')}</div>`, P.pains.left ? ' data-left' : '')

    // ── 3. 특징 ──
    if (P.points && P.points.items && P.points.items.length) {
      const its = P.points.items, withImg = its.some(x => x.img)
      // n3: 사진 칸도 3열로, tall: 세로(3:4) 사진 칸, tag: 사진 위 작은 표시(예: CONCEPT), href: 칸 아래 '견본 보기' 같은 링크
      const cols = (P.points.n3 || (!withImg && its.length % 3 === 0) ? ' n3' : '') + (P.points.tall ? ' tall' : '')
      sec('ink', `
    <div class="sec-h"><span class="mono">${label('POINT')}</span><div>${P.points.title ? `<h2 data-reveal>${P.points.title}</h2>` : ''}${P.points.lead ? `<p>${P.points.lead}</p>` : ''}</div></div>
    <div class="pts${cols}">${its.map((x, i) => `<div class="pt">${x.img ? `<div class="ph" data-ph><img src="${x.img}" alt="${esc(x.alt || '')}"${x.alt ? IMG_FAIL : ''} loading="lazy" />${x.vid ? `<video data-src="${x.vid}" muted playsinline preload="none" aria-hidden="true"></video>` : ''}${x.tag ? `<span class="mono pt-tag">${x.tag}</span>` : ''}</div>` : ''}<span class="mono">${no(i)}</span><h3>${x.t}</h3><p>${x.d}</p>${x.href ? `<a class="lk pt-lk" href="${x.href}">${x.link || '견본 보기'}</a>` : ''}</div>`).join('')}</div>`)
    }

    // ── 3-a. AI 광고영상 대표 6편(제품 콘텐츠 제작) — 카드는 films-data.js, 재생은 films.js ──
    if (P.films) sec('paper', `
    <div class="sec-h"><span class="mono">${label('FILMS')}</span><div><h2 data-reveal>${P.films.title}</h2><p>${P.films.lead}</p></div></div>
    <div data-films>${window.FILMS.picks.map(g => `<div class="fm-set"><div><h3>${g.t}</h3><p>${g.d}</p></div><div class="fm-row">${g.s.map(window.FILM_CARD).join('')}</div></div>`).join('')}</div>
    <a class="fm-all fm-in-col" href="/works#visuals-3d">AI 광고영상 ${window.FILMS.items.length}편 전체 보기</a>`, ' id="films"')

    // ── 3-0. 진행 방식 비교(인플루언서 섭외형·모집형) ──
    if (P.methods) {
      const M = P.methods
      sec(lastBg === 'ink' ? 'paper' : 'ink', `
    <div class="sec-h"><span class="mono">${label('METHOD')}</span><div><h2 data-reveal>${M.title}</h2>${M.lead ? `<p>${M.lead}</p>` : ''}</div></div>
    <table class="mtd"><thead><tr><td></td>${M.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${M.rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`, ' id="methods"')
    }

    // ── 3-1. 더 보기 묶음(운영 페이지의 세부 목록을 줄여 옮긴 것 — 인플루언서 섭외·콘텐츠 유형 등) ──
    if (P.more && P.more.items && P.more.items.length) sec(lastBg === 'ink' ? 'paper' : 'ink', `
    <div class="sec-h"><span class="mono">${label(P.more.en || 'DETAIL')}</span><div><h2 data-reveal>${P.more.title}</h2>${P.more.lead ? `<p>${P.more.lead}</p>` : ''}</div></div>
    <dl class="terms sv-more">${P.more.items.map(t => `<div><dt>${t.label}</dt><dd>${t.text}</dd></div>`).join('')}</dl>`)

    // ── 3-2. 제안서(구독만 — 예전 상세페이지를 '제안서 열어보기'로, 2026-11-07 대표 결정) ──
    if (P.proposal) sec(lastBg === 'ink' ? 'paper' : 'ink', `
    <div class="sec-h"><span class="mono">${label('PROPOSAL')}</span><div><h2 data-reveal>${P.proposal.title}</h2>${P.proposal.lead ? `<p>${P.proposal.lead}</p>` : ''}</div></div>
    <div class="sv-prop"><a class="btn" href="${P.proposal.href}" target="_blank" rel="noopener">제안서 열어보기 ${ARROW}</a>${P.proposal.note ? `<span class="mono">${P.proposal.note}</span>` : ''}</div>`)

    // ── 4. 숫자 ──
    if (P.numbers && P.numbers.length) sec('paper', `
    <div class="sec-h"><span class="mono">${label('NUMBERS')}</span><div><h2 data-reveal>숫자로 보는<br />${S.name}</h2></div></div>
    <div class="nums${P.numbers.length === 3 ? ' n3' : ''}">${P.numbers.map(x => `<div><b><span data-num="${x.n}">${x.n}</span><i>${x.unit || ''}</i></b><span class="lb">${x.label}</span></div>`).join('')}</div>`)

    // ── 4-1. 성과 사례(퍼포먼스·구독) — 사례 목록은 서버가 운영 데이터(REF_CASES)로 끼운다 ──
    if (CASES[k]) sec(lastBg === 'ink' ? 'paper' : 'ink', `
    <div class="sec-h"><span class="mono">${label('REFERENCE')}</span><div><h2 data-reveal>매체별 광고<br />성과 사례</h2><p>실제 운영 계정 데이터입니다. 클라이언트명은 업종과 이니셜로 표기했습니다.</p></div></div>
    <!--svc-cases-->`, ' id="reference"')

    // ── 5. 진행 순서 ──
    if (P.how && P.how.steps && P.how.steps.length) sec('ink', `
    <div class="sec-h"><span class="mono">${label('PROCESS')}</span><div><h2 data-reveal>${P.how.title}</h2></div></div>
    ${P.how.lead ? `<p class="sv-howlead">${P.how.lead}</p>` : ''}
    <div class="steps" data-steps><div class="rail"><i data-rail></i></div>${P.how.steps.map((x, i) => `<div class="st"><span class="no">${no(i)}</span><h3>${x.t}</h3><p>${x.d}</p></div>`).join('')}</div>`)

    // ── 6. 진행 조건 ──
    if (TERMS_LIVE(k)) sec('paper', `
    <div class="sec-h"><span class="mono">${label('TERMS')}</span><div><h2 data-reveal>${(P.price && P.price.title) || '진행 조건'}</h2><!--svc-terms-lead--></div></div>
    <!--svc-terms-->`, ' id="terms"')
    else if (P.price) {
      const pr = P.price
      sec('paper', `
    <div class="sec-h"><span class="mono">${label('TERMS')}</span><div><h2 data-reveal>${pr.title || '진행 조건'}</h2>${pr.lead ? `<p>${pr.lead}</p>` : ''}</div></div>
    <div class="price">
      <div>
        ${pr.rows && pr.rows.length ? `<div class="ptab"><div class="r h">${(pr.head || ['상품', '기준', '시작 금액']).map((h, i) => `<span${i === 2 ? ' style="text-align:right"' : ''}>${h}</span>`).join('')}</div>${pr.rows.map(r => `<div class="r"><b>${r.plan}</b><em>${r.desc || ''}</em><strong>${r.price}</strong></div>`).join('')}</div>` : ''}
        ${pr.note ? `<p class="pnote">${pr.note}</p>` : ''}
      </div>
      ${pr.terms && pr.terms.length ? `<dl class="terms">${pr.terms.map(t => `<div><dt>${t.label}</dt><dd>${t.text}</dd></div>`).join('')}</dl>` : '<div></div>'}
    </div>`, ' id="terms"')
    }

    // ── 6-1. 견적 조합기(구독만, 영수증형) — 그리는 건 estimate-receipt.js(화면에서) ──
    if (k === 'subscription') {
      html.push(`
  <section class="sec wrap e-cfg" id="estimate" data-bg="paper" data-est-receipt data-label="${label('ESTIMATE')}" data-title="필요한 것만 골라<br />월 금액을 맞춰 보세요"></section>
  <section class="e-apply wrap" data-bg="ink" data-est-apply></section>`)
      lastBg = 'ink'
    }

    // ── 7. 자주 하는 질문 ──
    if (P.faq && P.faq.length) sec('ink', `
    <div class="sec-h"><span class="mono">${label('FAQ')}</span><div><h2 data-reveal>자주 하는 질문</h2></div></div>
    <div class="faq" data-svc-faq="${k}"><!--faq-->${P.faq.map((f, i) => window.SVC_FAQ_ITEM(f, i)).join('')}<!--/faq--></div>`)

    // ── 8. 함께 읽으면 좋은 글 + 다른 서비스(한 구역, 2026-11-23) ──
    // 글 카드는 서버(src/main.tsx svcReads)가 관리자 인사이트 글로 <!--reads--> 자리에 채운다. 맞는 글이 없으면 서버가 <!--reads-block-->…<!--/reads-block--> 를 통째로 뺀다.
    const rest = D.services.filter(s => s.k !== k)
    html.push(`
  <section class="sec wrap sec-others" data-bg="paper">
    <!--reads-block--><div class="reads-b">
    <div class="sec-h" style="margin-bottom:36px"><span class="mono">${label('READ MORE')}</span><div><h2 data-reveal>함께 읽으면 좋은 글</h2></div></div>
    <div class="reads" data-svc-reads="${k}"><!--reads--><!--/reads--></div>
    </div><!--/reads-block-->
    <div class="sec-h" style="margin-bottom:36px"><span class="mono">${label('OTHER SERVICES')}</span><div><h2 data-reveal>다른 서비스</h2></div></div>
    <div class="others">${rest.map(s => `<a href="${s.href}"><span class="mono">${no(SVC[s.k].i)} ${s.en}</span><b>${s.name}</b></a>`).join('')}</div>
  </section>`)

    // ── 9. 문의 + 바닥(공통) — 미리 채우기가 SITE.endHTML 로 채운다 ──
    const C = P.cta || {}
    html.push(`\n  <section data-site-end data-num="${label('CONTACT')}" data-title="${esc(C.title || '브랜드의 다음 장면,<br />같이 만들겠습니다')}" data-desc="${esc(C.desc || '')}"></section>\n`)

    return `<main data-page data-svc="${k}">${html.join('')}</main>`
  }
})()
