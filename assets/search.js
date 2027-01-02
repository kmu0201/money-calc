/* 생활·금융 간편계산기 — 메인 통합 검색 (동의어·초성·띄어쓰기 무시)
 *  - 검색 대상: 메인에 노출하는 계산기 40종 + 실전 가이드 26편
 *  - 사용자 입력은 textContent로만 화면에 표시합니다 (innerHTML 미사용)
 */
(function (root) {
  "use strict";

  var ITEMS = [
    {
      id: "dsr", kind: "계산기", order: 1,
      title: "스트레스 DSR · 주담대 한도 계산기", href: "./dsr.html",
      desc: "연소득·금리·지역으로 스트레스 DSR 반영 주담대 한도와 월 상환액을 계산합니다.",
      keywords: ["DSR", "스트레스 DSR", "스트레스DSR", "주담대", "주택담보대출", "대출 한도", "대출한도", "영끌", "신용대출", "LTV", "대출규제", "한도", "디에스알"]
    },
    {
      id: "loan", kind: "계산기", order: 2,
      title: "대출 이자 계산기", href: "./loan.html",
      desc: "원리금균등·원금균등·만기일시·체증식 상환별 월 납입액과 총이자, 중도상환수수료.",
      keywords: ["대출 이자", "대출이자", "이자", "원리금균등", "원금균등", "만기일시", "체증식", "중도상환수수료", "상환 스케줄"]
    },
    {
      id: "refinance", kind: "계산기", order: 3,
      title: "대환(갈아타기) 손익분기 계산기", href: "./refinance.html",
      desc: "중도상환수수료·부대비용까지 넣어 갈아타기가 유리한지, 몇 개월 차에 본전인지 계산합니다.",
      keywords: ["대환", "갈아타기", "대환대출", "중도상환수수료", "손익분기", "이자 절감", "금리인하요구권"]
    },
    {
      id: "realestate-tax", kind: "계산기", order: 4,
      title: "부동산 취득세 · 중개보수(복비) 계산기", href: "./realestate-tax.html",
      desc: "매매 취득세·지방교육세·농어촌특별세와 매매·전세·월세 중개보수 상한(복비)을 계산합니다.",
      keywords: ["취득세", "중개보수", "중개수수료", "복비", "부동산", "아파트", "매매", "전세", "월세", "생애최초", "농어촌특별세", "지방교육세", "다주택", "조정대상지역", "환산보증금"]
    },
    {
      id: "gift-tax", kind: "계산기", order: 5,
      title: "증여세 · 면제한도 계산기", href: "./gift-tax.html",
      desc: "관계별 10년 증여재산 공제, 혼인·출산 1억 공제, 누진세율과 세대생략 할증을 반영합니다.",
      keywords: ["증여세", "증여", "면제한도", "증여공제", "부모님", "자녀", "혼인증여", "결혼", "출산", "세대생략", "할증", "배우자", "손자", "사전증여"]
    },
    {
      id: "freelance-tax", kind: "계산기", order: 6,
      title: "프리랜서 원천징수 환급 · 종합소득세 계산기 (3.3%·2.2%)", href: "./freelance-tax.html",
      desc: "지급 연도별 원천징수(2026년 3.3%·2027년 2.2%)와 업종별 단순경비율로 5월 종합소득세 환급·추가 납부액을 계산합니다.",
      keywords: ["프리랜서", "3.3", "3.3%", "2.2", "2.2%", "원천징수", "알바세금", "종소세", "종합소득세", "환급", "단순경비율", "사업소득", "5월", "프리랜서세금"]
    },
    {
      id: "card", kind: "계산기", order: 7,
      title: "연말정산 카드 소득공제 계산기", href: "./card.html",
      desc: "총급여 25% 문턱부터 신용·체크·전통시장·대중교통 공제액과 절세 팁까지.",
      keywords: ["연말정산", "카드", "신용카드", "체크카드", "현금영수증", "전통시장", "대중교통", "소득공제", "25%", "카드공제"]
    },
    {
      id: "overseas-stock-tax", kind: "계산기", order: 8,
      title: "해외주식 양도소득세 계산기", href: "./overseas-stock-tax.html",
      desc: "해외주식 양도차익·차손 통산, 250만 원 기본공제와 22% 세율로 예상 세액을 계산합니다.",
      keywords: ["해외주식", "양도소득세", "양도세", "미국주식", "서학개미", "주식세금", "250만", "손익통산", "5월", "주식"]
    },
    {
      id: "jeonse", kind: "계산기", order: 9,
      title: "전월세 전환율 계산기", href: "./jeonse.html",
      desc: "보증금을 월세로, 월세를 보증금으로. 법정 전환율 상한과 실제 전환율을 비교합니다.",
      keywords: ["전월세", "전세", "월세", "전환율", "보증금", "반전세", "5.25", "전세자금"]
    },
    {
      id: "car", kind: "계산기", order: 10,
      title: "자동차 취득세·월 유지비 계산기", href: "./car.html",
      desc: "중고차 매입가·시가표준액으로 취득세와 감면액, 자동차세, 월 평균 유지비까지.",
      keywords: ["자동차", "중고차", "차세금", "자동차세", "취득세", "경차", "전기차", "유지비", "연비", "차"]
    },
    {
      id: "salary", kind: "계산기", order: 11,
      title: "연봉 실수령액 계산기", href: "./salary.html",
      desc: "2027년 4대보험 요율(국민연금 10%·고용보험 2.0%)과 근로소득세를 반영한 월 실수령액과 공제 내역.",
      keywords: ["연봉", "실수령액", "월급", "세후", "4대보험", "연봉실수령", "식대", "비과세", "월급실수령"]
    },
    {
      id: "severance", kind: "계산기", order: 12,
      title: "퇴직금 계산기", href: "./severance.html",
      desc: "입사일·퇴사일만 넣으면 평균임금과 퇴직금, 퇴직소득세까지 세전·세후로.",
      keywords: ["퇴직금", "퇴사", "IRP", "퇴직소득세", "평균임금", "연차수당"]
    },
    {
      id: "unemployment", kind: "계산기", order: 13,
      title: "실업급여 계산기", href: "./unemployment.html",
      desc: "나이와 고용보험 가입기간으로 예상 1일 급여, 수급일수, 총 수령액을 확인하세요.",
      keywords: ["실업급여", "구직급여", "수급일수", "고용보험", "퇴사", "180일"]
    },
    {
      id: "duty-calc", kind: "계산기", order: 14,
      title: "해외직구 관세·부가세 계산기", href: "./duty-calc.html",
      desc: "물품가격·운송비·보험료와 배송 방식(우편·특송), 품목군, 과세환율로 면세 한도와 관세·부가세를 계산합니다.",
      keywords: ["해외직구", "직구", "관세", "부가세", "면세", "150달러", "200달러", "간이세율", "특송", "우편물", "통관", "택스프리", "알리", "알리익스프레스", "아마존", "과세환율", "CIF", "관세청", "직구관세", "면세한도"]
    },
    {
      id: "weekly-holiday-pay", kind: "계산기", order: 15,
      title: "주휴수당 · 최저임금 계산기 (2027)", href: "./weekly-holiday-pay.html",
      desc: "시급·주 근무일수·1일 소정근로시간·개근 여부로 주휴수당(주·월)과 주급·월급, 2027년 최저임금 10,700원(2026년 선택) 충족 여부를 계산합니다.",
      keywords: ["주휴수당", "주휴수당계산기", "주휴", "최저임금", "2027최저임금", "2026최저임금", "최저임금계산기", "10700", "10,700", "10320", "10,320", "시급", "시급계산기", "주급", "알바", "아르바이트", "알바월급", "15시간", "개근", "209시간", "주40시간"]
    },
    {
      id: "annual-leave", kind: "계산기", order: 16,
      title: "연차 일수 · 연차수당 계산기", href: "./annual-leave.html",
      desc: "입사일과 기준일로 근로기준법 제60조 발생 연차 일수와 통상임금 기준 1일 통상임금·미사용 연차수당을 계산합니다.",
      keywords: ["연차", "연차계산기", "연차일수", "연차수당", "연차수당계산기", "근로기준법", "60조", "1년미만", "연차휴가", "통상임금", "미사용연차", "입사일", "최대25일"]
    },
    {
      id: "char-counter", kind: "계산기", order: 17,
      title: "글자수 세기 (자소서·보고서·바이트)", href: "./char-counter.html",
      desc: "공백 포함·제외 글자수, UTF-8·EUC-KR(한글 2바이트) 바이트, 단어·줄·문장 수, 읽기 시간과 목표 글자수 진행 바를 실시간으로 셉니다.",
      keywords: ["글자수", "글자수세기", "글자수계산기", "자소서", "자기소개서", "바이트", "바이트계산", "EUC-KR", "UTF-8", "공백제외", "공백포함", "단어수", "문장수", "보고서", "글자수카운터", "자소서글자수"]
    },
    {
      id: "yearend-card", kind: "계산기", order: 18,
      title: "연말정산 카드 25% 황금비율 · 공제 체크기", href: "./yearend-card.html",
      desc: "총급여 25% 최저사용금액과 문턱까지 남은 금액, 카드 추천 비율(황금비율), 예상 소득공제액과 핵심 공제 체크리스트를 한 화면에.",
      keywords: ["카드 황금비율", "황금비율", "25% 황금비율", "연말정산 카드", "최저사용금액", "25% 문턱", "문턱", "카드 비율", "신용카드 체크카드 비율", "카드 추천", "연말정산 공제", "공제 체크리스트", "체크리스트", "의료비 세액공제", "월세 세액공제", "청약저축", "중소기업 청년", "연말정산"]
    },
    {
      id: "rent-deduction", kind: "계산기", order: 19,
      title: "월세 세액공제 계산기 (2026년 귀속)", href: "./rent-deduction.html",
      desc: "총급여와 월세로 월세 세액공제액(17%·15%, 연 1,000만 원 한도)과 지방소득세 포함 절세액, 표준세액공제와의 차이를 계산합니다.",
      keywords: ["월세세액공제", "월세 세액공제", "월세공제", "월세 세액공제 계산기", "연말정산 월세", "무주택 세대주", "월세 1000만", "월세 1천만", "전입신고", "표준세액공제", "월세 소득공제", "임대차계약서", "2026년 귀속"]
    },
    {
      id: "yearend-checklist", kind: "계산기", order: 20,
      title: "연말정산 간소화 누락 서류 체크리스트", href: "./yearend-checklist.html",
      desc: "2027년 1월 15일 간소화 개통에 맞춰 안경·콘택트렌즈, 월세, 교복, 학원비, 기부금, 장애인 증명서, 난임·산후조리원 영수증 등 누락 서류 18가지를 체크·인쇄합니다.",
      keywords: ["연말정산 간소화", "간소화 누락", "누락 서류", "연말정산 체크리스트", "안경 의료비", "콘택트렌즈 의료비", "교복 구입비", "미취학 학원비", "예체능 학원비", "기부금 영수증", "장애인 증명서", "난임 시술비", "산후조리원", "간소화 서비스", "1월 15일"]
    },
    {
      id: "overtime-pay", kind: "계산기", order: 21,
      title: "연장·야간·휴일근로수당 계산기", href: "./overtime-pay.html",
      desc: "통상시급(또는 월급 ÷ 209)과 연장·야간·휴일근로 시간으로 근로기준법 제56조 가산수당(연장 1.5배·야간 0.5배·휴일 1.5배·2배)을 계산합니다.",
      keywords: ["연장근로수당", "야간근로수당", "휴일근로수당", "가산수당", "연장수당", "야간수당", "휴일수당", "잔업수당", "1.5배", "2배", "통상시급", "209시간", "근로기준법 56조", "5인 미만", "설날 연휴", "2027 설날"]
    },

    {
      id: "subscription-score", kind: "계산기", order: 22,
      title: "주택청약 가점 계산기", href: "./subscription-score.html",
      desc: "무주택기간·부양가족 수·청약통장 가입기간으로 84점 만점 청약 가점과 1년 뒤 예상 점수를 계산합니다.",
      keywords: ["주택청약가점", "청약가점", "청약가점계산기", "청약", "가점제", "추첨제", "무주택기간", "부양가족수", "청약통장", "주택청약종합저축", "84점", "청약커트라인"]
    },
    {
      id: "electricity-bill", kind: "계산기", order: 23,
      title: "전기요금 누진세 계산기", href: "./electricity-bill.html",
      desc: "한전 주택용 누진 3단계 요금과 기후환경·연료비조정요금, 부가세·전력기금을 더한 예상 청구금액과 다음 구간까지 남은 양을 계산합니다.",
      keywords: ["전기요금", "전기세", "누진세", "전기요금계산기", "전기세계산기", "한전", "주택용전력", "저압", "고압", "슈퍼유저", "기후환경요금", "연료비조정요금", "하계누진제"]
    },
    {
      id: "isa-tax-compare", kind: "계산기", order: 24,
      title: "ISA 절세 계산기 (일반형·서민형)", href: "./isa-tax-compare.html",
      desc: "일반 계좌 15.4%와 ISA(일반형 200만·서민형 400만 원 비과세, 초과분 9.9%)의 세금과 절세액을 비교합니다.",
      keywords: ["ISA", "ISA계산기", "ISA절세", "ISA절세계산기", "개인종합자산관리계좌", "비과세", "서민형", "일반형", "9.9%", "15.4%", "생산적금융ISA", "ISA연금전환"]
    },
    {
      id: "severance-irp-compare", kind: "계산기", order: 25,
      title: "퇴직금 vs IRP 연금 세금 비교 계산기", href: "./severance-irp-compare.html",
      desc: "일시금 퇴직소득세와 IRP 연금 수령(10년 30%·20년 40%·50% 감면) 세금, 운용수익을 비교합니다.",
      keywords: ["퇴직금 IRP", "IRP 연금", "퇴직소득세", "퇴직소득세 감면", "연금수령", "연금소득세", "퇴직금 세금", "퇴직금 일시금", "IRP 감면"]
    },
    {
      id: "car-finance-compare", kind: "계산기", order: 26,
      title: "자동차 할부·리스·장기렌트 비교 계산기", href: "./car-finance-compare.html",
      desc: "할부·리스·장기렌트의 3~5년 총비용(TCO)과 월 체감 비용을 한눈에 비교합니다.",
      keywords: ["자동차 할부", "자동차 리스", "장기렌트", "리스 계산기", "렌트 계산기", "할부 계산기", "자동차할부리스", "TCO", "잔존가치", "리스료"]
    },
    {
      id: "salary-table", kind: "계산기", order: 27,
      title: "연봉별 실수령액 표 (2027년)", href: "./salary-table.html",
      desc: "연봉 2,400만~1억 5,000만 원을 100만 원 단위로 정리한 2027년 월 실수령액·공제 표입니다.",
      keywords: ["연봉별 실수령액 표", "연봉표", "실수령액 표", "2027 실수령액", "5000만원 실수령액", "1억 실수령액", "연봉별", "월급표", "공제표"]
    },
    {
      id: "report", kind: "계산기", order: 28,
      title: "내 상황 한 장 리포트 (A4 PDF)", href: "./report.html",
      desc: "연봉·고정지출·주거·자동차 할부·저축 목표를 넣으면 월 저축 여력과 목표 달성 기간을 A4 한 장으로 정리합니다.",
      keywords: ["내 상황 리포트", "한 장 리포트", "가계 요약", "월 저축 여력", "저축 목표", "고정지출", "A4 리포트", "PDF 리포트", "가계부 요약", "재무 리포트"]
    },

    {
      id: "payslip-check", kind: "계산기", order: 29,
      title: "급여명세서 역검증기 — 국민연금·건강보험·소득세 대조", href: "./payslip-check.html",
      desc: "월 급여·비과세·부양가족과 실제 명세서의 4대보험·소득세·지방소득세·주휴·연장·야간수당을 항목별로 대조합니다.",
      keywords: ["급여명세서", "급여명세서 역검증", "급여명세서 확인", "명세서 검증", "4대보험", "국민연금", "건강보험", "장기요양보험", "고용보험", "소득세", "지방소득세", "과다 공제", "원천징수", "부양가족", "비과세", "급여 공제"]
    },
    {
      id: "date-calc", kind: "계산기", order: 30,
      title: "만나이·D-day·날짜 차이·영업일 계산기", href: "./date-calc.html",
      desc: "생년월일로 만나이와 다음 생일 D-day, 두 날짜의 차이와 주말 제외 영업일, N영업일 뒤 날짜를 계산합니다.",
      keywords: ["만나이", "만나이 계산기", "만나이 계산", "D-day", "디데이", "디데이 계산기", "날짜 계산기", "날짜 차이", "날짜계산", "영업일", "영업일 계산기", "워킹데이", "생후 일수", "다음 생일"]
    },
    {
      id: "percent", kind: "계산기", order: 31,
      title: "퍼센트·증감률·할인율 계산기", href: "./percent.html",
      desc: "값의 N%, 퍼센트 증감률(변화율), 할인가와 중복 할인, 부분이 전체의 몇 %인지와 전체 금액 역산을 계산합니다.",
      keywords: ["퍼센트", "퍼센트 계산기", "퍼센트 계산", "증감률", "증감율", "변화율", "할인율", "할인 계산기", "중복 할인", "비율 계산", "퍼센트포인트", "%p", "프로 계산"]
    },
    {
      id: "vat", kind: "계산기", order: 32,
      title: "부가세 계산기 (VAT 10%) — 별도·포함 역산", href: "./vat.html",
      desc: "부가가치세 10%를 별도로 더하거나 합계금액에서 공급가액과 세액을 역산합니다.",
      keywords: ["부가세", "부가세 계산기", "VAT", "부가가치세", "부가세 별도", "부가세 포함", "공급가액", "세액", "합계금액", "부가세 역산", "세금계산서", "10% 부가세"]
    },
    {
      id: "unit-convert", kind: "계산기", order: 33,
      title: "평수·단위 변환기 (평↔㎡·길이·무게·온도·CBM)", href: "./unit-convert.html",
      desc: "평수와 제곱미터(㎡), 길이, 무게, 온도, 부피·CBM을 정확한 환산 계수로 변환합니다.",
      keywords: ["평수", "평수 계산기", "평수 변환", "평을 제곱미터로", "㎡ 평수", "1평 몇 제곱미터", "단위 변환", "단위 변환기", "길이 변환", "무게 변환", "온도 변환", "화씨 섭씨", "CBM", "CBM 계산기", "평수계산"]
    },
    {
      id: "bmi", kind: "계산기", order: 34,
      title: "BMI·기초대사량(BMR)·하루 권장 칼로리(TDEE) 계산기", href: "./bmi.html",
      desc: "아시아-태평양 기준 BMI, Mifflin-St Jeor 기초대사량(BMR), 활동량별 하루 권장 칼로리(TDEE)를 계산합니다.",
      keywords: ["BMI", "BMI 계산기", "체질량지수", "비만도", "비만도 계산기", "기초대사량", "기초대사량 계산기", "BMR", "TDEE", "하루 권장 칼로리", "칼로리 계산기", "다이어트 칼로리", "아시아태평양"]
    },
    {
      id: "gpa", kind: "계산기", order: 35,
      title: "학점(GPA) 계산기·변환기 (4.5·4.3·100점)", href: "./gpa.html",
      desc: "과목별 학점과 등급 또는 100점 점수로 가중 평균 GPA와 4.5·4.3·100점 환산 점수를 계산합니다.",
      keywords: ["학점", "학점 계산기", "GPA", "GPA 계산기", "학점 환산", "GPA 변환", "4.5 만점", "4.3 만점", "100점 환산", "평점 평균", "학점 계산", "백분위 환산", "대학교 학점", "성적 계산기"]
    },
    {
      id: "yearend-refund", kind: "계산기", order: 36,
      title: "연말정산 환급금 계산기 (환급·추가 납부)", href: "./yearend-refund.html",
      desc: "총급여·부양가족·4대보험·카드 소득공제·월세·연금저축·의료비·기부금으로 과세표준부터 결정세액, 환급·추가 납부액을 계산합니다.",
      keywords: ["연말정산 환급금", "13월의 월급", "환급금", "연말정산 환급", "연말정산 계산기", "차감징수세액", "결정세액", "과세표준", "산출세액", "추가 납부", "기납부세액", "간이세액", "분납", "자녀세액공제", "9세 이상"]
    },
    {
      id: "medical-deduction", kind: "계산기", order: 37,
      title: "의료비 세액공제 계산기 — 총급여 3%·난임시술비 30%", href: "./medical-deduction.html",
      desc: "총급여 3% 초과 의료비에 15%(난임 30%·미숙아 20%)를 세금에서 빼 줍니다. 실손의료보험금을 차감하고 700만 원 한도를 반영합니다.",
      keywords: ["의료비 세액공제", "의료비 공제", "의료비", "총급여 3%", "실손의료보험금", "실손보험", "본인부담상한제", "난임시술비", "미숙아", "선천성이상아", "700만 원 한도", "안경", "콘택트렌즈", "산후조리원", "부모님 의료비", "산정특례"]
    },
    {
      id: "donation-tax", kind: "계산기", order: 38,
      title: "고향사랑기부금·기부금 세액공제 계산기", href: "./donation-tax.html",
      desc: "2026년 1월 1일 이후 고향사랑기부금 10만~20만 원 40%(지방세 포함 44%), 20만 원 초과 15%, 답례품 30%까지 계산합니다.",
      keywords: ["고향사랑기부금", "고향사랑기부제", "고향사랑", "기부금 세액공제", "기부금", "답례품", "44%", "40%", "100/110", "특별재난지역", "지정기부금", "특례기부금", "일반기부금"]
    },
    {
      id: "pension-tax", kind: "계산기", order: 39,
      title: "연금저축·IRP 세액공제 계산기 (2026년 귀속)", href: "./pension-tax.html",
      desc: "연금저축 600만 원·IRP 합산 900만 원 한도와 ISA 만기 전환 추가 한도로 세액공제액과 남은 한도를 계산합니다.",
      keywords: ["연금저축 세액공제", "연금저축", "IRP 세액공제", "연금계좌 세액공제", "연금계좌", "600만 원", "900만 원", "ISA 만기 전환", "ISA 전환", "15%", "12%", "16.5%", "13.2%", "남은 한도"]
    },

    {
      id: "guide-dsr", kind: "가이드", order: 21,
      title: "스트레스 DSR 가이드 — 2027년 가산금리·주담대 한도 계산법", href: "./guide-dsr.html",
      desc: "수도권·규제지역 3.0%p, 지방 0.75%p, 대출유형별 적용비율과 한도 계산 예시.",
      keywords: ["DSR", "스트레스DSR", "스트레스 DSR", "가산금리", "주담대", "주택담보대출", "대출한도", "영끌", "2027", "DSR 가이드"]
    },
    {
      id: "guide-realestate-tax", kind: "가이드", order: 22,
      title: "부동산 취득세·중개보수(복비) 가이드 — 세율표와 상한요율", href: "./guide-realestate-tax.html",
      desc: "취득세율표, 생애최초 감면 계산법, 매매·전월세 법정 복비 상한요율표, 부가세와 협의 팁.",
      keywords: ["취득세", "복비", "중개수수료", "중개보수", "생애최초", "상한요율", "아파트", "전세", "월세", "부동산", "가이드"]
    },
    {
      id: "guide-gift-tax", kind: "가이드", order: 23,
      title: "증여세 면제한도·세율 가이드 — 관계별 10년 공제·혼인출산 1억", href: "./guide-gift-tax.html",
      desc: "관계별 면제한도표, 혼인·출산 1억 공제 조건, 누진세율표, 세대생략 할증, 신고 기한 3개월.",
      keywords: ["증여세", "면제한도", "증여공제", "혼인증여", "출산", "세대생략", "할증", "부모님", "자녀", "배우자", "손자", "가이드"]
    },
    {
      id: "guide-freelance-tax", kind: "가이드", order: 24,
      title: "프리랜서 원천징수·종합소득세 환급 가이드 — 3.3%·2.2%와 단순경비율", href: "./guide-freelance-tax.html",
      desc: "2026년 3.3%·2027년 2.2% 원천징수 구조, 5월 환급 절차, 인적용역 단순경비율표와 장부 신고 비교.",
      keywords: ["프리랜서", "3.3", "3.3%", "2.2", "2.2%", "원천징수", "종소세", "종합소득세", "환급", "단순경비율", "알바세금", "5월", "가이드"]
    },
    {
      id: "guide-loan", kind: "가이드", order: 25,
      title: "대출 상환 전략 — 원리금균등·원금균등·체증식", href: "./guide-loan.html",
      desc: "상환 방식 4종의 총이자 차이와 중도상환수수료 손익분기, 금리인하요구권.",
      keywords: ["대출", "상환", "원리금균등", "원금균등", "만기일시", "체증식", "중도상환수수료", "대출 이자"]
    },
    {
      id: "guide-refinance", kind: "가이드", order: 26,
      title: "대환대출 갈아타기 — 중도상환수수료와 손익분기점 계산법", href: "./guide-refinance.html",
      desc: "순절감액·손익분기점 공식, 잔여기간 비례 중도상환수수료, 갈아타기 전 체크리스트.",
      keywords: ["대환", "갈아타기", "대환대출", "중도상환수수료", "손익분기", "금리인하요구권"]
    },
    {
      id: "guide-overseas-stock-tax", kind: "가이드", order: 27,
      title: "해외주식 양도소득세 — 손익통산·250만 원 공제·22%", href: "./guide-overseas-stock-tax.html",
      desc: "손익통산과 기본공제 250만 원, 22% 세율, 환차익 과세, 다음 해 5월 신고 기한.",
      keywords: ["해외주식", "양도소득세", "양도세", "미국주식", "서학개미", "250만", "손익통산", "주식세금"]
    },
    {
      id: "guide-jeonse", kind: "가이드", order: 28,
      title: "전세 vs 월세 — 법정 전환율 5.25%", href: "./guide-jeonse.html",
      desc: "2027년 법정 전환율 5.25%의 근거와 계산법, 전세·월세 손익분기, 계약 전 체크리스트.",
      keywords: ["전월세", "전세", "월세", "전환율", "보증금", "반전세", "5.25"]
    },
    {
      id: "guide-car", kind: "가이드", order: 29,
      title: "자동차 취득세와 유지비 — 경차·전기차 감면, 자동차세", href: "./guide-car.html",
      desc: "중고차 과세표준, 경차 75만·전기차 90만 원 감면(2029-12-31까지), 자동차세 차령 경감과 월 유지비.",
      keywords: ["자동차", "중고차", "차세금", "자동차세", "취득세", "경차", "전기차", "유지비"]
    },
    {
      id: "guide-card", kind: "가이드", order: 30,
      title: "2026년 귀속 연말정산 카드 소득공제 — 공제율·한도와 계산 순서", href: "./guide-card.html",
      desc: "총급여 25% 최저사용금액 차감 순서, 자녀별 기본 한도, 전통시장·대중교통 추가 한도.",
      keywords: ["연말정산", "카드", "신용카드", "체크카드", "현금영수증", "소득공제", "25%", "카드공제"]
    },
    {
      id: "guide-salary", kind: "가이드", order: 31,
      title: "2027 연봉 실수령액 변화와 4대보험·비과세 식대", href: "./guide-salary.html",
      desc: "2027년 국민연금 10%·고용보험 2.0% 인상 폭, 연봉별 실수령액, 식대 20만 원 비과세.",
      keywords: ["연봉", "실수령액", "월급", "세후", "4대보험", "식대", "비과세"]
    },
    {
      id: "guide-severance", kind: "가이드", order: 32,
      title: "퇴직금 계산 기준과 퇴직소득세·IRP 절세", href: "./guide-severance.html",
      desc: "평균임금에 상여금·연차수당을 반영하는 법, 퇴직소득세 계산, IRP 과세이연과 30% 감면.",
      keywords: ["퇴직금", "퇴사", "IRP", "퇴직소득세", "평균임금", "연차수당"]
    },
    {
      id: "guide-unemployment", kind: "가이드", order: 33,
      title: "2027 실업급여 수급 조건과 지급액 — 구직급여 상·하한", href: "./guide-unemployment.html",
      desc: "2027년 상한 70,568원·하한 68,480원, 180일과 이직사유 기준, 수급일수 120~270일.",
      keywords: ["실업급여", "구직급여", "수급일수", "고용보험", "180일", "상한 70568"]
    },
    {
      id: "guide-duty-calc", kind: "가이드", order: 34,
      title: "해외직구 관세·부가세 가이드 — 면세 150·200달러, 우편 간이세율·특송 차이", href: "./guide-duty-calc.html",
      desc: "면세 기준 150달러(미국산 특송 200달러), 과세가격 CIF, 우편물 간이세율과 특송 차이, 과세환율.",
      keywords: ["해외직구", "직구", "관세", "부가세", "면세", "150달러", "200달러", "간이세율", "특송", "우편물", "과세환율", "택스프리", "알리", "아마존"]
    },
    {
      id: "guide-weekly-holiday-pay", kind: "가이드", order: 35,
      title: "주휴수당 계산법 — 조건·2027 최저임금 10,700원·209시간 정리", href: "./guide-weekly-holiday-pay.html",
      desc: "주휴수당 3가지 조건, 주휴시간 계산식, 2027년 최저임금 10,700원·월 환산 2,236,300원(209시간), 근무 형태별 예시와 자주 하는 실수.",
      keywords: ["주휴수당", "주휴수당 계산법", "주휴수당 조건", "15시간", "최저임금", "10700", "209시간", "알바", "개근", "5인 미만", "가이드"]
    },
    {
      id: "guide-annual-leave", kind: "가이드", order: 36,
      title: "연차 계산법 — 근로기준법 제60조 연차 일수·연차수당 정리", href: "./guide-annual-leave.html",
      desc: "근로기준법 제60조 연차 발생 기준, 근속연수별 연차 일수표, 1년 미만 신입사원 연차, 1일 통상임금과 연차수당, 소멸·회계연도 기준.",
      keywords: ["연차", "연차 계산법", "연차 발생 기준", "근로기준법 60조", "1년 미만", "연차수당", "통상임금", "209시간", "최대 25일", "회계연도", "연차 소멸", "가이드"]
    },
    {
      id: "guide-subscription-score", kind: "가이드", order: 37,
      title: "주택청약 가점 84점 — 무주택 32·부양 35·통장 17", href: "./guide-subscription-score.html",
      desc: "무주택기간·부양가족·청약통장 배점표와 30세 미만 0점, 배우자 통장 3점 합산, 2026년 개정 부양가족 요건.",
      keywords: ["주택청약", "청약 가점", "84점", "무주택기간", "부양가족", "청약통장", "별표1", "배우자 통장", "30세", "청약홈", "가이드", "청약가점", "가점계산", "청약 점수"]
    },
    {
      id: "guide-electricity-bill", kind: "가이드", order: 38,
      title: "전기요금 누진세 구간과 절약법 — 주택용 3단계·슈퍼유저", href: "./guide-electricity-bill.html",
      desc: "주택용 전력 누진 3단계 구간과 기본요금·전력량요금, 기후환경·연료비조정요금, 부가세·전력기금 계산 순서.",
      keywords: ["전기요금", "누진세", "주택용 전력", "200kWh", "400kWh", "슈퍼유저", "한전", "기후환경요금", "연료비조정", "전력기금", "가이드", "전기세", "전기요금 계산", "누진세 계산"]
    },
    {
      id: "guide-yearend-card", kind: "가이드", order: 39,
      title: "연말정산 카드 25% 공제 전략 — 최저사용금액·황금비율", href: "./guide-yearend-card.html",
      desc: "총급여 25% 문턱과 신용 15%·체크 30%·전통시장·대중교통 40%, 자녀 가산 한도와 2027년 사용분 변경.",
      keywords: ["연말정산", "카드 소득공제", "최저사용금액", "25%", "황금비율", "신용카드 15%", "체크카드 30%", "전통시장", "대중교통", "한도", "가이드", "카드공제", "연말정산 카드"]
    },
    {
      id: "guide-rent-deduction", kind: "가이드", order: 40,
      title: "월세 세액공제 조건·한도·서류 — 2026년 귀속 17%·15%", href: "./guide-rent-deduction.html",
      desc: "무주택 세대주 3가지 요건과 공제율 17%·15%, 연 1,000만 원 한도, 표준세액공제 비교, 제출 서류.",
      keywords: ["월세 세액공제", "월세 공제", "무주택 세대주", "17%", "15%", "1000만원", "표준세액공제", "13만원", "월세 서류", "국민주택규모", "가이드", "월세공제", "월세 세액공제 계산"]
    },
    {
      id: "guide-isa-tax", kind: "가이드", order: 41,
      title: "ISA 중개형 절세·만기 전환 전략 — 200만·400만 비과세와 9.9%", href: "./guide-isa-tax.html",
      desc: "ISA 비과세 한도와 9.9% 분리과세, 일반 계좌 15.4%와의 차이, 납입한도와 만기 연금 전환 세액공제.",
      keywords: ["ISA", "중개형 ISA", "비과세 200만", "서민형 400만", "9.9%", "15.4%", "손익통산", "과세이연", "연금 전환", "생산적금융 ISA", "가이드", "ISA계좌", "절세계좌", "ISA 세금"]
    },
    {
      id: "guide-vat", kind: "가이드", order: 42,
      title: "부가세(VAT 10%) 별도·포함 계산과 세금계산서", href: "./guide-vat.html",
      desc: "부가세 10% 별도 계산과 합계금액에서 공급가액 역산, 세금계산서 기재사항과 끝수 처리 차이.",
      keywords: ["부가세", "VAT", "10%", "부가세 별도", "부가세 포함", "공급가액", "합계금액", "세금계산서", "전자세금계산서", "간이과세", "가이드", "부가세계산", "VAT계산", "부가세 역산"]
    },
    {
      id: "guide-overtime-pay", kind: "가이드", order: 43,
      title: "연장·야간·휴일근로수당 계산법 — 근로기준법 제56조 1.5배·2배", href: "./guide-overtime-pay.html",
      desc: "연장 1.5배·야간 가산 0.5배·휴일 8시간 초과 2배 구조와 209시간 통상시급, 5인 미만 적용 여부, 2027년 설 연휴 예시.",
      keywords: ["연장근로수당", "야간근로수당", "휴일근로수당", "근로기준법 56조", "1.5배", "2배", "통상시급", "209시간", "5인 미만", "설날 연휴", "가이드", "연장수당", "야간수당", "휴일수당", "가산수당"]
    },
    {
      id: "guide-severance-irp", kind: "가이드", order: 44,
      title: "퇴직금 일시금 vs IRP 연금 세금 비교 — 30%·40%·50% 감면", href: "./guide-severance-irp.html",
      desc: "일시금 퇴직소득세 계산 구조와 IRP 연금 수령 시 감면율, 운용수익 연금소득세, 55세·5년 요건과 중도해지 불이익.",
      keywords: ["퇴직금", "IRP", "퇴직소득세", "연금 수령", "30% 감면", "40% 감면", "50% 감면", "근속연수 공제", "환산급여", "연금소득세", "가이드", "IRP세금", "연금수령", "퇴직연금"]
    },
    {
      id: "guide-payslip-check", kind: "가이드", order: 45,
      title: "급여명세서 4대보험·세금 직접 확인하는 법 — 2027 요율 대조", href: "./guide-payslip-check.html",
      desc: "2027년 근로자 요율(국민연금 5%·건강 3.595%·장기요양 13.90%·고용 1.0%)로 명세서 공제액을 항목별 대조하는 방법.",
      keywords: ["급여명세서", "4대보험", "국민연금 5%", "건강보험 3.595%", "장기요양", "고용보험 1%", "지방소득세", "임금명세서", "간이세액표", "역검증", "가이드", "명세서확인", "4대보험계산", "급여 공제"]
    },
    {
      id: "guide-car-finance", kind: "가이드", order: 46,
      title: "자동차 할부·장기렌트·리스 선택 기준 — TCO로 비교하기", href: "./guide-car-finance.html",
      desc: "월 납입금이 아니라 계약 기간 총비용(TCO)으로 비교하는 방법과 취득세·자동차세, 잔존가치, 2027년 전기차 감면.",
      keywords: ["자동차 할부", "리스", "장기렌트", "TCO", "총비용", "취득세 7%", "자동차세", "전기차 90만", "잔존가치", "반납 인수", "가이드", "자동차리스", "렌트비교"]
    }
  ];

  /* 한글 초성(호환용 자모) */
  var CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
  var HANGUL_RE = /[\uAC00-\uD7A3\u3131-\u314E]/;

  function normalize(s) {
    return String(s == null ? "" : s).toLowerCase()
      .replace(/[\s\u00a0\u3000·.,\/\\\-_+()\[\]{}'"`~!@#$%^&*?:;<>|]/g, "");
  }

  /* 한글 음절은 초성으로, 호환용 자모는 그대로 이어 붙인다. 그 외 문자는 normalize */
  function toChoseong(s) {
    var t = String(s == null ? "" : s);
    var out = "";
    for (var i = 0; i < t.length; i++) {
      var code = t.charCodeAt(i);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        out += CHO[Math.floor((code - 0xAC00) / 588)];
      } else if (code >= 0x3131 && code <= 0x314E) {
        out += t.charAt(i);
      } else {
        out += normalize(t.charAt(i));
      }
    }
    return out;
  }

  function scoreText(item, rawQuery) {
    var q = normalize(rawQuery);
    if (!q) return 0;
    var title = normalize(item.title);
    var kw = item.keywords.map(normalize).join("|");
    var desc = normalize(item.desc || "");
    var score = 0;

    if (title === q) score = 120;
    else if (title.indexOf(q) === 0) score = Math.max(score, 90);
    else if (title.indexOf(q) !== -1) score = Math.max(score, 75);
    if (kw.indexOf(q) !== -1) score = Math.max(score, 60);
    if (desc.indexOf(q) !== -1) score = Math.max(score, 40);

    /* 초성·자모 검색: 질문에 한글/자모가 있을 때만 */
    if (HANGUL_RE.test(rawQuery)) {
      var qCho = toChoseong(rawQuery);
      if (qCho.length >= 2 && normalize(qCho).length >= 2) {
        var titleCho = toChoseong(item.title);
        var kwCho = item.keywords.map(toChoseong).join("|");
        if (titleCho.indexOf(qCho) !== -1) score = Math.max(score, 55);
        if (kwCho.indexOf(qCho) !== -1) score = Math.max(score, 45);
      }
    }
    return score;
  }

  function scoreItem(item, rawQuery) {
    var best = scoreText(item, rawQuery);
    /* 여러 단어로 입력하면 모든 단어가 들어맞는 항목도 찾는다 (예: "단순경비율 가이드") */
    var tokens = String(rawQuery == null ? "" : rawQuery).trim().split(/[\s,·\/]+/).filter(Boolean);
    if (tokens.length > 1) {
      var minScore = Infinity;
      for (var i = 0; i < tokens.length; i++) {
        var ts = scoreText(item, tokens[i]);
        if (ts <= 0) { minScore = 0; break; }
        if (ts < minScore) minScore = ts;
      }
      if (minScore > 0 && minScore !== Infinity) best = Math.max(best, minScore);
    }
    /* 계산기(도구)를 가이드보다 먼저 노출 */
    if (best > 0) best += item.kind === "계산기" ? 12 : -12;
    return best;
  }

  function search(rawQuery, limit) {
    var q = normalize(rawQuery);
    if (!q) return [];
    var scored = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var s = scoreItem(ITEMS[i], rawQuery);
      if (s > 0) scored.push({ item: ITEMS[i], score: s });
    }
    scored.sort(function (a, b) { return (b.score - a.score) || (a.item.order - b.item.order); });
    var out = [];
    var max = limit || 8;
    for (var j = 0; j < scored.length && j < max; j++) out.push(scored[j].item);
    return out;
  }

  /* 추천 검색어 후보: 계산기 40종 키워드·동의어 풀에서 뽑아 카드 우선순위 순으로 정렬 */
  var SUGGESTIONS = [
    /* DSR */
    "스트레스 DSR", "DSR", "주담대", "주택담보대출", "대출 한도", "대출규제",
    "신용대출", "영끌", "LTV", "디에스알",
    /* 대출 이자 */
    "대출 이자", "대출", "원리금균등", "원금균등", "만기일시", "체증식",
    "중도상환수수료", "상환 스케줄", "이자",
    /* 대환 */
    "대환", "대환대출", "갈아타기", "손익분기", "이자 절감", "금리인하요구권",
    /* 취득세·중개보수 */
    "취득세", "중개보수", "중개수수료", "복비", "부동산", "아파트", "매매",
    "생애최초", "농어촌특별세", "지방교육세", "다주택", "조정대상지역", "환산보증금",
    /* 증여세 */
    "증여세", "증여", "혼인증여", "면제한도", "증여공제", "세대생략", "사전증여",
    "부모님", "자녀", "배우자", "결혼", "출산", "손자", "할증",
    /* 프리랜서 원천징수 */
    "프리랜서", "프리랜서세금", "3.3%", "2.2%", "2.2", "원천징수", "종소세", "종합소득세", "알바세금",
    "단순경비율", "사업소득", "환급",
    /* 연말정산 카드 소득공제 */
    "연말정산", "카드공제", "신용카드", "체크카드", "현금영수증", "전통시장",
    "대중교통", "소득공제", "카드",
    /* 해외주식 양도소득세 */
    "해외주식", "양도소득세", "양도세", "미국주식", "서학개미", "주식세금", "손익통산",
    /* 전월세 전환율 */
    "전월세", "전세", "월세", "전환율", "보증금", "반전세", "전세자금",
    /* 자동차 */
    "자동차", "자동차세", "중고차", "경차", "전기차", "유지비", "차세금",
    /* 연봉 실수령액 */
    "연봉", "연봉 실수령", "실수령액", "월급", "세후", "4대보험", "식대", "비과세", "월급 실수령",
    /* 퇴직금 */
    "퇴직금", "퇴사", "IRP", "퇴직소득세", "평균임금", "연차수당",
    /* 실업급여 */
    "실업급여", "구직급여", "수급일수", "고용보험",
    /* 해외직구 관세·부가세 */
    "해외직구", "직구", "관세", "부가세", "면세", "간이세율", "특송", "알리", "아마존", "택스프리", "과세환율",
    /* 주휴수당·최저임금 */
    "주휴수당", "주휴수당계산기", "최저임금", "2027최저임금", "10700", "시급", "시급계산기", "주급", "알바", "아르바이트",
    "알바월급", "15시간", "개근", "209시간",
    /* 연차 */
    "연차", "연차계산기", "연차일수", "연차수당계산기", "근로기준법", "1년미만", "연차휴가", "통상임금", "미사용연차",
    /* 글자수 세기 */
    "글자수", "글자수세기", "글자수계산기", "자소서", "자기소개서", "바이트", "바이트계산", "EUC-KR", "UTF-8",
    "공백제외", "공백포함", "단어수", "문장수", "보고서", "자소서글자수",
    /* 주택청약 가점 */
    "주택청약가점", "청약가점", "청약가점계산기", "청약", "가점제", "청약통장",
    /* 전기요금 누진세 */
    "전기요금", "전기세", "누진세", "전기요금계산기", "한전", "슈퍼유저",
    /* ISA */
    "ISA", "ISA계산기", "ISA절세", "서민형", "생산적금융ISA",
    /* 퇴직금 vs IRP */
    "IRP 연금", "퇴직소득세 감면", "연금수령", "연금소득세",
    /* 자동차 할부·리스·렌트 */
    "자동차 리스", "자동차 할부", "장기렌트", "리스 계산기", "렌트 계산기", "잔존가치",
    /* 급여명세서 역검증기 */
    "급여명세서", "급여명세서 역검증", "급여명세서 확인", "국민연금", "건강보험", "장기요양보험", "소득세", "지방소득세", "과다 공제",
    /* 만나이·날짜 */
    "만나이", "만나이 계산기", "디데이", "D-day", "날짜 계산기", "날짜 차이", "영업일", "영업일 계산기",
    /* 퍼센트 */
    "퍼센트", "퍼센트 계산기", "증감률", "증감율", "변화율", "할인율", "할인 계산기", "비율 계산", "퍼센트포인트",
    /* 부가세 */
    "부가세 계산기", "VAT", "부가가치세", "공급가액", "부가세 역산", "세금계산서",
    /* 단위 변환 */
    "평수", "평수 계산기", "㎡ 평수", "1평", "단위 변환", "단위 변환기", "길이 변환", "무게 변환", "온도 변환", "화씨", "CBM", "CBM 계산기",
    /* BMI·칼로리 */
    "BMI", "BMI 계산기", "체질량지수", "비만도", "기초대사량", "BMR", "TDEE", "칼로리 계산기", "하루 권장 칼로리",
    /* 학점 */
    "학점 계산기", "GPA", "GPA 계산기", "학점 환산", "4.5 만점", "4.3 만점", "100점 환산", "평점 평균",
    /* 2026년 귀속 연말정산 4종 */
    "연말정산 환급금", "13월의 월급", "환급금", "차감징수세액", "결정세액", "기납부세액", "분납",
    "의료비 세액공제", "의료비", "실손의료보험금", "난임시술비", "산후조리원", "안경",
    "고향사랑기부금", "고향사랑기부제", "답례품", "특례기부금", "지정기부금",
    "연금저축 세액공제", "연금저축", "IRP 세액공제", "연금계좌 세액공제", "ISA 만기 전환"
  ];

  /* 초성(호환용 자모 ㄱ~ㅎ)만으로 입력된 질의인지 */
  var JAMO_ONLY_RE = /^[\u3131-\u314E]+$/;

  /* 실제 검색 결과가 1건 이상 있는 후보만 남기고, 정규화형·초성형을 미리 계산해 둔다 */
  function buildSuggestionIndex() {
    var seen = {};
    var list = [];
    for (var i = 0; i < SUGGESTIONS.length; i++) {
      var word = SUGGESTIONS[i];
      var key = normalize(word);
      if (!key || seen[key]) continue;
      if (search(word, 1).length === 0) continue;
      seen[key] = true;
      list.push({ word: word, key: key, cho: toChoseong(word) });
    }
    return list;
  }
  var SUGGESTION_INDEX = buildSuggestionIndex();

  /* 첫 글자·초성 1자 이상으로 시작하는 추천 검색어 (최대 limit개, 입력과 완전히 같은 단어는 제외) */
  function suggest(rawQuery, limit) {
    var q = normalize(rawQuery);
    if (!q) return [];
    var max = limit || 8;
    var jamo = JAMO_ONLY_RE.test(q);
    var out = [];
    for (var i = 0; i < SUGGESTION_INDEX.length && out.length < max; i++) {
      var s = SUGGESTION_INDEX[i];
      if (jamo) {
        if (s.cho.indexOf(q) === 0) out.push(s.word);
      } else {
        if (s.key === q) continue;
        if (s.key.indexOf(q) === 0) out.push(s.word);
      }
    }
    return out;
  }

  /* ---------- 메인 검색 UI ---------- */
  function initSearchUi() {
    if (typeof document === "undefined") return;
    var form = document.getElementById("calc-search-form");
    var input = document.getElementById("calc-search-input");
    var panel = document.getElementById("calc-search-panel");
    var list = document.getElementById("calc-search-results");
    var status = document.getElementById("calc-search-status");
    if (!form || !input || !panel || !list || !status) return;
    /* 추천 검색어 영역은 옛 캐시 HTML과 섞여도 검색이 깨지지 않게 선택적으로 붙인다 */
    var suggestBox = document.getElementById("calc-search-suggest");
    var chips = document.getElementById("calc-search-chips");

    /* 뒤로 가기로 돌아왔을 때도 검색어·결과를 그대로 보여 주기 위해 이 탭의 sessionStorage 에만 남긴다. */
    var SEARCH_STORE_KEY = "modudot_calc_search_v1";

    function saveQuery(raw) {
      try {
        if (raw) window.sessionStorage.setItem(SEARCH_STORE_KEY, raw);
        else window.sessionStorage.removeItem(SEARCH_STORE_KEY);
      } catch (e) { /* 저장소를 쓸 수 없으면 유지하지 않고 계속 진행 */ }
    }

    function loadQuery() {
      try { return window.sessionStorage.getItem(SEARCH_STORE_KEY) || ""; } catch (e) { return ""; }
    }

    function clearList() {
      while (list.firstChild) list.removeChild(list.firstChild);
    }

    function clearChips() {
      if (!chips) return;
      while (chips.firstChild) chips.removeChild(chips.firstChild);
    }

    function renderChips(raw) {
      if (!suggestBox || !chips) return 0;
      clearChips();
      var words = suggest(raw, 8);
      if (words.length === 0) {
        suggestBox.hidden = true;
        return 0;
      }
      for (var i = 0; i < words.length; i++) {
        (function (word) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "calc-search-chip";
          btn.textContent = word;
          btn.addEventListener("click", function () {
            input.value = word;
            render();
            input.focus();
          });
          chips.appendChild(btn);
        })(words[i]);
      }
      suggestBox.hidden = false;
      return words.length;
    }

    function render() {
      var raw = input.value;
      saveQuery(raw);
      clearList();
      var q = normalize(raw);
      if (!q) {
        clearChips();
        if (suggestBox) suggestBox.hidden = true;
        panel.hidden = true;
        status.textContent = "";
        return;
      }
      var results = search(raw, 8);
      var wordCount = renderChips(raw);
      panel.hidden = false;
      if (results.length === 0) {
        if (wordCount > 0) {
          status.textContent = "추천 검색어 " + wordCount + "개 — 누르면 바로 검색돼요.";
        } else {
          status.textContent = "검색 결과가 없어요. 다른 말로 검색해 보세요 (예: 복비, 주담대, 3.3, ㄷㅊ).";
        }
        return;
      }
      status.textContent = "검색 결과 " + results.length + "개";
      for (var i = 0; i < results.length; i++) {
        var item = results[i];
        var li = document.createElement("li");
        li.className = "calc-search-item";
        var a = document.createElement("a");
        a.href = item.href;
        var badge = document.createElement("span");
        badge.className = "calc-search-kind " + (item.kind === "계산기" ? "is-calc" : "is-guide");
        badge.textContent = item.kind;
        var title = document.createElement("span");
        title.className = "calc-search-title";
        title.textContent = item.title;
        var desc = document.createElement("span");
        desc.className = "calc-search-desc";
        desc.textContent = item.desc;
        a.appendChild(badge);
        a.appendChild(title);
        a.appendChild(desc);
        li.appendChild(a);
        list.appendChild(li);
      }
    }

    input.addEventListener("input", render);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var results = search(input.value, 1);
      if (results.length > 0) root.location.href = results[0].href;
      else render();
    });
    input.addEventListener("keydown", function (e) {
      if (e && e.key === "Escape") {
        input.value = "";
        render();
      }
    });

    /* 뒤로 가기 복원: 탭에 남아 있는 검색어를 되돌리고 결과 패널을 다시 연다.
       bfcache 로 돌아온 경우(pageshow·persisted)에는 입력값이 비워졌을 때만 다시 채운다. */
    var saved = loadQuery();
    if (saved && input.value !== saved) input.value = saved;
    window.addEventListener("pageshow", function (e) {
      if (!e || !e.persisted) return;
      var back = loadQuery();
      if (input.value !== back) {
        input.value = back;
        render();
      }
    });
    render();
  }

  root.CalcSearch = {
    ITEMS: ITEMS,
    SUGGESTIONS: SUGGESTION_INDEX.map(function (s) { return s.word; }),
    normalize: normalize,
    toChoseong: toChoseong,
    search: search,
    suggest: suggest,
    scoreItem: scoreItem
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSearchUi);
    else initSearchUi();
  }
})(typeof window !== "undefined" ? window : this);
