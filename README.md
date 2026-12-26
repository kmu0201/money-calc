# 생활·금융 간편계산기

2026년 한국 제도(4대보험·소득세·퇴직금·구직급여·전월세 전환율)를 반영한 **정적 계산기 웹사이트**입니다.
빌드 도구 없이 HTML/CSS/JS만으로 동작하며, GitHub Pages에 그대로 올릴 수 있습니다.

- 배포 주소: <https://calculator.modudot.com/>
- 계산 결과에는 항상 기준일과 근거를 함께 표시합니다.

## 구성

```
index.html            메인 허브 (계산기 10종 컴팩트 목록)
loan.html             대출 이자 · 중도상환수수료
refinance.html        대환(갈아타기) 손익분기 · 중도상환수수료 일할
jeonse.html           전월세 전환율
severance.html        퇴직금 (세후 퇴직소득세)
unemployment.html     실업급여(구직급여)
salary.html           연봉 실수령액 (2026 4대보험)
compound.html         예적금 단리 · 월복리
car.html              자동차 취득세 · 자동차세 · 월 유지비
card.html             2026 연말정산 카드 소득공제
overseas-stock-tax.html  해외주식 양도소득세 (손익통산·250만 원 공제·22%)
about.html            사이트 소개 및 계산 기준
privacy.html          개인정보처리방침 (AdSense 쿠키 안내 포함)
terms.html            이용약관 및 면책 고지
404.html              GitHub Pages 404 페이지
styles.css            공통 스타일 (화이트 + 네이비 + 에메랄드, 반응형)
common.js             내비게이션 · 입력 도우미
assets/calc-core.js   계산 코어 (브라우저/Node 공용, 의존성 없음)
assets/*.js           페이지별 화면 스크립트
tests/                계산 단위 테스트 · 파이썬 교차 검증 · 사이트 검사
pwa.js                PWA 공통 스크립트 (앱 설치 버튼 · 서비스 워커 등록)
sw.js                 서비스 워커 (로컬 자산 프리캐시 · 오프라인 · 자동 업데이트)
manifest.json         PWA 매니페스트 (홈 화면 앱 이름 '모두닷 계산기', id·start_url·scope '/', standalone)
icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png
robots.txt sitemap.xml ads.txt .nojekyll
```

## 계산 신뢰성

- `assets/calc-core.js`에 계산식을 모아 두고, 화면 코드와 분리했습니다.
- `tests/calc-tests.js` — 64개 단위 테스트 (상환 방식별 스케줄, 중도상환, 대환 손익분기·일할 수수료, 해외주식 양도소득세·손익통산·기본공제, 전월세 양방향, 퇴직금·퇴직소득세, 구직급여 상·하한, 4대보험·소득세, 예적금 과세 비교, 자동차 취득세·자동차세·유지비, 카드 소득공제, 경계값).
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

| 항목 | 2026년 값 | 바뀌는 시점 |
| --- | --- | --- |
| 국민연금 근로자 부담 | 4.75% (총 9.5%) | 매년 1월 (2033년까지 0.5%p씩 인상) |
| 국민연금 기준소득월액 상·하한 | 41만~659만 원 | 매년 7월 |
| 건강보험 근로자 부담 | 3.595% (총 7.19%) | 매년 1월 |
| 장기요양보험료율 | 0.9448% (건보료의 13.14%) | 매년 1월 |
| 고용보험 근로자 부담 | 0.9% | 요율 개정 시 |
| 구직급여 1일 상·하한 | 68,100원 / 66,048원 | 매년 1월 (이직일 기준) |
| 법정 전월세 전환율 | 기준금리 + 2%p (2026-11-26부터 5.25%) | 한국은행 기준금리 변경 시 |
| 소득세 기본세율 | 6~45% (8구간) | 세법 개정 시 |
| 자동차 취득세율 | 승용 7% · 경차 4% · 승합·화물 5% | 세법 개정 시 (경차 감면 2027-12-31, 전기차 감면 2026-12-31) |
| 자동차세 | cc당 80·140·200원 + 지방교육세 30%, 차령 3년차부터 최대 50% 경감 | 세법 개정 시 |
| 카드 소득공제 | 신용 15%·체크·현금 30%·전통시장·대중교통 40%, 최저사용금액 25%, 기본 한도 300만·250만 원(자녀 가산) | 세법 개정 시 (대중교통 우대는 2026년 귀속까지) |
| 해외주식 양도소득세 | 기본공제 250만 원, 세율 22%(양도소득세 20% + 지방소득세 2%), 다음 해 5월 1~31일 확정신고 | 세법 개정 시 |
| 중도상환수수료 | 원금 × 수수료율 × 잔여기간 ÷ 약정기간(보통 3년) | 상품·은행별 약정에 따라 다름 |

## 라이선스·면책

계산 결과는 참고용이며 법률·세무·투자 자문이 아닙니다. 실제 금액은 계약서와 해당 기관의 고지가 우선합니다. 자세한 내용은 `terms.html`을 참고하세요.
