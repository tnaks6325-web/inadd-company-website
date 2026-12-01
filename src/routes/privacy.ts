// 개인정보처리방침 전문(2026-12-01, 메타 앱 공개 전환에 필요한 공개 주소 겸 홈페이지 처리방침).
// 사실(수집 항목·위탁·국외 이전·보유 기간)은 실제 동작에 맞춰 적는다. 바꿀 때는 대표 확인 후, 시행일과 변경 이력을 함께 고친다.
// 개인정보 보호책임자는 관리자 화면(문의 › 개인정보 보호 책임자) 값과 같아야 한다.

const EFFECTIVE = '2026년 12월 2일'

const css = `
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#1d1d1f;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;line-height:1.75;font-size:15px;-webkit-text-size-adjust:100%}
.wrap{max-width:820px;margin:0 auto;padding:56px 24px 96px}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:40px}
.top a{color:#1d1d1f;text-decoration:none;font-weight:700;letter-spacing:.02em}
.top span{color:#6e6e73;font-size:13px}
h1{font-size:30px;line-height:1.3;margin:0 0 12px}
.lead{color:#424245;margin:0 0 32px}
nav.toc{background:#f5f5f7;border-radius:12px;padding:18px 22px;margin:0 0 40px}
nav.toc ol{margin:0;padding-left:20px;columns:2;column-gap:28px;font-size:14px}
nav.toc a{color:#1d1d1f;text-decoration:none}
nav.toc a:hover{text-decoration:underline}
h2{font-size:19px;margin:44px 0 12px;padding-top:8px;scroll-margin-top:16px}
h3{font-size:15px;margin:20px 0 6px}
p,li{color:#1d1d1f}
ul,ol{padding-left:20px}
table{width:100%;border-collapse:collapse;margin:10px 0 16px;font-size:14px}
th,td{border:1px solid #e5e5ea;padding:9px 11px;text-align:left;vertical-align:top}
th{background:#f5f5f7;font-weight:600;white-space:nowrap}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.scroll table{min-width:620px}
.muted{color:#6e6e73;font-size:13px}
.foot{margin-top:56px;padding-top:20px;border-top:1px solid #e5e5ea;color:#6e6e73;font-size:13px}
a{color:#0066cc}
@media (max-width:640px){.wrap{padding:32px 18px 72px}h1{font-size:24px}nav.toc ol{columns:1}}
`

