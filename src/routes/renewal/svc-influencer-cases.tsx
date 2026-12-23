// 인플루언서 '집행 사례' 구역(2026-12-23) — 광고주별 한 줄, 카드를 누르면 원본(유튜브·인스타그램)이 새 창으로 열린다.
// 카드는 옆으로 밀어 본다(휴대폰에서 세로로 길어지지 않게). 자료는 src/data/influencer-cases.ts 한 곳.
import { AS_OF, CASE_GROUPS, caseHref, caseImg, man, type InflCase } from '../../data/influencer-cases'

const Card = (c: InflCase) => (
  <a class={'icx' + (c.kind === 'ig' ? ' icx--ig' : '')} href={caseHref(c)} target="_blank" rel="noopener">
    <span class="icx-ph"><img src={caseImg(c) + '.webp'} alt="" loading="lazy" onerror="this.style.visibility='hidden'" /></span>
    <b>{c.ch}</b>
    <span class="icx-v">조회수 {man(c.views)} 회</span>
    <span class="icx-s">{c.kind === 'yt' ? `유튜브 · 구독자 ${c.subs}` : '인스타그램'}</span>
  </a>
)

export const InfluencerCases = () => (
  <>
    <div class="icg">
      {CASE_GROUPS.map(g => (
        <div class="icg-r">
          <div class="icg-h"><h3>{g.client}</h3><span>{g.field} · {g.items[0].kind === 'yt' ? '유튜브' : '인스타그램'} {g.items.length}건</span></div>
          <div class="icg-s" tabindex={0} role="group" aria-label={`${g.client} 집행 사례`}>{g.items.map(c => Card(c))}</div>
        </div>
      ))}
    </div>
    <p class="icg-n">{AS_OF} 기준입니다. 인스타그램 조회수는 게시 후 7일 동안 집계한 값입니다. 누르면 원본 게시물이 새 창에서 열립니다.</p>
  </>
)
