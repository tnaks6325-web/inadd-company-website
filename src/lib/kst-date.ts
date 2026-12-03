// 글·사진 날짜를 한국 시간 기준 날짜(YYYY-MM-DD)로 바꾼다.
// 저장값(createdAt)은 UTC 시각이라 앞 10글자만 자르면 한국 시간 0~9시에 올린 글이 하루 전 날짜로 보였다(2026-12-04).
// 시각이 아닌 값(날짜만 있거나 형식이 다른 값)은 예전처럼 앞 10글자를 그대로 쓴다.
const KST_MS = 9 * 60 * 60 * 1000

export function kstDay(iso: string | undefined | null): string {
  const s = String(iso || '')
  if (!/T\d{2}:\d{2}/.test(s)) return s.slice(0, 10)
  const t = Date.parse(s)
  if (Number.isNaN(t)) return s.slice(0, 10)
  return new Date(t + KST_MS).toISOString().slice(0, 10)
}