export function privacyHTML(): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>개인정보처리방침 | 인애드컴퍼니</title>
<meta name="description" content="(주)인애드컴퍼니 개인정보처리방침">
<link rel="canonical" href="https://www.inadcompany.co.kr/privacy">
<style>${css}</style>
</head>
<body>
<div class="wrap">
  <div class="top"><a href="/">IN AD COMPANY</a><span>시행일 ${EFFECTIVE}</span></div>
  <h1>개인정보처리방침</h1>
  <p class="lead">(주)인애드컴퍼니(이하 "회사")는 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 관련 고충을 신속하게 처리하기 위하여 다음과 같이 개인정보처리방침을 수립·공개합니다.</p>

  <nav class="toc" aria-label="목차"><ol>
    <li><a href="#p1">처리 목적</a></li>
    <li><a href="#p2">처리 항목과 수집 방법</a></li>
    <li><a href="#p3">보유 및 이용 기간</a></li>
    <li><a href="#p4">파기 절차와 방법</a></li>
    <li><a href="#p5">제3자 제공</a></li>
    <li><a href="#p6">처리 위탁</a></li>
    <li><a href="#p7">국외 이전</a></li>
    <li><a href="#p8">자동 수집 장치(쿠키·광고 추적)</a></li>
    <li><a href="#p9">광고 플랫폼 연동 정보</a></li>
    <li><a href="#p10">정보주체의 권리와 행사 방법</a></li>
    <li><a href="#p11">안전성 확보 조치</a></li>
    <li><a href="#p12">개인정보 보호책임자</a></li>
    <li><a href="#p13">권익 침해 구제 방법</a></li>
    <li><a href="#p14">처리방침의 변경</a></li>
  </ol></nav>

  <h2 id="p1">1. 개인정보의 처리 목적</h2>
  <p>회사는 다음 목적을 위하여 개인정보를 처리하며, 목적이 바뀌는 경우 「개인정보 보호법」 제18조에 따라 별도의 동의를 받는 등 필요한 조치를 합니다.</p>
  <ul>
    <li>마케팅 서비스 상담 신청·문의에 대한 회신, 견적 및 회사소개서 안내</li>
    <li>회사가 집행하는 광고(메타 잠재 고객 양식 등)를 통해 접수된 상담 신청에 대한 회신</li>
    <li>서비스 계약의 체결·이행 및 그에 따른 연락</li>
    <li>홈페이지 이용 통계 분석과 광고 성과 측정</li>
    <li>민원 처리 및 분쟁 대응</li>
  </ul>

  <h2 id="p2">2. 처리하는 개인정보 항목과 수집 방법</h2>
  <div class="scroll"><table>
    <thead><tr><th>구분</th><th>필수 항목</th><th>선택 항목</th><th>수집 방법</th></tr></thead>
    <tbody>
      <tr><td>홈페이지 간편 문의</td><td>이메일, 문의 내용</td><td>회사·브랜드명, 이름, 연락처, 관심 서비스</td><td>홈페이지 문의 창에 직접 입력</td></tr>
      <tr><td>견적 조합 상담 신청</td><td>회사·브랜드명, 담당자 이름, 연락처, 이메일, 고른 서비스 조합</td><td>문의 내용</td><td>홈페이지 견적 조합기에 직접 입력</td></tr>
      <tr><td>광고를 통한 상담 신청</td><td>신청 양식에 정보주체가 입력한 항목(이름, 연락처, 이메일, 브랜드명, 관심 상품, 예산 등)</td><td>—</td><td>회사가 운영하는 메타(페이스북·인스타그램) 잠재 고객 양식</td></tr>
      <tr><td>자동 수집</td><td colspan="2">접속 기록, IP 주소, 브라우저·기기 정보, 방문 페이지, 유입 경로, 쿠키·광고 식별자</td><td>홈페이지 이용 시 자동 생성(8조 참고)</td></tr>
    </tbody>
  </table></div>

  <h2 id="p3">3. 개인정보의 보유 및 이용 기간</h2>
  <ul>
    <li>상담 문의·견적·광고를 통한 상담 신청 정보: 수집일로부터 <strong>1년</strong> 보유 후 파기합니다. 계약으로 이어진 경우에는 계약 종료 시까지 보유합니다.</li>
    <li>관계 법령에 따라 보존해야 하는 경우 그 기간 동안 보관합니다(예: 「전자상거래 등에서의 소비자보호에 관한 법률」에 따른 계약·청약철회 기록 5년, 소비자 불만·분쟁 처리 기록 3년, 「통신비밀보호법」에 따른 접속 기록 3개월).</li>
  </ul>

  <h2 id="p4">4. 개인정보의 파기 절차와 방법</h2>
  <p>보유 기간이 지나거나 처리 목적이 달성된 개인정보는 지체 없이(5영업일 이내) 파기합니다. 전자적 파일은 복구할 수 없는 방법으로 영구 삭제하고, 종이 문서는 분쇄하거나 소각합니다. 법령에 따라 계속 보존해야 하는 경우에는 다른 개인정보와 분리하여 보관합니다.</p>

  <h2 id="p5">5. 개인정보의 제3자 제공</h2>
  <p>회사는 정보주체의 개인정보를 제1조의 목적 범위에서만 처리하며, 정보주체의 별도 동의가 있거나 법률에 특별한 규정이 있는 경우를 제외하고는 제3자에게 제공하지 않습니다.</p>

  <h2 id="p6">6. 개인정보 처리의 위탁</h2>
  <p>회사는 원활한 업무 처리를 위하여 다음과 같이 개인정보 처리 업무를 위탁하고 있으며, 위탁 계약 시 개인정보가 안전하게 관리되도록 필요한 사항을 규정하고 있습니다.</p>
  <div class="scroll"><table>
    <thead><tr><th>수탁자</th><th>위탁 업무</th></tr></thead>
    <tbody>
      <tr><td>Cloudflare, Inc.</td><td>홈페이지 운영, 문의 정보 저장</td></tr>
      <tr><td>Brevo SAS</td><td>문의 접수 알림 및 회신·회사소개서 메일 발송</td></tr>
      <tr><td>네이버클라우드(주) (네이버웍스)</td><td>업무용 메일을 통한 상담 회신</td></tr>
    </tbody>
  </table></div>

  <h2 id="p7">7. 개인정보의 국외 이전</h2>
  <p>회사는 위탁 업무 수행을 위하여 다음과 같이 개인정보를 국외로 이전합니다. 정보주체는 이전을 거부할 수 있으며, 거부하는 경우 홈페이지 문의 대신 전화(010-9186-9944)로 상담을 신청할 수 있습니다.</p>
  <div class="scroll"><table>
    <thead><tr><th>이전받는 자(연락처)</th><th>국가</th><th>이전 항목</th><th>이전 일시와 방법</th><th>목적·보유 기간</th></tr></thead>
    <tbody>
      <tr><td>Cloudflare, Inc. (privacyquestions@cloudflare.com)</td><td>미국 등 Cloudflare 데이터센터 소재국</td><td>문의·견적 신청 항목, 접속 기록</td><td>문의 접수 시 네트워크를 통해 전송</td><td>홈페이지 운영·문의 저장 / 3조의 보유 기간</td></tr>
      <tr><td>Brevo SAS (dpo@brevo.com)</td><td>프랑스 등 EU</td><td>이메일, 문의 기본 정보</td><td>문의 접수 시 네트워크를 통해 전송</td><td>메일 발송 / 발송 후 수탁자 보관 기준에 따름</td></tr>
    </tbody>
  </table></div>

  <h2 id="p8">8. 자동 수집 장치(쿠키·광고 추적)의 설치·운영 및 거부</h2>
  <p>회사는 홈페이지 이용 통계와 광고 성과 측정을 위해 다음 도구를 사용합니다. 이 도구들은 쿠키 등을 통해 방문 기록과 같은 행태정보를 수집하며, 각 사업자가 자체 방침에 따라 처리합니다.</p>
  <ul>
    <li>Google 애널리틱스·Google 태그 관리자(Google LLC)</li>
    <li>메타 픽셀(Meta Platforms, Inc.)</li>
    <li>네이버 애널리틱스·검색광고 전환 추적(네이버(주))</li>
  </ul>
  <p>정보주체는 브라우저 설정에서 쿠키 저장을 거부하거나 삭제할 수 있습니다(예: 크롬 › 설정 › 개인정보 및 보안 › 서드 파티 쿠키). 광고 맞춤 설정은 각 플랫폼의 광고 설정에서 끌 수 있습니다. 쿠키를 거부해도 홈페이지 이용과 문의는 가능합니다.</p>

  <h2 id="p9">9. 광고 플랫폼 연동 정보</h2>
  <p>회사는 광고 운영을 위해 메타(Meta) 등 광고 플랫폼이 제공하는 API와 연결된 업무용 도구를 사용합니다.</p>
  <ul>
    <li><strong>광고 성과 정보</strong>: 회사 또는 광고주가 권한을 부여한 광고 계정의 노출·클릭·비용·전환 수 등 통계를 조회합니다. 이 통계는 개인을 식별할 수 없는 집계 값입니다.</li>
    <li><strong>광고 만들기</strong>: 권한을 부여받은 광고 계정에 회사 담당자가 확인한 캠페인·광고를 꺼진 상태로 만듭니다. 이 과정에서 개인정보를 수집하지 않습니다.</li>
    <li><strong>잠재 고객 양식</strong>: 회사 페이지의 광고 상담 신청 양식으로 접수된 정보만 읽어 상담 회신에 사용하며, 3조의 기간이 지나면 파기합니다.</li>
  </ul>
  <p>광고 플랫폼에서 받은 정보는 위 목적 외에 사용하거나 판매하지 않습니다. 연동된 정보의 삭제를 원하면 12조의 보호책임자에게 요청해 주세요. 요청을 확인한 날로부터 10일 이내에 삭제하고 결과를 알려 드립니다.</p>

  <h2 id="p10">10. 정보주체의 권리·의무와 행사 방법</h2>
  <p>정보주체는 회사에 대해 언제든지 개인정보 열람, 정정·삭제, 처리 정지, 동의 철회를 요구할 수 있습니다. 서면, 전자우편 등으로 12조의 보호책임자에게 요청하면 회사는 지체 없이(10일 이내) 조치합니다. 법정대리인이나 위임을 받은 자를 통해서도 행사할 수 있으며, 이 경우 위임장을 제출해야 합니다. 다른 법령에서 수집 대상으로 정한 개인정보는 삭제를 요구할 수 없습니다.</p>

  <h2 id="p11">11. 개인정보의 안전성 확보 조치</h2>
  <ul>
    <li>관리적 조치: 개인정보 취급자 최소화, 내부 관리 기준 수립·시행</li>
    <li>기술적 조치: 전 구간 HTTPS 암호화 통신, 관리자 화면 접근 통제와 인증, 접근 권한 관리, 저장된 인증 정보 암호화</li>
    <li>물리적 조치: 클라우드 사업자의 보안 인증을 받은 데이터센터 이용</li>
  </ul>

  <h2 id="p12">12. 개인정보 보호책임자</h2>
  <div class="scroll"><table>
    <tbody>
      <tr><th>개인정보 보호책임자</th><td>김수만 (대표)</td></tr>
      <tr><th>이메일</th><td><a href="mailto:tnaks6325@inadcompany.com">tnaks6325@inadcompany.com</a></td></tr>
      <tr><th>전화</th><td>010-9186-9944</td></tr>
    </tbody>
  </table></div>

  <h2 id="p13">13. 권익 침해 구제 방법</h2>
  <p>개인정보 침해에 대한 신고나 상담이 필요한 경우 아래 기관에 문의할 수 있습니다.</p>
  <ul>
    <li>개인정보침해신고센터: (국번 없이) 118, privacy.kisa.or.kr</li>
    <li>개인정보 분쟁조정위원회: 1833-6972, www.kopico.go.kr</li>
    <li>대검찰청: (국번 없이) 1301, www.spo.go.kr</li>
    <li>경찰청: (국번 없이) 182, ecrm.police.go.kr</li>
  </ul>

  <h2 id="p14">14. 개인정보처리방침의 변경</h2>
  <p>이 개인정보처리방침은 ${EFFECTIVE}부터 적용됩니다. 내용을 추가·삭제·수정하는 경우 시행 7일 전에 홈페이지를 통해 알립니다.</p>

  <div class="foot">
    (주)인애드컴퍼니 · 대표 김수만 · 사업자등록번호 311-87-02345<br>
    경기도 안산시 단원구 고잔로 51, 타워아이즈빌 2층 204호 · 010-9186-9944
  </div>
</div>
</body>
</html>`
}
