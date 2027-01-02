# 생활·금융 간편계산기

2026·2027년 한국 제도(4대보험·소득세·퇴직금·구직급여·전월세 전환율·월세 세액공제·가산수당)를 반영한 **정적 계산기 웹사이트**입니다.
빌드 도구 없이 HTML/CSS/JS만으로 동작하며, GitHub Pages에 그대로 올릴 수 있습니다.

- 배포 주소: <https://calculator.modudot.com/>
- 계산 결과에는 항상 기준일과 근거를 함께 표시합니다.

## 구성

```
index.html            메인 허브 (인기 TOP 12 + 계산기 39종 카테고리별 목록·검색량 순 + 배지 + 통합 검색창 + FAQPage JSON-LD)
dsr.html              스트레스 DSR · 주담대 한도 (2026 하반기~2027 상반기 가산금리)
loan.html             대출 이자 · 중도상환수수료
refinance.html        대환(갈아타기) 손익분기 · 중도상환수수료 일할
realestate-tax.html   부동산 취득세 · 중개보수(복비) (매매·전세·월세)
gift-tax.html         증여세 · 면제한도 (관계별 10년 공제·혼인출산 1억·세대생략 할증)
freelance-tax.html    프리랜서 원천징수 환급 · 종합소득세 (지급 연도별 3.3%·2.2%, 단순경비율)
jeonse.html           전월세 전환율
severance.html        퇴직금 (세후 퇴직소득세)
unemployment.html     실업급여(구직급여)
salary.html           연봉 실수령액 (2027·2026 4대보험 선택 · 자녀세액공제·퇴직금 포함/별도·원천징수 80/100/120% · 월 실수령액→필요 연봉 역산)
salary-table.html     연봉별 실수령액 표 (2,400만~1억 5,000만 원, 100만 원 단위, 2027년 요율)
report.html           내 상황 한 장 리포트 (연봉·주거·자동차 할부·고정지출·저축 목표 → A4 1장 PDF 출력)
compound.html         예적금 단리 · 월복리 (메인 카드 목록에서는 제외)
car.html              자동차 취득세 · 자동차세 · 월 유지비
card.html             2026 연말정산 카드 소득공제
yearend-card.html     2026 연말정산 카드 25% 황금비율 · 문턱 게이지 · 핵심 공제 체크리스트
rent-deduction.html   월세 세액공제 계산기 (2026년 귀속, 17%·15%·연 1,000만 원·표준세액공제 비교)
yearend-checklist.html 연말정산 간소화 누락 서류 체크리스트 (localStorage 저장·인쇄)
yearend-refund.html   2026년 귀속 연말정산 환급금(13월의 월급) 통합 계산기 (과세표준→산출세액→세액공제→결정세액→차감징수세액, 2~4월 분납 안내)
medical-deduction.html 의료비 세액공제 계산기 (2026년 귀속, 총급여 3% 문턱·실손 차감·난임 30%·미숙아 20%·700만 원 한도)
donation-tax.html     고향사랑기부금·기부금 세액공제 계산기 (2026년 1월 1일 이후 100/110·40%·15%, 특별재난지역 30%, 답례품 30%)
pension-tax.html      연금저축·IRP 세액공제 계산기 (2026년 귀속, 연금저축 600만·합산 900만·ISA 전환 추가 300만, 15%/12%)
overtime-pay.html     연장·야간·휴일근로수당 계산기 (근로기준법 §56, 5인 미만 구분, 2027 설날 예시)
subscription-score.html 주택청약 가점 계산기 (84점 만점, 주택공급에 관한 규칙 별표1, 배우자 통장 합산)
electricity-bill.html 전기요금 누진세 계산기 (한전 주택용 저압·고압, 2027년 1분기 연료비조정 +5원, 다음 구간 안내)
isa-tax-compare.html  ISA 절세 계산기 (일반형 200만·서민형 400만 비과세, 초과 9.9% vs 일반 15.4%)
severance-irp-compare.html 퇴직금 vs IRP 연금 세금 비교 (30%·40%·50% 감면, 운용수익 연금소득세)
car-finance-compare.html 자동차 할부·리스·장기렌트 총비용 비교 (TCO·월 체감, 취득세 2027 전기차 90만 감면)
overseas-stock-tax.html  해외주식 양도소득세 (손익통산·250만 원 공제·22%)
duty-calc.html        해외직구 관세·부가세 (면세 150·200달러, 우편 간이세율·특송, 과세환율)
guide-*.html          가이드 15편 (메인 목록 14편 + 예적금 복리 1편 · 신규: guide-duty-calc)
about.html            사이트 소개 및 계산 기준 (문의 contact@modudot.com)
privacy.html          개인정보처리방침 (AdSense 쿠키 안내 포함)
terms.html            이용약관 및 면책 고지
404.html              GitHub Pages 404 페이지
styles.css            공통 스타일 (화이트 + 네이비 + 에메랄드, 반응형)
common.js             내비게이션 · 입력 도우미
assets/calc-core.js   계산 코어 (브라우저/Node 공용, 의존성 없음)
assets/search.js      메인 통합 검색 (동의어·초성·띄어쓰기 무시, 첫 글자·초성 추천 검색어 칩, textContent만 사용)
assets/*.js           페이지별 화면 스크립트
assets/share-result.js 결과 링크 복사(입력값을 URL 쿼리로) + 최근 사용한 계산기 기록(localStorage 최대 6건, 로컬 전용) 공통 모듈
tests/                계산 단위 테스트 · 파이썬 교차 검증 · 사이트 검사
pwa.js                서비스 워커 등록 스크립트 (오프라인 캐시)
sw.js                 서비스 워커 (로컬 자산 프리캐시 · 오프라인 · 자동 업데이트)
icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png
robots.txt sitemap.xml ads.txt _config.yml   (GitHub Pages Jekyll exclude: tests/·README.md 등 개발 파일 미배포)
```

