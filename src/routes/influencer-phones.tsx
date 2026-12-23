// 인플루언서 히어로: 실제 집행한 유튜브 영상·인스타그램 릴스가 여러 휴대폰에서 위아래로 흐른다. 누르면 원본이 새 창으로 열린다.
// 2026-12-23: AI로 만든 가상 인물 9명(영상)을 실제 집행 사례로 교체. 채널·제목·조회수는 src/data/influencer-cases.ts 의 실제 값이고, 지어낸 댓글·숫자는 두지 않는다.
// 움직임은 influencer-phones.css(마우스를 올리면 멈춤), 화면 밖이면 멈추는 건 influencer-phones.js.
import { caseHref, caseImg, findCase, man, type IgCase, type YtCase } from '../data/influencer-cases'

const Svg = (p: { d: string; w?: number; f?: string; sw?: number }) => (
  <svg width={p.w || 26} height={p.w || 26} viewBox="0 0 24 24" fill={p.f || 'none'} stroke="currentColor" stroke-width={p.sw || 1.9} stroke-linecap="round" stroke-linejoin="round"><path d={p.d} /></svg>
)
const I = {
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  comment: 'M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4A8 8 0 1 1 20 12Z',
  send: 'M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  bookmark: 'M6 4h12v16l-6-4-6 4V4Z',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z',
  plus: 'M5 4h14v16H5zM12 8v8M8 12h8',
  reels: 'M4 4h16v16H4zM4 9h16M9 4l3 5M14 4l3 5M10 12v5l4-2.5-4-2.5Z',
  like: 'M7 11v9H4v-9h3Zm0 0 4-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7',
  dislike: 'M17 13V4h3v9h-3Zm0 0-4 7a2 2 0 0 1-2-2v-4H6a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 7.2 4H17',
  share: 'M14 5l7 7-7 7v-4c-6 0-9 2-11 5 1-6 4-10 11-11V5Z',
  remix: 'M4 7h11l-3-3M20 17H9l3 3',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2Zm4 4h4',
}

const Status = (p: { light?: boolean }) => (
  <div class={'ip-status' + (p.light ? ' ip-status--light' : '')}>
    <b>9:41</b>
    <span><svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
      <svg width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x=".5" y=".5" width="22" height="12" rx="3.5" stroke="currentColor" opacity=".45" /><rect x="2" y="2" width="19" height="9" rx="2" fill="currentColor" /></svg></span>
  </div>
)
const Ava = (p: { img?: string }) => <span class="ip-ava ip-ava--img" style={p.img ? `background-image:url(${p.img}-ava.webp)` : ''} />
const Cover = (p: { src: string; cls: string }) => <img class={'ip-video ' + p.cls} src={p.src + '.webp'} alt="" onerror="this.style.visibility='hidden'" />

/* 인스타그램 릴스 */
const Reels = (c: IgCase) => (
  <div class="ip-app ip-dark">
    <Cover src={caseImg(c)} cls="ip-video--full" />
    <div class="ip-shade" />
    <Status light />
    <div class="ip-reels-top"><b>릴스</b><Svg d={I.camera} /></div>
    <div class="ip-side"><span><Svg d={I.heart} w={30} /><em>{man(c.likes)}</em></span><span><Svg d={I.comment} w={29} /><em>{c.comments}</em></span><span><Svg d={I.send} w={27} /><em>공유</em></span><span><Svg d={I.more} sw={3} w={26} /></span></div>
    <div class="ip-reels-info"><div class="ip-user"><b>{c.ch}</b><span class="ip-follow">팔로우</span></div><div class="ip-cap">{c.title}</div><div class="ip-music">조회수 {man(c.views)} 회 · 광고</div></div>
    <div class="ip-nav ip-nav--dark"><Svg d={I.home} /><Svg d={I.search} /><Svg d={I.plus} /><Svg d={I.reels} /><span class="ip-me" /></div>
  </div>
)

/* 유튜브 앱 영상 시청 화면 — 아래 '다음 영상'도 실제 집행 사례 */
const Watch = (c: YtCase, next: YtCase[]) => (
  <div class="ip-app">
    <Status />
    <Cover src={caseImg(c)} cls="ip-video--wide" />
    <div class="ip-yt-body">
      <div class="ip-yt-title">{c.title}</div>
      <div class="ip-yt-views">조회수 {man(c.views)} 회</div>
      <div class="ip-yt-ch"><Ava img={caseImg(c)} /><b>{c.ch}</b><small>구독자 {c.subs}</small><span class="ip-yt-subbtn">구독</span></div>
      <div class="ip-yt-btns"><span><Svg d={I.like} w={19} /> {man(c.likes)} <i /> <Svg d={I.dislike} w={19} /></span><span><Svg d={I.share} w={19} /> 공유</span><span><Svg d={I.bookmark} w={19} /> 저장</span></div>
      <div class="ip-yt-cmt"><b>{c.date}</b><div><span>{c.desc}</span></div></div>
      {next.map(n => <div class="ip-yt-next"><img class="ip-yt-thumb" src={caseImg(n) + '.webp'} alt="" onerror="this.style.visibility='hidden'" /><div><b>{n.title}</b><small>{n.ch} · 조회수 {man(n.views)} 회</small></div></div>)}
    </div>
    <div class="ip-nav"><Svg d={I.home} /><Svg d={I.reels} /><Svg d={I.plus} /><Svg d={I.bell} /><span class="ip-me" /></div>
  </div>
)

// 줄마다 [보여 줄 사례, 유튜브면 아래 '다음 영상' 둘]. 가장 많이 본 영상이 가운데 줄 둘째 자리(가운데 줄은 아래에서 위로 시작해 처음부터 보이는 곳)
const COLS: [string, string[]?][][] = [
  [['qnndwBAD_Qc', ['maIjYMNLPXA', 'gRPz32sNQSo']], ['DehV9H5vvxq'], ['Czd_fG-vw28', ['i2RUW-aBVOs', 'bxSyt_y_Ais']]],
  [['maIjYMNLPXA', ['qnndwBAD_Qc', 'gRPz32sNQSo']], ['1XcMjXaZqjU', ['IfEJ_v7Ep_A', 'tnzX39otCIs']], ['DebFWx1TXCk']],
  [['DeaeZ8QTq5W'], ['gRPz32sNQSo', ['qnndwBAD_Qc', 'maIjYMNLPXA']], ['i2RUW-aBVOs', ['Czd_fG-vw28', 'ZALygWK_vfY']]],
]

// 같은 내용이 바로 아래 '집행 사례' 구역에 글로 있어 화면읽기·키보드 순서에서는 뺀다(누르기는 됨)
export const InfluencerPhones = () => (
  <div class="ip" aria-hidden="true" data-ip>
    {COLS.map((col, ci) => <div class={'ip-col ip-col--' + ci} key={ci}>
      {col.map(([id, next]) => {
        const c = findCase(id)
        return <a class="ip-phone" href={caseHref(c)} target="_blank" rel="noopener" tabindex={-1} key={id}><div class="ip-screen">{c.kind === 'yt' ? Watch(c, (next || []).map(findCase) as YtCase[]) : Reels(c)}<span class="ip-island" /></div></a>
      })}
    </div>)}
  </div>
)
