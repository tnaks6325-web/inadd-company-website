# 페이지별 공유 미리보기 사진(카톡·페이스북 등에 링크를 붙이면 뜨는 1200×630 사진)을 만든다.
# 모양은 첫 페이지 공유 사진(public/static/og-image.png)과 같다: 로고 + 큰 제목 + 아래 회색 띠(한 줄 설명·주소).
# 글을 바꾸거나 페이지를 더하면 아래 PAGES 를 고치고 다시 실행:
#   ~/.venvs/scrapling/bin/python scripts/og-images.py      (파이썬 playwright 필요, 글꼴은 Pretendard 를 인터넷에서 받음)
#   ~/.venvs/scrapling/bin/python scripts/og-images.py subscription   (이름을 주면 그 사진만 다시 만든다)
# 결과: public/static/og/<이름>.png  — 어느 페이지가 어느 사진을 쓰는지는 src/lib/og-image.ts
import base64
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/static/og'

PAGES = {
    'about': ('회사 소개', '시딩부터 PPL까지 한 팀에서 운영하는 풀퍼널 마케팅 에이전시'),
    'works': ('포트폴리오', '바이럴 · 광고 · 인플루언서 · 체험단 캠페인 사례'),
    'insight': ('마케팅 인사이트', '광고 · 바이럴 · 올리브영 실무 가이드'),
    'subscription': ('마케팅팀 구독', '기획 · 영상 · 바이럴 · 체험단을 매달 한 팀에 · 월 200만 원(부가세 별도)'),
    'package': ('광고 패키지', '런칭 · 인지 · 인스타 · 유튜브, 목적에 맞춰 묶은 구성'),
    'performance': ('퍼포먼스 마케팅', '네이버 · 구글 · 메타 · 카카오 광고 운영과 전환 측정'),
    'viral': ('바이럴 마케팅', '카페 · 커뮤니티 · SNS · 언론 바이럴'),
    'influencer': ('인플루언서 마케팅', '크리에이터 섭외부터 콘텐츠 제작까지'),
    'seeding': ('체험단 마케팅', '네이버 블로그 · 인스타그램 체험단 운영'),
    'review': ('리뷰 마케팅', '블로그 리뷰 · 구매평 통합 운영'),
    'oliveyoung': ('올리브영 마케팅', '입점 준비 · 리뷰 · 랭킹 전략 · 매대 노출 제안'),
    'ppl': ('PPL 마케팅', '드라마 · 예능 PPL 장면 기획부터 방영 후 리포트까지'),
    'product': ('제품 콘텐츠 제작', '제품 기획 이미지 · 연출컷 · AI 광고영상'),
    'development': ('마케팅 자동화 개발', '캠페인 운영 · 체험단 진행 · 성과 수집을 자체 시스템으로'),
}

TEMPLATE = '''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1200px;height:630px;background:#fff;font-family:Pretendard,sans-serif;color:#111;overflow:hidden}}
.top{{height:473px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;padding-top:6px}}
.brand{{display:flex;align-items:center;gap:20px}}
.brand img{{width:68px;height:68px}}
.brand span{{font-size:38px;font-weight:700;letter-spacing:-0.5px}}
h1{{font-size:{size}px;font-weight:800;letter-spacing:-2px;line-height:1}}
.band{{height:157px;background:#f6f5f1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}}
.band p{{font-size:23px;font-weight:500;color:#222}}
.band b{{font-size:22px;font-weight:700}}
</style></head><body>
<div class="top"><div class="brand"><img src="data:image/png;base64,{logo}"><span>인애드컴퍼니</span></div><h1>{title}</h1></div>
<div class="band"><p>{sub}</p><b>www.inadcompany.co.kr</b></div>
</body></html>'''


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    logo = base64.b64encode((ROOT / 'public/static/logo.png').read_bytes()).decode()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1200, 'height': 630})
        only = sys.argv[1:]
        for key, (title, sub) in PAGES.items():
            if only and key not in only:
                continue
            size = 80
            page.set_content(TEMPLATE.format(logo=logo, title=title, sub=sub, size=size))
            page.wait_for_load_state('networkidle')
            page.evaluate('document.fonts.ready')
            page.screenshot(path=str(OUT / f'{key}.png'))
            print('made', key)
        browser.close()


if __name__ == '__main__':
    main()
