// 세 시안(A·B·C)이 같이 쓰는 회사소개 내용. 실제 페이지(src/routes/about.tsx)와 같은 글·숫자.
window.INAD = {
  stats: [
    { n: 2019, unit: '', label: '설립', en: 'SINCE', desc: '2019년 안산에서 시작했습니다' },
    { n: 38000, unit: '+', label: '완료 캠페인', en: 'CAMPAIGNS', desc: '업종을 가리지 않고, 검색부터 구매까지 이어지게 설계했습니다' },
    { n: 1520, unit: '+', label: '크리에이터 DB', en: 'CREATORS', desc: '전담 디렉터가 관리하는 자사 크리에이터 DB' },
    { n: 130, unit: '', label: '함께한 브랜드', en: 'BRANDS', desc: '스타트업부터 대기업까지 함께 성장 중' },
    { n: 98, unit: '%', label: '재계약률', en: 'RENEWAL', desc: '한 번 맡긴 브랜드가 다시 맡깁니다' },
    { n: 7, unit: '년', label: '실전 경력', en: 'YEARS', desc: '2019년부터 매일 캠페인을 돌렸습니다' },
  ],
  services: [
    { k: 'viral', name: '바이럴 마케팅', en: 'VIRAL', line: '카페·커뮤니티·SNS, 사람들이 모이는 곳에서 먼저 이야기되게', href: '/marketing/viral' },
    { k: 'influencer', name: '인플루언서 마케팅', en: 'INFLUENCER', line: '1,520명 크리에이터 DB에서 브랜드에 맞는 사람을 고릅니다', href: '/marketing/influencer' },
    { k: 'seeding', name: '체험단 마케팅', en: 'SEEDING', line: '써 본 사람의 후기로 검색 결과를 채웁니다', href: '/marketing/seeding' },
    { k: 'review', name: '리뷰 마케팅', en: 'REVIEW', line: '구매 직전에 읽는 리뷰를 설계합니다', href: '/marketing/review' },
    { k: 'oliveyoung', name: '올리브영 마케팅', en: 'OLIVE YOUNG', line: '리뷰부터 랭킹까지, 올리브영 안의 경쟁을 준비합니다', href: '/marketing/oliveyoung' },
    { k: 'ppl', name: 'PPL 광고', en: 'PPL', line: '드라마·예능 장면 속에 브랜드를 자연스럽게', href: '/marketing/ppl' },
    { k: 'performance', name: '퍼포먼스 마케팅', en: 'PERFORMANCE', line: '광고비 한 푼이 어디서 매출이 되는지 봅니다', href: '/marketing/performance' },
    { k: 'subscription', name: '마케팅팀 구독', en: 'SUBSCRIPTION', line: '우리 회사 마케팅팀처럼, 매달 같이 계획하고 실행합니다', href: '/marketing/subscription' },
    // 2026-11-25 대표: 제품 기획 이미지·제품 연출컷·제품 3D 영상(2026-12-29 AI 광고영상으로 이름 변경)을 서비스 상품으로 신설(한 페이지에 3개, 가격은 상담 후 견적)
    { k: 'product', name: '제품 콘텐츠 제작', en: 'PRODUCT CONTENT', line: '제품이 가장 돋보이는 장면을 이미지와 AI 광고영상으로 만듭니다', href: '/marketing/product',
      // 홈 서비스 칸(세로)과 머리 메뉴 칸(가로)에 나오는 영상 = 대표 6편을 2초씩 이어 붙인 것(2026-12-30 대표). 브랜드 이름이 크게 보여 자체 제작 견본임을 함께 적는다
      reel: '/static/renewal/assets/films/reel2-home', reelMenu: '/static/renewal/assets/films/reel2-menu', note: '영상은 인애드 자체 제작 견본입니다' },
  ],
  // 광고 패키지(2026-12-23 대표: 구독을 서비스에서 빼 '패키지' 메뉴로, 목적별 패키지 4개 신설). 메뉴·문의 창에 쓰는 이름만 여기, 구성·금액은 pkg-fill.js
  packages: [
    { k: 'launch', name: '런칭 패키지', en: 'LAUNCH', line: '후기가 없는 신제품' },
    { k: 'awareness', name: '인지 패키지', en: 'AWARENESS', line: '이름을 알려야 하는 브랜드' },
    { k: 'instagram', name: '인스타 패키지', en: 'INSTAGRAM', line: '인스타그램에서 안 보이는 브랜드' },
    { k: 'youtube', name: '유튜브 패키지', en: 'YOUTUBE', line: '영상으로 설명할 제품' },
  ],
  history: [
    { year: '2019', label: '설립 및 런칭', items: ['인아웃컴퍼니 설립', '카페 바이럴 런칭'] },
    { year: '2020', label: '서비스 확장', items: ['확장 이전', 'SNS 채널 런칭', '커뮤니티 바이럴 런칭'] },
    { year: '2021', label: '브랜드 재정립', items: ['"인애드컴퍼니" 사명 변경'] },
    { year: '2022', label: '법인 전환·도약', items: ['주식회사 전환', '유튜브 마케팅 런칭', '2차 가공 콘텐츠 런칭'] },
    { year: '2023', label: '조직 전문화', items: ['확장 이전', '유튜브 에이전시 팀'] },
    { year: '2024', label: '시스템 고도화', items: ['퍼스널 마케팅 구축', '브랜딩 TF팀 구축', '유튜브 릴리즈 개발'] },
    { year: '2025', label: '업무 시스템 자동화', items: ['사내 인트라넷 구축', '카피하우스 자동화 개발'] },
    { year: '2026', label: '글로벌·퍼포먼스', items: ['콘텐츠 마케팅 정립', '글로벌 마케팅 런칭', '퍼포먼스 마케팅 런칭'] },
  ],
  partner: [
    { t: '남과 다르게 갈 채널부터', d: '브랜드의 강점과 경쟁 환경을 뜯어보고, 남들과 다르게 갈 채널부터 정합니다.' },
    { t: '노출에서 매출까지 연결', d: '노출에서 유입, 전환까지 이어지게 설계해 매출과 인지도를 함께 끌어올립니다.' },
    { t: '다시 찾게 되는 브랜드', d: '소비자가 브랜드를 자연스럽게 기억하고, 다시 찾게 만듭니다.' },
  ],
  // 홈 소개 문장(2026-11-05 대표 문구). \n 은 PC에서만 줄바꿈
  intro: '광고를 많이 띄우기만 하는 일보다\n브랜드를 골라야 할 이유를 만드는 것에 전념했습니다.\n시딩부터 PPL까지 브랜드에 맞아떨어지는 솔루션으로\n고객 여정이 매출로 이어지도록 만드는\n풀퍼널 마케팅 에이전시입니다.',
  vision: '클라이언트 매출이 실제로 오르는 데까지 같이 갑니다.',
  mission: '하라는 대로만 하지 않고, 클라이언트가 원하는 걸 먼저 말씀드리는 대행사가 됩니다.',
  address: '경기도 안산시 단원구 고잔로 51, 타워아이즈빌 2층 204호',
  email: 'tnaks6325@inadcompany.com',
  hours: '평일 09:30 – 18:00 · 문의 접수는 24시간',
}