## 계산 신뢰성

- `assets/calc-core.js`에 계산식을 모아 두고, 화면 코드와 분리했습니다.
- `tests/calc-tests.js` — 단위 테스트 (상환 방식별 스케줄, 중도상환, 대환 손익분기·일할 수수료, 해외주식 양도소득세·손익통산·기본공제, 해외직구 관세·부가세(면세 150·200달러, 간이세율 18%·15%·관세 0% 부가세 10%, 특송 기본세율+부가세, 1만원 미만 징수 제외, CIF)), 스트레스 DSR, 취득세·중개보수, 프리랜서 원천징수(2026년 3.3%·2027년 이후 2.2%·의료·보험모집 3.3% 유지)와 3.3% 정산, 증여세, 전월세 양방향, 퇴직금·퇴직소득세, 구직급여 2026·2027 상·하한, 4대보험 2026·2027·소득세, 월세 세액공제, 연장·야간·휴일 가산수당, 예적금 과세 비교, 자동차 취득세·자동차세·유지비, 카드 소득공제, 카드 25% 황금비율(문턱·추천 비율·공제 증가), 경계값).
- `tests/cross-check.py` — 같은 계산을 파이썬으로 독립 재계산해 교차 검증.

```bash
# Node.js가 있으면
node tests/calc-tests.js

# Node.js가 없으면 (QuickJS)
pip install quickjs
python3 tests/run-tests.py
python3 tests/cross-check.py

# HTML 링크·메타·JSON-LD·사이트맵 전수 검사
python3 tests/check-site.py
```

## GitHub Pages 배포

1. 저장소(`kmu0201/money-calc`)에 `main` 브랜치로 푸시합니다.
2. GitHub → Settings → Pages → Source를 **Deploy from a branch**, Branch를 `main` / `/ (root)`로 지정합니다.
3. 1~2분 뒤 `https://calculator.modudot.com/` 에서 확인합니다.

```bash
git init -b main
git add .
git commit -m "feat: 생활·금융 계산기 허브 사이트"
git remote add origin https://github.com/kmu0201/money-calc.git
git push -u origin main
```

## 도메인 주소

모든 절대 URL은 커스텀 도메인 `https://calculator.modudot.com/` 기준입니다(저장소 루트 `CNAME` + Cloudflare DNS CNAME `calculator` → `kmu0201.github.io`, DNS only). 도메인을 바꿀 때는 아래처럼 한 번에 바꿉니다.

```bash
grep -rl "https://calculator.modudot.com" . --include="*.html" --include="*.xml" --include="*.txt" \
  | xargs sed -i 's|https://calculator.modudot.com|https://your-domain.com|g'
```

## Google AdSense 넣기

