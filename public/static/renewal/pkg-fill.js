// 광고 패키지 페이지(/package) 본문(2026-12-23 대표 신설) — 서버 미리 채우기(scripts/renewal-home-prerender.mjs)만 읽는다. 화면 움직임은 pkg.js.
// 런칭·인지 금액은 이미 공개된 시작 금액(src/routes/svc-terms.tsx)을 더한 값이고 할인은 없다. 합계는 여기서 더한다.
// 런칭에 랜딩페이지는 넣지 않는다(2026-12-23 대표: 유형 제품은 랜딩페이지가 필요 없는 경우가 많음).
// '언론 바이럴(기사)'·'단순 리뷰'는 구독의 '언론기사 작성·송출'·'구매후기 체험단'과 다른 작업이다(2026-12-23 대표) — 이름을 섞어 쓰지 말 것.
(() => {
  window.PKG_ITEMS = {
    launch: {
      lead: '검색 결과와 구매평이 비어 있는 신제품을 위한 구성입니다. 첫 고객이 찾아볼 후기부터 채웁니다.',
      rows: [['네이버 블로그 체험단', '10명', 20], ['단순 리뷰', '50건', 20], ['카페 바이럴', '10건', 30], ['언론 바이럴(기사)', '1건', 10]],
      terms: [['진행 기간', '제품 발송부터 최종 게시까지 1~4주 걸립니다.'], ['따로 드는 비용', '체험단에게 보내는 제품·배송비, 구매평에 쓰이는 상품 비용'], ['보고', '게시 링크는 실시간 공유 시트로 확인하고 종료 후 성과 리포트를 드립니다.']],
    },
    awareness: {
      lead: '아직 이름이 낯선 브랜드를 위한 구성입니다. 사람들이 모이는 카페·커뮤니티와 뉴스 검색에 브랜드를 올립니다.',
      rows: [['커뮤니티 바이럴', '5건', 50], ['카페 바이럴', '10건', 30], ['언론 바이럴(기사)', '3건', 30]],
      terms: [['첫 반응', '게시 후 48~72시간 안에 초기 반응을 확인하고 검색량 변화는 보통 2~4주 안에 나타납니다.'], ['보고', '게시 링크와 반응은 실시간 공유 시트로 확인합니다.']],
    },
    // 인스타·유튜브는 인플루언서 상품표(2026-12-28 대표 제공 PDF) 내용 — 기본형(상품표의 단품)·올인원(상품표의 세트) 두 가지, 확정 금액. 이름은 2026-12-31 대표가 바꿈. 올인원 = 기본형 times 번 값·인원이고 bonus 는 전부 덤. 진행 기간은 적지 않고 상담 때 안내(2026-12-31 대표)
    instagram: {
      lead: '기본형은 크리에이터만, 올인원은 영상 6개월 사용과 검색 후기까지 들어 있습니다.<br />둘 중 하나만 고르시면 됩니다.',
      plan: {
        base: ['크리에이터 릴스', '팔로워 1만~5만, 평소 조회수를 보고 고릅니다'], unit: '명',
        single: { price: 100, qty: 3 }, set: { price: 500, qty: 15, times: 5 },
        bonus: [['릴스 영상 사용', '올린 날부터 광고와 상세페이지에 쓸 수 있습니다', '15개 전부, 6개월 사용'], ['맞춤 연출컷', '제품의 소구포인트에 맞춰 제작', '5컷'], ['검색 후기', '영상을 보고 검색한 고객이 보는 글', '블로그 후기 10명, 언론 기사 1건'], ['조회수 미달 지원', '평소 조회수보다 적게 나오면', '릴스 1명 더 진행']],
      },
      terms: [['두 상품 모두 포함', '섭외, 가이드, 검수, 결과 보고서'], ['브랜드에서 준비할 것', '제품과 배송비'], ['연출컷', 'AI로 제작합니다.']],
    },
    youtube: {
      lead: '기본형은 영상 속 소개만, 올인원은 광고용 제품 영상과 검색 후기까지 들어 있습니다.<br />둘 중 하나만 고르시면 됩니다.',
      plan: {
        base: ['영상 속 소개(PPL)', '구독자 3만~5만, 긴 영상에서 1~3분 소개'], unit: '명',
        single: { price: 200, qty: 1 }, set: { price: 600, qty: 3, times: 3 },
        bonus: [['광고용 제품 영상', '광고에 바로 쓰는 15초 영상, AI로 제작', '1편'], ['맞춤 연출컷', '제품의 소구포인트에 맞춰 제작', '7컷'], ['검색 후기', '영상을 보고 검색한 고객이 보는 글', '블로그 후기 10명, 언론 기사 1건'], ['조회수 미달 지원', '평소 조회수보다 적게 나오면', '쇼츠 1명 더 진행']],
      },
      terms: [['두 상품 모두 포함', '섭외, 가이드, 검수, 결과 보고서'], ['브랜드에서 준비할 것', '제품과 배송비'], ['제품 영상·연출컷', 'AI로 제작합니다.'], ['따로 견적', '유튜버 영상을 광고에 쓰거나 브랜디드 영상, 뷰티·패션 채널을 원하시면 따로 견적을 드립니다.']],
    },
  }
  // 첫 화면 목록에 쓰는 시작 금액: 기본형·올인원 상품은 기본형 값, 나머지는 구성 합계
  window.PKG_TOTAL = k => { const P = window.PKG_ITEMS[k]; return P.plan ? P.plan.single.price : P.rows.reduce((s, x) => s + x[2], 0) }

  window.PKG_FILL = function () {
    const D = window.INAD, ARROW = window.SITE.ARROW
    const from = n => `${n}만 원부터`
    const no = i => String(i + 1).padStart(2, '0')
    const idx = [...D.packages.map(p => ({ href: '#' + p.k, name: p.name, line: p.line, price: from(window.PKG_TOTAL(p.k)) })),
      { href: '/marketing/subscription', name: '마케팅팀 구독', line: '여러 채널을 매달 이어 가는 브랜드', price: '월 200만 원' }]
    const hero = `
  <section class="pk-hero wrap" data-bg="ink">
    <div>
      <h1 class="sv-title" data-hero-title>상황에 맞춰 고르는<br />광고 패키지</h1>
      <p class="sv-sub" data-hero-fade>지금 필요한 일에 맞춰 서비스를 묶었습니다. 패키지는 한 번 진행하고 끝나며, 매달 이어 가고 싶다면 마케팅팀 구독이 맞습니다.</p>
    </div>
    <div class="pk-idx" data-hero-fade>${idx.map(x => `<a href="${x.href}"><b>${x.name}</b><em>${x.line}</em><strong>${x.price}</strong></a>`).join('')}<p>금액은 모두 부가세 별도입니다.</p></div>
  </section>`
    const sumTable = (p, P) => `<div class="ptab"><div class="r h"><span>구성</span><span>수량</span><span style="text-align:right">시작 금액</span></div>${P.rows.map(r => `<div class="r"><b>${r[0]}</b><em>${r[1]}</em><strong>${from(r[2])}</strong></div>`).join('')}<div class="r pk-sum"><b>합계</b><em>부가세 별도</em><strong>${from(window.PKG_TOTAL(p.k))}</strong></div></div>`
    const planTable = ({ base, unit, single, set, bonus }) => `<div><div class="pk-plan">
        <div class="h"><span></span><div><span>기본형</span><strong>${single.price}만 원</strong></div><div class="s"><span>올인원 <i>추천</i></span><strong>${set.price}만 원</strong><em>기본형 ${set.times}번 값에 나머지는 전부 덤</em></div></div>
        <div><div><b>${base[0]}</b><em>${base[1]}</em></div><p>${single.qty}${unit}</p><div class="s"><p>${set.qty}${unit}</p><em>기본형 ${set.times}번과 같은 인원</em></div></div>
        <div class="cut"><span></span><span></span><p class="s">여기서부터 전부 덤입니다</p></div>
        ${bonus.map(b => `<div><div><b>${b[0]}</b><em>${b[1]}</em></div><p class="no">없음</p><div class="s"><p>+ ${b[2]}</p></div></div>`).join('')}
      </div><p class="pnote">금액은 부가세 별도입니다.</p></div>`
    const secs = D.packages.map((p, i) => {
      const P = window.PKG_ITEMS[p.k]
      return `
  <section class="sec wrap pk-sec" id="${p.k}" data-bg="${i % 2 ? 'ink' : 'paper'}">
    <div class="sec-h"><span class="mono">( ${no(i)} ) ${p.en}</span><div><h2 data-reveal>${p.name}</h2><p>${P.lead}</p></div></div>
    <div class="price">
      ${P.plan ? planTable(P.plan) : sumTable(p, P)}
      <div><dl class="terms">${P.terms.map(t => `<div><dt>${t[0]}</dt><dd>${t[1]}</dd></div>`).join('')}</dl><a class="btn pk-btn" href="/contact" data-qc-pick="${p.name}">${p.name} 문의하기 ${ARROW}</a></div>
    </div>
  </section>`
    }).join('')
    const cmp = [['진행', '한 번', '매달, 월 단위로 연장'], ['금액', '80만 원부터', '월 200만 원'], ['맞는 경우', '지금 풀 일이 하나로 정해졌을 때', '여러 채널을 계속 운영해야 할 때'], ['보고', '게시 링크 공유, 종료 후 정리', '매주 브랜드 주간보고서']]
    return `<main data-page data-pkg>${hero}${secs}
  <section class="sec wrap" id="compare" data-bg="paper">
    <div class="sec-h"><span class="mono">( ${no(D.packages.length)} ) COMPARE</span><div><h2 data-reveal>패키지와 구독,<br />이렇게 다릅니다</h2></div></div>
    <div class="pk-cmp"><div class="h"><span></span><b>패키지</b><b>마케팅팀 구독</b></div>${cmp.map(r => `<div><span>${r[0]}</span><p>${r[1]}</p><p>${r[2]}</p></div>`).join('')}</div>
    <p class="pnote">패키지의 언론 바이럴(기사)·단순 리뷰는 구독의 언론기사 작성·송출, 구매후기 체험단과 다른 상품이라 금액도 다릅니다.</p>
    <p class="pk-more"><a href="/marketing/subscription">마케팅팀 구독 자세히 보기</a></p>
  </section>
  <section data-site-end data-num="( ${no(D.packages.length + 1)} ) CONTACT" data-title="어떤 패키지가 맞을지<br />같이 골라 드립니다" data-desc="제품과 지금 고민을 알려 주시면 담당자가 맞는 구성을 안내해 드려요."></section>
</main>`
  }
})()
