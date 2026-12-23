import { raw } from 'hono/html'
// 광고 패키지(2026-12-23 대표: 구독을 서비스에서 빼 '패키지' 메뉴로, 런칭·인지·인스타·유튜브 신설) — 한 페이지에서 비교하고 메뉴는 구역(#launch 등)으로 바로 간다.
// 본문은 미리 채운 package.gen.html(scripts/renewal-home-prerender.mjs 가 pkg-fill.js 로 만듦), 모양은 svc.css + pkg.css.
import body from './package.gen.html?raw'

const V = '20261223c'
const css = (f: string) => <link rel="stylesheet" href={`/static/renewal/${f}?v=${V}`} />
const js = (f: string) => <script src={`/static/renewal/${f}?v=${V}`}></script>

export const renewalPackageHead = (
  <>
    <link rel="stylesheet" href="/static/vendor/jetbrains-mono/jetbrains-mono.css" />
    <link rel="stylesheet" href="/static/vendor/lenis-1.1.13/lenis.css" />
    {css('base.css')}
    {css('svc.css')}
    {css('pkg.css')}
  </>
)

export const renewalPackageBody = { 'data-nav': 'package', 'data-float-cta': '' }

export const RenewalPackagePage = () => (
  <>
    {raw(body)}
    <script dangerouslySetInnerHTML={{ __html: 'window.INAD_LIVE = true;' }} />
    {js('data.js')}
    <script src="/static/vendor/lenis-1.1.13/lenis.min.js"></script>
    <script src="/static/vendor/gsap-3.13.0/gsap.min.js"></script>
    <script src="/static/vendor/gsap-3.13.0/ScrollTrigger.min.js"></script>
    <script src="/static/vendor/gsap-3.13.0/SplitText.min.js"></script>
    {js('base.js')}
    {js('pkg.js')}
  </>
)