1. 광고 슬롯 위치는 HTML 주석 `<!-- Google AdSense Slot: ... -->`와 빈 `<div class="ad-slot" data-ad-slot="...">`로 표시해 두었습니다(메인 상단·중단, 각 계산기 상단·결과 아래).
2. `<head>`에 AdSense 스크립트를 넣고, 각 슬롯 `div` 안에 광고 단위 코드를 붙입니다.
3. 게시자 ID를 받으면 `ads.txt`의 주석을 풀고 `pub-...`를 실제 ID로 바꿉니다.
4. 심사 전 확인: 소개·개인정보처리방침·이용약관 페이지가 있고, 각 계산기마다 설명·계산 원리·FAQ가 있는 상태입니다.

## 해마다 갱신할 값

`assets/calc-core.js` 상단 `RATES`와 각 HTML의 기준일 표기를 함께 고칩니다.

| 항목 | 2027년 값 (2026년) | 바뀌는 시점 |
| --- | --- | --- |
| 국민연금 근로자 부담 | 5% (4.75%) — 총 10% (9.5%) | 매년 1월 (2033년까지 0.5%p씩 인상) |
| 국민연금 기준소득월액 상·하한 | 41만~659만 원 | 매년 7월 |
| 건강보험 근로자 부담 | 3.595% (총 7.19%, 2027년 동결) | 매년 1월 |
| 장기요양보험료율 | 0.9994% (건보료의 13.90%) — 2026년 0.9448%(13.14%) | 매년 1월 |
| 고용보험 근로자 부담 | 1.0% (총 2.0%, 2026년 0.9%·1.8%) | 요율 개정 시 |
| 구직급여 1일 상·하한 | 70,568원 / 68,480원 (2026년 이직자 68,100원 / 66,048원) | 매년 1월 (이직일 기준) |
| 최저임금 | 10,700원 · 월 환산 2,236,300원 (2026년 10,320원·2,156,880원) | 매년 1월 (고용노동부 고시) |
| 월세 세액공제 | 2026년 귀속: 총급여 8천만 원 이하 17%·15%, 연 1,000만 원 한도 (2027년 지급분부터 1,400만 원) | 세법 개정 시 |
| 가산수당 | 연장 1.5배 · 야간 0.5배 · 휴일 1.5배(8h 이내)·2배(초과), 5인 미만 미적용 | 근로기준법 §56 |
| 법정 전월세 전환율 | 기준금리 + 2%p (2026-11-26부터 5.25%) | 한국은행 기준금리 변경 시 |
| 소득세 기본세율 | 6~45% (8구간) | 세법 개정 시 |
| 자동차 취득세율 | 승용 7% · 경차 4% · 승합·화물 5% | 세법 개정 시 (경차 감면 2027-12-31, 전기차 감면 2026-12-31) |
| 자동차세 | cc당 80·140·200원 + 지방교육세 30%, 차령 3년차부터 최대 50% 경감 | 세법 개정 시 |
| 카드 소득공제 | 신용 15%·체크·현금 30%·전통시장·대중교통 40%, 최저사용금액 25%, 기본 한도 300만·250만 원(자녀 가산) | 세법 개정 시 (대중교통 우대는 2026년 귀속까지) |
| 해외주식 양도소득세 | 기본공제 250만 원, 세율 22%(양도소득세 20% + 지방소득세 2%), 다음 해 5월 1~31일 확정신고 | 세법 개정 시 |
| 프리랜서 원천징수세율 | 2026년 지급분 3%(+지방세 0.3%), 2027년 1월 1일 이후 지급분 2%(+지방세 0.2%), 의료보건·보험모집·방문판매·계약배달 3% 유지 | 지급 연도 기준(소득세법 §129①3 개정 시) |
| 해외직구 면세 한도·세율 | 물품가격 150달러(미국산 특송 200달러), 우편 간이세율 18%·15%, 특송 기본관세율+부가세 10%, 세액 1만원 미만 징수 제외 | 관세법·고시 개정 시 (과세환율은 매주 고시) |
| 중도상환수수료 | 원금 × 수수료율 × 잔여기간 ÷ 약정기간(보통 3년) | 상품·은행별 약정에 따라 다름 |

## 라이선스·면책

계산 결과는 참고용이며 법률·세무·투자 자문이 아닙니다. 실제 금액은 계약서와 해당 기관의 고지가 우선합니다. 자세한 내용은 `terms.html`을 참고하세요.
