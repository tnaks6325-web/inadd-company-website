// 인플루언서 실제 집행 사례(2026-12-23) — 첫 화면 휴대폰(influencer-phones.tsx)과 '집행 사례' 구역(renewal/svc-influencer-cases.tsx)이 같이 쓴다.
// 넣는 기준: 담당자가 사용을 확인했고, 원본이 공개돼 있고, 광고·제작 지원 표시가 확인되는 것만. 비공개로 바뀌면 여기서 뺀다.
// 숫자는 AS_OF 에 원본에서 읽은 값(인스타그램 조회수는 게시 뒤 7일 추적을 마친 값). 고칠 때 AS_OF 도 같이 고친다.
// 표지·프로필: public/static/influencer-cases/{img}.webp · {img}-ava.webp
export const AS_OF = '2026.12.23'

export type YtCase = { kind: 'yt'; id: string; ch: string; subs: string; views: number; likes: number; date: string; title: string; desc: string }
export type IgCase = { kind: 'ig'; id: string; ch: string; views: number; likes: number; comments: number; title: string; path: 'reel' | 'p' }
export type InflCase = YtCase | IgCase
export type CaseGroup = { client: string; field: string; items: InflCase[] }

const yt = (id: string, ch: string, subs: string, views: number, likes: number, date: string, title: string, desc: string): YtCase => ({ kind: 'yt', id, ch, subs, views, likes, date, title, desc })
const ig = (id: string, ch: string, views: number, likes: number, comments: number, title: string, path: 'reel' | 'p' = 'reel'): IgCase => ({ kind: 'ig', id, ch, views, likes, comments, title, path })

export const CASE_GROUPS: CaseGroup[] = [
  { client: '좋은생활 지웰', field: '생활가전', items: [
    yt('1XcMjXaZqjU', '마리아 키우기', '10.4만명', 699456, 13263, '2025.10.13', '중국산 이어폰 쓰던 처제에게 최신 삼성 이어폰 선물해줬더니..', '유료 광고 포함'),
    yt('IfEJ_v7Ep_A', '아키짱의 한국살이', '7.98만명', 27719, 1233, '2025.09.19', '여태 이런 집에서 살고 있었다고..?', '이 영상은 좋은생활지웰의 유료광고를 포함한 영상입니다.'),
    yt('FfS0ME4jX6g', '윤민', '3.01만명', 11561, 360, '2025.09.12', '6년째 원룸에 살고있는 40대 1인가구입니다', '이 영상은 좋은생활지웰의 유료광고를 포함한 영상입니다.'),
    yt('tnzX39otCIs', '하루숨', '3.74만명', 11401, 136, '2025.12.15', '여유로운 하루를 위한 하루 루틴과 하루세끼 집밥', '유료 광고 포함'),
  ] },
  { client: '포항시수산가공협동조합', field: '식품', items: [
    yt('qnndwBAD_Qc', '혼술다큐 미짱', '145만명', 297918, 4628, '2026.04.23', '요리먹방 - 코다리조림 양념갈비 새우장 햄구이 계란국 밑반찬', '본 영상은 포항시수산가공협동조합 유료광고를 포함하고 있습니다.'),
    yt('maIjYMNLPXA', '삼대장', '104만명', 180325, 3292, '2026.04.21', '비 오는 밤, 옥탑에서 우중 야식', '본 콘텐츠는 유료광고를 포함하고 있습니다.'),
    yt('gRPz32sNQSo', '만리', '58.7만명', 115678, 3992, '2026.04.30', '아침부터 대왕 솥뚜껑에 쭈꾸미볶음 4KG에 우동 볶음밥', '#쭈꾸미 #주꾸미 #먹방 #광고'),
  ] },
  { client: '인천중구문화재단', field: '지역 관광', items: [
    yt('Czd_fG-vw28', '아키짱의 한국살이', '7.98만명', 147393, 4028, '2025.11.14', '딸에게 화 한번 안 내본 장모님이 한국 여행 중 극대노한 이유...?!', '본 영상은 인천중구문화재단에서 제작지원을 받아 제작되었습니다.'),
    yt('i2RUW-aBVOs', '왕홍부부', '7.8만명', 124209, 2714, '2025.11.06', '차이나타운을 보고 충격먹은 중국아내 반응', '본 영상은 인천중구문화재단에서 제작지원을 받아 제작되었습니다.'),
    yt('-cLr1dIyr3E', '아키짱의 한국살이', '7.98만명', 101846, 3240, '2025.11.07', '한국만 다녀오면 살이 찐다는 일본 장모님..', '본 영상은 인천중구문화재단에서 제작지원을 받아 제작되었습니다.'),
    yt('bxSyt_y_Ais', '걷는 여행', '24.9만명', 62973, 502, '2025.08.26', '11,000원 여행 지원금 받고 여기로 놀러 가세요!!', '유료 광고 포함'),
    yt('ZALygWK_vfY', '파파트래블', '38.4만명', 32503, 135, '2025.09.24', '도심 속에서 즐기는 완벽한 1박2일 옥상 바비큐 인천투어', '본 영상은 인천중구문화재단에서 "광고비"를 지원받아 제작되었습니다.'),
  ] },
  { client: '뚱냥쌤', field: '어린이 영어 앱', items: [
    ig('DeaeZ8QTq5W', 'binbincoo', 35711, 3918, 103, '영어가 싫다더니 이건 매일 하네요?'),
    ig('DebFWx1TXCk', 'winter.zip_', 18387, 512, 31, '초등학생 영어가 고민이라면?!'),
    ig('Debwyc7PjOA', 'wowowow_0520', 13041, 204, 83, '영어공부 시간만 되면 일단 하기 싫다는 아이', 'p'),
    ig('DeWbtQxhsK0', 's____0727', 11116, 286, 114, '놀고 있는 거 같죠? 보면 놀랄걸요?'),
    ig('DehV9H5vvxq', 'jiweon_eng_ai', 10550, 112, 438, '초등 아이 영어 공부 하고 싶게 만드는 AI 앱'),
    ig('DedJPdjvAhS', 'star_hyoeun', 9458, 1257, 53, '영어공부 하자고 했더니 효은이가 먼저 눌러요'),
  ] },
]

export const caseImg = (c: InflCase) => `/static/influencer-cases/${c.id.replace(/^-/, '')}`
export const caseHref = (c: InflCase) => (c.kind === 'yt' ? `https://www.youtube.com/watch?v=${c.id}` : `https://www.instagram.com/${c.path}/${c.id}/`)
// 69.9만 → 반올림하면 70만으로 부풀어 보이므로 버림. 1만 미만은 그대로
export const man = (n: number) => (n < 10000 ? n.toLocaleString('ko-KR') : `${n >= 100000 ? Math.floor(n / 10000) : Math.floor(n / 1000) / 10}만`)
export const findCase = (id: string): InflCase => {
  const c = CASE_GROUPS.flatMap(g => g.items).find(x => x.id === id)
  if (!c) throw new Error('사례 없음: ' + id)
  return c
}
