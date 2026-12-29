// AI 광고영상 견본 — 포트폴리오 'AI 광고영상' 탭(전체)과 제품 콘텐츠 제작 페이지(대표 3편, pick)가 같이 쓴다.
// 인애드가 AI로 만든 자체 콘셉트이며 브랜드가 맡긴 작업이 아니다 → 화면에 항상 그 사실을 밝힌다. 공개는 2026-12-29 대표 확인. 시술·피부 속 효과를 보여 주는 영상은 넣지 않는다.
// 파일: /static/renewal/assets/films/<s>.mp4 · <s>.webp(대표 장면). wide = 가로 영상, sound = 소리 있음
window.FILMS = {
  cats: [['beauty', '뷰티·헬스'], ['home', '생활가전'], ['living', '리빙'], ['tech', '시계·디지털·자동차']],
  pick: ['tissot', 'swell', 'vyra'],
  items: [
    { s: 'tissot', cat: 'tech', brand: '티쏘 PRX', scene: '시계 속 무브먼트', sec: 20 },
    { s: 'swell', cat: 'living', brand: '스웰', scene: '보틀 단면과 얼음', sec: 18, sound: 1 },
    { s: 'vyra', cat: 'beauty', brand: 'VYRA', scene: '바람이 지나는 머릿결', sec: 18, sound: 1 },
    { s: 'sonylens', cat: 'tech', brand: '소니 렌즈', scene: '조리개와 붉은 꽃', sec: 20 },
    { s: 'dualsense', cat: 'tech', brand: '듀얼센스', scene: '부품 분해와 조립', sec: 18, sound: 1 },
    { s: 'levoit', cat: 'home', brand: '레보잇', scene: '물방울에서 안개로', sec: 20 },
    { s: 'conair', cat: 'beauty', brand: '콘에어', scene: '컬이 말리는 순간', sec: 20 },
    { s: 'steamery', cat: 'home', brand: '스티머리', scene: '니트 위 보풀 제거', sec: 20 },
    { s: 'deebot', cat: 'home', brand: '디봇 X8', scene: '로봇청소기 물걸레', sec: 23, wide: 1, sound: 1 },
    { s: 'mustang', cat: 'tech', brand: '머스탱', scene: '엔진에서 차체까지', sec: 30, wide: 1, sound: 1 },
    { s: 'brush', cat: 'beauty', brand: 'AERA', scene: '전동칫솔 내부 구조', sec: 30, sound: 1 },
    { s: 'lint', cat: 'home', brand: '보풀제거기', scene: '모터와 칼날', sec: 30, sound: 1 },
    { s: 'hay', cat: 'living', brand: 'HAY', scene: '접히고 쌓이는 상자', sec: 15, sound: 1 },
    { s: 'oxo', cat: 'living', brand: 'OXO', scene: '밀폐용기 여닫기', sec: 15, sound: 1 },
    { s: 'oralb', cat: 'beauty', brand: '오랄비 iO', scene: '칫솔모 움직임', sec: 20 },
    { s: 'sonicare', cat: 'beauty', brand: '소닉케어', scene: '치아 사이 칫솔모', sec: 20 },
    { s: 'tapo', cat: 'home', brand: '타포', scene: '홈카메라 분해', sec: 14, src: '/static/renewal/assets/visuals/tapo-reel' },
  ],
};
// 카드 한 장 — 서버 미리 채우기(svc-fill.js)와 화면(works.js)이 같은 모양을 쓴다
window.FILM_CARD = s => {
  const f = window.FILMS.items.find(x => x.s === s), p = f.src || '/static/renewal/assets/films/' + f.s;
  return `<button type="button" class="fm-card${f.wide ? ' wide' : ''}" data-film="${f.s}" aria-label="${f.brand} ${f.scene} 영상 재생, ${f.sec}초"><span class="fm-pic"><img src="${p}.webp" alt="" loading="lazy" width="${f.wide ? 1280 : 720}" height="${f.wide ? 720 : 1280}" /><span class="fm-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.2v13.6L19 12z" /></svg></span><span class="mono fm-sec">${f.sec}초</span></span><span class="fm-cap"><b>${f.brand}</b><span>${f.scene}</span></span></button>`;
};
