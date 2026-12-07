// ─────────────────────────────────────────────
//  글 본문 사진이 깨지면 사진 설명(alt) 글이 사진 자리에 드러나므로 사진째 지운다.
//  설명은 검색엔진·화면읽기 프로그램용이라 이용자 화면에는 보이지 않아야 한다.
//  이미 onerror 가 있는 사진은 건드리지 않는다.
// ─────────────────────────────────────────────

export function guardImgs(html: string): string {
  return html.replace(/<img\b(?![^>]*\bonerror\s*=)/gi, '<img onerror="this.remove()"')
}
