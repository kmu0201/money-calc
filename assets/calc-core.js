/* =========================================================
   생활·금융 간편계산기 — 계산 코어 (calc-core.js)
   2026·2027년 기준 한국 제도(4대보험·소득세·퇴직금·구직급여·전월세전환율·월세 세액공제·가산수당)를
   반영한 순수 계산 함수 모음. 브라우저와 Node.js 양쪽에서 쓸 수 있습니다.
   화면 표시·입출력은 각 페이지 스크립트가 담당합니다.
   ========================================================= */
var FC = (function () {
  "use strict";

  /* ---------------- 연도별 요율 (기준일 2027-01-01) --------------
   *  - 기본 연도는 2027년(RATES.year). 각 계산 함수는 input.year 로 2026년 값을 고를 수 있습니다.
   *  - 2027년 확정 근거:
   *      국민연금 10%(근로자 5%) — 국민연금법 부칙(2026~2033년 매년 0.5%p 인상)
   *      건강보험 7.19%(근로자 3.595%) — 보건복지부·건강보험정책심의위원회 2026.9.8. 의결(동결)
   *      장기요양 건강보험료의 13.90%(소득 대비 0.9994%) — 장기요양위원회 2026.10.30. 의결, 대통령령 제37003호
   *      고용보험 실업급여분 2.0%(근로자 1.0%) — 대통령령 제37053호(2026.12.31. 공포, 2027.1.1. 시행)
   *      구직급여 1일 상한 70,568원·하한 68,480원 — 고용보험법 시행령 제68조(대통령령 제37052호), 2027년 최저임금 10,700원
   *      최저임금 시간급 10,700원·월 환산 2,236,300원 — 고용노동부 고시 제2026-60호
   *  - 기준소득월액 상·하한(410,000~6,590,000원)과 건강보험료 하한(20,160원)은 2026년 확정값 유지(2027년 고시 전)
   */
  var YEAR_PROFILES = {
    2026: {
      pension: { employee: 0.0475, total: 0.095, minBase: 410000, maxBase: 6590000 },
      health: { employee: 0.03595, total: 0.0719, minPremiumTotal: 20160 },
      // 장기요양: 건강보험료 × (0.9448% / 7.19%) — 2026년은 비율 반올림 규정 전 계산식 유지
      ltc: { rate: 0.009448, healthRate: 0.0719, ratio: null },
      employment: { employee: 0.009 },
      unemployment: { dailyMax: 68100, dailyMin: 66048, baseMax: 113500, rate: 0.6 },
      minimumWage: { year: 2026, hourly: 10320, monthly: 2156880, monthlyHours: 209, fullTimeWeekly: 40, holidayMaxHours: 8, minWeeklyHours: 15, weeksPerMonth: 365 / 12 / 7 }
    },
    2027: {
      pension: { employee: 0.05, total: 0.10, minBase: 410000, maxBase: 6590000 },
      health: { employee: 0.03595, total: 0.0719, minPremiumTotal: 20160 },
      ltc: { rate: 0.009994, healthRate: 0.0719, ratio: 0.1390 },
      employment: { employee: 0.010 },
      unemployment: { dailyMax: 70568, dailyMin: 68480, baseMax: 117614.4, rate: 0.6 },
      minimumWage: { year: 2027, hourly: 10700, monthly: 2236300, monthlyHours: 209, fullTimeWeekly: 40, holidayMaxHours: 8, minWeeklyHours: 15, weeksPerMonth: 365 / 12 / 7 }
    }
  };
  function yearProfile(year) {
    return Number(year) === 2026 ? YEAR_PROFILES[2026] : YEAR_PROFILES[2027];
  }

  /* ---------------- 기준 상수 (기본 연도 2027년) ---------------- */
  var RATES = {
    year: 2027,
    byYear: YEAR_PROFILES,
    // 국민연금: 2025년 연금개혁으로 2026년 9.5%(근로자 4.75%) → 2027년 10%(근로자 5%)
    pension: YEAR_PROFILES[2027].pension,
    // 건강보험 7.19%(근로자 3.595%), 보수월액보험료 하한(노사 합산) 20,160원 — 2026년 확정값 유지(2027년 고시 전)
    health: YEAR_PROFILES[2027].health,
    // 장기요양 2027년: 건강보험료 × 13.90%(= 0.9994% ÷ 7.19%, 소수점 다섯째 자리 반올림)
    ltc: YEAR_PROFILES[2027].ltc,
    // 고용보험 실업급여분 2027년 2.0%(근로자 1.0%)
    employment: YEAR_PROFILES[2027].employment,
    // 구직급여 2027년 이직자 기준: 하한 68,480원 · 상한 70,568원(10,700×8×1.374×60% = 70,568.64원의 원 미만 버림)
    unemployment: YEAR_PROFILES[2027].unemployment,
    // 월세 세액공제(조세특례제한법 §95의2, 2026년 귀속 — 2027년 1~2월 연말정산)
    rentDeduction: {
      incomeLimit: 80000000,      // 총급여 8천만 원 이하
      incomeLimitLow: 55000000,   // 총급여 5,500만 원 이하 17%
      rateLow: 0.17,
      rateHigh: 0.15,
      annualCap: 10000000,        // 2026년 귀속: 세대주·배우자 합산 연 1,000만 원
      standardTaxCredit: 130000,  // 표준세액공제 연 13만 원(다른 세액공제 미적용 시)
      localTaxRate: 0.10,         // 지방소득세 10% (참고 절세액 계산용)
      nextYearAnnualCap: 14000000 // 2027년 1월 1일 이후 지급분부터 1,400만 원(2026.12.22. 개정)
    },
    // 가산수당(근로기준법 §56, 5인 이상 사업장)
    overtime: {
      monthlyHours: 209,
      overtimeRate: 1.5,     // 연장근로: 1.0 + 가산 0.5
      nightPremium: 0.5,     // 야간(22:00~06:00) 가산 0.5 (기본 1.0은 해당 근로 항목에 포함)
      holidayRate8: 1.5,     // 휴일 8시간 이내: 1.0 + 가산 0.5
      holidayRateOver: 2.0   // 휴일 8시간 초과: 1.0 + 가산 1.0
    },
    // 전월세전환율: 한국은행 기준금리(2026.11.26~) + 2%p, 연 10%와 비교해 낮은 쪽
    rent: { baseRate: 3.25, add: 2.0, absoluteCap: 10 },
    // 체증식 분할상환 기본 연 증가율(%), 12개월마다 한 단계씩 오른다
    loan: { graduation: 3.0, graduationMax: 10 },
    // 퇴직소득세 근속연수 공제(소득세법 §48)
    severanceDeduction: [
      { years: 5, base: 0, per: 1000000 },
      { years: 10, base: 5000000, per: 2000000, from: 5 },
      { years: 20, base: 15000000, per: 2500000, from: 10 },
      { years: Infinity, base: 40000000, per: 3000000, from: 20 }
    ],
    // 자동차세(지방세법 §127①1·2·3, §151①7): 비영업용 승용차 cc당 세액, 차령 3년차부터 연 5% 최대 50%(12년차)
    car: {
      ccBrackets: [
        { upTo: 1000, rate: 80 },
        { upTo: 1600, rate: 140 },
        { upTo: Infinity, rate: 200 }
      ],
      flatEvAnnual: 100000,   // 전기·수소 승용차 정액(비영업용)
      educationRate: 0.3,     // 자동차세액의 30% 지방교육세
      ageDiscountStart: 3,    // 차령 3년 이상부터 경감
      ageDiscountStep: 0.05,  // 매년 5%p
      ageDiscountMax: 0.5,    // 최대 50%
      ageCap: 12              // 차령 12년 초과는 12년으로 봄
    },
    // 신용카드 등 사용금액 소득공제(조세특례제한법 §126의2, 2026년 귀속)
    card: {
      thresholdRate: 0.25,    // 최저사용금액 = 총급여의 25%
      rates: { credit: 0.15, debit: 0.30, traditional: 0.40, transit: 0.40, culture: 0.30 },
      incomeSplit: 70000000,
      baseLimitLow: [3000000, 3500000, 4000000],   // 총급여 7천만 원 이하: 자녀등 0 / 1 / 2명 이상
      baseLimitHigh: [2500000, 2750000, 3000000],  // 총급여 7천만 원 초과
      extraLimitLow: 3000000,
      extraLimitHigh: 2000000
    },
    // 대환(갈아타기): 중도상환수수료 약정 기간 기본값(년)
    refinance: {
      feeYears: 3
    },
    // 해외주식 양도소득세(소득세법 §94·§103·§104, 2026년 기준): 기본공제 연 250만 원, 20% + 지방소득세 2%
    overseasStock: {
      basicDeduction: 2500000,
      taxRate: 0.20,
      localRate: 0.02,
      filingMonth: 5,
      dueDay: 31
    },
    // 스트레스 DSR(2026년 하반기~2027년 상반기 금융위 행정지도·은행연합회 운영방안 기준)
    //  · 수도권·규제지역 주담대: 스트레스 금리 3.0%p × 3단계 기본 적용비율 100%
    //  · 지방 비규제 주담대: 스트레스 금리 1.5%p × 2단계 기본 적용비율 50% = 0.75%p (2027-06-30까지 연장)
    //  · 신용대출·기타대출: 스트레스 금리 1.5%p × 100% (신용대출은 총잔액 1억 원 초과 시에만)
    dsr: {
      bankLimitPct: 40,
      nonBankLimitPct: 50,
      threshold: 100000000,
      capitalStressBase: 3.0,
      localStressBase: 1.5,
      localBasicRatio: 0.5,
      otherStressBase: 1.5,
      types: {
        mortgageVariable: { label: "주택담보대출 — 변동형", mortgage: true, ratio3: 1.0, ratio2: 1.0 },
        mortgageMixed5: { label: "주택담보대출 — 혼합형 · 고정금리 5년 미만", mortgage: true, ratio3: 1.0, ratio2: 1.0 },
        mortgageMixed30: { label: "주택담보대출 — 혼합형 · 고정(변동) 비중 30% 미만", mortgage: true, ratio3: 0.8, ratio2: 0.6 },
        mortgageMixed50: { label: "주택담보대출 — 혼합형 · 비중 30~50%", mortgage: true, ratio3: 0.6, ratio2: 0.4 },
        mortgageMixed70: { label: "주택담보대출 — 혼합형 · 비중 50~70%", mortgage: true, ratio3: 0.4, ratio2: 0.2 },
        mortgageMixedOver: { label: "주택담보대출 — 혼합형 · 비중 70% 이상(만기 고정)", mortgage: true, ratio3: 0, ratio2: 0 },
        mortgageCycle30: { label: "주택담보대출 — 주기형 · 변동주기 30% 미만", mortgage: true, ratio3: 0.4, ratio2: 0.3 },
        mortgageCycle50: { label: "주택담보대출 — 주기형 · 변동주기 30~50%", mortgage: true, ratio3: 0.3, ratio2: 0.2 },
        mortgageCycle70: { label: "주택담보대출 — 주기형 · 변동주기 50~70%", mortgage: true, ratio3: 0.2, ratio2: 0.1 },
        mortgageCycleOver: { label: "주택담보대출 — 주기형 · 변동주기 70% 이상", mortgage: true, ratio3: 0, ratio2: 0 },
        credit: { label: "신용대출 — 그 외(변동금리 등)", mortgage: false, ratio3: 1.0, ratio2: 1.0 },
        creditFixedMid: { label: "신용대출 — 만기 3~5년 고정금리", mortgage: false, ratio3: 0.6, ratio2: 0.6 },
        creditFixedLong: { label: "신용대출 — 만기 5년 이상 고정금리", mortgage: false, ratio3: 0, ratio2: 0 },
        other: { label: "기타대출(주담대 외)", mortgage: false, ratio3: 1.0, ratio2: 1.0 }
      }
    },
    // 부동산 취득세·중개보수(2026년 지방세법 §11·§13의2·§151, 농어촌특별세법, 공인중개사법 시행규칙 별표1)
    realestate: {
      nonHouseRate: 0.04,
      nonHouseEducationRate: 0.004,
      nonHouseRuralRate: 0.002,
      saleBroker: [
        { under: 50000000, rate: 0.006, cap: 250000 },
        { under: 200000000, rate: 0.005, cap: 800000 },
        { under: 900000000, rate: 0.004, cap: 0 },
        { under: 1200000000, rate: 0.005, cap: 0 },
        { under: 1500000000, rate: 0.006, cap: 0 },
        { under: Infinity, rate: 0.007, cap: 0 }
      ],
      rentBroker: [
        { under: 50000000, rate: 0.005, cap: 200000 },
        { under: 100000000, rate: 0.004, cap: 300000 },
        { under: 600000000, rate: 0.003, cap: 0 },
        { under: 1200000000, rate: 0.004, cap: 0 },
        { under: 1500000000, rate: 0.005, cap: 0 },
        { under: Infinity, rate: 0.006, cap: 0 }
      ],
      officetelSaleRate: 0.005,
      officetelRentRate: 0.004,
      otherBrokerRate: 0.009,
      vat: { general: 0.10, simple: 0.04, none: 0 },
      firstHomeLimit: 2000000,
      firstHomeSmallLimit: 3000000,
      firstHomePriceCap: 1200000000
    },
    // 프리랜서 사업소득 원천징수(2026년 3.3% · 2027년 이후 2.2%)·종합소득세(2025년 귀속 인적용역 단순경비율, 국세청 고시 제2026-14호)
    freelance: {
      /* 원천징수세율 — 지급 연도 기준(소득세법 §129①3, 지방세법 §103의13: 소득세액의 10%)
       *  - 2026년 지급분: 소득세 3% + 지방소득세 0.3% = 3.3% (소득세법 [시행 2026. 7. 1.] [법률 제21221호])
       *  - 2027년 1월 1일 이후 지급분: 소득세 2% + 지방소득세 0.2% = 2.2% (소득세법 [시행 2027. 1. 1.] [법률 제22151호])
       *    단, 의료보건 용역·보험모집·방문판매·계약배달 판매 용역은 3% 유지 → 3.3% */
      withholding: {
        changeYear: 2027,
        rate3: { income: 0.03, local: 0.003 },
        rate2: { income: 0.02, local: 0.002 }
      },
      localIncomeTaxRate: 0.10,
      basicDeduction: 1500000,
      standardTaxCredit: 70000,
      basicRateThreshold: 40000000,
      industries: {
        programmer: { code: "940909", name: "컴퓨터프로그래머(IT 개발)", basic: 64.1, excess: 49.7 },
        swFreelancer: { code: "940926", name: "소프트웨어프리랜서", basic: 64.4, excess: 50.2 },
        writer: { code: "940100", name: "작가", basic: 58.7, excess: 42.2 },
        creator: { code: "940306", name: "1인 미디어 콘텐츠 창작자", basic: 64.1, excess: 49.7 },
        advisor: { code: "940600", name: "자문·감독·지도료·고문료", basic: 58.4, excess: 41.8 },
        instructor: { code: "940903", name: "재단사 및 학원 강사", basic: 61.7, excess: 46.4 },
        afterSchool: { code: "940925", name: "방과후 강사", basic: 69.3, excess: 57.0 },
        artist: { code: "940200", name: "화가 및 관련 예술가", basic: 68.0, excess: 55.2 },
        composer: { code: "940301", name: "작곡가", basic: 49.7, excess: 29.6 },
        insurance: { code: "940906", name: "보험설계사", basic: 77.6, excess: 68.6 },
        quick: { code: "940918", name: "퀵서비스 배달원", basic: 79.4, excess: 71.2 },
        custom: { code: "custom", name: "직접 입력", basic: 0, excess: 0 }
      }
    },
    // 증여세(상속세 및 증여세법 §26·§53·§53의2·§57·§68·§69, 2026년 기준)
    gift: {
      limits: {
        spouse: 600000000,
        childAdult: 50000000,
        childMinor: 20000000,
        parent: 50000000,
        relative: 10000000,
        other: 0
      },
      marriageChildDeduction: 100000000,
      brackets: [
        { upTo: 100000000, rate: 0.10, progressive: 0 },
        { upTo: 500000000, rate: 0.20, progressive: 10000000 },
        { upTo: 1000000000, rate: 0.30, progressive: 60000000 },
        { upTo: 3000000000, rate: 0.40, progressive: 160000000 },
        { upTo: Infinity, rate: 0.50, progressive: 460000000 }
      ],
      generationSkipRate: 0.30,
      generationSkipMinorRate: 0.40,
      generationSkipMinorThreshold: 2000000000,
      selfReportCreditRate: 0.03,
      minimumTaxable: 500000
    },
    // 2027년 최저임금(고용노동부 고시 제2026-60호, 2027-01-01~12-31): 시간급 10,700원, 월 환산 2,236,300원(209시간 기준)
    // 2026년 최저임금(고용노동부 고시 제2025-47호): 시간급 10,320원, 월 환산 2,156,880원 — RATES.byYear[2026].minimumWage
    // 주휴수당: 근로기준법 §55①·시행령 §30 — 1주 소정근로일 개근 + 1주 소정근로시간 15시간 이상
    minimumWage: YEAR_PROFILES[2027].minimumWage,
    // 연차 유급휴가(근로기준법 §60): 1년 미만 월 1일(최대 11일), 1년 이상 15일, 3년 이상 매 2년 1일 가산(최대 25일)
    annualLeave: {
      baseDays: 15,
      firstYearMonthly: 1,
      firstYearMax: 11,
      extraFromYears: 3,
      extraEveryYears: 2,
      extraPer: 1,
      maxDays: 25,
      monthlyHours: 209,
      attendanceRate: 0.8
    },
    // 주택청약 가점(주택공급에 관한 규칙 별표1, 2024. 12. 18. 개정 · 시행 2026. 11. 24. 규칙)
    //  무주택기간 32점(1년 미만 2점, 1년마다 +2점, 15년 이상 32점) · 부양가족 35점(0명 5점, 1명마다 +5점, 6명 이상 35점)
    //  청약통장 가입기간 17점(6개월 미만 1점, 6개월~1년 2점, 1년마다 +1점, 15년 이상 17점)
    //  배우자 통장 가입기간의 50%에 대한 점수를 3점 한도로 합산(총 17점 한도)
    subscription: {
      noHouse: { firstUnder1: 2, unit: 2, max: 32, maxYears: 15 },
      dependent: { base: 5, per: 5, max: 35, maxCount: 6 },
      account: { under6m: 1, under1y: 2, base: 2, per: 1, max: 17, maxYears: 15, spouseRatio: 0.5, spouseMax: 3 }
    },
    // 전기요금(한국전력 주택용 전력 · 기본공급약관 별표1, 2023.5.16. 시행 요금표가 2027년 1분기까지 적용)
    //  기후환경요금 9.0원/kWh, 연료비조정요금 +5.0원/kWh(2027년 1분기, 19분기 연속 동결), 부가세 10%, 전력산업기반기금 2.7%
    //  하계(7~8월)는 1구간 300kWh·2구간 450kWh로 완화, 하계·동계(12~2월) 1,000kWh 초과분은 슈퍼유저 단가
    electricity: {
      low: { base: [910, 1600, 7300], rate: [120.0, 214.6, 307.3], superRate: 736.2 },
      high: { base: [730, 1260, 6060], rate: [105.0, 174.0, 242.3], superRate: 601.3 },
      limits: { normal: [200, 400], summer: [300, 450] },
      superThreshold: 1000,
      climateRate: 9.0,
      fuelRate: 5.0,
      vatRate: 0.10,
      fundRate: 0.027
    },
    // ISA(조세특례제한법 §91의18, 2027-01-01 시행): 일반형 200만·서민형 400만 비과세, 초과분 9.9% 분리과세
    //  일반 계좌 이자·배당 원천징수 15.4%(소득세 14% + 지방소득세 1.4%)
    //  ISA 만기 후 60일 내 연금계좌 전환: 전환액의 10%, 최대 300만 원 추가 세액공제 한도
    isa: {
      general: 2000000,
      lowIncome: 4000000,
      excessRate: 0.099,
      normalRate: 0.154,
      conversionCreditRate: 0.10,
      conversionCreditMax: 3000000,
      conversionDays: 60
    },
    // IRP 연금 수령 퇴직소득세 감면(소득세법 §129①5의3, 2027-01-01 시행)
    //  연금 실제 수령연차 10년 이하: 연금외수령 세율의 70%(30% 감면) · 10년 초과 20년 이하 60%(40% 감면) · 20년 초과 50%(50% 감면)
    //  운용수익은 사적연금 연금소득세율: 70세 미만 5% · 70~79세 4% · 80세 이상 3%
    irp: {
      brackets: [
        { upTo: 10, ratio: 0.70 },
        { upTo: 20, ratio: 0.60 },
        { upTo: Infinity, ratio: 0.50 }
      ],
      localRate: 0.10,
      pensionTax: { under70: 0.05, from70: 0.04, from80: 0.03 },
      privatePensionLimit: 15000000,
      minAge: 55
    },
    // 자동차 할부·리스·장기렌트 총비용 비교(지방세법 §12·§127·§151)
    //  취득세 과세표준 = 차량가 ÷ 1.1(부가가치세 제외) × 세율(승용 7%·경차 4%·승합 5%), 감면은 CAR_TYPES
    //  장기렌트는 영업용(취득세 4%·자동차세 영업용)이라 렌트료에 취득세·자동차세·보험·정비가 포함된다고 본다
    carFinance: {
      vatRate: 0.10,
      rentTaxRate: 0.04,
      minMonths: 12,
      maxMonths: 72,
      defaultResidualRate: 45
    }
  };

  // 자동차 취득세 차종 구분(지방세법 §12①2, 지방세특례제한법 §66④·§67①, 2026년 기준)
  var CAR_TYPES = {
    sedan: { name: "비영업용 승용차", rate: 0.07, exemption: 0, flatTax: false },
    compact: { name: "경형 승용차", rate: 0.04, exemption: 750000, flatTax: false },
    van: { name: "승합·화물(비영업용)", rate: 0.05, exemption: 0, flatTax: false },
    // 전기차 취득세 감면: 2026년 140만 원 → 2027년 90만 원, 2028~2029년 70만 원(2029-12-31까지 연장)
    // 지방세특례제한법 제66조 제4항(법률 제22178호, 2026-12-31 공포, 2027-01-01 시행)
    ev: { name: "전기자동차", rate: 0.07, exemption: 900000, flatTax: true },
    hydrogen: { name: "수소전기자동차", rate: 0.07, exemption: 1400000, flatTax: true },
    hybrid: { name: "하이브리드", rate: 0.07, exemption: 0, flatTax: false }
  };

  // 소득세 기본세율 (2026년 귀속, 소득세법 §55)
  var TAX_BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  /* ---------------- 공통 유틸 ---------------- */
  function num(v, fallback) {
    var n = typeof v === "string" ? Number(v.replace(/[^0-9.\-]/g, "")) : Number(v);
    return isFinite(n) ? n : (fallback || 0);
  }
  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }
  function floorUnit(v, unit) {
    return Math.floor(v / unit) * unit;
  }
  function round(v) {
    return Math.round(v);
  }
  function sum(list, key) {
    var t = 0;
    for (var i = 0; i < list.length; i++) t += key ? list[i][key] : list[i];
    return t;
  }
  function formatWon(n) {
    var v = Math.round(num(n));
    var sign = v < 0 ? "-" : "";
    return sign + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function formatNumber(n, digits) {
    var d = digits == null ? 0 : digits;
    return Number(num(n)).toFixed(d);
  }

  /* 날짜: "YYYY-MM-DD" → UTC 기준 일수 */
  function parseDate(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function daysBetween(a, b) {
    return Math.round((b - a) / 86400000);
  }
  function addMonthsUTC(ms, months) {
    var d = new Date(ms);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + months;
    var day = d.getUTCDate();
    var target = new Date(Date.UTC(y, m, 1));
    var lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(day, lastDay));
    return target.getTime();
  }

  /* =========================================================
     1. 대출 이자 · 상환 스케줄
     method: "equal" (원리금균등) | "equalPrincipal" (원금균등) | "bullet" (만기일시) | "graduated" (체증식)
     ========================================================= */
  /* 체증식: 매년(12개월마다) 원리금이 일정 비율씩 오르는 분할상환 방식.
     초기 납입액을 낮추는 대신 후반 부담이 커지고 총이자는 원리금균등보다 많다.
     첫 달 납입액은 (1) 회차별 납입액을 월 이자율로 할인한 합이 원금이 되는 값으로 역산하고,
     (2) 그 값이 너무 낮아 초기에 원금이 늘어나는(음의 상각) 경우에는 이자만 내는 것으로 보고,
     기간 말 잔액이 0이 되는 납입액을 이진탐색으로 다시 구한다. */
  function graduatedPayment(principal, annualRate, months, increasePct) {
    var i = annualRate / 100 / 12;
    var g = 1 + clamp(num(increasePct, RATES.loan.graduation), 0, RATES.loan.graduationMax) / 100;
    var pv = 0;
    for (var k = 1; k <= months; k++) {
      pv += Math.pow(g, Math.floor((k - 1) / 12)) / Math.pow(1 + i, k);
    }
    var base = pv > 0 ? principal / pv : 0;

    /* 실제 상각 시뮬레이션: 초기 납입액이 이자보다 작으면 원금이 늘지 않도록 이자만 내고,
       기간 말(months회차)에 정확히 잔액이 0이 되는 첫 달 납입액을 이진탐색으로 찾는다. */
    function simulate(b) {
      var bal = principal;
      for (var k = 1; k <= months; k++) {
        var interest = bal * i;
        var target = b * Math.pow(g, Math.floor((k - 1) / 12));
        bal -= Math.max(0, Math.min(target - interest, bal));
        if (bal <= 0.5) return k;
      }
      return 0;
    }

    var at = simulate(base);
    if (at !== months) {
      var lo = 0;      // 기간 안에 다 깊지 못하는 납입액
      var hi = base > 0 ? base : principal; // 기간 전에 다 깊는 납입액
      for (var t = 0; t < 50; t++) {
        var mid = (lo + hi) / 2;
        var closed = simulate(mid);
        if (closed === 0) lo = mid;
        else hi = mid;
      }
      base = lo > 0 ? lo : base;
    }
    return base;
  }

  /* 대출 기간 상한 600개월(50년) — 초대형 입력으로 회차 루프가 폭주해 탭이 멈추지 않게 JS에서도 클램프 */
  var MAX_LOAN_MONTHS = 600;

  function loanSchedule(input) {
    var principal = Math.max(0, num(input.principal));
    var annualRate = Math.max(0, num(input.annualRate));
    var months = clamp(Math.round(num(input.months)), 1, MAX_LOAN_MONTHS);
    var method = input.method || "equal";
    var increasePct = input.annualIncrease == null || input.annualIncrease === ""
      ? (method === "graduated" ? RATES.loan.graduation : 0)
      : clamp(num(input.annualIncrease), 0, RATES.loan.graduationMax);
    var r = annualRate / 100 / 12;
    var rows = [];
    var balance = principal;
    var totalPayment = 0;
    var totalInterest = 0;
    var monthlyPayment = 0;

    if (method === "equal") {
      monthlyPayment = r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
      monthlyPayment = round(monthlyPayment);
    } else if (method === "equalPrincipal") {
      monthlyPayment = round(principal / months);
    } else if (method === "graduated") {
      monthlyPayment = round(graduatedPayment(principal, annualRate, months, increasePct));
    }

    for (var i = 1; i <= months; i++) {
      var interest = round(balance * r);
      var principalPart, payment;

      if (method === "bullet") {
        principalPart = i === months ? balance : 0;
      } else if (method === "equalPrincipal") {
        principalPart = i === months ? balance : Math.min(monthlyPayment, balance);
      } else if (method === "graduated") {
        var step = Math.pow(1 + increasePct / 100, Math.floor((i - 1) / 12));
        var target = round(monthlyPayment * step);
        principalPart = i === months ? balance : Math.max(0, Math.min(target - interest, balance));
      } else {
        principalPart = i === months ? balance : Math.min(monthlyPayment - interest, balance);
        if (principalPart < 0) principalPart = 0;
      }

      payment = principalPart + interest;
      balance = Math.max(0, balance - principalPart);
      totalPayment += payment;
      totalInterest += interest;
      rows.push({
        month: i,
        payment: payment,
        principal: principalPart,
        interest: interest,
        balance: balance
      });
      if (balance === 0 && i < months) break;
    }

    return {
      rows: rows,
      months: months,
      annualIncrease: increasePct,
      monthlyPayment: method === "bullet" ? round(principal * r) : rows[0].payment,
      firstPayment: rows[0] ? rows[0].payment : 0,
      lastPayment: rows[rows.length - 1] ? rows[rows.length - 1].payment : 0,
      totalPayment: totalPayment,
      totalInterest: totalInterest,
      method: method,
      annualRate: annualRate,
      principal: principal
    };
  }

  /* 중도상환: 남은 기간 비례 수수료 + 이자 절감액 */
  function loanEarlyRepayment(input) {
    var principal = Math.max(0, num(input.principal));
    var annualRate = Math.max(0, num(input.annualRate));
    var months = clamp(Math.round(num(input.months)), 1, MAX_LOAN_MONTHS);
    var method = input.method || "equal";
    var increasePct = input.annualIncrease == null || input.annualIncrease === "" ? null : num(input.annualIncrease);
    var paidMonths = clamp(Math.round(num(input.paidMonths)), 1, months);
    var repayAmount = Math.max(0, num(input.repayAmount));
    var feeRate = Math.max(0, num(input.feeRate));
    var feeExempt = !!input.feeExempt;

    var original = loanSchedule({ principal: principal, annualRate: annualRate, months: months, method: method, annualIncrease: increasePct });
    var paidRows = original.rows.slice(0, paidMonths);
    var balanceAfterPaid = paidRows.length ? paidRows[paidRows.length - 1].balance : principal;
    var repay = Math.min(repayAmount, balanceAfterPaid);
    var newBalance = Math.max(0, balanceAfterPaid - repay);
    var remainingMonths = months - paidMonths;

    var fee = 0;
    if (!feeExempt && repay > 0) {
      // 은행 공통 산식: 중도상환원금 × 수수료율 × (대출기간 - 경과기간) / 대출기간
      fee = round(repay * (feeRate / 100) * (remainingMonths / months));
    }

    var oldRemainingInterest = 0;
    for (var i = paidMonths; i < original.rows.length; i++) oldRemainingInterest += original.rows[i].interest;

    var after = remainingMonths > 0
      ? loanSchedule({ principal: newBalance, annualRate: annualRate, months: remainingMonths, method: method, annualIncrease: increasePct })
      : { rows: [], totalInterest: 0, totalPayment: 0, monthlyPayment: 0, firstPayment: 0, lastPayment: 0 };

    var interestSaved = Math.max(0, oldRemainingInterest - after.totalInterest);
    var interestPaidSoFar = sum(paidRows, "interest");

    return {
      balanceAfterPaid: balanceAfterPaid,
      repayAmount: repay,
      newBalance: newBalance,
      remainingMonths: remainingMonths,
      fee: fee,
      feeRate: feeRate,
      interestSaved: interestSaved,
      interestPaidSoFar: interestPaidSoFar,
      netBenefit: interestSaved - fee,
      oldRemainingInterest: oldRemainingInterest,
      newRemainingInterest: after.totalInterest,
      after: after,
      original: original
    };
  }

  /* =========================================================
     2. 전월세 전환
     방향: "toMonthly"(전세→월세) | "toJeonse"(월세→전세)
     ========================================================= */
  function rentConversion(input) {
    var baseRate = num(input.baseRate, RATES.rent.baseRate);
    var direction = input.direction || "toMonthly";
    var statutoryRate = Math.min(RATES.rent.absoluteCap, baseRate + RATES.rent.add);
    var depositJeonse = Math.max(0, num(input.depositJeonse));
    var depositMonthly = Math.max(0, num(input.depositMonthly));
    var monthlyRent = Math.max(0, num(input.monthlyRent));
    var customRate = input.customRate == null || input.customRate === "" ? null : num(input.customRate);
    var appliedRate = customRate == null ? statutoryRate : Math.max(0, customRate);

    if (direction === "toMonthly") {
      var converted = Math.max(0, depositJeonse - depositMonthly);
      var legalMonthly = converted * (statutoryRate / 100) / 12;
      var appliedMonthly = converted * (appliedRate / 100) / 12;
      var effectiveRate = converted > 0 && monthlyRent > 0 ? (monthlyRent * 12 / converted) * 100 : 0;
      var overLegal = monthlyRent > 0 ? monthlyRent - legalMonthly : 0;
      return {
        direction: direction,
        statutoryRate: statutoryRate,
        appliedRate: appliedRate,
        baseRate: baseRate,
        convertedAmount: converted,
        legalMonthly: legalMonthly,
        appliedMonthly: appliedMonthly,
        effectiveRate: effectiveRate,
        overLegal: overLegal,
        annualInterest: converted * (appliedRate / 100),
        isValid: converted > 0
      };
    }

    var rent = Math.max(0, monthlyRent);
    var jeonse = rent > 0 ? depositMonthly + (rent * 12) / (appliedRate / 100) : 0;
    var jeonseAtLegal = rent > 0 ? depositMonthly + (rent * 12) / (statutoryRate / 100) : 0;
    return {
      direction: direction,
      statutoryRate: statutoryRate,
      appliedRate: appliedRate,
      baseRate: baseRate,
      convertedAmount: rent * 12,
      jeonseAmount: jeonse,
      jeonseAtLegal: jeonseAtLegal,
      legalMonthly: rent,
      effectiveRate: appliedRate,
      annualInterest: rent * 12,
      isValid: rent > 0 && appliedRate > 0
    };
  }

  /* =========================================================
     3. 퇴직금 (평균임금 × 30일 × 재직일수/365)
     ========================================================= */
  function severance(input) {
    var startMs = parseDate(input.startDate);
    var endMs = parseDate(input.endDate);
    var monthlySalary = Math.max(0, num(input.monthlySalary));
    var annualBonus = Math.max(0, num(input.annualBonus));
    var annualLeave = Math.max(0, num(input.annualLeave));

    var serviceDays = 0;
    if (startMs != null && endMs != null && endMs >= startMs) {
      serviceDays = daysBetween(startMs, endMs) + 1; // 입사일·퇴사일 모두 포함
    }

    var threeMonthsAgo = endMs != null ? addMonthsUTC(endMs, -3) : null;
    var periodDays = threeMonthsAgo != null ? daysBetween(threeMonthsAgo, endMs) : 91;

    var wages3m = monthlySalary * 3 + annualBonus / 4 + annualLeave / 4;
    var avgDaily = periodDays > 0 ? wages3m / periodDays : 0;
    var severancePay = Math.max(0, avgDaily * 30 * (serviceDays / 365));

    var years = serviceDays / 365;
    var tax = severanceTax(severancePay, years);

    return {
      serviceDays: serviceDays,
      serviceYears: years,
      periodDays: periodDays,
      wages3m: wages3m,
      avgDaily: avgDaily,
      monthlyAverageWage: avgDaily * 30,
      monthlySalary: monthlySalary,
      annualBonus: annualBonus,
      annualLeave: annualLeave,
      gross: severancePay,
      tax: tax.tax,
      localTax: tax.localTax,
      net: severancePay - tax.tax - tax.localTax,
      isEligible: serviceDays >= 365,
      detail: tax
    };
  }

  /* 퇴직소득세: 근속연수공제 → 환산급여 → 환산급여공제 → 기본세율 × 근속연수/12 */
  function severanceTax(amount, serviceYears) {
    var pay = Math.max(0, num(amount));
    var years = Math.max(1, Math.floor(num(serviceYears))); // 1년 미만은 1년으로 계산
    var deduction = severanceYearsDeduction(years);
    var income = Math.max(0, pay - deduction);
    var converted = (income / years) * 12;
    var convertedDeduction = convertedSalaryDeduction(converted);
    var taxBase = Math.max(0, converted - convertedDeduction);
    var convertedTax = incomeTax(taxBase);
    var tax = round(convertedTax * years / 12);
    var localTax = round(tax * 0.1);
    return {
      years: years,
      yearsDeduction: deduction,
      retirementIncome: income,
      convertedSalary: converted,
      convertedDeduction: convertedDeduction,
      taxBase: taxBase,
      convertedTax: convertedTax,
      tax: tax,
      localTax: localTax,
      total: tax + localTax
    };
  }

  function severanceYearsDeduction(years) {
    var y = Math.max(0, num(years));
    if (y <= 5) return 1000000 * y;
    if (y <= 10) return 5000000 + 2000000 * (y - 5);
    if (y <= 20) return 15000000 + 2500000 * (y - 10);
    return 40000000 + 3000000 * (y - 20);
  }

  function convertedSalaryDeduction(x) {
    var v = Math.max(0, num(x));
    if (v <= 8000000) return v;
    if (v <= 70000000) return 8000000 + (v - 8000000) * 0.4;
    if (v <= 120000000) return 32000000 + (v - 70000000) * 0.2;
    return 42000000 + (v - 120000000) * 0.1;
  }

  function incomeTax(taxBase) {
    var base = Math.max(0, num(taxBase));
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      var b = TAX_BRACKETS[i];
      if (base <= b.upTo) return base * b.rate - b.progressive;
    }
    return 0;
  }

  /* =========================================================
     4. 구직급여(실업급여)
     ========================================================= */
  function unemployment(input) {
    input = input || {};
    var Y = yearProfile(input.year);
    var UM = Y.unemployment;
    var age = Math.max(15, Math.round(num(input.age)));
    var insuredMonths = Math.max(0, num(input.insuredMonths));
    var monthlyWage = Math.max(0, num(input.monthlyWage));

    var years = insuredMonths / 12;
    var senior = age >= 50;
    var days, band;

    if (years < 1) { days = 120; band = "1년 미만"; }
    else if (years < 3) { days = senior ? 180 : 150; band = "1년 이상 3년 미만"; }
    else if (years < 5) { days = senior ? 210 : 180; band = "3년 이상 5년 미만"; }
    else if (years < 10) { days = senior ? 240 : 210; band = "5년 이상 10년 미만"; }
    else { days = senior ? 270 : 240; band = "10년 이상"; }

    var dailyBase = monthlyWage / 30;
    var sixty = dailyBase * UM.rate;
    var applied = clamp(sixty, UM.dailyMin, UM.dailyMax);
    var capped = sixty > UM.dailyMax
      ? "max"
      : (sixty < UM.dailyMin ? "min" : "rate");

    return {
      age: age,
      senior: senior,
      insuredMonths: insuredMonths,
      insuredYears: years,
      band: band,
      days: days,
      dailyBase: dailyBase,
      sixtyPercent: sixty,
      dailyBenefit: round(applied),
      capped: capped,
      year: Y === YEAR_PROFILES[2026] ? 2026 : 2027,
      dailyMin: UM.dailyMin,
      dailyMax: UM.dailyMax,
      total: round(applied) * days,
      monthlyEstimate: round(applied) * 30,
      meetsInsuredPeriod: insuredMonths >= 6 // 180일 ≈ 6개월
    };
  }

  /* =========================================================
     5. 연봉 실수령액 (2026·2027년 4대보험 + 근로소득세 근사)
     ========================================================= */
  /* 자녀세액공제(소득세법 §59의2, 2026·2027년): 1명 25만 원 / 2명 55만 원 / 3명 이상 55만 원 + (2명 초과 1명당) 40만 원 */
  function childTaxCredit(children) {
    var n = clamp(Math.round(num(children)), 0, 10);
    if (n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + (n - 2) * 400000;
  }

  function salaryNet(input) {
    input = input || {};
    var Y = yearProfile(input.year);
    var annualSalary = Math.max(0, num(input.annualSalary));
    var nontaxMonthly = Math.max(0, num(input.nontaxableMonthly));
    var dependents = clamp(Math.round(num(input.dependents)), 0, 10); // 부양가족 수(본인 제외)
    var children = clamp(Math.round(num(input.children)), 0, 10);      // 자녀 수(자녀세액공제)
    // 퇴직금 포함 연봉이면 월 급여 = 연봉 ÷ 13 (12개월 급여 + 퇴직금 1개월분)
    var severanceMode = input.severance === "included" ? "included" : "separate";
    // 원천징수 비율(간이세액표 대비 80%·100%·120%) — 매월 원천징수에만 반영, 차액은 연말정산 정산
    var withholdingPct = num(input.withholdingRate) === 80 ? 80 : (num(input.withholdingRate) === 120 ? 120 : 100);
    var withholdingFactor = withholdingPct / 100;
    var monthsDivisor = severanceMode === "included" ? 13 : 12;

    var monthlyGross = annualSalary / monthsDivisor;
    var taxableMonthly = Math.max(0, monthlyGross - nontaxMonthly);

    /* --- 4대보험 (근로자 부담, 10원 미만 절사) ---
       연봉이 0원(빈 값)이면 최소 보험료 하한도 적용하지 않습니다.
       (0원 급여에 최소 보험료를 차감해 음수 실수령액이 표시되면 안 됨) */
    var hasPay = monthlyGross > 0;
    var pensionBase = floorUnit(taxableMonthly, 1000); // 기준소득월액: 천원 미만 버림
    var ltcRatio = Y.ltc.ratio != null ? Y.ltc.ratio : (Y.ltc.rate / Y.ltc.healthRate);
    var pension = 0;
    var health = 0;
    var ltc = 0;
    var employment = 0;
    if (hasPay) {
      pensionBase = clamp(pensionBase, Y.pension.minBase, Y.pension.maxBase);
      pension = floorUnit(pensionBase * Y.pension.employee, 10);

      health = floorUnit(taxableMonthly * Y.health.employee, 10);
      if (taxableMonthly * Y.health.total < Y.health.minPremiumTotal) {
        health = Y.health.minPremiumTotal / 2; // 하한: 노사 합산 20,160원의 절반(2026년 확정값 유지, 2027년 고시 전)
      }

      ltc = Math.floor(health * ltcRatio);
      employment = floorUnit(taxableMonthly * Y.employment.employee, 10);
    }

    var insuranceTotal = pension + health + ltc + employment;

    /* --- 근로소득세 (연간 기준으로 계산한 뒤 12로 나눈 근사치) --- */
    var grossAnnual = monthlyGross * 12;
    var totalSalary = Math.max(0, grossAnnual - nontaxMonthly * 12); // 총급여
    var earnedDeduction = earnedIncomeDeduction(totalSalary);
    var basicDeduction = 1500000 * (1 + dependents);
    var pensionDeduction = pension * 12; // 연금보험료공제(근로자 부담 전액)
    var taxBase = Math.max(0, totalSalary - earnedDeduction - basicDeduction - pensionDeduction);
    var calculatedTax = incomeTax(taxBase);
    var earnedCredit = earnedIncomeTaxCredit(calculatedTax, totalSalary);
    var childCredit = childTaxCredit(children);
    // 표준세액공제(13만 원)는 자녀세액공제를 받지 않는 경우에만 적용합니다(소득세법 §150).
    var standardCredit = childCredit > 0 ? 0 : 130000;
    var annualTax = Math.max(0, calculatedTax - earnedCredit - standardCredit - childCredit);
    var incomeTaxBase = floorUnit(annualTax / 12, 10);             // 간이세액표 100% 기준 월 소득세
    var localTaxBase = floorUnit(incomeTaxBase * 0.1, 10);
    var incomeTaxMonthly = floorUnit(incomeTaxBase * withholdingFactor, 10); // 실제 매월 원천징수
    var localTaxMonthly = floorUnit(incomeTaxMonthly * 0.1, 10);

    var totalDeduction = insuranceTotal + incomeTaxMonthly + localTaxMonthly;
    var netMonthly = Math.max(0, monthlyGross - totalDeduction);
    // 연말정산 후(100% 기준) 월 실수령액과 연간 실수령액
    var settledTotalDeduction = insuranceTotal + incomeTaxBase + localTaxBase;
    var settledNetMonthly = Math.max(0, monthlyGross - settledTotalDeduction);
    var netAnnual = settledNetMonthly * 12;
    // 원천징수 차액: 양수 = 연말정산 환급 예상, 음수 = 추가 납부 예상
    var settlementEstimate = (incomeTaxMonthly - incomeTaxBase) * 12 + (localTaxMonthly - localTaxBase) * 12;

    return {
      year: Y === YEAR_PROFILES[2026] ? 2026 : 2027,
      rates: {
        pensionPct: Math.round(Y.pension.employee * 100000) / 1000,
        healthPct: Math.round(Y.health.employee * 100000) / 1000,
        ltcPct: Math.round(ltcRatio * 100000) / 1000,
        employmentPct: Math.round(Y.employment.employee * 100000) / 1000
      },
      annualSalary: annualSalary,
      monthlyGross: monthlyGross,
      nontaxableMonthly: nontaxMonthly,
      taxableMonthly: taxableMonthly,
      dependents: dependents,
      children: children,
      childCredit: childCredit,
      severanceMode: severanceMode,
      severanceReserve: severanceMode === "included" ? monthlyGross : 0,
      monthsDivisor: monthsDivisor,
      withholdingPct: withholdingPct,
      pension: pension,
      pensionBase: pensionBase,
      health: health,
      ltc: ltc,
      employment: employment,
      insuranceTotal: insuranceTotal,
      incomeTax: incomeTaxMonthly,
      incomeTaxBase: incomeTaxBase,
      localTax: localTaxMonthly,
      localTaxBase: localTaxBase,
      totalDeduction: totalDeduction,
      netMonthly: netMonthly,
      settledNetMonthly: settledNetMonthly,
      settlementEstimate: settlementEstimate,
      netAnnual: netAnnual,
      deductionRate: monthlyGross > 0 ? (totalDeduction / monthlyGross) * 100 : 0,
      // 연간 계산 내역(설명용)
      annual: {
        totalSalary: totalSalary,
        earnedDeduction: earnedDeduction,
        basicDeduction: basicDeduction,
        pensionDeduction: pensionDeduction,
        taxBase: taxBase,
        calculatedTax: calculatedTax,
        earnedCredit: earnedCredit,
        childCredit: childCredit,
        standardCredit: standardCredit,
        incomeTax: annualTax
      }
    };
  }

  /* 월 실수령액 → 필요 연봉 역산: 목표 월 실수령액을 주는 최소 연봉(1만 원 단위 올림, 세전) */
  function salaryGrossFromNet(input) {
    input = input || {};
    var target = Math.max(0, num(input.targetNetMonthly));
    function calc(annual) {
      return salaryNet({
        year: input.year,
        annualSalary: annual,
        nontaxableMonthly: input.nontaxableMonthly,
        dependents: input.dependents,
        children: input.children,
        severance: input.severance,
        withholdingRate: input.withholdingRate
      });
    }
    if (target <= 0) {
      return { targetNetMonthly: 0, annualSalary: 0, monthlyGross: 0, netMonthly: 0, annualNet: 0, result: calc(0) };
    }
    var lo = 0;
    var hi = Math.max(target * 12, 12000000);
    var guard = 0;
    while (calc(hi).netMonthly < target && guard < 40) { hi *= 2; guard++; }
    if (guard >= 40) hi = 1e12;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      if (calc(mid).netMonthly >= target) hi = mid; else lo = mid;
    }
    var annual = Math.max(10000, Math.ceil(hi / 10000) * 10000);
    var res = calc(annual);
    var bump = 0;
    while (res.netMonthly < target && bump < 200) { annual += 10000; res = calc(annual); bump++; }
    return {
      targetNetMonthly: target,
      annualSalary: annual,
      monthlyGross: res.monthlyGross,
      netMonthly: res.netMonthly,
      annualNet: res.netAnnual,
      result: res
    };
  }

  /* 목표 금액을 정해진 기간 안에 모으는 월 필요 적립액(매월 말 납입, 월 복리) */
  function requiredMonthlySaving(target, months, annualRatePct) {
    var goal = Math.max(0, num(target));
    var n = clamp(Math.round(num(months)), 1, 600);
    var r = Math.max(0, num(annualRatePct)) / 100 / 12;
    if (goal <= 0) return 0;
    if (r === 0) return Math.ceil(goal / n);
    var f = Math.pow(1 + r, n) - 1;
    return Math.ceil(goal * r / f);
  }

  /* 매달 일정 금액을 모을 때 목표 금액에 닿는 개월 수(0 = 도달 불가) */
  function monthsToTarget(target, monthlySaving, annualRatePct) {
    var goal = Math.max(0, num(target));
    var m = Math.max(0, num(monthlySaving));
    if (goal <= 0) return 0;
    if (m <= 0) return 0;
    var r = Math.max(0, num(annualRatePct)) / 100 / 12;
    if (r === 0) return Math.ceil(goal / m);
    var n = Math.log(1 + (goal * r) / m) / Math.log(1 + r);
    return Math.ceil(n - 1e-9);
  }

  /* 내 상황 한 장 리포트 — 연봉·주거·자동차 할부·고정지출·저축 목표를 한 번에 계산합니다.
   *  모든 값은 입력 즉시 로컬에서 계산하며 아무것도 전송하지 않습니다. */
  function householdReport(input) {
    input = input || {};
    var year = Number(input.year) === 2026 ? 2026 : 2027;
    var salary = salaryNet({
      year: year,
      annualSalary: input.annualSalary,
      nontaxableMonthly: input.nontaxableMonthly,
      dependents: input.dependents,
      children: input.children,
      severance: input.severance,
      withholdingRate: input.withholdingRate
    });

    /* 주거 — 월세 또는 주택담보대출(원리금균등) */
    var housingType = input.housingType === "loan" ? "loan" : (input.housingType === "rent" ? "rent" : (input.housingType === "jeonse" ? "jeonse" : "none"));
    var housingMonthly = 0;
    var housing = {
      type: housingType,
      label: housingType === "loan" ? "주택대출" : (housingType === "rent" ? "월세" : (housingType === "jeonse" ? "전세대출 이자" : "없음")),
      monthly: 0, principal: 0, annualRate: 0, months: 0, totalInterest: 0, totalPayment: 0
    };
    if (housingType === "rent") {
      housingMonthly = Math.max(0, num(input.monthlyRent));
      housing.monthly = housingMonthly;
    } else if (housingType === "jeonse") {
      /* 전세: 전세자금대출 이자(원금 × 연 금리 ÷ 12, 만기일시 상환 가정) */
      var jPrincipal = Math.max(0, num(input.jeonseLoanPrincipal));
      var jRate = Math.max(0, num(input.jeonseLoanRate));
      housingMonthly = round(jPrincipal * jRate / 100 / 12);
      housing = {
        type: "jeonse", label: "전세대출 이자", monthly: housingMonthly, principal: jPrincipal,
        annualRate: jRate, months: 0, totalInterest: housingMonthly * 12, totalPayment: housingMonthly * 12
      };
    } else if (housingType === "loan") {
      var hPrincipal = Math.max(0, num(input.housingLoanPrincipal));
      var hRate = Math.max(0, num(input.housingLoanRate));
      var hMonths = clamp(Math.round(num(input.housingLoanMonths, 360)), 1, MAX_LOAN_MONTHS);
      if (hPrincipal > 0) {
        var hs = loanSchedule({ principal: hPrincipal, annualRate: hRate, months: hMonths, method: "equal" });
        housingMonthly = hs.monthlyPayment;
        housing = {
          type: "loan", label: "주택대출", monthly: housingMonthly, principal: hPrincipal,
          annualRate: hRate, months: hMonths, totalInterest: hs.totalInterest, totalPayment: hs.totalPayment
        };
      }
    }

    /* 자동차 할부 — (차량가격 − 계약금) 원리금균등 + 월 유지비 */
    var carPrice = Math.max(0, num(input.carPrice));
    var carDown = Math.min(carPrice, Math.max(0, num(input.carDown)));
    var carRate = Math.max(0, num(input.carRate));
    var carMonths = clamp(Math.round(num(input.carMonths, 48)), 1, 120);
    var carRunning = Math.max(0, num(input.carRunningMonthly));
    var carPrincipal = Math.max(0, carPrice - carDown);
    var carMonthly = 0, carTotalInterest = 0, carTotalPayment = 0;
    if (carPrincipal > 0) {
      var cs = loanSchedule({ principal: carPrincipal, annualRate: carRate, months: carMonths, method: "equal" });
      carMonthly = cs.monthlyPayment;
      carTotalInterest = cs.totalInterest;
      carTotalPayment = cs.totalPayment;
    }
    var car = {
      price: carPrice, downPayment: carDown, principal: carPrincipal, annualRate: carRate, months: carMonths,
      monthly: carMonthly, monthlyRunning: carRunning, monthlyTotal: carMonthly + carRunning,
      totalInterest: carTotalInterest, totalPayment: carTotalPayment + carRunning * carMonths
    };

    var livingCost = Math.max(0, num(input.livingCost));
    var fixedExpense = livingCost + housingMonthly + car.monthlyTotal;
    var monthlyNet = salary.netMonthly;
    var monthlySurplus = monthlyNet - fixedExpense;
    var annualSurplus = monthlySurplus * 12;

    /* 저축 목표 — 목표 금액·기간·연 수익률로 월 필요 적립액과 현재 여력으로 걸리는 기간을 계산 */
    var targetAmount = Math.max(0, num(input.targetAmount));
    var targetMonths = clamp(Math.round(num(input.targetMonths, 60)), 1, 600);
    var targetRate = clamp(num(input.annualReturn), 0, 30);
    var requiredMonthly = requiredMonthlySaving(targetAmount, targetMonths, targetRate);
    var reachMonths = targetAmount > 0 && monthlySurplus > 0 ? monthsToTarget(targetAmount, monthlySurplus, targetRate) : 0;
    var goal = {
      targetAmount: targetAmount,
      targetMonths: targetMonths,
      annualReturn: targetRate,
      requiredMonthly: requiredMonthly,
      gap: monthlySurplus - requiredMonthly,
      reachMonths: reachMonths,
      onTrack: targetAmount > 0 && monthlySurplus >= requiredMonthly
    };

    return {
      year: year,
      salary: salary,
      housing: housing,
      car: car,
      livingCost: livingCost,
      fixedExpense: fixedExpense,
      monthlyNet: monthlyNet,
      monthlySurplus: monthlySurplus,
      annualSurplus: annualSurplus,
      goal: goal,
      rates: {
        fixedRatio: monthlyNet > 0 ? (fixedExpense / monthlyNet) * 100 : 0,
        surplusRatio: monthlyNet > 0 ? (monthlySurplus / monthlyNet) * 100 : 0,
        goalRatio: monthlyNet > 0 ? (requiredMonthly / monthlyNet) * 100 : 0
      }
    };
  }

  function earnedIncomeDeduction(totalSalary) {
    var s = Math.max(0, num(totalSalary));
    var d;
    if (s <= 5000000) d = s * 0.7;
    else if (s <= 15000000) d = 3500000 + (s - 5000000) * 0.4;
    else if (s <= 45000000) d = 7500000 + (s - 15000000) * 0.15;
    else if (s <= 100000000) d = 12000000 + (s - 45000000) * 0.05;
    else d = 14750000 + (s - 100000000) * 0.02;
    return Math.min(d, 20000000, s);
  }

  function earnedIncomeTaxCredit(calculatedTax, totalSalary) {
    var tax = Math.max(0, num(calculatedTax));
    var credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var limit;
    if (totalSalary <= 33000000) limit = 740000;
    else if (totalSalary <= 70000000) limit = Math.max(660000, 740000 - (totalSalary - 33000000) * 0.008);
    else if (totalSalary <= 120000000) limit = Math.max(500000, 660000 - (totalSalary - 70000000) * 0.5);
    else limit = Math.max(200000, 500000 - (totalSalary - 120000000) * 0.5);
    return Math.round(Math.min(credit, limit));
  }

  /* =========================================================
     6. 예금 · 적금 (단리 / 월복리, 과세 비교)
     ========================================================= */
  var TAX_TYPES = {
    general: { name: "일반과세", rate: 0.154 },
    reduced: { name: "세금우대", rate: 0.095 },
    none: { name: "비과세", rate: 0 }
  };

  function savings(input) {
    var type = input.type === "savings" ? "savings" : "deposit";
    var principal = Math.max(0, num(input.principal));
    var monthly = Math.max(0, num(input.monthly));
    var annualRate = Math.max(0, num(input.annualRate));
    var months = Math.max(1, Math.round(num(input.months)));
    var compound = !!input.compound;
    var i = annualRate / 100 / 12;
    var grossInterest = 0;
    var totalDeposit = 0;

    if (type === "deposit") {
      totalDeposit = principal;
      grossInterest = compound
        ? principal * (Math.pow(1 + i, months) - 1)
        : principal * (annualRate / 100) * (months / 12);
    } else {
      totalDeposit = monthly * months;
      if (compound) {
        // 매월 초 불입, 월복리
        grossInterest = i === 0 ? 0 : monthly * ((Math.pow(1 + i, months) - 1) / i) * (1 + i) - monthly * months;
      } else {
        // 적립식 단리: 회차별 예치 개월 수 합계
        grossInterest = monthly * i * (months * (months + 1) / 2);
      }
    }

    var compare = ["general", "reduced", "none"].map(function (key) {
      var rate = TAX_TYPES[key].rate;
      var tax = grossInterest * rate;
      var taxableBase = grossInterest; // 이자소득 전액 과세(비과세 제외)
      return {
        key: key,
        name: TAX_TYPES[key].name,
        taxRate: rate,
        tax: tax,
        netInterest: grossInterest - tax,
        maturity: totalDeposit + grossInterest - tax,
        taxableBase: taxableBase
      };
    });

    var chosen = compare.filter(function (c) { return c.key === (input.tax || "general"); })[0] || compare[0];
    var effectiveRate = totalDeposit > 0 ? (Math.pow(chosen.maturity / totalDeposit, 12 / months) - 1) * 100 : 0;

    return {
      type: type,
      principal: principal,
      monthly: monthly,
      months: months,
      years: months / 12,
      annualRate: annualRate,
      compound: compound,
      totalDeposit: totalDeposit,
      grossInterest: grossInterest,
      chosen: chosen,
      compare: compare,
      netInterest: chosen.netInterest,
      tax: chosen.tax,
      maturity: chosen.maturity,
      effectiveRate: effectiveRate,
      simpleInterest: totalDeposit * (annualRate / 100) * (months / 12)
    };
  }

  /* =========================================================
     7. 자동차 취득세·자동차세·월 유지비 (2026)
     - 취득세: 과세표준 = max(매입가, 시가표준액), 세율 7%(승용)·5%(승합·화물)·4%(경차)
       경차 75만 원, 전기차 140만 원(2026-12-31까지), 수소차 140만 원(2027-12-31까지) 감면
       하이브리드 감면은 2024-12-31 종료(일반 승용 7%)
     - 자동차세: 배기량×cc당 세액, 차령 3년차부터 (n-2)×5% 경감(최대 50%), 지방교육세 30%
       전기·수소 승용차는 정액 100,000원 + 지방교육세 30%(차령 경감 없음)
     ========================================================= */
  function carCost(input) {
    var type = CAR_TYPES[input.carType] ? input.carType : "sedan";
    var def = CAR_TYPES[type];
    var price = Math.max(0, num(input.price));
    var standardValue = Math.max(0, num(input.standardValue));
    var taxableBase = Math.max(price, standardValue);
    var grossTax = floorUnit(taxableBase * def.rate, 10);
    var exemption = Math.min(grossTax, def.exemption);
    var acquisitionTax = Math.max(0, grossTax - exemption);
    var extraCost = Math.max(0, num(input.extraCost));
    var initialTotal = price + acquisitionTax + extraCost;

    var age = Math.max(1, Math.round(num(input.age, 1)));
    var cc = Math.max(0, num(input.cc));
    var baseAnnualTax, discountRate = 0, discountedTax, educationTax, annualCarTax;
    if (def.flatTax) {
      baseAnnualTax = RATES.car.flatEvAnnual;
      discountedTax = baseAnnualTax;
    } else {
      var perCc = 200;
      for (var i = 0; i < RATES.car.ccBrackets.length; i++) {
        if (cc <= RATES.car.ccBrackets[i].upTo) { perCc = RATES.car.ccBrackets[i].rate; break; }
      }
      baseAnnualTax = cc * perCc;
      var n = clamp(age, 2, RATES.car.ageCap);
      discountRate = n >= RATES.car.ageDiscountStart
        ? Math.min(RATES.car.ageDiscountMax, (n - 2) * RATES.car.ageDiscountStep)
        : 0;
      discountedTax = baseAnnualTax * (1 - discountRate);
    }
    educationTax = discountedTax * RATES.car.educationRate;
    annualCarTax = round(discountedTax + educationTax);

    var annualKm = Math.max(0, num(input.annualKm));
    var efficiency = Math.max(0, num(input.efficiency));
    var fuelPrice = Math.max(0, num(input.fuelPrice));
    var fuelCost = efficiency > 0 ? (annualKm / efficiency) * fuelPrice : 0;
    var insurance = Math.max(0, num(input.insurance));
    var maintenance = Math.max(0, num(input.maintenance));
    var annualTotal = fuelCost + annualCarTax + insurance + maintenance;

    return {
      carType: type,
      typeName: def.name,
      rate: def.rate,
      price: price,
      standardValue: standardValue,
      taxableBase: taxableBase,
      grossTax: grossTax,
      exemptionLimit: def.exemption,
      exemption: exemption,
      acquisitionTax: acquisitionTax,
      extraCost: extraCost,
      initialTotal: initialTotal,
      age: age,
      cc: cc,
      flatTax: def.flatTax,
      baseAnnualTax: baseAnnualTax,
      discountRate: discountRate,
      discountedTax: discountedTax,
      educationTax: educationTax,
      annualCarTax: annualCarTax,
      annualKm: annualKm,
      efficiency: efficiency,
      fuelPrice: fuelPrice,
      fuelCost: fuelCost,
      insurance: insurance,
      maintenance: maintenance,
      annualTotal: annualTotal,
      monthlyTotal: annualTotal / 12,
      isVan: type === "van"
    };
  }

  /* =========================================================
     8. 신용카드 등 사용금액 소득공제 (2026년 귀속)
     - 최저사용금액(총급여 25%)을 공제율이 낮은 순서(신용 15% → 체크·현금·문화체육 30%
       → 전통시장·대중교통 40%)로 차감한 뒤 공제가능금액 계산
     - 기본 한도(총급여 7천만 원 이하 300만 / 초과 250만, 자녀등 1명 50만·25만, 2명 이상 100만·50만 가산)
     - 추가공제 = min(한도 초과금액, 전통시장·대중교통(+문화체육) 공제액, 추가 한도 300만/200만)
     ========================================================= */
  function cardDeduction(input) {
    var C = RATES.card;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var children = clamp(Math.round(num(input.children)), 0, 2);
    var lowIncome = totalSalary <= C.incomeSplit;
    var credit = Math.max(0, num(input.credit));
    var debit = Math.max(0, num(input.debit));
    var traditional = Math.max(0, num(input.traditional));
    var transit = Math.max(0, num(input.transit));
    var culture = lowIncome ? Math.max(0, num(input.culture)) : 0;

    var threshold = totalSalary * C.thresholdRate;
    var totalUse = credit + debit + traditional + transit + culture;
    var overThreshold = Math.max(0, totalUse - threshold);

    var remaining = Math.min(threshold, totalUse);
    function consume(amount) {
      var used = Math.min(amount, remaining);
      remaining -= used;
      return amount - used;
    }
    var creditExcess = consume(credit);
    var debitExcess = consume(debit);
    var cultureExcess = consume(culture);
    var traditionalExcess = consume(traditional);
    var transitExcess = consume(transit);

    var deductionBeforeLimit = creditExcess * C.rates.credit + debitExcess * C.rates.debit +
      cultureExcess * C.rates.culture + traditionalExcess * C.rates.traditional + transitExcess * C.rates.transit;

    var baseLimit = lowIncome ? C.baseLimitLow[children] : C.baseLimitHigh[children];
    var extraLimit = lowIncome ? C.extraLimitLow : C.extraLimitHigh;
    var baseDeduction = Math.min(deductionBeforeLimit, baseLimit);
    var limitExcess = Math.max(0, deductionBeforeLimit - baseLimit);
    var specialDeduction = traditional * C.rates.traditional + transit * C.rates.transit +
      culture * C.rates.culture;
    var extraDeduction = Math.min(limitExcess, specialDeduction, extraLimit);
    var totalDeduction = baseDeduction + extraDeduction;
    var remainingBase = Math.max(0, baseLimit - deductionBeforeLimit);
    var remainingExtra = Math.max(0, extraLimit - extraDeduction);

    var tips = [];
    if (totalSalary <= 0) {
      tips.push({ type: "info", text: "총급여를 입력하면 예상 소득공제액을 계산합니다." });
    } else if (totalUse < threshold) {
      tips.push({
        type: "warn",
        text: "아직 최저사용금액(총급여의 25%)보다 " + formatWon(threshold - totalUse) + "원 적게 썼습니다. 공제는 25%를 넘는 금액부터 시작되므로 지금은 소득공제가 0원입니다. 문턱을 채우기 전까지는 카드 포인트·할인 혜택 위주로 쓰는 편이 유리합니다."
      });
      tips.push({
        type: "info",
        text: "문턱을 넘긴 금액부터는 체크카드·현금영수증(30%)이 신용카드(15%)보다 두 배 유리하고, 전통시장·대중교통은 40%입니다."
      });
    } else if (deductionBeforeLimit < baseLimit) {
      var need = Math.ceil(remainingBase / C.rates.debit);
      tips.push({
        type: "good",
        text: "기본 한도까지 " + formatWon(remainingBase) + "원 여유가 있습니다. 체크카드·현금영수증(30%)으로 약 " + formatWon(need) + "원을 더 쓰면 기본 한도를 채울 수 있습니다. 전통시장·대중교통(40%)이면 더 적은 지출로 채워집니다."
      });
    } else if (remainingExtra > 0) {
      var needSpecial = Math.ceil(remainingExtra / C.rates.traditional);
      tips.push({
        type: "good",
        text: "기본 한도를 채웠고 추가 공제로 " + formatWon(extraDeduction) + "원이 더 인정됩니다. 추가 한도가 " + formatWon(remainingExtra) + "원 남아 있습니다. 전통시장·대중교통(40%)으로 약 " + formatWon(needSpecial) + "원을 더 쓰면 추가 한도까지 채울 수 있습니다."
      });
    } else {
      tips.push({
        type: "info",
        text: "기본 한도와 추가 한도를 모두 채웠습니다. 더 쓴 금액은 소득공제가 늘지 않으니 카드 포인트·할인 혜택 위주로 고르세요."
      });
    }
    if (lowIncome && culture <= 0) {
      tips.push({
        type: "info",
        text: "도서·신문·공연·영화·박물관·미술관·수영장·체력단련장 이용료(문화체육 사용분)도 30% 공제 대상이며, 추가 한도(300만 원)에 함께 포함됩니다."
      });
    }

    return {
      totalSalary: totalSalary,
      children: children,
      lowIncome: lowIncome,
      credit: credit,
      debit: debit,
      traditional: traditional,
      transit: transit,
      culture: culture,
      threshold: threshold,
      totalUse: totalUse,
      overThreshold: overThreshold,
      excess: {
        credit: creditExcess,
        debit: debitExcess,
        culture: cultureExcess,
        traditional: traditionalExcess,
        transit: transitExcess
      },
      deductionBeforeLimit: deductionBeforeLimit,
      baseLimit: baseLimit,
      extraLimit: extraLimit,
      baseDeduction: baseDeduction,
      limitExcess: limitExcess,
      specialDeduction: specialDeduction,
      extraDeduction: extraDeduction,
      totalDeduction: totalDeduction,
      remainingBase: remainingBase,
      remainingExtra: remainingExtra,
      excessRate: totalUse > 0 ? totalDeduction / totalUse : 0,
      tips: tips
    };
  }

  /* 신용카드 25% 황금비율 — 최저사용금액 문턱과 카드 추천 비율 (2026년 귀속)
   *  - cardDeduction 과 같은 2026년 귀속 공제율·한도를 그대로 쓴다.
   *    special = 전통시장 + 대중교통 사용액 (둘 다 공제율 40%, 차감 순서도 같아 합산해 넘긴다).
   *  - 문턱(최저사용금액) 안의 지출은 어떤 카드로 써도 공제 0원이고, 문턱을 넘는 지출은
   *    공제율이 가장 낮은 신용카드(15%)부터 차감된다.
   *    → 같은 지출이라면 신용카드는 문턱까지만, 초과분은 체크카드·현금영수증(30%)이 유리하다.
   *  - 문턱을 넘은 경우 신용카드 사용액 중 문턱 초과분을 체크카드·현금영수증으로 옮긴
   *    추천 배분(recAmounts)과 그때의 공제액(optimizedDeduction)을 함께 계산한다.
   */
  function cardRatio(input) {
    var C = RATES.card;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var children = clamp(Math.round(num(input.children)), 0, 2);
    var credit = Math.max(0, num(input.credit));
    var debit = Math.max(0, num(input.debit));
    var special = Math.max(0, input.special != null ? num(input.special) : (num(input.traditional) + num(input.transit)));

    var base = cardDeduction({ totalSalary: totalSalary, children: children, credit: credit, debit: debit, traditional: special, transit: 0, culture: 0 });
    var threshold = base.threshold;
    var totalUse = base.totalUse;
    var remainingThreshold = Math.max(0, threshold - totalUse);
    var progress = threshold > 0 ? totalUse / threshold : 0;
    /* 문턱에 정확히 도달(>=)해도 '통과'로 본다 — 25%를 딱 채운 경계에서 미달(is-bad·"0원 남았어요")로 보이면 안 됨 */
    var crossed = threshold > 0 && totalUse >= threshold;

    /* 신용카드 사용액 중 문턱을 넘는 부분 → 체크카드·현금영수증으로 이동 추천 */
    var creditOver = Math.max(0, credit - threshold);
    var recCredit = credit - creditOver;
    var recDebit = debit + creditOver;
    var recSpecial = special;
    if (totalUse <= 0) {
      recCredit = 0; recDebit = 0; recSpecial = 0;
    } else if (!crossed) {
      /* 문턱 이내: 어떤 카드로 써도 공제 0원 → 포인트·할인 혜택이 좋은 신용카드로 채우는 비율을 추천 */
      recCredit = totalUse; recDebit = 0; recSpecial = 0;
    }
    var optimized = cardDeduction({ totalSalary: totalSalary, children: children, credit: recCredit, debit: recDebit, traditional: recSpecial, transit: 0, culture: 0 });
    var gain = Math.max(0, optimized.totalDeduction - base.totalDeduction);

    function share(amount) { return totalUse > 0 ? amount / totalUse : 0; }
    function overShare(amount, over) { return over > 0 ? amount / over : 0; }

    var out = {};
    for (var k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    }
    out.special = special;
    out.remainingThreshold = remainingThreshold;
    out.progress = progress;
    out.crossed = crossed;
    out.creditOver = creditOver;
    out.gain = gain;
    out.optimizedDeduction = optimized.totalDeduction;
    out.currentShares = { credit: share(credit), debit: share(debit), special: share(special) };
    out.recAmounts = { credit: recCredit, debit: recDebit, special: recSpecial };
    out.recShares = { credit: share(recCredit), debit: share(recDebit), special: share(recSpecial) };
    out.currentOverShares = {
      credit: overShare(base.excess.credit, base.overThreshold),
      debit: overShare(base.excess.debit, base.overThreshold),
      special: overShare(base.excess.traditional, base.overThreshold)
    };
    out.recOverShares = {
      credit: overShare(optimized.excess.credit, optimized.overThreshold),
      debit: overShare(optimized.excess.debit, optimized.overThreshold),
      special: overShare(optimized.excess.traditional, optimized.overThreshold)
    };
    /* 한도까지 남은 금액을 채우는 데 더 써야 하는 지출 (체크·현금 30% / 전통시장·대중교통 40%) */
    out.toBaseByDebit = base.remainingBase > 0 ? Math.ceil(base.remainingBase / C.rates.debit) : 0;
    out.toBaseBySpecial = base.remainingBase > 0 ? Math.ceil(base.remainingBase / C.rates.traditional) : 0;
    out.toExtraBySpecial = base.remainingExtra > 0 ? Math.ceil(base.remainingExtra / C.rates.traditional) : 0;
    return out;
  }

  /* =========================================================
     9. 대환(갈아타기) 손익분기
     기존 대출을 신규 금리 대출로 바꿀 때의 이자 절감액과 전환비용(중도상환수수료 + 인지세·부대비용)을
     비교해 순절감액과 손익분기점(몇 개월 차에 본전)을 계산한다.
     method: "equal" (원리금균등) | "equalPrincipal" (원금균등) | "bullet" (만기일시)
     feeMode: "prorated" (잔여기간 비례 일할) | "exempt" (수수료 면제)
     ========================================================= */
  function refinance(input) {
    input = input || {};
    var principal = Math.max(0, num(input.principal));
    var oldRate = Math.max(0, num(input.oldRate));
    var newRate = Math.max(0, num(input.newRate));
    var months = clamp(Math.round(num(input.months)), 1, MAX_LOAN_MONTHS);
    var method = input.method || "equal";
    var feeRate = Math.max(0, num(input.feeRate));
    var feeMode = input.feeMode === "exempt" ? "exempt" : "prorated";
    var feeYears = clamp(num(input.feeYears, RATES.refinance.feeYears), 1, 10);
    var extraCost = Math.max(0, num(input.extraCost));

    var oldSched = loanSchedule({ principal: principal, annualRate: oldRate, months: months, method: method });
    var newSched = loanSchedule({ principal: principal, annualRate: newRate, months: months, method: method });

    /* 중도상환수수료: 원금 × 수수료율 × min(잔여일수, 약정일수) ÷ 약정일수 (일할 근사)
       잔여 개월을 연 365일 기준 일수로 환산하고, 잔여 기간이 약정 기간(기본 3년) 이상이면 100% 부과한다. */
    var feeDays = feeYears * 365;
    var remainingDays = months * 365 / 12;
    var feeRatio = feeMode === "exempt" ? 0 : Math.min(remainingDays, feeDays) / feeDays;
    var fee = round(principal * (feeRate / 100) * feeRatio);
    var switchingCost = fee + extraCost;

    var oldTotalInterest = oldSched.totalInterest;
    var newTotalInterest = newSched.totalInterest;
    var interestSaving = oldTotalInterest - newTotalInterest;
    var netSaving = interestSaving - switchingCost;

    var len = Math.max(oldSched.rows.length, newSched.rows.length);
    var oldFirst = oldSched.rows[0] ? oldSched.rows[0].payment : 0;
    var newFirst = newSched.rows[0] ? newSched.rows[0].payment : 0;
    var monthlySaving = oldFirst - newFirst;
    var avgMonthlySaving = months > 0 ? (oldSched.totalPayment - newSched.totalPayment) / months : 0;

    var cumulativeCash = 0;
    var cumulativeSaved = 0;
    var crossMonth = null;
    var yearly = [];
    for (var y = 0; y * 12 < len; y++) {
      var from = y * 12;
      var to = Math.min(len, from + 12);
      var yOld = 0, yNew = 0;
      for (var i = from; i < to; i++) {
        var o = oldSched.rows[i];
        var n = newSched.rows[i];
        var oi = o ? o.interest : 0;
        var ni = n ? n.interest : 0;
        var cash = (o ? o.payment : 0) - (n ? n.payment : 0);
        yOld += oi;
        yNew += ni;
        cumulativeCash += cash;
        if (crossMonth === null && switchingCost > 0 && cumulativeCash >= switchingCost) crossMonth = i + 1;
      }
      cumulativeSaved += yOld - yNew;
      yearly.push({
        year: y + 1,
        fromMonth: from + 1,
        toMonth: to,
        oldInterest: yOld,
        newInterest: yNew,
        savedInterest: yOld - yNew,
        cumulativeSaved: cumulativeSaved,
        cumulativeNet: cumulativeCash - switchingCost
      });
    }

    /* 손익분기점: 전환비용을 누적 납입액 차이(현금 절감)로 회수하는 첫 달. 비용이 없으면 0개월. */
    var breakEvenMonth = null;
    if (switchingCost <= 0) {
      breakEvenMonth = netSaving >= 0 && monthlySaving >= 0 ? 0 : null;
    } else if (netSaving >= 0) {
      breakEvenMonth = crossMonth;
    }

    var verdict = netSaving > 0 ? "switch" : (netSaving < 0 ? "stay" : "tie");

    return {
      principal: principal,
      oldRate: oldRate,
      newRate: newRate,
      months: months,
      method: method,
      old: oldSched,
      new: newSched,
      oldTotalInterest: oldTotalInterest,
      newTotalInterest: newTotalInterest,
      interestSaving: interestSaving,
      feeRate: feeRate,
      feeMode: feeMode,
      feeYears: feeYears,
      feeDays: feeDays,
      remainingDays: remainingDays,
      feeRatio: feeRatio,
      fee: fee,
      extraCost: extraCost,
      switchingCost: switchingCost,
      netSaving: netSaving,
      oldMonthly: oldFirst,
      newMonthly: newFirst,
      monthlySaving: monthlySaving,
      avgMonthlySaving: avgMonthlySaving,
      breakEvenMonth: breakEvenMonth,
      verdict: verdict,
      yearly: yearly
    };
  }

  /* =========================================================
     10. 해외주식 양도소득세
     해외주식(외국법인 발행·해외 시장 상장 주식) 양도차익은 소액주주도 과세 대상이다.
     연간 손익통산 → 양도소득 기본공제 250만 원(연 1회) → 과세표준 × 22%(양도소득세 20% + 지방소득세 2%).
     각 종목: currency "KRW"(원화) | "FX"(외화 → rate로 원화 환산). 손실은 음수로 입력해 통산한다.
     ========================================================= */
  function overseasStockTax(input) {
    input = input || {};
    var list = input.items || [];
    var deductFees = input.deductFees !== false;
    var basic = RATES.overseasStock.basicDeduction;

    var rows = [];
    var totalProfit = 0, totalLoss = 0, totalFees = 0;
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var isFx = it.currency === "FX";
      var rate = isFx ? Math.max(0, num(it.rate)) : 1;
      var gain = num(it.gain);
      var fee = Math.max(0, num(it.fee));
      var gainWon = round(gain * rate);
      var feeWon = round(fee * rate);
      var appliedFee = deductFees ? feeWon : 0;
      var adjusted = gainWon - appliedFee;
      if (gainWon > 0) totalProfit += gainWon;
      else totalLoss += -gainWon;
      totalFees += feeWon;
      rows.push({
        name: it.name ? String(it.name) : "",
        currency: isFx ? "FX" : "KRW",
        rate: rate,
        gain: gain,
        fee: fee,
        gainWon: gainWon,
        feeWon: feeWon,
        appliedFee: appliedFee,
        adjusted: adjusted
      });
    }

    var netGain = totalProfit - totalLoss - (deductFees ? totalFees : 0);
    var deductionUsed = Math.min(Math.max(netGain, 0), basic);
    var taxableBase = Math.max(0, netGain - basic);
    var nationalTax = round(taxableBase * RATES.overseasStock.taxRate);
    var localTax = round(taxableBase * RATES.overseasStock.localRate);
    var tax = nationalTax + localTax;

    /* 연말 추가 실현 시뮬레이션: additional은 원화 기준, 손실은 음수 */
    var additional = num(input.additional);
    var netAfter = netGain + additional;
    var baseAfter = Math.max(0, netAfter - basic);
    var taxAfter = round(baseAfter * RATES.overseasStock.taxRate) + round(baseAfter * RATES.overseasStock.localRate);
    var taxSaved = tax - taxAfter;

    /* 추가로 이익을 실현해도 세금이 붙지 않는 여력(원) */
    var remainingAllowance = netGain <= 0 ? basic + (-netGain) : Math.max(0, basic - netGain);
    /* 과세표준을 0으로 만드는 데 필요한 손실 상계액 */
    var lossToZeroTax = taxableBase;

    var tips = [];
    if (netGain > basic) {
      tips.push({
        type: "info",
        text: "기본공제 250만 원을 넘은 " + formatWon(taxableBase) + "원에 22%(양도소득세 20% + 지방소득세 2%)를 적용해 예상 납부세액은 " + formatWon(tax) + "원입니다."
      });
      tips.push({
        type: "good",
        text: "연말 전에 손실 종목을 매도해 " + formatWon(lossToZeroTax) + "원을 상계하면 과세표준이 0원이 되어 세금 " + formatWon(tax) + "원을 모두 아낄 수 있습니다. 손실 100만 원을 상계할 때마다 220,000원씩 줄어듭니다."
      });
      tips.push({
        type: "info",
        text: "여기서부터 추가 이익을 실현하면 바로 22%가 과세됩니다. 내년으로 넘겨도 되는 이익은 1월 이후 매도해 올해의 기본공제·손실과 섞지 않는 방법을 검토하세요."
      });
    } else if (netGain > 0) {
      tips.push({
        type: "good",
        text: "양도소득금액 " + formatWon(netGain) + "원은 기본공제 250만 원 이하라 낼 세금이 없습니다. 공제 여력이 " + formatWon(remainingAllowance) + "원 남아 있어 추가로 " + formatWon(remainingAllowance) + "원까지 차익을 실현해도 비과세입니다."
      });
      tips.push({
        type: "info",
        text: "이익 실현과 손실 확정을 합쳐 250만 원 안쪽으로 맞추면 세금을 내지 않습니다. 기본공제는 연 1회이므로 올해를 넘기면 남은 한도는 사라집니다."
      });
    } else if (netGain === 0) {
      tips.push({
        type: "good",
        text: "올해 실현손익이 0원이라 낼 세금이 없습니다. 기본공제 250만 원이 그대로 남아 추가로 " + formatWon(basic) + "원까지 이익을 실현해도 비과세입니다."
      });
    } else {
      tips.push({
        type: "info",
        text: "올해 실현손익은 " + formatWon(-netGain) + "원 손실이라 낼 세금이 없습니다. 손실은 같은 해 이익과만 통산되고 다음 해로 이월되지 않으므로, 연말 전에 이익 종목을 매도해 상계하세요."
      });
      tips.push({
        type: "good",
        text: "손실 " + formatWon(-netGain) + "원에 기본공제 250만 원을 더한 " + formatWon(remainingAllowance) + "원까지는 이익을 실현해도 세금이 0원입니다."
      });
    }

    if (additional !== 0) {
      var adLabel = additional < 0 ? ("추가 손실 " + formatWon(-additional) + "원") : ("추가 이익 " + formatWon(additional) + "원");
      tips.push({
        type: taxSaved > 0 ? "good" : "info",
        text: adLabel + "을 실현하면 예상 납부세액이 " + formatWon(tax) + "원에서 " + formatWon(taxAfter) + "원으로 바뀝니다. " +
          (taxSaved > 0 ? (formatWon(taxSaved) + "원 절세입니다.") : (taxSaved < 0 ? (formatWon(-taxSaved) + "원 늘어납니다.") : "세금 변화는 없습니다."))
      });
    }

    return {
      rows: rows,
      deductFees: deductFees,
      totalProfit: totalProfit,
      totalLoss: totalLoss,
      totalFees: totalFees,
      netGain: netGain,
      basicDeduction: basic,
      deductionUsed: deductionUsed,
      taxableBase: taxableBase,
      nationalTax: nationalTax,
      localTax: localTax,
      tax: tax,
      effectiveRate: netGain > 0 ? tax / netGain : 0,
      remainingAllowance: remainingAllowance,
      lossToZeroTax: lossToZeroTax,
      additional: additional,
      netAfter: netAfter,
      taxAfter: taxAfter,
      taxSaved: taxSaved,
      tips: tips
    };
  }

  /* =========================================================
     11. 스트레스 DSR · 주담대 한도
     연소득 × DSR 한도 − 기존 대출 연 원리금 = 신규 대출에 쓸 수 있는 연 원리금.
     이 한도 안에서 실제 금리에 스트레스 가산금리를 더한 심사 금리로 원금을 역산한다.
     ========================================================= */
  function annualRepaymentFor(principal, annualRate, months, method) {
    if (principal <= 0) return 0;
    var r = annualRate / 100 / 12;
    if (method === "equalPrincipal") {
      var m = Math.min(12, months);
      var total = 0;
      for (var k = 0; k < m; k++) total += principal / months + (principal - principal * k / months) * r;
      return total;
    }
    if (r === 0) return principal / months * 12;
    var f = r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    return principal * f * 12;
  }

  function principalForAnnual(annualCapacity, annualRate, months, method) {
    if (annualCapacity <= 0) return 0;
    var r = annualRate / 100 / 12;
    if (method === "equalPrincipal") {
      var m = Math.min(12, months);
      var c = 0;
      for (var k = 0; k < m; k++) c += 1 / months + (1 - k / months) * r;
      return c > 0 ? annualCapacity / c : 0;
    }
    if (r === 0) return annualCapacity * months / 12;
    var f = r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    return annualCapacity / (f * 12);
  }

  function dsr(input) {
    input = input || {};
    var annualIncome = Math.max(0, num(input.annualIncome));
    var loanType = RATES.dsr.types[input.loanType] ? input.loanType : "mortgageVariable";
    var type = RATES.dsr.types[loanType];
    var region = input.region === "local" ? "local" : "capital";
    var rate = Math.max(0, num(input.rate));
    var years = clamp(num(input.years, 30), 1, 50);
    var months = Math.round(years * 12);
    var method = input.method === "equalPrincipal" ? "equalPrincipal" : "equal";
    var existingAnnual = Math.max(0, num(input.existingAnnual));
    var limitPct = clamp(num(input.limitPct, RATES.dsr.bankLimitPct), 1, 100);
    var limitRate = limitPct / 100;

    var isMortgage = !!type.mortgage;
    var localMortgage = isMortgage && region === "local";
    var stage2 = localMortgage;
    var stressBase = isMortgage
      ? (localMortgage ? RATES.dsr.localStressBase : RATES.dsr.capitalStressBase)
      : RATES.dsr.otherStressBase;
    var basicRatio = localMortgage ? RATES.dsr.localBasicRatio : 1.0;
    var typeRatio = stage2 ? type.ratio2 : type.ratio3;
    var stressAdd = stressBase * basicRatio * typeRatio;
    var stressRate = rate + stressAdd;

    var annualCapacity = Math.max(0, annualIncome * limitRate - existingAnnual);
    var maxLoanRaw = principalForAnnual(annualCapacity, stressRate, months, method);
    var maxLoan = maxLoanRaw > 0 ? Math.floor(maxLoanRaw / 10000) * 10000 : 0;
    var maxLoanNoStressRaw = principalForAnnual(annualCapacity, rate, months, method);
    var maxLoanNoStress = maxLoanNoStressRaw > 0 ? Math.floor(maxLoanNoStressRaw / 10000) * 10000 : 0;

    var rM = rate / 100 / 12;
    var srM = stressRate / 100 / 12;
    var monthlyActual = 0;
    var monthlyStress = 0;
    if (maxLoan > 0) {
      if (method === "equalPrincipal") {
        monthlyActual = round(maxLoan / months + maxLoan * rM);
        monthlyStress = round(maxLoan / months + maxLoan * srM);
      } else if (rM === 0) {
        monthlyActual = round(maxLoan / months);
        monthlyStress = round(maxLoan / months);
      } else {
        var fA = rM * Math.pow(1 + rM, months) / (Math.pow(1 + rM, months) - 1);
        var fS = srM === 0 ? 1 / months : srM * Math.pow(1 + srM, months) / (Math.pow(1 + srM, months) - 1);
        monthlyActual = round(maxLoan * fA);
        monthlyStress = round(maxLoan * fS);
      }
    }
    var stressAnnualAtMax = method === "equal"
      ? monthlyStress * 12
      : annualRepaymentFor(maxLoan, stressRate, months, method);
    var actualAnnualAtMax = method === "equal"
      ? monthlyActual * 12
      : annualRepaymentFor(maxLoan, rate, months, method);
    var dsrExistingPct = annualIncome > 0 ? existingAnnual / annualIncome * 100 : 0;
    var totalDsrPct = annualIncome > 0 ? (existingAnnual + stressAnnualAtMax) / annualIncome * 100 : 0;
    var remainingAnnual = Math.max(0, annualIncome * limitRate - existingAnnual - stressAnnualAtMax);
    var stressReduction = Math.max(0, maxLoanNoStress - maxLoan);

    return {
      annualIncome: annualIncome,
      loanType: loanType,
      loanLabel: type.label,
      isMortgage: isMortgage,
      region: region,
      localMortgage: localMortgage,
      stage2: stage2,
      limitPct: limitPct,
      limitRate: limitRate,
      existingAnnual: existingAnnual,
      annualCapacity: annualCapacity,
      annualCapacityMonthly: annualCapacity / 12,
      rate: rate,
      stressBase: stressBase,
      basicRatio: basicRatio,
      typeRatio: typeRatio,
      stressAdd: stressAdd,
      stressRate: stressRate,
      years: years,
      months: months,
      method: method,
      maxLoan: maxLoan,
      maxLoanNoStress: maxLoanNoStress,
      stressReduction: stressReduction,
      monthlyActual: monthlyActual,
      monthlyStress: monthlyStress,
      stressAnnualAtMax: stressAnnualAtMax,
      actualAnnualAtMax: actualAnnualAtMax,
      dsrExistingPct: dsrExistingPct,
      totalDsrPct: totalDsrPct,
      remainingAnnual: remainingAnnual,
      meetsThreshold: annualIncome * limitRate >= RATES.dsr.threshold,
      threshold: RATES.dsr.threshold
    };
  }

  /* =========================================================
     12. 부동산 취득세 · 중개보수(복비)
     mode: "sale" | "jeonse" | "monthly"
     property: "house" | "officetel" | "commercial"
     ========================================================= */
  function floor10(v) {
    return Math.floor(Math.round(v) / 10) * 10;
  }

  function standardHouseRate(price) {
    if (price <= 600000000) return 0.01;
    if (price <= 900000000) {
      var pct = price * 2 / 300000000 - 3;
      pct = Math.round(pct * 100) / 100;
      return pct / 100;
    }
    return 0.03;
  }

  function houseAcquisitionRate(price, households, regulated) {
    var h = clamp(Math.round(num(households, 1)), 1, 4);
    if (h === 1) return { rate: standardHouseRate(price), category: "standard" };
    if (h === 2) {
      if (regulated) return { rate: 0.08, category: "heavy8" };
      return { rate: standardHouseRate(price), category: "standard" };
    }
    if (h === 3) {
      if (regulated) return { rate: 0.12, category: "heavy12" };
      return { rate: 0.08, category: "heavy8" };
    }
    return { rate: 0.12, category: "heavy12" };
  }

  function findBrokerBracket(table, amount) {
    for (var i = 0; i < table.length; i++) {
      if (amount < table[i].under) return table[i];
    }
    return table[table.length - 1];
  }

  function realestate(input) {
    input = input || {};
    var RE = RATES.realestate;
    var mode = input.mode === "jeonse" || input.mode === "monthly" ? input.mode : "sale";
    var property = input.property === "officetel" || input.property === "commercial" ? input.property : "house";
    var vatType = RE.vat[input.vatType] != null ? input.vatType : "general";
    var vatRate = RE.vat[vatType];
    var areaOver85 = !!input.areaOver85;

    if (mode === "sale") {
      var price = Math.max(0, num(input.price));
      var households = clamp(Math.round(num(input.households, 1)), 1, 4);
      var regulated = !!input.regulated;
      var firstHome = !!input.firstHome && property === "house" && households === 1
        && price > 0 && price <= RE.firstHomePriceCap;
      var firstHomeLimit = (input.firstHomeLimit === "300" || input.firstHomeLimit === 300 || input.firstHomeLimit === 3000000)
        ? RE.firstHomeSmallLimit : RE.firstHomeLimit;
      var rate = 0;
      var category = "standard";
      var gross = 0;
      var deduction = 0;
      var acqTax = 0;
      var edu = 0;
      var rural = 0;
      var basis = "";

      if (property === "house") {
        var acq = houseAcquisitionRate(price, households, regulated);
        rate = acq.rate;
        category = acq.category;
        gross = floor10(price * rate);
        if (firstHome) {
          deduction = Math.min(gross, firstHomeLimit);
          acqTax = gross - deduction;
          if (gross <= firstHomeLimit) {
            edu = 0;
            basis = "생애최초 감면 — 산출 취득세 전액 면제, 지방교육세도 감면";
          } else {
            edu = floor10(gross * 0.10);
            basis = "생애최초 감면 — 취득세 " + formatWon(deduction) + "원 공제, 지방교육세는 감면 전 기준";
          }
          if (areaOver85) {
            rural = floor10(price * 0.002) + floor10(deduction * 0.20);
          }
        } else {
          acqTax = gross;
          if (category === "standard") {
            edu = floor10(gross * 0.10);
          } else {
            edu = floor10(price * 0.004);
          }
          if (areaOver85) {
            if (category === "standard") rural = floor10(price * 0.002);
            else if (category === "heavy8") rural = floor10(price * 0.006);
            else rural = floor10(price * 0.010);
          }
        }
      } else {
        rate = RE.nonHouseRate;
        category = "nonHouse";
        gross = floor10(price * RE.nonHouseRate);
        acqTax = gross;
        edu = floor10(price * RE.nonHouseEducationRate);
        rural = floor10(price * RE.nonHouseRuralRate);
      }

      var brokerRate = 0;
      var brokerCap = 0;
      var brokerCapApplied = false;
      if (property === "house") {
        var br = findBrokerBracket(RE.saleBroker, price);
        brokerRate = br.rate;
        brokerCap = br.cap || 0;
      } else if (property === "officetel") {
        brokerRate = areaOver85 ? RE.otherBrokerRate : RE.officetelSaleRate;
      } else {
        brokerRate = RE.otherBrokerRate;
      }
      var brokerRaw = price * brokerRate;
      if (brokerCap > 0 && brokerRaw > brokerCap) {
        brokerRaw = brokerCap;
        brokerCapApplied = true;
      }
      var brokerage = Math.round(brokerRaw);
      var vatAmount = Math.round(brokerage * vatRate);
      var brokerageTotal = brokerage + vatAmount;
      var acquisitionTotal = acqTax + edu + rural;

      return {
        mode: mode,
        property: property,
        price: price,
        households: households,
        regulated: regulated,
        areaOver85: areaOver85,
        firstHome: firstHome,
        firstHomeApplied: firstHome && deduction > 0,
        firstHomeLimit: firstHomeLimit,
        rate: rate,
        ratePct: rate * 100,
        category: category,
        basis: basis,
        acquisitionGross: gross,
        deduction: deduction,
        acquisitionTax: acqTax,
        localEducationTax: edu,
        ruralTax: rural,
        acquisitionTotal: acquisitionTotal,
        brokerageRate: brokerRate,
        brokerageRatePct: brokerRate * 100,
        brokerageCap: brokerCap,
        brokerageCapApplied: brokerCapApplied,
        brokerage: brokerage,
        vatType: vatType,
        vatRate: vatRate,
        vatAmount: vatAmount,
        brokerageTotal: brokerageTotal,
        totalCost: acquisitionTotal + brokerageTotal,
        convertedDeposit: 0,
        usedSeventyRule: false
      };
    }

    var deposit = Math.max(0, num(input.deposit));
    var monthlyRent = mode === "monthly" ? Math.max(0, num(input.monthlyRent)) : 0;
    var converted = deposit;
    var seventyRule = false;
    if (monthlyRent > 0) {
      converted = deposit + monthlyRent * 100;
      if (converted < 50000000) {
        converted = deposit + monthlyRent * 70;
        seventyRule = true;
      }
    }
    var rentRate = 0;
    var rentCap = 0;
    var rentCapApplied = false;
    if (property === "house") {
      var rr = findBrokerBracket(RE.rentBroker, converted);
      rentRate = rr.rate;
      rentCap = rr.cap || 0;
    } else if (property === "officetel") {
      rentRate = RE.officetelRentRate;
    } else {
      rentRate = RE.otherBrokerRate;
    }
    var rentRaw = converted * rentRate;
    if (rentCap > 0 && rentRaw > rentCap) {
      rentRaw = rentCap;
      rentCapApplied = true;
    }
    var rentBrokerage = Math.round(rentRaw);
    var rentVat = Math.round(rentBrokerage * vatRate);
    var rentTotal = rentBrokerage + rentVat;

    return {
      mode: mode,
      property: property,
      deposit: deposit,
      monthlyRent: monthlyRent,
      convertedDeposit: converted,
      usedSeventyRule: seventyRule,
      rate: rentRate,
      ratePct: rentRate * 100,
      category: property === "house" ? "rentHouse" : (property === "officetel" ? "rentOfficetel" : "rentOther"),
      acquisitionGross: 0,
      deduction: 0,
      acquisitionTax: 0,
      localEducationTax: 0,
      ruralTax: 0,
      acquisitionTotal: 0,
      brokerageRate: rentRate,
      brokerageRatePct: rentRate * 100,
      brokerageCap: rentCap,
      brokerageCapApplied: rentCapApplied,
      brokerage: rentBrokerage,
      vatType: vatType,
      vatRate: vatRate,
      vatAmount: rentVat,
      brokerageTotal: rentTotal,
      totalCost: rentTotal
    };
  }

  /* =========================================================
     13. 프리랜서 원천징수(3.3%·2.2%) · 종합소득세 환급
     인적용역(업종코드 940***): 수입 4천만 원까지 기본율, 초과분은 초과율.
     소득금액 = 수입 − 필요경비 → 기본공제 → 산출세액 → 표준세액공제 → 국세 + 지방소득세(10%)
     기납부세액(2026년 지급분 3.3% · 2027년 이후 지급분 2.2%, 의료·보험모집 등 3.3% 유지)과 비교해 환급/추가납부를 구한다.
     ========================================================= */
  /* 지급 연도별 원천징수세율. payYear가 없으면 현재 연도 기준. specialWithholding=true면
     2027년 이후에도 3%가 유지되는 의료보건·보험모집·방문판매·계약배달 업종으로 본다. */
  function freelanceWithholding(payYear, specialWithholding) {
    var W = RATES.freelance.withholding;
    var year = Math.round(num(payYear));
    if (!(year >= 2000)) year = new Date().getFullYear();
    var afterChange = year >= W.changeYear;
    var keep3 = !afterChange || !!specialWithholding;
    var income = keep3 ? W.rate3.income : W.rate2.income;
    var local = keep3 ? W.rate3.local : W.rate2.local;
    return {
      payYear: year,
      afterChange: afterChange,
      specialWithholding: afterChange && !!specialWithholding,
      incomeRate: income,
      localRate: local,
      totalRate: Math.round((income + local) * 1000) / 1000,
      incomeRatePct: Math.round(income * 1000) / 10,
      localRatePct: Math.round(local * 1000) / 10,
      totalRatePct: Math.round((income + local) * 1000) / 10
    };
  }

  function freelanceTax(input) {
    input = input || {};
    var FR = RATES.freelance;
    var income = Math.max(0, num(input.income));
    var wh = freelanceWithholding(input.payYear, input.specialWithholding);
    var withholdingBasis = wh.specialWithholding
      ? "의료보건·보험모집·방문판매·계약배달 판매 용역 — 2027년 이후에도 소득세 3% 유지, 지방소득세 포함 3.3% (소득세법 제129조 제1항 제3호 가목·나목)"
      : (wh.afterChange
        ? "2027년 1월 1일 이후 지급분 — 소득세 2% + 지방소득세 0.2% = 2.2% (소득세법 [시행 2027. 1. 1.] [법률 제22151호] 제129조 제1항 제3호)"
        : "2026년 지급분 — 소득세 3% + 지방소득세 0.3% = 3.3% (소득세법 [시행 2026. 7. 1.] [법률 제21221호] 제129조 제1항 제3호)");
    var industryKey = FR.industries[input.industry] ? input.industry : "programmer";
    var industry = FR.industries[industryKey];
    var basicPct = industryKey === "custom" ? clamp(num(input.customBasic), 0, 100) : industry.basic;
    var excessPct = industryKey === "custom"
      ? clamp(input.customExcess == null || input.customExcess === "" ? basicPct : num(input.customExcess), 0, 100)
      : industry.excess;
    var dependents = clamp(Math.round(num(input.dependents)), 0, 20);
    var useStdCredit = input.stdCredit !== false;

    var threshold = FR.basicRateThreshold;
    var expense = income <= threshold
      ? income * (basicPct / 100)
      : threshold * (basicPct / 100) + (income - threshold) * (excessPct / 100);
    expense = Math.round(expense);
    var incomeAmount = Math.max(0, income - expense);
    var basicDeductionTotal = FR.basicDeduction * (1 + dependents);
    var deductionApplied = Math.min(incomeAmount, basicDeductionTotal);
    var taxableBase = Math.max(0, incomeAmount - basicDeductionTotal);
    var calculatedTax = Math.round(incomeTax(taxableBase));
    var standardCredit = useStdCredit ? Math.min(calculatedTax, FR.standardTaxCredit) : 0;
    var nationalTax = Math.max(0, calculatedTax - standardCredit);
    var localTax = Math.round(nationalTax * FR.localIncomeTaxRate);
    var totalTax = nationalTax + localTax;
    var prepaidIncome = Math.round(income * wh.incomeRate);
    var prepaidLocal = Math.round(income * wh.localRate);
    var prepaidTotal = prepaidIncome + prepaidLocal;
    var settlement = prepaidTotal - totalTax;
    var refund = Math.max(0, settlement);
    var additional = Math.max(0, -settlement);

    return {
      income: income,
      payYear: wh.payYear,
      specialWithholding: wh.specialWithholding,
      withholdingRatePct: wh.totalRatePct,
      withholdingIncomeRatePct: wh.incomeRatePct,
      withholdingLocalRatePct: wh.localRatePct,
      withholdingIncomeRate: wh.incomeRate,
      withholdingLocalRate: wh.localRate,
      withholdingBasis: withholdingBasis,
      industry: industryKey,
      industryName: industryKey === "custom" ? "직접 입력" : industry.name,
      industryCode: industryKey === "custom" ? "직접 입력" : industry.code,
      basicRatePct: basicPct,
      excessRatePct: excessPct,
      threshold: threshold,
      expense: expense,
      incomeAmount: incomeAmount,
      dependents: dependents,
      basicDeductionTotal: basicDeductionTotal,
      deductionApplied: deductionApplied,
      taxableBase: taxableBase,
      calculatedTax: calculatedTax,
      standardCredit: standardCredit,
      nationalTax: nationalTax,
      localTax: localTax,
      totalTax: totalTax,
      prepaidIncome: prepaidIncome,
      prepaidLocal: prepaidLocal,
      prepaidTotal: prepaidTotal,
      settlement: settlement,
      refund: refund,
      additional: additional,
      effectiveRatePct: income > 0 ? totalTax / income * 100 : 0
    };
  }

  /* =========================================================
     14. 증여세 · 면제한도
     공제: 관계별 10년 합산한도(§53) + 혼인·출산 1억 원 추가(§53의2)
     세율: 10~50% 5단계 누진(§26·§56), 세대생략 할증 30%/40%(§57), 자진신고 3%(§69)
     ========================================================= */
  function giftTaxByBase(base) {
    var b = Math.max(0, num(base));
    var brackets = RATES.gift.brackets;
    for (var i = 0; i < brackets.length; i++) {
      var br = brackets[i];
      if (b <= br.upTo) {
        return { tax: Math.round(Math.max(0, b * br.rate - br.progressive)), rate: br.rate, progressive: br.progressive, index: i };
      }
    }
    return { tax: 0, rate: 0, progressive: 0, index: 0 };
  }

  function giftTax(input) {
    input = input || {};
    var G = RATES.gift;
    var relation = G.limits[input.relation] != null ? input.relation : "childAdult";
    var limit = G.limits[relation];
    var giftAmount = Math.max(0, num(input.giftAmount));
    var priorGift = Math.max(0, num(input.priorGift));
    var childRelation = relation === "childAdult" || relation === "childMinor";
    var marriageChild = !!input.marriageChild && childRelation;
    var generationSkip = !!input.generationSkip;
    var skipMinorBig = generationSkip && !!input.skipMinorBig;
    var selfReport = input.selfReport !== false;

    var combined = priorGift + giftAmount;
    var priorDeduction = Math.min(priorGift, limit);
    if (marriageChild && priorGift > limit) {
      priorDeduction += Math.min(G.marriageChildDeduction, priorGift - limit);
    }
    var totalDeduction = Math.min(combined, limit);
    if (marriageChild && combined > limit) {
      totalDeduction += Math.min(G.marriageChildDeduction, combined - limit);
    }
    var marriageDeductionApplied = totalDeduction - Math.min(combined, limit);
    var deductionApplied = Math.max(0, totalDeduction - priorDeduction);
    var priorTaxable = Math.max(0, priorGift - priorDeduction);
    var totalTaxable = Math.max(0, combined - totalDeduction);

    var totalBase = totalTaxable >= G.minimumTaxable ? giftTaxByBase(totalTaxable) : { tax: 0, rate: 0, progressive: 0, index: 0 };
    var priorBase = priorTaxable >= G.minimumTaxable ? giftTaxByBase(priorTaxable) : { tax: 0, rate: 0, progressive: 0, index: 0 };
    var surchargeRate = generationSkip ? (skipMinorBig ? G.generationSkipMinorRate : G.generationSkipRate) : 0;
    var totalBeforeCredit = Math.round(totalBase.tax * (1 + surchargeRate));
    var surcharge = Math.round(totalBase.tax * surchargeRate);
    var priorPaid = Math.round(priorBase.tax * (1 + surchargeRate));
    var taxAfterPrior = Math.max(0, totalBeforeCredit - priorPaid);
    var selfReportCredit = selfReport ? Math.round(taxAfterPrior * G.selfReportCreditRate) : 0;
    var finalTax = Math.max(0, taxAfterPrior - selfReportCredit);
    var marriageAllowance = marriageChild ? G.marriageChildDeduction : 0;
    var remainingExemption = Math.max(0, limit + marriageAllowance - combined);

    var breakdown = [];
    var lower = 0;
    var brackets = G.brackets;
    for (var i = 0; i < brackets.length; i++) {
      var br = brackets[i];
      if (totalTaxable <= lower) break;
      var upper = Math.min(totalTaxable, br.upTo);
      var amount = Math.max(0, upper - lower);
      breakdown.push({
        label: formatBracketLabel(lower, br.upTo),
        ratePct: br.rate * 100,
        amount: amount,
        tax: Math.round(amount * br.rate)
      });
      lower = br.upTo;
      if (totalTaxable <= br.upTo) break;
    }

    return {
      relation: relation,
      limit: limit,
      giftAmount: giftAmount,
      priorGift: priorGift,
      combined: combined,
      marriageChild: marriageChild,
      marriageAllowance: marriageAllowance,
      marriageDeductionApplied: marriageDeductionApplied,
      totalDeduction: totalDeduction,
      priorDeduction: priorDeduction,
      deductionApplied: deductionApplied,
      priorTaxable: priorTaxable,
      taxableBase: totalTaxable,
      bracketRatePct: totalBase.rate * 100,
      progressive: totalBase.progressive,
      calculatedTax: totalBase.tax,
      generationSkip: generationSkip,
      skipMinorBig: skipMinorBig,
      surchargeRate: surchargeRate,
      surcharge: surcharge,
      totalBeforeCredit: totalBeforeCredit,
      priorPaid: priorPaid,
      taxAfterPrior: taxAfterPrior,
      selfReport: selfReport,
      selfReportCredit: selfReportCredit,
      finalTax: finalTax,
      remainingExemption: remainingExemption,
      breakdown: breakdown,
      belowMinimum: totalTaxable > 0 && totalTaxable < G.minimumTaxable
    };
  }

  /* =========================================================
     15. 해외직구 관세·부가세 (2026-12-28 기준)
     면세: 자가사용 물품가격 미화 150달러 이하(관세법 §94④, 시행규칙 §45②1).
           미국산 특송물품은 한미 FTA 특례 목록통관 200달러 이하(특송물품 고시 §9①1).
     과세가격: 물품가격 + 국제운송비 + 보험료(CIF, 관세법 §30) × 관세청 고시 과세환율(관세법 §18).
     우편물 간이통관: 간이세율 하나만(관세+부가세 통합, 관세법 §81·시행령 별표2). 관세율 0% 품목은 부가세 10%만.
     특송 간이신고: 기본관세율 + 부가세 10% = (과세가격 + 관세) × 10%.
     세액 1만원 미만은 징수하지 않음(관세법 §40).
     ========================================================= */
  var DUTY_RULES = {
    asOf: "2026-12-28",
    freeLimitUsd: 150,
    usExpressLimitUsd: 200,
    expressSimpleMaxUsd: 2000,
    postalSimpleMaxUsd: 1000,
    vatRate: 0.10,
    minCollectKrw: 10000
  };
  var DUTY_CATEGORIES = [
    { key: "apparel", name: "의류·신발·섬유 (의류, 속옷, 신발, 양말)", basic: 0.13, postalSimple: 0.18 },
    { key: "goods8", name: "가방·시계·완구·운동용구 (일반 가방, 손목시계, 장난감)", basic: 0.08, postalSimple: 0.15 },
    { key: "beauty", name: "화장품·향수 (기초·메이크업 화장품, 향수)", basic: 0.08, postalSimple: 0.15 },
    { key: "health", name: "건강기능식품 (비타민·영양제 등)", basic: 0.08, postalSimple: 0.15 },
    { key: "computer", name: "노트북·컴퓨터·디지털 TV", basic: 0.08, postalSimple: 0.15 },
    { key: "zero", name: "도서·디지털카메라 (기본관세율 0%)", basic: 0.00, postalSimple: 0.10 }
  ];

  function dutyCategoryByKey(key) {
    for (var i = 0; i < DUTY_CATEGORIES.length; i++) {
      if (DUTY_CATEGORIES[i].key === key) return DUTY_CATEGORIES[i];
    }
    return null;
  }
  function dutyFreeLimitFor(method, origin) {
    return (method === "express" && origin === "us") ? DUTY_RULES.usExpressLimitUsd : DUTY_RULES.freeLimitUsd;
  }
  function dutyPct(n) { return (Math.round(n * 1000) / 10) + "%"; }
  function dutyUsd(n) { return "$" + (Math.round(n * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function dutyWon(n) { return formatWon(n) + "원"; }

  function dutyCalc(input) {
    input = input || {};
    var cat = dutyCategoryByKey(input.category);
    var out = {
      ok: false, error: null,
      freeLimitUsd: null, goodsUsd: null, shippingUsd: null, insuranceUsd: null,
      exempt: false, taxableValueKrw: 0, duty: 0, vat: 0, total: 0, collected: 0,
      dutyRate: null, vatRate: DUTY_RULES.vatRate, method: input.method,
      origin: input.origin, category: cat ? cat.key : null,
      basis: [], warnings: [], generalDeclaration: false
    };
    if (!cat) { out.error = "unknown_category"; return out; }
    var rate = Number(input.exchangeRate);
    if (!isFinite(rate) || rate <= 0) { out.error = "invalid_exchange_rate"; return out; }
    var price = Number(input.price);
    var shipping = Number(input.shipping || 0);
    var insurance = Number(input.insurance || 0);
    if (!isFinite(price) || price < 0 || !isFinite(shipping) || shipping < 0 || !isFinite(insurance) || insurance < 0) {
      out.error = "invalid_amount";
      return out;
    }
    var toUsd = input.currency === "KRW" ? (1 / rate) : 1;
    out.goodsUsd = price * toUsd;
    out.shippingUsd = shipping * toUsd;
    out.insuranceUsd = insurance * toUsd;
    out.freeLimitUsd = dutyFreeLimitFor(input.method, input.origin);
    out.ok = true;

    /* ① 소액물품 면세 판정 — 국제운송비·보험료를 뺀 물품가격 기준 */
    if (out.goodsUsd <= out.freeLimitUsd) {
      out.exempt = true;
      out.basis.push("물품가격 미화 " + dutyUsd(out.goodsUsd) + " ≤ 면세 기준 미화 " + out.freeLimitUsd + "달러(" +
        (out.freeLimitUsd === 200 ? "미국산 특송 한미 FTA 특례" : "소액물품 자가사용") + ")");
      out.basis.push("면세 한도 이하 자가사용 물품으로 관세·부가가치세 0원 (관세법 제94조 제4호, 시행규칙 제45조 제2항 제1호)");
      out.duty = 0; out.vat = 0; out.total = 0; out.collected = 0;
      if (input.method === "express" && input.origin === "us" && out.goodsUsd > DUTY_RULES.freeLimitUsd) {
        out.warnings.push("미국산 특송 200달러 이하는 한미 FTA 특례 목록통관 기준이며, 우편물로 받으면 150달러 기준이에요.");
      }
      return out;
    }

    /* ② 과세가격 = 물품가격 + 국제운송비 + 보험료 (수입항까지, 관세법 제30조) */
    out.taxableValueKrw = round((out.goodsUsd + out.shippingUsd + out.insuranceUsd) * rate);
    out.basis.push("면세 기준 초과 — 초과분만이 아니라 물품가격 전체가 과세 대상");
    out.basis.push("과세가격 = 물품가격 + 국제운송비 + 보험료 = (" + dutyUsd(out.goodsUsd) + " + " + dutyUsd(out.shippingUsd) + " + " + dutyUsd(out.insuranceUsd) + ") × " + dutyWon(rate) + " = " + dutyWon(out.taxableValueKrw));

    var general = (input.method === "express" && out.goodsUsd > DUTY_RULES.expressSimpleMaxUsd) ||
                  (input.method === "postal" && out.goodsUsd > DUTY_RULES.postalSimpleMaxUsd);
    out.generalDeclaration = general;

    if (general) {
      /* 일반수입신고 대상: 기본관세율 + 부가세 (간이세율·간이신고 대상 아님) */
      out.dutyRate = cat.basic;
      out.duty = round(out.taxableValueKrw * cat.basic);
      out.vat = round((out.taxableValueKrw + out.duty) * DUTY_RULES.vatRate);
      out.total = out.duty + out.vat;
      out.basis.push("일반수입신고 대상(" + (input.method === "express" ? "2,000" : "1,000") + "달러 초과) — 기본관세율 " + dutyPct(cat.basic) + " + 부가세 10%");
      out.warnings.push("일반수입신고 대상이라 실제로는 HS코드별 세율·FTA 협정세율 등에 따라 세액이 달라질 수 있어요.");
    } else if (input.method === "postal") {
      /* 우편물 간이통관: 간이세율(관세+부가세 통합) */
      out.dutyRate = cat.postalSimple;
      if (cat.basic === 0) {
        out.duty = 0;
        out.vat = round(out.taxableValueKrw * DUTY_RULES.vatRate);
        out.total = out.vat;
        out.basis.push("관세율 0% 품목 — 간이세율 적용 제외, 부가세 10%만 부과 (간이통관 우편물)");
      } else {
        out.duty = round(out.taxableValueKrw * cat.postalSimple);
        out.vat = 0; /* 간이세율에 부가가치세 포함 */
        out.total = out.duty;
        out.basis.push("우편물 간이통관 — 과세가격 × 간이세율 " + dutyPct(cat.postalSimple) + " (관세+부가세 통합세율, 관세법 제81조·시행령 별표 2)");
        out.basis.push("간이세율이 적용된 우편물은 부가가치세를 따로 매기지 않음");
      }
    } else {
      /* 특송물품 간이신고: 간이세율을 적용하지 않고 기본관세율 + 부가세 */
      out.dutyRate = cat.basic;
      out.duty = round(out.taxableValueKrw * cat.basic);
      out.vat = round((out.taxableValueKrw + out.duty) * DUTY_RULES.vatRate);
      out.total = out.duty + out.vat;
      out.basis.push("특송물품(간이신고) — 관세 = 과세가격 × 기본관세율 " + dutyPct(cat.basic) + " = " + dutyWon(out.duty));
      out.basis.push("부가가치세 = (과세가격 + 관세) × 10% = (" + dutyWon(out.taxableValueKrw) + " + " + dutyWon(out.duty) + ") × 10% = " + dutyWon(out.vat));
    }

    if (out.total > 0 && out.total < DUTY_RULES.minCollectKrw) {
      out.collected = 0;
      out.warnings.push("세액 합계가 1만원 미만이라 세관이 징수하지 않아요 (관세법 제40조).");
    } else {
      out.collected = out.total;
    }
    return out;
  }

  /* =========================================================
     주휴수당 · 2026 최저임금
     - 2026년 최저임금: 시간급 10,320원, 월 환산 2,156,880원(209시간 기준)
       (고용노동부 고시 제2025-47호, 2026-01-01~12-31)
     - 주휴일(근로기준법 §55①, 시행령 §30): 1주 소정근로일 개근 + 1주 소정근로시간 15시간 이상
       → 1주에 평균 1회 이상 유급휴일. 고용노동부 해석상 5인 미만 사업장에도 적용.
     - 주휴시간(1일 소정근로시간 환산) = (주 소정근로시간 ÷ 40) × 8, 최대 8시간
       = 주 40시간 이상은 8시간(법정근로시간분), 주 15~40시간은 주 40시간에 비례해 산정.
     - 주휴수당 = 주휴시간 × 시급(통상임금).
     - 월 환산: 1년 평균 주 수 = 365 ÷ 7 = 52.142857주 → 한 달 = ÷ 12 = 4.345238주
     - 209시간 = (주 소정근로 40 + 주휴 8) × 4.345238 = 208.57 → 반올림(고용노동부 최저임금 월 환산 기준시간 수)
     ========================================================= */
  function round10(v) { return Math.round(v / 10) * 10; }

  function weeklyHolidayPay(input) {
    input = input || {};
    var Y = yearProfile(input.year);
    var mw = Y.minimumWage;
    var hourlyWage = Math.max(0, num(input.hourlyWage, mw.hourly));
    var daysPerWeek = clamp(Math.round(num(input.daysPerWeek, 5)), 0, 7);
    var hoursPerDay = clamp(num(input.hoursPerDay, 8), 0, 24);
    var perfectAttendance = input.perfectAttendance !== false;
    var deduction = input.deduction === "insurance" || input.deduction === "freelance" ? input.deduction : "none";

    var weeklyHours = daysPerWeek * hoursPerDay;
    var meetsHours = weeklyHours >= mw.minWeeklyHours;
    var eligible = meetsHours && perfectAttendance;
    var holidayHours = eligible ? Math.min(mw.holidayMaxHours, (weeklyHours / mw.fullTimeWeekly) * mw.holidayMaxHours) : 0;
    var workPayWeekly = Math.round(weeklyHours * hourlyWage);
    var holidayPayWeekly = eligible ? Math.round(holidayHours * hourlyWage) : 0;
    var weeklyTotal = workPayWeekly + holidayPayWeekly;
    var holidayPayMonthly = round10(holidayHours * hourlyWage * mw.weeksPerMonth);
    var monthlyEstimate = round10((weeklyHours + holidayHours) * hourlyWage * mw.weeksPerMonth);
    var monthly209 = Math.round(hourlyWage * mw.monthlyHours);

    var reason = eligible ? "ok" : (meetsHours ? "notPerfect" : "under15");
    var meetsMinimum = hourlyWage >= mw.hourly;
    var hourlyShortfall = Math.max(0, mw.hourly - hourlyWage);
    var monthlyShortfall = Math.max(0, mw.monthly - monthly209);

    /* 참고용 공제(세전 → 세후 느낌): 4대보험·근로소득세 근사는 연봉 실수령액(salaryNet) 로직을 재사용 */
    var insurance = null;
    var netWeekly = weeklyTotal;
    var netMonthly = monthlyEstimate;
    if (deduction === "insurance") {
      var s = salaryNet({ annualSalary: monthlyEstimate * 12, nontaxableMonthly: 0, dependents: 0, year: mw.year });
      netMonthly = round10(s.netMonthly);
      insurance = {
        pension: s.pension, health: s.health, ltc: s.ltc, employment: s.employment,
        insuranceTotal: s.insuranceTotal, incomeTax: s.incomeTax, localTax: s.localTax,
        totalDeduction: s.totalDeduction, deductionRatePct: s.deductionRate
      };
      var keep = monthlyEstimate > 0 ? netMonthly / monthlyEstimate : 0;
      netWeekly = Math.round(weeklyTotal * keep);
    } else if (deduction === "freelance") {
      netWeekly = weeklyTotal - Math.round(weeklyTotal * 0.033);
      netMonthly = monthlyEstimate - Math.round(monthlyEstimate * 0.033);
    }

    return {
      ok: true,
      hourlyWage: hourlyWage, daysPerWeek: daysPerWeek, hoursPerDay: hoursPerDay,
      weeklyHours: weeklyHours, perfectAttendance: perfectAttendance,
      eligible: eligible, reason: reason, meetsHours: meetsHours,
      holidayHours: holidayHours, workPayWeekly: workPayWeekly, holidayPayWeekly: holidayPayWeekly,
      holidayPayMonthly: holidayPayMonthly, weeklyTotal: weeklyTotal, monthlyEstimate: monthlyEstimate,
      monthly209: monthly209, weeksPerMonth: mw.weeksPerMonth,
      minimumYear: mw.year, minimumHourly: mw.hourly, minimumMonthly: mw.monthly, minimumMonthlyHours: mw.monthlyHours,
      meetsMinimum: meetsMinimum, hourlyShortfall: hourlyShortfall, monthlyShortfall: monthlyShortfall,
      deduction: deduction, netWeekly: netWeekly, netMonthly: netMonthly, insurance: insurance
    };
  }

  /* =========================================================
     연차 유급휴가 · 연차수당 (근로기준법 §60)
     - 1년 미만(또는 1년간 80% 미만 출근): 1개월 개근 시 1일, 최초 1년 동안 최대 11일 (§60②)
     - 1년 이상 80% 이상 출근: 15일 (§60①)
     - 3년 이상: 최초 1년을 초과하는 계속 근로연수 매 2년마다 1일 가산, 최대 25일 (§60④)
       → 15 + floor((근속연수 - 1) ÷ 2), 최대 25일
     - 미사용 연차수당 = 미사용 일수 × 1일 통상임금 (취업규칙·단체협약에 정한 통상임금 또는 평균임금, §60⑤)
     - 통상시급(월급제·주 40시간) = 월 통상임금 ÷ 209시간, 1일 통상임금 = 통상시급 × 1일 소정근로시간(8시간)
     - 기준일은 입사일 기준(법정 기준). 회계연도 기준은 회사 규정에 따름.
     ========================================================= */
  function annualLeave(input) {
    input = input || {};
    var al = RATES.annualLeave;
    var hire = parseDate(input.hireDate);
    var ref = parseDate(input.refDate);
    var out = {
      ok: false, error: null,
      hireDate: input.hireDate || null, refDate: input.refDate || null,
      serviceDays: 0, serviceYears: 0, serviceMonths: 0, serviceDaysRest: 0, totalServiceMonths: 0,
      underOneYear: false, accruedDays: 0, extraDays: 0, capped: false,
      wageType: input.wageType === "hourly" ? "hourly" : "monthly",
      monthlyWage: 0, hourlyWage: 0, dailyHours: 8, dailyWage: 0, monthlyHours: al.monthlyHours,
      unusedDays: 0, unusedProvided: false, allowance: 0, warning: null
    };
    if (hire === null || ref === null) { out.error = "invalid_date"; return out; }
    if (ref < hire) { out.error = "before_hire"; return out; }
    out.ok = true;

    /* 완료된 개월 수: 입사일 기준 매월 같은 날(없으면 그 달 말일)이 지난 횟수 */
    var totalMonths = 0;
    while (totalMonths < 1200 && addMonthsUTC(hire, totalMonths + 1) <= ref) totalMonths++;
    var years = Math.floor(totalMonths / 12);
    out.totalServiceMonths = totalMonths;
    out.serviceYears = years;
    out.serviceMonths = totalMonths % 12;
    out.serviceDaysRest = Math.max(0, daysBetween(addMonthsUTC(hire, totalMonths), ref));
    out.serviceDays = daysBetween(hire, ref);

    if (years < 1) {
      out.underOneYear = true;
      out.accruedDays = Math.min(al.firstYearMax, totalMonths);
      out.extraDays = 0;
    } else {
      var extra = Math.floor((years - 1) / al.extraEveryYears) * al.extraPer;
      var raw = al.baseDays + extra;
      out.capped = raw > al.maxDays;
      out.accruedDays = Math.min(al.maxDays, raw);
      out.extraDays = out.accruedDays - al.baseDays;
    }

    var dailyHours = clamp(num(input.dailyHours, 8), 0, 24);
    if (out.wageType === "hourly") {
      out.hourlyWage = Math.max(0, num(input.hourlyWage));
      out.dailyHours = dailyHours;
      out.monthlyHours = null;
    } else {
      out.monthlyWage = Math.max(0, num(input.monthlyWage));
      out.monthlyHours = al.monthlyHours;
      out.hourlyWage = out.monthlyWage / al.monthlyHours;
      out.dailyHours = 8;
    }
    var dailyWageRaw = out.hourlyWage * out.dailyHours;
    out.dailyWage = Math.round(dailyWageRaw);

    if (input.unusedDays === "" || input.unusedDays == null) {
      out.unusedProvided = false;
      out.unusedDays = out.accruedDays;
    } else {
      var u = Number(input.unusedDays);
      if (!isFinite(u) || u < 0) u = 0;
      out.unusedProvided = true;
      out.unusedDays = u;
    }
    if (out.unusedDays > out.accruedDays) out.warning = "over_accrued";
    out.allowance = Math.round(dailyWageRaw * out.unusedDays);
    return out;
  }

  /* =========================================================
     글자수 세기 (문자열 순수 계산 · 서버 전송 없음)
     - 글자 수: 유니코드 문자(코드 포인트) 기준. 이모지 1개 = 1글자.
     - UTF-8 바이트: ASCII 1 · 2바이트권 2 · 한글 등 BMP 3 · 이모지 등 4바이트(유니코드 표준).
     - EUC-KR(한글 2바이트) 근사: ASCII(영문·숫자·기본 기호·공백·줄바꿈) 1바이트, 그 외 문자 2바이트.
       (EUC-KR·CP949에서 한글·한자·특수문자는 2바이트. 이모지처럼 EUC-KR에 없는 문자는 실제 인코딩 결과와 다를 수 있음.)
     - 단어 수: 공백으로 구분한 덩어리 수, 줄 수: 줄바꿈으로 나눈 줄 수,
       문장 수: . ! ? … 등 문장부호로 나눈 근사치.
     - 예상 읽기 시간: 분당 500자(공백 제외) 기준.
     ========================================================= */
  function isSpaceCp(cp) {
    return cp === 32 || (cp >= 9 && cp <= 13) || cp === 0xA0 || cp === 0x1680 ||
      (cp >= 0x2000 && cp <= 0x200A) || cp === 0x2028 || cp === 0x2029 || cp === 0x202F ||
      cp === 0x205F || cp === 0x3000 || cp === 0xFEFF;
  }
  function charCount(input) {
    var text = input == null ? "" : String(input);
    var charsWithSpace = 0, charsNoSpace = 0, utf8 = 0, eucKr = 0;
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      var cp = code;
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < text.length) {
        var low = text.charCodeAt(i + 1);
        if (low >= 0xDC00 && low <= 0xDFFF) { cp = (code - 0xD800) * 0x400 + (low - 0xDC00) + 0x10000; i++; }
      }
      charsWithSpace++;
      if (!isSpaceCp(cp)) charsNoSpace++;
      if (cp <= 0x7F) utf8 += 1; else if (cp <= 0x7FF) utf8 += 2; else if (cp <= 0xFFFF) utf8 += 3; else utf8 += 4;
      eucKr += (cp <= 0x7F) ? 1 : 2;
    }
    var trimmed = text.trim();
    var words = trimmed === "" ? 0 : trimmed.split(/\s+/).length;
    var lines = text === "" ? 0 : text.split(/\r\n|\r|\n/).length;
    var sentences = 0;
    if (trimmed !== "") {
      var parts = text.split(/[.!?。！？…]+/);
      for (var k = 0; k < parts.length; k++) if (parts[k].replace(/\s+/g, "") !== "") sentences++;
      if (sentences === 0) sentences = 1;
    }
    var readingSeconds = charsNoSpace > 0 ? Math.ceil(charsNoSpace / 500 * 60) : 0;
    return {
      textLength: text.length, charsWithSpace: charsWithSpace, charsNoSpace: charsNoSpace,
      utf8Bytes: utf8, eucKrBytes: eucKr, words: words, lines: lines, sentences: sentences,
      readingSeconds: readingSeconds, readingCharsPerMinute: 500
    };
  }

  /* =========================================================
     월세 세액공제 (조세특례제한법 §95의2, 2026년 귀속 — 2027년 1~2월 연말정산)
     - 대상: 과세기간 종료일 현재 무주택 세대의 세대주(세대주가 주택 관련 공제를 받지 않으면 세대원)
             및 총급여 8천만 원 이하 근로자(종합소득금액 7천만 원 초과 제외)
     - 공제율: 총급여 5,500만 원 이하 17%(종합소득금액 4,500만 원 초과 제외), 5,500만~8,000만 원 15%
     - 한도: 2026년 귀속 월세액 연 1,000만 원(세대주·배우자 합산). 2027.1.1. 이후 지급분부터 1,400만 원
     - 월세액 1,000만 원 × 17% = 최대 170만 원, 15% = 최대 150만 원
     - 월세액은 원 미만을 버리고 계산한다.
     ========================================================= */
  function rentDeduction(input) {
    input = input || {};
    var R = RATES.rentDeduction;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var monthlyRent = Math.max(0, num(input.monthlyRent));
    var months = clamp(Math.round(num(input.months, 12)), 0, 12);
    var annualRent = input.annualRent != null ? Math.max(0, num(input.annualRent)) : monthlyRent * months;
    annualRent = Math.round(annualRent);

    var reason = totalSalary <= 0 ? "no_income" : (totalSalary > R.incomeLimit ? "over_income" : "ok");
    var eligible = reason === "ok";
    var lowIncome = totalSalary <= R.incomeLimitLow;
    var rate = lowIncome ? R.rateLow : R.rateHigh;
    var cappedRent = Math.min(annualRent, R.annualCap);
    var credit = eligible ? Math.floor(cappedRent * rate) : 0;
    var localTax = Math.floor(credit * R.localTaxRate);
    var standardDiff = credit - R.standardTaxCredit;

    return {
      totalSalary: totalSalary,
      monthlyRent: monthlyRent,
      months: months,
      annualRent: annualRent,
      incomeLimit: R.incomeLimit,
      incomeLimitLow: R.incomeLimitLow,
      eligible: eligible,
      reason: reason,
      lowIncome: lowIncome,
      rate: rate,
      ratePct: Math.round(rate * 1000) / 10,
      cap: R.annualCap,
      cappedRent: cappedRent,
      capReached: annualRent > R.annualCap,
      credit: credit,
      localTax: localTax,
      totalSaving: credit + localTax,
      standardTaxCredit: R.standardTaxCredit,
      betterThanStandard: eligible && standardDiff > 0,
      diffToStandard: eligible ? standardDiff : 0,
      nextYearCap: R.nextYearAnnualCap
    };
  }

  /* =========================================================
     연장 · 야간 · 휴일근로 가산수당 (근로기준법 §56, 기준일 2027-01-01)
     - 상시 5인 이상 사업장:
         연장근로: 시급 × 1.5 (1.0 + 가산 0.5)  — 1일 8시간·1주 40시간 초과
         야간근로(22:00~06:00): 시급 × 0.5 가산(기본 임금은 별도)
         휴일근로 8시간 이내: 시급 × 1.5 (1.0 + 가산 0.5)
         휴일근로 8시간 초과: 시급 × 2.0 (1.0 + 가산 1.0)
       → 야간이 연장·휴일과 겹치면 그 시간에 0.5배가 더해진다.
     - 상시 5인 미만 사업장: §56 가산수당 의무 없음 → 근로시간 × 시급 × 1.0
     - 통상시급 = 월 통상임금 ÷ 209시간(주 40시간·주휴 8시간 포함)
     ========================================================= */
  function overtimePay(input) {
    input = input || {};
    var O = RATES.overtime;
    var wageMode = input.wageMode === "monthly" ? "monthly" : "hourly";
    var monthlyWage = Math.max(0, num(input.monthlyWage));
    var hourlyInput = Math.max(0, num(input.hourlyWage));
    var hourlyWage = wageMode === "monthly" ? (monthlyWage > 0 ? monthlyWage / O.monthlyHours : 0) : hourlyInput;
    var overtimeHours = Math.max(0, num(input.overtimeHours));
    var nightHours = Math.max(0, num(input.nightHours));
    var holidayHours8 = Math.max(0, num(input.holidayHours8));
    var holidayHoursOver = Math.max(0, num(input.holidayHoursOver));
    var fiveOrMore = input.fiveOrMore !== false;

    var overtimeAmt, nightAmt, holiday8Amt, holidayOverAmt;
    if (fiveOrMore) {
      overtimeAmt = Math.round(overtimeHours * hourlyWage * O.overtimeRate);
      nightAmt = Math.round(nightHours * hourlyWage * O.nightPremium);
      holiday8Amt = Math.round(holidayHours8 * hourlyWage * O.holidayRate8);
      holidayOverAmt = Math.round(holidayHoursOver * hourlyWage * O.holidayRateOver);
    } else {
      overtimeAmt = Math.round(overtimeHours * hourlyWage);
      nightAmt = 0;
      holiday8Amt = Math.round(holidayHours8 * hourlyWage);
      holidayOverAmt = Math.round(holidayHoursOver * hourlyWage);
    }

    var totalHours = overtimeHours + nightHours + holidayHours8 + holidayHoursOver;
    var totalPay = overtimeAmt + nightAmt + holiday8Amt + holidayOverAmt;
    var basePay = Math.round((overtimeHours + holidayHours8 + holidayHoursOver) * hourlyWage);
    var premiumPay = fiveOrMore ? totalPay - basePay : 0;

    return {
      wageMode: wageMode,
      monthlyWage: monthlyWage,
      hourlyWage: hourlyWage,
      hourlyDisplay: Math.floor(hourlyWage),
      fiveOrMore: fiveOrMore,
      overtimeHours: overtimeHours,
      nightHours: nightHours,
      holidayHours8: holidayHours8,
      holidayHoursOver: holidayHoursOver,
      totalHours: totalHours,
      rates: {
        overtime: fiveOrMore ? O.overtimeRate : 1,
        night: fiveOrMore ? O.nightPremium : 0,
        holiday8: fiveOrMore ? O.holidayRate8 : 1,
        holidayOver: fiveOrMore ? O.holidayRateOver : 1
      },
      amounts: {
        overtime: overtimeAmt,
        night: nightAmt,
        holiday8: holiday8Amt,
        holidayOver: holidayOverAmt
      },
      basePay: fiveOrMore ? basePay : totalPay,
      premiumPay: premiumPay,
      totalPay: totalPay,
      totalPayWeekly: totalPay
    };
  }

  /* =========================================================
     주택청약 가점 (주택공급에 관한 규칙 별표1, 2024. 12. 18. 개정)
     - 무주택기간(32점): 30세 이상 무주택자 1년 미만 2점 → 1년마다 +2점 → 15년 이상 32점
       30세 미만 미혼 무주택자는 0점(기산점이 30세 또는 30세 전 혼인신고일)
     - 부양가족수(35점): 0명 5점 → 1명마다 +5점 → 6명 이상 35점 (본인 제외, 같은 세대 주민등록 세대원)
     - 청약통장 가입기간(17점): 6개월 미만 1점, 6개월~1년 2점, 1년 이상 1년마다 +1점 → 15년 이상 17점
       배우자 통장 가입기간의 50%에 대한 점수를 3점 한도로 합산(합산 후 17점 한도)
     ========================================================= */
  function subscriptionScore(input) {
    input = input || {};
    var S = RATES.subscription;
    var noHouseYears = Math.max(0, num(input.noHouseYears));
    var under30Single = !!input.under30Single;
    var noHouseScore;
    if (under30Single) noHouseScore = 0;
    else if (noHouseYears < 1) noHouseScore = S.noHouse.firstUnder1;
    else noHouseScore = Math.min(S.noHouse.max, S.noHouse.firstUnder1 + S.noHouse.unit * Math.floor(noHouseYears));

    var dependents = clamp(Math.round(num(input.dependents)), 0, 20);
    var dependentScore = Math.min(S.dependent.max, S.dependent.base + S.dependent.per * dependents);

    function accountScore(years) {
      var y = Math.max(0, years);
      if (y < 0.5) return S.account.under6m;
      if (y < 1) return S.account.under1y;
      return Math.min(S.account.max, S.account.base + S.account.per * Math.floor(y));
    }
    var accountYears = Math.max(0, num(input.accountYears));
    var ownAccountScore = accountScore(accountYears);
    var spouseYears = Math.max(0, num(input.spouseAccountYears));
    var spouseRawScore = spouseYears > 0 ? accountScore(spouseYears * S.account.spouseRatio) : 0;
    var spouseBonus = Math.min(S.account.spouseMax, spouseRawScore);
    var accountScoreTotal = Math.min(S.account.max, ownAccountScore + spouseBonus);

    var totalScore = noHouseScore + dependentScore + accountScoreTotal;
    var noHouseNextYears = null;
    if (!under30Single && noHouseYears < S.noHouse.maxYears) {
      noHouseNextYears = (noHouseYears < 1 ? 1 : Math.floor(noHouseYears) + 1) - noHouseYears;
    }
    var accountNextYears = null;
    if (accountYears < S.account.maxYears) {
      if (accountYears < 0.5) accountNextYears = 0.5 - accountYears;
      else if (accountYears < 1) accountNextYears = 1 - accountYears;
      else accountNextYears = Math.floor(accountYears) + 1 - accountYears;
    }
    return {
      noHouseYears: noHouseYears,
      under30Single: under30Single,
      noHouseScore: noHouseScore,
      noHouseMax: S.noHouse.max,
      dependents: dependents,
      dependentScore: dependentScore,
      dependentMax: S.dependent.max,
      dependentsToMax: Math.max(0, S.dependent.maxCount - dependents),
      accountYears: accountYears,
      ownAccountScore: ownAccountScore,
      spouseAccountYears: spouseYears,
      spouseBonus: spouseBonus,
      accountScore: accountScoreTotal,
      accountMax: S.account.max,
      totalScore: totalScore,
      maxScore: 84,
      percent: totalScore / 84 * 100,
      noHouseNextYears: noHouseNextYears,
      accountNextYears: accountNextYears
    };
  }

  /* =========================================================
     전기요금 누진세 (한국전력 주택용 전력 · 2027년 1분기 기준)
     - 기본요금은 최종 누진 단계의 금액 하나만 적용(201kWh → 2단계 1,600원)
     - 전력량요금은 구간별 단가 × 구간 사용량의 합(원 미만 절사)
     - 기후환경요금 9.0원/kWh, 연료비조정요금 +5.0원/kWh (2027년 1분기 연료비조정단가)
     - 부가가치세 10%(원 미만 반올림), 전력산업기반기금 2.7%(10원 미만 절사), 청구금액 10원 미만 절사
     - 하계(7~8월) 구간 300/450kWh, 하계·동계(12~2월) 1,000kWh 초과분 슈퍼유저 단가
     ========================================================= */
  function electricityBill(input) {
    input = input || {};
    var E = RATES.electricity;
    var usage = Math.max(0, num(input.usage));
    var voltage = input.voltage === "high" ? "high" : "low";
    var season = input.season === "summer" ? "summer" : (input.season === "winter" ? "winter" : "other");
    var V = E[voltage];
    var lim = season === "summer" ? E.limits.summer : E.limits.normal;
    var superSeason = season === "summer" || season === "winter";

    var u1 = Math.min(usage, lim[0]);
    var u2 = Math.min(Math.max(usage - lim[0], 0), lim[1] - lim[0]);
    var u3, uSuper = 0;
    if (superSeason) {
      u3 = Math.min(Math.max(usage - lim[1], 0), Math.max(0, E.superThreshold - lim[1]));
      uSuper = Math.max(usage - E.superThreshold, 0);
    } else {
      u3 = Math.max(usage - lim[1], 0);
    }
    var tier = usage <= lim[0] ? 0 : (usage <= lim[1] ? 1 : 2);
    var baseFee = V.base[tier];
    var tierRate = V.rate[tier];
    var rawUsageCharge = u1 * V.rate[0] + u2 * V.rate[1] + u3 * V.rate[2] + uSuper * V.superRate;
    var usageCharge = Math.floor(rawUsageCharge);
    var climateCharge = Math.floor(usage * E.climateRate);
    var fuelCharge = Math.floor(usage * E.fuelRate);
    var subtotal = baseFee + usageCharge + climateCharge + fuelCharge;
    var vat = Math.round(subtotal * E.vatRate);
    var fund = floorUnit(subtotal * E.fundRate, 10);
    var bill = floorUnit(subtotal + vat + fund, 10);

    var nextBoundary = tier === 0 ? lim[0] : (tier === 1 ? lim[1] : null);
    var nextRemaining = nextBoundary == null ? null : Math.max(0, nextBoundary - usage);
    var isSuper = uSuper > 0;
    return {
      usage: usage,
      voltage: voltage,
      season: season,
      superSeason: superSeason,
      limits: lim,
      tier: tier,
      tierLabel: tier === 0 ? "1단계" : (tier === 1 ? "2단계" : "3단계"),
      tierUsage: [u1, u2, u3, uSuper],
      tierRates: [V.rate[0], V.rate[1], V.rate[2], V.superRate],
      tierAmounts: [Math.floor(u1 * V.rate[0]), Math.floor(u2 * V.rate[1]), Math.floor(u3 * V.rate[2]), Math.floor(uSuper * V.superRate)],
      baseFee: baseFee,
      tierRate: tierRate,
      usageCharge: usageCharge,
      climateRate: E.climateRate,
      climateCharge: climateCharge,
      fuelRate: E.fuelRate,
      fuelCharge: fuelCharge,
      subtotal: subtotal,
      vat: vat,
      fund: fund,
      fundRate: E.fundRate,
      bill: bill,
      isSuper: isSuper,
      nextBoundary: nextBoundary,
      nextRemaining: nextRemaining,
      nextBaseFee: tier === 0 ? V.base[1] : (tier === 1 ? V.base[2] : null),
      nextTierRate: tier === 0 ? V.rate[1] : (tier === 1 ? V.rate[2] : null)
    };
  }

  /* =========================================================
     ISA 절세 효과 비교 (조세특례제한법 §91의18, 2027-01-01 시행 기준)
     - 일반형 비과세 200만 원 · 서민형(농어민형) 비과세 400만 원
       서민형 요건: 직전 과세기간 총급여 5,000만 원 이하 또는 종합소득금액 3,800만 원 이하(농어민 포함)
     - 비과세 한도 초과분은 9.9%(소득세 9% + 지방소득세 0.9%) 분리과세, 손익통산
     - 비교: 일반 계좌 이자·배당 원천징수 15.4%(소득세 14% + 지방소득세 1.4%)
     - 만기 후 60일 내 연금계좌 전환 시 전환액의 10%(최대 300만 원) 추가 세액공제 한도
     - 2027-01-01 신설 생산적금융 ISA(§91의29, 전액 비과세·총 2억)는 시행령 미정으로 계산에서 제외
     ========================================================= */
  function isaTaxCompare(input) {
    input = input || {};
    var I = RATES.isa;
    var principal = Math.max(0, num(input.principal));
    var annualRate = Math.max(0, num(input.annualRate));
    var years = clamp(num(input.years, 3), 3, 30);
    var profitRaw = principal * (Math.pow(1 + annualRate / 100, years) - 1);
    var profit = Math.round(profitRaw);
    var generalAccountTax = profit > 0 ? Math.round(profit * I.normalRate) : 0;

    function isaFor(limit) {
      var exempt = Math.min(Math.max(profit, 0), limit);
      var taxable = Math.max(0, profit - limit);
      var tax = Math.round(taxable * I.excessRate);
      var before = generalAccountTax;
      return {
        limit: limit,
        exemptProfit: exempt,
        taxableProfit: taxable,
        tax: tax,
        saving: before - tax,
        effectiveRatePct: profit > 0 ? tax / profit * 100 : 0
      };
    }
    var generalType = isaFor(I.general);
    var lowIncomeType = isaFor(I.lowIncome);
    var chosenKey = input.accountType === "lowIncome" ? "lowIncome" : "general";
    var chosen = chosenKey === "lowIncome" ? lowIncomeType : generalType;
    var balance = principal + Math.max(profit, 0);
    var conversionCredit = Math.min(I.conversionCreditMax, Math.round(balance * I.conversionCreditRate));

    return {
      accountType: chosenKey,
      accountTypeName: chosenKey === "lowIncome" ? "서민형·농어민형" : "일반형",
      principal: principal,
      annualRate: annualRate,
      years: years,
      profit: profit,
      loss: profit < 0,
      generalAccountTax: generalAccountTax,
      generalType: generalType,
      lowIncomeType: lowIncomeType,
      chosen: chosen,
      saving: chosen.saving,
      balance: balance,
      conversionCredit: conversionCredit,
      conversionCreditMax: I.conversionCreditMax,
      conversionDays: I.conversionDays
    };
  }

  /* =========================================================
     퇴직금 일시금 vs IRP 연금 수령 세금 비교 (소득세법 §48·§55·§129①5의3, 2027-01-01 시행)
     - 일시금: 퇴직소득세(근속연수공제 → 환산급여 → 환산급여공제 → 기본세율 × 근속연수/12) + 지방소득세 10%
     - IRP 연금(55세 이후, 연금수령한도 내): 퇴직소득세 과세이연 후 실제 수령연차에 따라
         10년 이하 70%(30% 감면) · 10년 초과 20년 이하 60%(40% 감면) · 20년 초과 50%(50% 감면)
     - 운용수익은 사적연금 연금소득세율(70세 미만 5% · 70~79세 4% · 80세 이상 3%)로 분리과세 가정
       (다른 사적연금과 합쳐 연 1,500만 원 초과 시 종합과세 또는 15% 분리과세 선택)
     - 연금 수령액은 매년 같은 금액으로 n년간 나눠 받고 잔액은 연 수익률로 운용한다고 가정
     ========================================================= */
  function severanceIrpCompare(input) {
    input = input || {};
    var IRP = RATES.irp;
    var gross = Math.max(0, num(input.severancePay));
    var serviceYears = Math.max(0, num(input.serviceYears));
    var base = severanceTax(gross, serviceYears);
    var lumpSumTax = base.tax + base.localTax;

    var pensionYears = clamp(Math.round(num(input.pensionYears, 10)), 1, 50);
    var ratio = IRP.brackets[IRP.brackets.length - 1].ratio;
    var bracketMax = Infinity;
    for (var i = 0; i < IRP.brackets.length; i++) {
      if (pensionYears <= IRP.brackets[i].upTo) { ratio = IRP.brackets[i].ratio; bracketMax = IRP.brackets[i].upTo; break; }
    }
    var reductionPct = Math.round((1 - ratio) * 100);
    var deferredTax = Math.round(base.tax * ratio);
    var deferredLocal = Math.round(deferredTax * IRP.localRate);

    var annualReturn = Math.max(0, num(input.annualReturn));
    var startAge = clamp(Math.round(num(input.startAge, 60)), IRP.minAge, 100);
    var r = annualReturn / 100;
    var annualPensionRaw = r === 0 ? gross / pensionYears : gross * r / (1 - Math.pow(1 + r, -pensionYears));
    var totalPension = Math.round(annualPensionRaw * pensionYears);
    var earnings = Math.max(0, totalPension - gross);
    var pensionTaxRate = startAge < 70 ? IRP.pensionTax.under70 : (startAge < 80 ? IRP.pensionTax.from70 : IRP.pensionTax.from80);
    var earningsTax = Math.round(earnings * pensionTaxRate);
    var irpTaxTotal = deferredTax + deferredLocal + earningsTax;
    var lumpSumNet = gross - lumpSumTax;
    var irpNet = totalPension - irpTaxTotal;

    return {
      gross: gross,
      serviceYears: serviceYears,
      base: base,
      lumpSumTax: lumpSumTax,
      lumpSumNet: lumpSumNet,
      pensionYears: pensionYears,
      reductionPct: reductionPct,
      ratio: ratio,
      deferredTax: deferredTax,
      deferredLocal: deferredLocal,
      deferredTotal: deferredTax + deferredLocal,
      taxSaved: lumpSumTax - (deferredTax + deferredLocal),
      annualReturn: annualReturn,
      startAge: startAge,
      pensionTaxRate: pensionTaxRate,
      annualPension: Math.round(annualPensionRaw),
      totalPension: totalPension,
      earnings: earnings,
      earningsTax: earningsTax,
      irpTaxTotal: irpTaxTotal,
      irpNet: irpNet,
      netGain: irpNet - lumpSumNet,
      taxDiffTotal: lumpSumTax - irpTaxTotal,
      overPensionLimit: annualPensionRaw > IRP.privatePensionLimit
    };
  }

  /* =========================================================
     자동차 할부 · 리스 · 장기렌트 총비용(TCO) 비교 (2027-01-01 기준)
     - 할부: 선수금 + 월 할부금(원리금균등) + 취득세(본인 부담) + 보험·자동차세·정비·유류비 − 만기 차량 시세
     - 리스: 월 리스료(취득세 포함 가정) + 보험·자동차세·정비·유류비, 보증금은 반환되므로 비용에서 제외
       만기 인수(buy)면 잔존가치를 내고 취득세를 한 번 더 부담(시세 = 잔존가치로 보아 인수금·시세는 상쇄)
     - 장기렌트: 월 렌트료(취득세·자동차세·보험·정비 포함) + 유류비, 보증금은 반환
     - 취득세 과세표준 = 차량가 ÷ 1.1(부가세 제외), 세율·감면은 CAR_TYPES(승용 7%·경차 4%·승합 5%·전기차 7%−140만)
     - 자동차세: cc당 80·140·200원 + 지방교육세 30%, 차령 3년차부터 매년 5%p 경감(최대 50%)
     ========================================================= */
  function carFinanceCompare(input) {
    input = input || {};
    var CF = RATES.carFinance;
    var typeKey = CAR_TYPES[input.carType] ? input.carType : "sedan";
    var def = CAR_TYPES[typeKey];
    var price = Math.max(0, num(input.price));
    var cc = Math.max(0, num(input.cc));
    var months = clamp(Math.round(num(input.months, 48)), CF.minMonths, CF.maxMonths);
    var yearsTerm = months / 12;
    var down = Math.min(price, Math.max(0, num(input.downPayment)));
    var installmentRate = Math.max(0, num(input.installmentRate));
    var leaseMonthly = Math.max(0, num(input.leaseMonthly));
    var rentMonthly = Math.max(0, num(input.rentMonthly));
    var residualRate = clamp(num(input.residualRate, CF.defaultResidualRate), 0, 100);
    var leaseEnd = input.leaseEnd === "buy" ? "buy" : "return";
    var insuranceAnnual = Math.max(0, num(input.insuranceAnnual));
    var maintenanceAnnual = Math.max(0, num(input.maintenanceAnnual));
    var fuelAnnual = Math.max(0, num(input.fuelAnnual));

    var acqBase = price / (1 + CF.vatRate);
    var grossTax = floorUnit(acqBase * def.rate, 10);
    var exemption = Math.min(grossTax, def.exemption);
    var acquisitionTax = Math.max(0, grossTax - exemption);

    function carTaxForYear(age) {
      var baseTax, discounted;
      if (def.flatTax) {
        baseTax = RATES.car.flatEvAnnual;
        discounted = baseTax;
      } else {
        var perCc = 200;
        for (var k = 0; k < RATES.car.ccBrackets.length; k++) {
          if (cc <= RATES.car.ccBrackets[k].upTo) { perCc = RATES.car.ccBrackets[k].rate; break; }
        }
        baseTax = cc * perCc;
        var n = clamp(age, 2, RATES.car.ageCap);
        var discount = n >= RATES.car.ageDiscountStart ? Math.min(RATES.car.ageDiscountMax, (n - 2) * RATES.car.ageDiscountStep) : 0;
        discounted = baseTax * (1 - discount);
      }
      return round(discounted + discounted * RATES.car.educationRate);
    }
    var carTaxSum = 0;
    var fullYears = Math.floor(yearsTerm);
    for (var y = 1; y <= fullYears; y++) carTaxSum += carTaxForYear(y);
    var frac = yearsTerm - fullYears;
    if (frac > 0) carTaxSum += round(carTaxForYear(fullYears + 1) * frac);

    var principalInst = Math.max(0, price - down);
    var rM = installmentRate / 100 / 12;
    var instMonthlyRaw = principalInst <= 0 ? 0 : (rM === 0 ? principalInst / months : principalInst * rM / (1 - Math.pow(1 + rM, -months)));
    var instMonthly = Math.round(instMonthlyRaw);
    var instPaid = instMonthly * months;

    var residualValue = Math.round(price * residualRate / 100);
    var insuranceTerm = insuranceAnnual * yearsTerm;
    var maintenanceTerm = maintenanceAnnual * yearsTerm;
    var fuelTerm = fuelAnnual * yearsTerm;
    var runningOwn = insuranceTerm + carTaxSum + maintenanceTerm + fuelTerm;

    var instTco = down + acquisitionTax + instPaid + runningOwn - residualValue;
    var leasePaid = leaseMonthly * months;
    var leaseAcqTaxOnBuy = 0;
    if (leaseEnd === "buy") {
      var buyBase = residualValue / (1 + CF.vatRate);
      var buyGross = floorUnit(buyBase * def.rate, 10);
      leaseAcqTaxOnBuy = Math.max(0, buyGross - Math.min(buyGross, def.exemption));
    }
    var leaseTco = leasePaid + runningOwn + (leaseEnd === "buy" ? leaseAcqTaxOnBuy : 0);
    var rentPaid = rentMonthly * months;
    var rentTco = rentPaid + fuelTerm;

    var tcos = { installment: instTco, lease: leaseTco, rent: rentTco };
    var labels = { installment: "할부 구매", lease: "리스", rent: "장기렌트" };
    var bestKey = "installment";
    for (var key in tcos) {
      if (tcos[key] < tcos[bestKey]) bestKey = key;
    }
    var bestTco = tcos[bestKey];

    return {
      carType: typeKey,
      typeName: def.name,
      price: price,
      cc: cc,
      months: months,
      yearsTerm: yearsTerm,
      downPayment: down,
      installmentRate: installmentRate,
      leaseMonthly: leaseMonthly,
      rentMonthly: rentMonthly,
      residualRate: residualRate,
      residualValue: residualValue,
      leaseEnd: leaseEnd,
      acquisitionTax: acquisitionTax,
      acquisitionBase: acqBase,
      carTaxSum: carTaxSum,
      carTaxYear1: carTaxForYear(1),
      insuranceTerm: insuranceTerm,
      maintenanceTerm: maintenanceTerm,
      fuelTerm: fuelTerm,
      runningOwn: runningOwn,
      instMonthly: instMonthly,
      instPaid: instPaid,
      instTco: instTco,
      leasePaid: leasePaid,
      leaseAcqTaxOnBuy: leaseAcqTaxOnBuy,
      leaseTco: leaseTco,
      rentPaid: rentPaid,
      rentTco: rentTco,
      tcos: tcos,
      labels: labels,
      bestKey: bestKey,
      bestLabel: labels[bestKey],
      bestTco: bestTco,
      diffInstallment: instTco - bestTco,
      diffLease: leaseTco - bestTco,
      diffRent: rentTco - bestTco,
      monthlyInstallment: instTco / months,
      monthlyLease: leaseTco / months,
      monthlyRent: rentTco / months,
      monthlyCashInstallment: instMonthly + (insuranceAnnual + maintenanceAnnual + fuelAnnual) / 12 + carTaxForYear(1) / 12,
      monthlyCashLease: leaseMonthly + (insuranceAnnual + maintenanceAnnual + fuelAnnual) / 12 + carTaxForYear(1) / 12,
      monthlyCashRent: rentMonthly + fuelAnnual / 12
    };
  }

  function formatBracketLabel(lower, upper) {
    if (upper === Infinity) return "3억 원 초과";
    if (lower === 0) return "1억 원 이하";
    return (lower / 100000000) + "억 원 초과 ~ " + (upper / 100000000) + "억 원 이하";
  }

  /* =========================================================
     29. 날짜 계산 (만나이 · D-day · 날짜 차이 · 영업일)
     ========================================================= */
  var WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function dateParts(ms) {
    var d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() };
  }
  function formatDate(ms) {
    if (ms == null || !isFinite(ms)) return "";
    var p = dateParts(ms);
    return p.y + "-" + pad2(p.m) + "-" + pad2(p.d);
  }
  function dateWeekday(ms) { return WEEKDAYS[new Date(ms).getUTCDay()]; }
  function isWeekendMs(ms) { var w = new Date(ms).getUTCDay(); return w === 0 || w === 6; }
  function lastDayOfMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); } /* m: 1~12 */

  /* 만나이: 행정기본법 제7조의2(출생일을 산입해 생일이 도래하면 한 살 더함) */
  function manAge(birth, base) {
    var b = typeof birth === "number" ? birth : parseDate(birth);
    var t = typeof base === "number" ? base : parseDate(base);
    if (b == null || t == null || t < b) return null;
    var bp = dateParts(b), tp = dateParts(t);
    var years = tp.y - bp.y, months = tp.m - bp.m, days = tp.d - bp.d;
    if (days < 0) {
      months -= 1;
      var py = tp.m === 1 ? tp.y - 1 : tp.y;
      var pm = tp.m === 1 ? 12 : tp.m - 1;
      days += lastDayOfMonth(py, pm);
    }
    if (months < 0) { years -= 1; months += 12; }
    var by = tp.y, bm = bp.m;
    var bd = Math.min(bp.d, lastDayOfMonth(by, bm));
    var nb = Date.UTC(by, bm - 1, bd);
    if (nb < t) {
      by += 1;
      bd = Math.min(bp.d, lastDayOfMonth(by, bm));
      nb = Date.UTC(by, bm - 1, bd);
    }
    return {
      years: years, months: months, days: days,
      totalDays: daysBetween(b, t),
      isBirthday: (tp.m === bp.m && tp.d === bp.d),
      nextBirthday: formatDate(nb),
      nextBirthdayWeekday: dateWeekday(nb),
      daysToNextBirthday: daysBetween(t, nb),
      birthWeekday: dateWeekday(b)
    };
  }

  function dateDiff(a, b) {
    var aMs = typeof a === "number" ? a : parseDate(a);
    var bMs = typeof b === "number" ? b : parseDate(b);
    if (aMs == null || bMs == null) return null;
    var d = daysBetween(aMs, bMs);
    var abs = Math.abs(d);
    return {
      days: d, absDays: abs, weeks: Math.floor(abs / 7), remDays: abs % 7,
      sign: d > 0 ? 1 : (d < 0 ? -1 : 0),
      startWeekday: dateWeekday(aMs), endWeekday: dateWeekday(bMs),
      startDate: formatDate(aMs), endDate: formatDate(bMs)
    };
  }

  function dday(target, base) {
    var tMs = parseDate(target), bMs = parseDate(base);
    if (tMs == null || bMs == null) return null;
    var d = daysBetween(bMs, tMs);
    var label = d > 0 ? ("D-" + d) : (d === 0 ? "D-day" : ("D+" + (-d)));
    return {
      days: d, label: label, targetWeekday: dateWeekday(tMs),
      targetDate: formatDate(tMs), baseDate: formatDate(bMs)
    };
  }

  /* 기준일 다음날부터 세어 N번째 영업일(월~금, 공휴일 미반영). n은 음수도 가능(이전 영업일). */
  function addBusinessDays(start, n) {
    var ms = parseDate(start);
    var count = Math.round(num(n));
    if (ms == null || Math.abs(count) > 36500) return null;
    var cur = ms;
    var step = count >= 0 ? 1 : -1;
    var left = Math.abs(count);
    while (left > 0) {
      cur += step * 86400000;
      if (!isWeekendMs(cur)) left--;
    }
    return { date: formatDate(cur), weekday: dateWeekday(cur), added: count };
  }

  /* 두 날짜 사이 영업일 수: a 다음날부터 b까지(양 끝점 중 b 포함), b가 a보다 앞이면 음수 */
  function businessDaysBetween(a, b) {
    var aMs = parseDate(a), bMs = parseDate(b);
    if (aMs == null || bMs == null) return null;
    var d = daysBetween(aMs, bMs);
    var step = d >= 0 ? 1 : -1;
    var left = Math.abs(d);
    if (left > 36500) return null;
    var count = 0, cur = aMs;
    for (var i = 0; i < left; i++) {
      cur += step * 86400000;
      if (!isWeekendMs(cur)) count++;
    }
    return {
      days: step * count, absDays: count, totalDays: d,
      startWeekday: dateWeekday(aMs), endWeekday: dateWeekday(bMs)
    };
  }

  /* =========================================================
     30. 퍼센트 · 증감률 · 할인율
     ========================================================= */
  function percentOf(value, pct) { return num(value) * num(pct) / 100; }
  function percentAdd(value, pct) { return num(value) * (1 + num(pct) / 100); }
  function percentChange(from, to) {
    var f = num(from), t = num(to);
    if (f === 0) return null;
    return (t - f) / Math.abs(f) * 100;
  }
  function discountPrice(price, rate) {
    return Math.max(0, num(price) * (1 - num(rate) / 100));
  }
  function stackedDiscount(price, rates) {
    var p = num(price);
    var list = rates || [];
    for (var i = 0; i < list.length; i++) p = p * (1 - num(list[i]) / 100);
    return Math.max(0, p);
  }
  function ratioPct(part, whole) {
    var w = num(whole);
    if (w === 0) return null;
    return num(part) / w * 100;
  }
  function valueFromPct(part, pct) {
    var p = num(pct);
    if (p === 0) return null;
    return num(part) / p * 100;
  }

  /* =========================================================
     31. 부가세(VAT 10%) — 별도·포함 역산
     ========================================================= */
  function vatCalc(input) {
    input = input || {};
    var mode = input.mode === "inclusive" ? "inclusive" : "exclusive";
    var amount = Math.max(0, Math.round(num(input.amount)));
    var supply, vat, total;
    if (mode === "inclusive") {
      total = amount;
      supply = Math.round(total / 1.1);
      vat = total - supply;
    } else {
      supply = amount;
      vat = Math.round(supply * 0.1);
      total = supply + vat;
    }
    return { mode: mode, rate: 0.1, amount: amount, supply: supply, vat: vat, total: total };
  }

  /* =========================================================
     32. 단위 변환 (평수·넓이, 길이, 무게, 온도, 부피·CBM)
     ========================================================= */
  var UNIT_TABLES = {
    area: {
      label: "평수·넓이", base: "m2",
      units: [
        { key: "pyeong", name: "평", factor: 400 / 121, short: "평" },
        { key: "m2", name: "제곱미터(㎡)", factor: 1, short: "㎡" },
        { key: "ft2", name: "제곱피트(ft²)", factor: 0.09290304, short: "ft²" },
        { key: "ha", name: "헥타르(ha)", factor: 10000, short: "ha" },
        { key: "acre", name: "에이커(acre)", factor: 4046.8564224, short: "acre" }
      ]
    },
    length: {
      label: "길이", base: "m",
      units: [
        { key: "mm", name: "밀리미터(mm)", factor: 0.001, short: "mm" },
        { key: "cm", name: "센티미터(cm)", factor: 0.01, short: "cm" },
        { key: "m", name: "미터(m)", factor: 1, short: "m" },
        { key: "km", name: "킬로미터(km)", factor: 1000, short: "km" },
        { key: "in", name: "인치(inch)", factor: 0.0254, short: "in" },
        { key: "ft", name: "피트(ft)", factor: 0.3048, short: "ft" },
        { key: "yd", name: "야드(yd)", factor: 0.9144, short: "yd" },
        { key: "mile", name: "마일(mile)", factor: 1609.344, short: "mi" }
      ]
    },
    weight: {
      label: "무게", base: "kg",
      units: [
        { key: "mg", name: "밀리그램(mg)", factor: 0.000001, short: "mg" },
        { key: "g", name: "그램(g)", factor: 0.001, short: "g" },
        { key: "kg", name: "킬로그램(kg)", factor: 1, short: "kg" },
        { key: "t", name: "톤(t)", factor: 1000, short: "t" },
        { key: "oz", name: "온스(oz)", factor: 0.028349523125, short: "oz" },
        { key: "lb", name: "파운드(lb)", factor: 0.45359237, short: "lb" },
        { key: "geun", name: "근(600g)", factor: 0.6, short: "근" }
      ]
    },
    volume: {
      label: "부피·CBM", base: "m3",
      units: [
        { key: "m3", name: "세제곱미터(m³·CBM)", factor: 1, short: "CBM" },
        { key: "L", name: "리터(L)", factor: 0.001, short: "L" },
        { key: "mL", name: "밀리리터(mL)", factor: 0.000001, short: "mL" },
        { key: "ft3", name: "세제곱피트(ft³)", factor: 0.028316846592, short: "ft³" },
        { key: "in3", name: "세제곱인치(in³)", factor: 0.000016387064, short: "in³" }
      ]
    }
  };
  var TEMP_UNITS = [
    { key: "C", name: "섭씨(℃)", short: "℃" },
    { key: "F", name: "화씨(℉)", short: "℉" },
    { key: "K", name: "켈빈(K)", short: "K" }
  ];
  function tempConvert(v, from, to) {
    var x = num(v);
    var c;
    if (from === "F") c = (x - 32) * 5 / 9;
    else if (from === "K") c = x - 273.15;
    else c = x;
    if (to === "F") return c * 9 / 5 + 32;
    if (to === "K") return c + 273.15;
    return c;
  }
  function unitList(category) {
    if (category === "temp") return TEMP_UNITS.slice();
    var t = UNIT_TABLES[category];
    return t ? t.units.slice() : [];
  }
  function unitConvert(category, value, from, to) {
    if (category === "temp") return tempConvert(value, from, to);
    var t = UNIT_TABLES[category];
    if (!t) return null;
    var f = null, toU = null;
    for (var i = 0; i < t.units.length; i++) {
      if (t.units[i].key === from) f = t.units[i];
      if (t.units[i].key === to) toU = t.units[i];
    }
    if (!f || !toU) return null;
    return num(value) * f.factor / toU.factor;
  }
  function unitConvertAll(category, value, from) {
    var list = unitList(category);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      out.push({ key: list[i].key, name: list[i].name, short: list[i].short, value: unitConvert(category, value, from, list[i].key) });
    }
    return out;
  }
  var CBM_FACTORS = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254, ft: 0.3048 };
  function cbmCalc(width, depth, height, unit) {
    var key = CBM_FACTORS[unit] ? unit : "cm";
    var f = CBM_FACTORS[key];
    var w = Math.max(0, num(width)) * f, d = Math.max(0, num(depth)) * f, h = Math.max(0, num(height)) * f;
    var m3 = w * d * h;
    return { m3: m3, liters: m3 * 1000, ft3: m3 / 0.028316846592, unit: key };
  }

  /* =========================================================
     33. BMI · 기초대사량(BMR) · 하루 권장 칼로리(TDEE)
     ========================================================= */
  /* 대한비만학회(비만 진료지침) 아시아-태평양 기준: 18.5 미만 저체중, 18.5~22.9 정상,
     23~24.9 과체중(위험체중), 25~29.9 비만 1단계, 30~34.9 비만 2단계, 35 이상 비만 3단계 */
  var BMI_CATEGORIES = [
    { max: 18.5, name: "저체중", cls: "low" },
    { max: 23, name: "정상", cls: "normal" },
    { max: 25, name: "과체중(위험체중)", cls: "over" },
    { max: 30, name: "비만 1단계", cls: "obese1" },
    { max: 35, name: "비만 2단계", cls: "obese2" },
    { max: Infinity, name: "비만 3단계", cls: "obese3" }
  ];
  var ACTIVITY_LEVELS = [
    { key: "sedentary", name: "거의 운동 안 함 (좌식)", factor: 1.2 },
    { key: "light", name: "가벼운 활동 (주 1~3회)", factor: 1.375 },
    { key: "moderate", name: "중간 활동 (주 3~5회)", factor: 1.55 },
    { key: "active", name: "적극적 활동 (주 6~7회)", factor: 1.725 },
    { key: "veryActive", name: "매우 활발 (운동선수·육체노동)", factor: 1.9 }
  ];
  function bmiCategory(bmi) {
    for (var i = 0; i < BMI_CATEGORIES.length; i++) {
      if (bmi < BMI_CATEGORIES[i].max) return BMI_CATEGORIES[i];
    }
    return BMI_CATEGORIES[BMI_CATEGORIES.length - 1];
  }
  function bmiCalc(input) {
    input = input || {};
    var heightCm = clamp(num(input.heightCm), 0, 300);
    var weightKg = clamp(num(input.weightKg), 0, 500);
    var ageIn = Math.round(num(input.age, 30));
    var age = clamp(ageIn > 0 ? ageIn : 30, 1, 120);
    var male = input.gender !== "female";
    var actKey = input.activityLevel || "light";
    var act = ACTIVITY_LEVELS[1];
    for (var i = 0; i < ACTIVITY_LEVELS.length; i++) if (ACTIVITY_LEVELS[i].key === actKey) act = ACTIVITY_LEVELS[i];
    var heightM = heightCm / 100;
    var bmi = heightM > 0 && weightKg > 0 ? weightKg / (heightM * heightM) : 0;
    var cat = bmiCategory(bmi);
    var normalMin = 18.5 * heightM * heightM;
    var normalMax = 22.9 * heightM * heightM;
    var bmr = 0;
    if (heightCm > 0 && weightKg > 0) {
      /* Mifflin-St Jeor (1990) */
      bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (male ? 5 : -161);
      if (bmr < 0) bmr = 0;
    }
    var tdee = bmr * act.factor;
    var floorCal = male ? 1500 : 1200;
    return {
      heightCm: heightCm, weightKg: weightKg, age: age, gender: male ? "male" : "female",
      activityKey: act.key, activityName: act.name, activityFactor: act.factor,
      bmi: Math.round(bmi * 10) / 10, bmiRaw: bmi,
      category: cat.name, categoryClass: cat.cls,
      normalMin: normalMin, normalMax: normalMax,
      bmr: Math.round(bmr), tdee: Math.round(tdee),
      maintain: Math.round(tdee),
      mildCut: Math.max(floorCal, Math.round(tdee - 250)),
      cut: Math.max(floorCal, Math.round(tdee - 500)),
      floorCalories: floorCal
    };
  }

  /* =========================================================
     34. 학점(GPA) 계산 · 4.5 / 4.3 / 100점 환산
     ========================================================= */
  var GPA_SCALES = {
    "4.5": { "A+": 4.5, "A": 4.0, "B+": 3.5, "B": 3.0, "C+": 2.5, "C": 2.0, "D+": 1.5, "D": 1.0, "F": 0 },
    "4.3": { "A+": 4.3, "A": 4.0, "B+": 3.3, "B": 3.0, "C+": 2.3, "C": 2.0, "D+": 1.3, "D": 1.0, "F": 0 }
  };
  var GPA_GRADE_ORDER = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F"];
  function gpaConvert(value, fromScale, toScale) {
    var f = num(fromScale), t = num(toScale), v = num(value);
    if (!f || !t) return null;
    return v / f * t;
  }
  function gpaCalc(input) {
    input = input || {};
    var scale = String(input.scale) === "4.3" ? "4.3" : "4.5";
    var scaleNum = Number(scale);
    var mode = input.mode === "score" ? "score" : "grade";
    var map = GPA_SCALES[scale];
    var rows = input.rows || [];
    var totalCredits = 0, weighted = 0, sumVal = 0, count = 0;
    var detail = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i] || {};
      var credit = Math.max(0, num(r.credits != null ? r.credits : r.credit));
      if (credit <= 0) continue;
      var val = 0, label = "";
      if (mode === "score") {
        if (r.score == null || r.score === "") continue;
        var sc = clamp(num(r.score), 0, 100);
        val = sc / 100 * scaleNum;
        label = (Math.round(sc * 10) / 10) + "점";
      } else {
        var grade = String(r.grade == null ? "" : r.grade);
        if (!grade) continue;
        if (map[grade] == null) grade = "F";
        val = map[grade];
        label = grade;
      }
      totalCredits += credit;
      weighted += credit * val;
      sumVal += val;
      count++;
      detail.push({
        credit: credit, label: label,
        point: Math.round(val * 100) / 100,
        score100: Math.round(val / scaleNum * 1000) / 10
      });
    }
    var weightedGpa = totalCredits > 0 ? weighted / totalCredits : 0;
    var simpleGpa = count > 0 ? sumVal / count : 0;
    function round2(v) { return Math.round(v * 100) / 100; }
    function round1(v) { return Math.round(v * 10) / 10; }
    return {
      scale: scale, mode: mode,
      totalCredits: Math.round(totalCredits * 100) / 100, count: count,
      weighted: round2(weightedGpa), simple: round2(simpleGpa),
      gpa45: round2(gpaConvert(weightedGpa, scaleNum, 4.5)),
      gpa43: round2(gpaConvert(weightedGpa, scaleNum, 4.3)),
      score100: round1(gpaConvert(weightedGpa, scaleNum, 100)),
      simple45: round2(gpaConvert(simpleGpa, scaleNum, 4.5)),
      simple43: round2(gpaConvert(simpleGpa, scaleNum, 4.3)),
      simple100: round1(gpaConvert(simpleGpa, scaleNum, 100)),
      detail: detail
    };
  }

  /* =========================================================
     35. 급여명세서 역검증 — 2027·2026 공식 요율 예상액 vs 실제 명세서
     ========================================================= */
  function payslipCheck(input) {
    input = input || {};
    var year = Number(input.year) === 2026 ? 2026 : 2027;
    var Y = yearProfile(year);
    var payMode = input.payMode === "hourly" ? "hourly" : "monthly";
    var monthlyHours = clamp(num(input.monthlyHours, 209) || 209, 1, 400);
    var hourlyWageIn = Math.max(0, num(input.hourlyWage));
    var overtimeHours = Math.max(0, num(input.overtimeHours));
    var nightHours = Math.max(0, num(input.nightHours));
    var overtimeRate = 1.5, nightPremium = 0.5;
    var weeklyHours = monthlyHours / (365 / 12 / 7);
    var holidayHours = weeklyHours >= 15 ? Math.min(8, weeklyHours / 5) : 0;

    var baseHourly = hourlyWageIn;
    var basePay = 0, monthlyGross = 0, holidayPay, overtimePay, nightPay;
    if (payMode === "hourly") {
      basePay = baseHourly * monthlyHours;
      holidayPay = Math.round(baseHourly * holidayHours);
      overtimePay = Math.round(baseHourly * overtimeHours * overtimeRate);
      nightPay = Math.round(baseHourly * nightHours * nightPremium);
      monthlyGross = Math.round(basePay + holidayPay + overtimePay + nightPay);
    } else {
      monthlyGross = Math.max(0, Math.round(num(input.monthlyGross)));
      if (baseHourly <= 0 && monthlyGross > 0) baseHourly = monthlyGross / monthlyHours;
      holidayPay = Math.round(baseHourly * holidayHours);
      overtimePay = Math.round(baseHourly * overtimeHours * overtimeRate);
      nightPay = Math.round(baseHourly * nightHours * nightPremium);
    }

    var nontaxable = clamp(Math.max(0, num(input.nontaxableMonthly)), 0, monthlyGross);
    var dependents = clamp(Math.round(num(input.dependents)), 0, 20);
    var children = clamp(Math.round(num(input.children)), 0, 20);
    var withholdingRate = num(input.withholdingRate) === 80 ? 80 : (num(input.withholdingRate) === 120 ? 120 : 100);

    var s = salaryNet({
      year: year, annualSalary: monthlyGross * 12, nontaxableMonthly: nontaxable,
      dependents: dependents, children: children, severance: "separate", withholdingRate: withholdingRate
    });

    var expected = {
      pension: s.pension, health: s.health, ltc: s.ltc, employment: s.employment,
      insuranceTotal: s.insuranceTotal,
      incomeTax: s.incomeTax, localTax: s.localTax,
      incomeTaxBase: s.incomeTaxBase, localTaxBase: s.localTaxBase,
      totalDeduction: s.totalDeduction, netPay: s.netMonthly,
      gross: monthlyGross, basePay: Math.round(basePay),
      hourlyWage: Math.round(baseHourly * 100) / 100,
      holidayHours: Math.round(holidayHours * 100) / 100,
      holidayPay: holidayPay, overtimePay: overtimePay, nightPay: nightPay
    };

    function actualVal(v) {
      if (v == null || v === "") return null;
      var n = num(v, NaN);
      return isFinite(n) ? Math.max(0, n) : null;
    }
    var A = input.actual || {};
    var rowsDef = [
      { key: "pension", label: "국민연금", kind: "deduction", expected: expected.pension, tol: 10 },
      { key: "health", label: "건강보험", kind: "deduction", expected: expected.health, tol: 10 },
      { key: "ltc", label: "장기요양보험", kind: "deduction", expected: expected.ltc, tol: 10 },
      { key: "employment", label: "고용보험", kind: "deduction", expected: expected.employment, tol: 10 },
      { key: "incomeTax", label: "소득세", kind: "deduction", expected: expected.incomeTax, tol: Math.max(1000, Math.round(expected.incomeTax * 0.10)) },
      { key: "localTax", label: "지방소득세", kind: "deduction", expected: expected.localTax, tol: Math.max(100, Math.round(expected.localTax * 0.10)) },
      { key: "holidayPay", label: "주휴수당", kind: "allowance", expected: expected.holidayPay, tol: 10 },
      { key: "overtimePay", label: "연장수당", kind: "allowance", expected: expected.overtimePay, tol: 10 },
      { key: "nightPay", label: "야간수당 (가산 0.5배)", kind: "allowance", expected: expected.nightPay, tol: 10 }
    ];
    var rows = [];
    var counts = { match: 0, warn: 0, none: 0 };
    var worst = null;
    for (var i = 0; i < rowsDef.length; i++) {
      var d = rowsDef[i];
      var av = actualVal(A[d.key]);
      var row = {
        key: d.key, label: d.label, kind: d.kind, expected: d.expected, actual: av,
        diff: av == null ? null : av - d.expected, tolerance: d.tol,
        status: "none", direction: null
      };
      if (d.kind === "allowance" && d.expected <= 0) {
        /* 기준 시간이 0이면 예상액을 만들 수 없어 대조하지 않는다 */
        row.actual = null; row.diff = null; row.note = "시간 입력 필요";
        counts.none++;
      } else if (av == null) {
        counts.none++;
      } else if (Math.abs(row.diff) <= d.tol) {
        row.status = "match"; counts.match++;
      } else {
        row.status = "warn"; counts.warn++;
        row.direction = row.diff > 0 ? "over" : "under";
        if (!worst || Math.abs(row.diff) > Math.abs(worst.diff)) worst = row;
      }
      rows.push(row);
    }

    var level, headline, detailText;
    if (counts.warn > 0) {
      level = "warn";
      var w = worst;
      var shortLabel = w.label.split(" (")[0];
      var kindLabel = w.kind === "deduction"
        ? (w.direction === "over" ? "과다 공제 의심" : "적게 공제됨")
        : (w.direction === "over" ? "예상보다 많음" : "적게 지급 의심");
      headline = shortLabel + " " + kindLabel + (counts.warn > 1 ? " 외 " + (counts.warn - 1) + "건 확인 필요" : "");
      detailText = w.label + ": 예상 " + formatWon(w.expected) + "원 · 명세서 " + formatWon(w.actual) +
        "원 · 차액 " + (w.diff > 0 ? "+" : "") + formatWon(w.diff) + "원. 참고용 대조이며 법적 판단이 아닙니다. " +
        "비과세·수당 포함 여부·원천징수 비율·회사 정산 방식에 따라 달라질 수 있으니 급여 담당자에게 확인하세요.";
    } else if (counts.match > 0) {
      level = "good";
      headline = "전부 정상 범위";
      detailText = "입력한 " + counts.match + "개 항목이 " + year + "년 예상액과 허용 오차 안에서 일치합니다." +
        (counts.none > 0 ? " 미입력 " + counts.none + "개 항목은 대조하지 않았습니다." : "");
    } else {
      level = "none";
      headline = "명세서 금액을 입력하면 대조합니다";
      detailText = "예상 공제 합계 " + formatWon(expected.totalDeduction) + "원 · " + year + "년 4대보험 " +
        formatWon(expected.insuranceTotal) + "원 · 소득세+지방소득세 " + formatWon(expected.incomeTax + expected.localTax) + "원";
    }

    return {
      year: year, yearLabel: year + "년", payMode: payMode,
      monthlyGross: monthlyGross, nontaxable: nontaxable,
      taxableMonthly: Math.max(0, monthlyGross - nontaxable),
      dependents: dependents, children: children, withholdingRate: withholdingRate,
      monthlyHours: monthlyHours, hourlyWage: expected.hourlyWage,
      holidayHours: expected.holidayHours, overtimeHours: overtimeHours, nightHours: nightHours,
      expected: expected, rows: rows, counts: counts,
      worstKey: worst ? worst.key : null,
      summary: { level: level, headline: headline, text: detailText },
      hasActual: counts.match + counts.warn > 0,
      belowMinimum: payMode === "hourly" && expected.hourlyWage > 0 && expected.hourlyWage < Y.minimumWage.hourly,
      minimumWage: Y.minimumWage.hourly
    };
  }

  /* =========================================================
     2026년 귀속 연말정산 4종 (2027년 1~2월 연말정산에 적용)
     - 소득세법 §59의2(자녀세액공제), §59의3(연금계좌세액공제), §59의4(특별세액공제 — 의료비·기부금),
       §55(기본세율), 조세특례제한법 §58(고향사랑기부금), §95의2(월세액)
     - 근거: 국세청 2026.12.16. 보도자료 "연말정산 꼼꼼하게 챙겨서 혜택으로 돌려받으세요",
             국세청 "2026년 귀속 연말정산 종합 안내"(2026.12.), 국가법령정보센터 2026.1.1. 시행 법령
     - 기준일 2027-01-02
     ========================================================= */
  var YE2026 = {
    basicDeduction: 1500000,          // 기본공제 1인당 150만 원(본인 포함)
    standardTaxCredit: 130000,        // 표준세액공제 연 13만 원(소득세법 §59의4⑨, 2025.12.23. 개정)
    // 자녀세액공제(소득세법 §59의2): 2026년 귀속은 9세 이상(2016.12.31. 이전 출생), 2017년생 제외
    childCredit1: 250000,
    childCredit2: 550000,
    childCreditBase3: 550000,
    childCreditExtra: 400000,         // 3명 이상: 55만 원 + (2명 초과 1명당) 40만 원
    birthFirst: 300000,               // 출산·입양: 첫째 30만 원
    birthSecond: 500000,              // 둘째 50만 원
    birthThird: 700000,               // 셋째 이상 70만 원
    // 연금계좌 세액공제(소득세법 §59의3)
    pension: {
      savingsCap: 6000000,            // 연금저축 연 600만 원
      totalCap: 9000000,              // 연금저축 + IRP(퇴직연금 포함) 합산 연 900만 원
      isaRate: 0.10,                  // ISA 만기 전환금액의 10%
      isaAddCap: 3000000,             // 최대 300만 원 추가
      rateLow: 0.15,                  // 총급여 5,500만 원 이하 15%
      rateHigh: 0.12,                 // 5,500만 원 초과 12%
      salaryThreshold: 55000000
    },
    // 의료비 세액공제(소득세법 §59의4②, 시행령 §118의5)
    medical: {
      thresholdRate: 0.03,            // 총급여 3% 초과분
      rateGeneral: 0.15,              // 일반 15%
      rateSpecial: 0.15,              // 본인·65세 이상·6세 이하·장애인·산정특례 15%(한도 없음)
      ratePremature: 0.20,            // 미숙아·선천성이상아 20%
      rateInfertility: 0.30,          // 난임시술비 30%
      generalCap: 7000000,            // 그 외 부양가족 연 700만 원 한도
      glassesCapPerPerson: 500000,    // 시력보정용 안경·콘택트렌즈 1인당 연 50만 원
      postpartumCap: 2000000          // 산후조리원 출산 1회당 200만 원
    },
    // 고향사랑기부금(조특법 §58, 2026.1.1. 이후 기부분부터 개정)
    hometown: {
      cap: 20000000,                  // 연 2,000만 원
      rate2: 0.40,                    // 10만 원 초과~20만 원 이하 40%
      rate3: 0.15,                    // 20만 원 초과~2,000만 원 이하 15%
      rate3Disaster: 0.30,            // 특별재난지역 20만 원 초과분 30%
      returnGiftRate: 0.30            // 답례품(기부금의 30% 한도)
    },
    // 특례·일반 기부금(소득세법 §59의4④)
    donation: {
      threshold: 10000000,            // 1,000만 원 이하 15%
      rateLow: 0.15,
      rateHigh: 0.30,                 // 1,000만 원 초과분 30%
      generalLimitRate: 0.30          // 일반기부금 한도: (근로소득금액 − 앞선 기부금)의 30%
    },
    localTaxRate: 0.10                // 지방소득세 10%(세액공제액 × 10%)
  };

  /* 자녀세액공제(2026년 귀속): 나이 요건 자녀 수 + 올해 출산·입양 순위 */
  function childCredit2026(children, birthOrder) {
    var n = clamp(Math.round(num(children)), 0, 10);
    var credit = 0;
    if (n === 1) credit = YE2026.childCredit1;
    else if (n === 2) credit = YE2026.childCredit2;
    else if (n >= 3) credit = YE2026.childCreditBase3 + (n - 2) * YE2026.childCreditExtra;
    var b = Math.round(num(birthOrder));
    if (b === 1) credit += YE2026.birthFirst;
    else if (b === 2) credit += YE2026.birthSecond;
    else if (b >= 3) credit += YE2026.birthThird;
    return credit;
  }

  /* 2026년 귀속 4대보험 근로자 부담 연간 추정치(급여 실수령액 계산과 같은 기준: 월 급여 × 요율, 10원 미만 절사) */
  function insurance2026(totalSalary) {
    var Y = YEAR_PROFILES[2026];
    var salary = Math.max(0, num(totalSalary));
    var monthly = salary / 12;
    if (monthly <= 0) return { pension: 0, health: 0, ltc: 0, employment: 0, total: 0 };
    var ltcRatio = Y.ltc.ratio != null ? Y.ltc.ratio : (Y.ltc.rate / Y.ltc.healthRate);
    var pensionBase = clamp(floorUnit(monthly, 1000), Y.pension.minBase, Y.pension.maxBase);
    var pension = floorUnit(pensionBase * Y.pension.employee, 10);
    var health = floorUnit(monthly * Y.health.employee, 10);
    if (monthly * Y.health.total < Y.health.minPremiumTotal) health = Y.health.minPremiumTotal / 2;
    var ltc = Math.floor(health * ltcRatio);
    var employment = floorUnit(monthly * Y.employment.employee, 10);
    return {
      pension: pension * 12,
      health: (health + ltc) * 12,
      ltc: ltc * 12,
      employment: employment * 12,
      total: (pension + health + ltc + employment) * 12
    };
  }

  /* =========================================================
     연금저축·IRP 세액공제 (소득세법 §59의3, 2026년 귀속)
     - 연금저축 연 600만 원, 연금저축 + IRP(퇴직연금) 합산 연 900만 원
     - ISA 만기 전환: 전환금액의 10%(최대 300만 원)를 한도에 더함
       → 인정 납입액 = min(연금저축 600만 + IRP, 900만) + min(전환금액, 전환금액의 10%·300만 중 적은 금액)
     - 공제율: 총급여 5,500만 원 이하 15% / 초과 12% (지방소득세 포함 16.5% / 13.2%)
     ========================================================= */
  function pensionTax(input) {
    input = input || {};
    var P = YE2026.pension;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var savings = Math.max(0, num(input.pensionSavings));
    var irp = Math.max(0, num(input.irp));
    var isa = Math.max(0, num(input.isaConversion));

    var savingsEligible = Math.min(savings, P.savingsCap);
    var baseEligible = Math.min(savingsEligible + irp, P.totalCap);
    var baseExcess = Math.max(0, savingsEligible + irp - P.totalCap) + Math.max(0, savings - P.savingsCap);
    var isaAddLimit = Math.min(Math.floor(isa * P.isaRate), P.isaAddCap);
    var isaEligible = Math.min(isa, isaAddLimit);
    var eligible = baseEligible + isaEligible;

    var lowRate = totalSalary <= P.salaryThreshold;
    var rate = lowRate ? P.rateLow : P.rateHigh;
    var credit = Math.floor(eligible * rate);
    var local = Math.floor(credit * YE2026.localTaxRate);
    var totalSaving = credit + local;
    var ratePct = Math.round(rate * 1000) / 10;

    var limitTotal = P.totalCap + isaAddLimit;
    var remaining = Math.max(0, limitTotal - eligible);
    var savingsRoom = Math.max(0, P.savingsCap - Math.min(savings, P.savingsCap));
    var combinedRoom = Math.max(0, P.totalCap - baseEligible);
    var moreCredit = Math.floor(remaining * rate);
    var moreSaving = moreCredit + Math.floor(moreCredit * YE2026.localTaxRate);

    return {
      totalSalary: totalSalary,
      hasSalary: totalSalary > 0,
      pensionSavings: savings,
      irp: irp,
      isaConversion: isa,
      savingsEligible: savingsEligible,
      baseEligible: baseEligible,
      baseExcess: baseExcess,
      isaAddLimit: isaAddLimit,
      isaEligible: isaEligible,
      eligible: eligible,
      excess: Math.max(0, savings + irp + isa - eligible),
      lowRate: lowRate,
      rate: rate,
      ratePct: ratePct,
      rateTotalPct: Math.round(rate * 1100) / 10,
      credit: credit,
      localTax: local,
      totalSaving: totalSaving,
      savingsCap: P.savingsCap,
      totalCap: P.totalCap,
      isaAddCap: P.isaAddCap,
      limitTotal: limitTotal,
      remaining: remaining,
      savingsRoom: savingsRoom,
      combinedRoom: combinedRoom,
      moreCredit: moreCredit,
      moreSaving: moreSaving,
      full: remaining <= 0
    };
  }

  /* =========================================================
     의료비 세액공제 (소득세법 §59의4②, 시행령 §118의5, 2026년 귀속)
     - 총급여 3% 초과분만 공제. 3%는 ①일반 → ②본인·65세 이상·6세 이하·장애인·산정특례
       → ③미숙아·선천성이상아 → ④난임시술비 순으로 차감(앞 항목이 3%에 못 미치면 다음 항목에서 차감)
     - 700만 원 한도는 ①일반에만 적용. ②③④는 한도 없음.
     - 실손의료보험금·본인부담상한액 초과환급금은 반드시 차감(일반 → 특정 대상 순으로 차감)
     - 안경·콘택트렌즈(1인당 연 50만 원)와 산후조리원(출산 1회당 200만 원)은 일반 의료비에 합산
     ========================================================= */
  function medicalDeduction(input) {
    input = input || {};
    var M = YE2026.medical;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var general = Math.max(0, num(input.general));
    var special = Math.max(0, num(input.special));
    var premature = Math.max(0, num(input.premature));
    var infertility = Math.max(0, num(input.infertility));
    var glasses = Math.max(0, num(input.glasses));
    var glassesPersons = clamp(Math.round(num(input.glassesPersons, 1)), 0, 20);
    var postpartum = Math.max(0, num(input.postpartum));
    var postpartumCount = clamp(Math.round(num(input.postpartumCount, 1)), 0, 20);
    var reimbursement = Math.max(0, num(input.reimbursement));

    var glassesCap = M.glassesCapPerPerson * glassesPersons;
    var glassesCapped = Math.min(glasses, glassesCap);
    var postpartumCap = M.postpartumCap * postpartumCount;
    var postpartumCapped = Math.min(postpartum, postpartumCap);

    var generalGross = general + glassesCapped + postpartumCapped;
    var threshold = totalSalary * M.thresholdRate;

    /* 실손의료보험금·환급금 차감: 일반 의료비 → 특정 대상 의료비 순 */
    var reimbFromGeneral = Math.min(generalGross, reimbursement);
    var generalAfterReimb = generalGross - reimbFromGeneral;
    var reimbLeft = reimbursement - reimbFromGeneral;
    var reimbFromSpecial = Math.min(special, reimbLeft);
    var specialAfterReimb = special - reimbFromSpecial;
    var reimbLeft2 = reimbLeft - reimbFromSpecial;
    var reimbFromPremature = Math.min(premature, reimbLeft2);
    var prematureAfterReimb = premature - reimbFromPremature;
    var reimbLeft3 = reimbLeft2 - reimbFromPremature;
    var reimbFromInfertility = Math.min(infertility, reimbLeft3);
    var infertilityAfterReimb = infertility - reimbFromInfertility;
    var reimbUnused = reimbLeft3 - reimbFromInfertility;

    /* 총급여 3% 문턱: ①일반 → ②특정 → ③미숙아 → ④난임 순으로 차감 */
    var need = threshold;
    var cutGeneral = Math.min(generalAfterReimb, need); need -= cutGeneral;
    var generalAfterThreshold = generalAfterReimb - cutGeneral;
    var cutSpecial = Math.min(specialAfterReimb, need); need -= cutSpecial;
    var specialEligible = specialAfterReimb - cutSpecial;
    var cutPremature = Math.min(prematureAfterReimb, need); need -= cutPremature;
    var prematureEligible = prematureAfterReimb - cutPremature;
    var cutInfertility = Math.min(infertilityAfterReimb, need); need -= cutInfertility;
    var infertilityEligible = infertilityAfterReimb - cutInfertility;
    var thresholdUnmet = need; // 의료비 총액이 총급여 3%에 못 미친 금액

    var generalEligible = Math.min(generalAfterThreshold, M.generalCap);
    var generalCapCut = generalAfterThreshold - generalEligible;

    var baseEligible = generalEligible + specialEligible;                  // 15% 구간
    var creditGeneral = Math.floor(baseEligible * M.rateGeneral);
    var creditPremature = Math.floor(prematureEligible * M.ratePremature);
    var creditInfertility = Math.floor(infertilityEligible * M.rateInfertility);
    var credit = creditGeneral + creditPremature + creditInfertility;
    var local = Math.floor(credit * YE2026.localTaxRate);
    var totalEligible = baseEligible + prematureEligible + infertilityEligible;
    var medicalTotal = general + special + premature + infertility + glasses + postpartum;

    return {
      totalSalary: totalSalary,
      hasSalary: totalSalary > 0,
      threshold: threshold,
      medicalTotal: medicalTotal,
      generalInput: general,
      specialInput: special,
      prematureInput: premature,
      infertilityInput: infertility,
      glasses: glasses,
      glassesPersons: glassesPersons,
      glassesCap: glassesCap,
      glassesCapped: glassesCapped,
      postpartum: postpartum,
      postpartumCount: postpartumCount,
      postpartumCap: postpartumCap,
      postpartumCapped: postpartumCapped,
      generalGross: generalGross,
      reimbursement: reimbursement,
      reimbFromGeneral: reimbFromGeneral,
      reimbFromSpecial: reimbFromSpecial,
      reimbUnused: reimbUnused,
      generalAfterReimb: generalAfterReimb,
      specialAfterReimb: specialAfterReimb,
      prematureAfterReimb: prematureAfterReimb,
      infertilityAfterReimb: infertilityAfterReimb,
      cutGeneral: cutGeneral,
      cutSpecial: cutSpecial,
      cutPremature: cutPremature,
      cutInfertility: cutInfertility,
      generalAfterThreshold: generalAfterThreshold,
      generalEligible: generalEligible,
      generalCapCut: generalCapCut,
      specialEligible: specialEligible,
      prematureEligible: prematureEligible,
      infertilityEligible: infertilityEligible,
      thresholdUnmet: thresholdUnmet,
      generalCap: M.generalCap,
      baseEligible: baseEligible,
      totalEligible: totalEligible,
      creditGeneral: creditGeneral,
      creditPremature: creditPremature,
      creditInfertility: creditInfertility,
      credit: credit,
      localTax: local,
      totalSaving: credit + local
    };
  }

  /* =========================================================
     고향사랑기부금·기부금 세액공제 (2026년 귀속)
     - 고향사랑기부금(조특법 §58, 2026.1.1. 이후 기부분부터 개정):
         10만 원 이하: 기부금 × 100/110
         10만 원 초과~20만 원 이하: 10만 원 × 100/110 + (기부금 − 10만 원) × 40%
         20만 원 초과~2,000만 원 이하: 위 + (기부금 − 20만 원) × 15% (특별재난지역 30%)
         → 지방소득세는 세액공제액의 10%가 함께 줄어 실효 100% / 44% / 16.5%(33%)
     - 특례·일반 기부금(소득세법 §59의4④): 합계 1,000만 원 이하 15%, 초과분 30% (지방세 포함 16.5%/33%)
         한도: 고향사랑 (근로소득금액) × 100%, 연 2,000만 원 → 특례 (남은 근로소득금액) × 100%
               → 일반 (남은 근로소득금액) × 30%
     - 공제순서: 고향사랑 → 특례 → 일반. 한도 초과분은 일반·특례만 10년 이월(고향사랑은 이월 없음)
     ========================================================= */
  function donationTax(input) {
    input = input || {};
    var H = YE2026.hometown;
    var D = YE2026.donation;
    var totalSalary = Math.max(0, num(input.totalSalary));
    var hometownInput = Math.max(0, num(input.hometown));
    var specialInput = Math.max(0, num(input.specialDonation));
    var generalInput = Math.max(0, num(input.generalDonation));
    var disaster = !!input.disaster;
    var hasSalary = totalSalary > 0;
    var earnedIncome = hasSalary ? Math.max(0, totalSalary - earnedIncomeDeduction(totalSalary)) : 0;

    /* 고향사랑기부금: 연 2,000만 원 한도, 근로소득금액 한도(근로소득만 있는 경우) */
    var hometownCap = hasSalary ? Math.min(H.cap, earnedIncome) : H.cap;
    var hometownEligible = Math.min(hometownInput, hometownCap);
    var hometownOver = hometownInput - hometownEligible;

    var first = Math.floor(Math.min(hometownEligible, 100000) * 100 / 110);
    var second = Math.round(Math.min(Math.max(hometownEligible - 100000, 0), 100000) * H.rate2);
    var thirdRate = disaster ? H.rate3Disaster : H.rate3;
    var third = Math.round(Math.max(hometownEligible - 200000, 0) * thirdRate);
    var hometownCredit = first + second + third;
    var hometownLocal = Math.floor(hometownCredit * YE2026.localTaxRate);

    /* 특례기부금·일반기부금 한도(남은 근로소득금액 기준) */
    var afterHometown = hasSalary ? Math.max(0, earnedIncome - hometownEligible) : null;
    var specialEligible = specialInput;
    if (hasSalary) specialEligible = Math.min(specialInput, afterHometown);
    var afterSpecial = hasSalary ? Math.max(0, afterHometown - specialEligible) : null;
    var generalLimit = hasSalary ? afterSpecial * D.generalLimitRate : generalInput;
    var generalEligible = Math.min(generalInput, generalLimit);
    var generalBase = specialEligible + generalEligible;
    var generalCredit = Math.floor(Math.min(generalBase, D.threshold) * D.rateLow) +
      Math.floor(Math.max(generalBase - D.threshold, 0) * D.rateHigh);
    var generalLocal = Math.floor(generalCredit * YE2026.localTaxRate);

    var credit = hometownCredit + generalCredit;
    var localTax = hometownLocal + generalLocal;
    var totalSaving = credit + localTax;

    /* 결정세액(낼 세금)을 입력하면 실제 활용 가능한 공제액 한도 확인 */
    var taxProvided = input.taxAmount !== undefined && input.taxAmount !== null && input.taxAmount !== "";
    var taxAmount = taxProvided ? Math.max(0, num(input.taxAmount)) : null;
    var usableCredit = taxProvided ? Math.min(credit, taxAmount) : credit;
    var excessCredit = taxProvided ? Math.max(0, credit - taxAmount) : 0;

    var carryOver = Math.max(0, specialInput - specialEligible) + Math.max(0, generalInput - generalEligible);
    var returnGift = Math.floor(hometownInput * H.returnGiftRate);

    return {
      totalSalary: totalSalary,
      hasSalary: hasSalary,
      earnedIncome: earnedIncome,
      hometownInput: hometownInput,
      hometownCap: hometownCap,
      hometownEligible: hometownEligible,
      hometownOver: hometownOver,
      hometownParts: { first: first, second: second, third: third, thirdRate: thirdRate },
      hometownCredit: hometownCredit,
      hometownLocal: hometownLocal,
      disaster: disaster,
      specialInput: specialInput,
      specialEligible: specialEligible,
      afterHometown: afterHometown,
      generalInput: generalInput,
      generalLimit: generalLimit,
      generalEligible: generalEligible,
      generalBase: generalBase,
      generalCredit: generalCredit,
      generalLocal: generalLocal,
      donationEligible: hometownEligible + generalBase,
      credit: credit,
      localTax: localTax,
      totalSaving: totalSaving,
      returnGift: returnGift,
      carryOver: carryOver,
      taxProvided: taxProvided,
      taxAmount: taxAmount,
      usableCredit: usableCredit,
      excessCredit: excessCredit
    };
  }

  /* =========================================================
     연말정산 환급금(13월의 월급) 통합 계산 (2026년 귀속)
     - 단계: 총급여 → 근로소득공제 → 근로소득금액 → 종합소득공제(기본·연금·건강/고용보험)→
       조특법 소득공제(신용카드 등) → 과세표준 → 산출세액 → 세액공제 합계 → 결정세액 → 차감징수세액
     - 세액공제: 근로소득세액공제 → 자녀세액공제 → 의료비·기부금(특례/일반) → 표준세액공제(요건 충족 시 13만 원)
       → 월세액 세액공제 → 연금계좌 세액공제 → 고향사랑기부금 세액공제
     - 기납부세액: 직접 입력(원천징수영수증) 또는 간이세액표 기반 추정 × 80% / 100% / 120%
     ========================================================= */
  function yearendRefund(input) {
    input = input || {};
    var totalSalary = Math.max(0, num(input.totalSalary));
    var dependentsIncl = clamp(Math.round(num(input.dependents)), 1, 20); // 본인 포함 인원(최소 1명 = 본인)
    var dependentsEntered = num(input.dependents) > 0;
    var childCount = clamp(Math.round(num(input.childCount)), 0, 10);
    var birthOrder = clamp(Math.round(num(input.birthOrder)), 0, 3);

    /* 4대보험: 직접 입력이 없으면 총급여로 자동 추정 */
    var pensionInsIn = Math.max(0, num(input.pensionInsurance));
    var healthInsIn = Math.max(0, num(input.healthInsurance));
    var employmentInsIn = Math.max(0, num(input.employmentInsurance));
    var insuranceAuto = false;
    var ins;
    if (pensionInsIn + healthInsIn + employmentInsIn <= 0 && totalSalary > 0) {
      ins = insurance2026(totalSalary);
      insuranceAuto = true;
    } else {
      ins = { pension: pensionInsIn, health: healthInsIn, employment: employmentInsIn,
              total: pensionInsIn + healthInsIn + employmentInsIn };
    }

    /* 소득공제 */
    var earnedDeduction = earnedIncomeDeduction(totalSalary);
    var earnedIncome = Math.max(0, totalSalary - earnedDeduction);
    var basicDeduction = YE2026.basicDeduction * (totalSalary > 0 ? dependentsIncl : 0);
    var pensionDeduction = ins.pension;
    var healthDeduction = ins.health;
    var employmentDeduction = ins.employment;
    var insuranceDeduction = pensionDeduction + healthDeduction + employmentDeduction;
    var cardDeduction = Math.max(0, num(input.cardDeduction));
    var incomeDeductions = basicDeduction + insuranceDeduction + cardDeduction;
    var incomeDeductionsApplied = Math.min(incomeDeductions, Math.max(0, earnedIncome));
    var taxBase = Math.max(0, earnedIncome - incomeDeductionsApplied);

    /* 산출세액 */
    var calculatedTax = Math.round(incomeTax(taxBase));

    /* 세액공제 */
    var earnedCredit = earnedIncomeTaxCredit(calculatedTax, totalSalary);
    var childCredit = childCredit2026(childCount, birthOrder);

    /* 의료비 */
    var medicalType = input.medicalType === "special" ? "special" : (input.medicalType === "infertility" ? "infertility" : "general");
    var medicalAmount = Math.max(0, num(input.medicalAmount));
    var med = medicalDeduction({
      totalSalary: totalSalary,
      general: medicalType === "general" ? medicalAmount : 0,
      special: medicalType === "special" ? medicalAmount : 0,
      infertility: medicalType === "infertility" ? medicalAmount : 0
    });
    var medicalCredit = med.credit;

    /* 월세액 세액공제 (조특법 §95의2: 총급여 8천만 원 이하, 연 1,000만 원 한도, 17%/15%) */
    var annualRent = Math.max(0, num(input.monthlyRent));
    var rent = rentDeduction({ totalSalary: totalSalary, annualRent: annualRent });
    var rentCredit = rent.credit;

    /* 연금계좌 세액공제 (연금저축 600만·합산 900만) */
    var pensionPaid = Math.max(0, num(input.pensionPaid));
    var pen = pensionTax({ totalSalary: totalSalary, pensionSavings: pensionPaid, irp: 0, isaConversion: 0 });
    var pensionCredit = pen.credit;

    /* 기부금: 고향사랑기부금 + 특례·일반 기부금 */
    var hometownInput = Math.max(0, num(input.hometown));
    var specialDonation = Math.max(0, num(input.specialDonation));
    var generalDonation = Math.max(0, num(input.generalDonation));
    var don = donationTax({
      totalSalary: totalSalary,
      hometown: hometownInput,
      disaster: !!input.hometownDisaster,
      specialDonation: specialDonation,
      generalDonation: generalDonation
    });
    var hometownCredit = don.hometownCredit;
    var donationCredit = don.generalCredit;

    /* 표준세액공제 13만 원: 특별소득공제(건강·고용보험료), 특별세액공제(의료비·기부금), 월세액 세액공제를
       하나도 신청하지 않은 경우에만 적용 (고향사랑기부금은 특별세액공제가 아니므로 배제하지 않음) */
    var specialDeductionUsed = (healthDeduction + employmentDeduction) > 0;
    var specialCreditUsed = (medicalCredit + donationCredit) > 0;
    var rentUsed = rentCredit > 0;
    var standardEligible = totalSalary > 0 && !specialDeductionUsed && !specialCreditUsed && !rentUsed;
    var standardCredit = standardEligible ? YE2026.standardTaxCredit : 0;

    var creditsTotal = earnedCredit + childCredit + medicalCredit + donationCredit + standardCredit +
      rentCredit + pensionCredit + hometownCredit;
    var creditApplied = Math.min(creditsTotal, calculatedTax);
    var creditUnused = Math.max(0, creditsTotal - creditApplied);
    var determinedTax = Math.max(0, calculatedTax - creditApplied);
    var localTax = Math.floor(determinedTax * YE2026.localTaxRate);

    /* 기납부세액: 직접 입력 또는 간이세액표 기반 추정 × 선택 비율 */
    var mode = input.prepaidMode === "80" ? "80" : (input.prepaidMode === "120" ? "120" : (input.prepaidMode === "100" ? "100" : "direct"));
    var est = null;
    var prepaid = 0;
    var hasPrepaid = false;
    if (mode === "direct") {
      prepaid = Math.max(0, num(input.prepaid));
      hasPrepaid = prepaid > 0 && totalSalary > 0;
    } else {
      var estBase = Math.max(0, totalSalary - earnedDeduction - basicDeduction - insuranceDeduction);
      var estTax = Math.round(incomeTax(estBase));
      var estEarned = earnedIncomeTaxCredit(estTax, totalSalary);
      var estChild = childCredit2026(childCount, 0);
      var estAnnual = Math.max(0, estTax - estEarned - estChild);
      var factor = Number(mode) / 100;
      prepaid = Math.floor(estAnnual * factor / 10) * 10;
      hasPrepaid = totalSalary > 0;
      est = { taxBase: estBase, calculatedTax: estTax, earnedCredit: estEarned, childCredit: estChild, annual: estAnnual, factor: factor };
    }

    var diff = determinedTax - prepaid;               // + 추가 납부 / − 환급
    var refund = Math.max(0, -diff);
    var extraPayment = Math.max(0, diff);
    var settled = totalSalary > 0 && hasPrepaid;
    var installmentEligible = settled && extraPayment > 100000;
    var installmentMax = installmentEligible ? Math.floor((extraPayment - 100000) * 0.5 / 10) * 10 : 0;

    return {
      totalSalary: totalSalary,
      dependents: dependentsIncl,
      dependentsEntered: dependentsEntered,
      childCount: childCount,
      birthOrder: birthOrder,
      insuranceAuto: insuranceAuto,
      pensionInsurance: ins.pension,
      healthInsurance: ins.health,
      employmentInsurance: ins.employment,
      insuranceTotal: ins.total,
      earnedDeduction: earnedDeduction,
      earnedIncome: earnedIncome,
      basicDeduction: basicDeduction,
      pensionDeduction: pensionDeduction,
      healthDeduction: healthDeduction,
      employmentDeduction: employmentDeduction,
      insuranceDeduction: insuranceDeduction,
      cardDeduction: cardDeduction,
      incomeDeductions: incomeDeductions,
      incomeDeductionsApplied: incomeDeductionsApplied,
      taxBase: taxBase,
      calculatedTax: calculatedTax,
      earnedCredit: earnedCredit,
      childCredit: childCredit,
      medicalCredit: medicalCredit,
      medicalThreshold: med.threshold,
      medicalEligible: med.totalEligible,
      medicalType: medicalType,
      medicalAmount: medicalAmount,
      rentCredit: rentCredit,
      rentEligible: rent.eligible,
      rentRatePct: rent.ratePct,
      rentAnnual: annualRent,
      pensionCredit: pensionCredit,
      pensionEligible: pen.eligible,
      pensionRatePct: pen.ratePct,
      pensionPaid: pensionPaid,
      hometownCredit: hometownCredit,
      donationCredit: donationCredit,
      hometownInput: hometownInput,
      specialDonation: specialDonation,
      generalDonation: generalDonation,
      hometownEligible: don.hometownEligible,
      donationCarryOver: don.carryOver,
      standardEligible: standardEligible,
      standardCredit: standardCredit,
      creditsTotal: creditsTotal,
      creditApplied: creditApplied,
      creditUnused: creditUnused,
      determinedTax: determinedTax,
      localTax: localTax,
      prepaidMode: mode,
      prepaid: prepaid,
      hasPrepaid: hasPrepaid,
      prepaidEstimate: est,
      settled: settled,
      diff: diff,
      refund: refund,
      extraPayment: extraPayment,
      refundInclLocal: refund + Math.floor(refund * YE2026.localTaxRate),
      extraInclLocal: extraPayment + Math.floor(extraPayment * YE2026.localTaxRate),
      installmentEligible: installmentEligible,
      installmentMax: installmentMax
    };
  }

  /* ---------------- 노출 ---------------- */
  return {
    RATES: RATES,
    CAR_TYPES: CAR_TYPES,
    TAX_BRACKETS: TAX_BRACKETS,
    TAX_TYPES: TAX_TYPES,
    formatWon: formatWon,
    formatNumber: formatNumber,
    num: num,
    loanSchedule: loanSchedule,
    graduatedPayment: graduatedPayment,
    loanEarlyRepayment: loanEarlyRepayment,
    refinance: refinance,
    overseasStockTax: overseasStockTax,
    rentConversion: rentConversion,
    severance: severance,
    severanceTax: severanceTax,
    unemployment: unemployment,
    salaryNet: salaryNet,
    salaryGrossFromNet: salaryGrossFromNet,
    childTaxCredit: childTaxCredit,
    householdReport: householdReport,
    requiredMonthlySaving: requiredMonthlySaving,
    monthsToTarget: monthsToTarget,
    savings: savings,
    incomeTax: incomeTax,
    earnedIncomeDeduction: earnedIncomeDeduction,
    earnedIncomeTaxCredit: earnedIncomeTaxCredit,
    carCost: carCost,
    cardDeduction: cardDeduction,
    cardRatio: cardRatio,
    dsr: dsr,
    realestate: realestate,
    freelanceTax: freelanceTax,
    freelanceWithholding: freelanceWithholding,
    giftTax: giftTax,
    DUTY_RULES: DUTY_RULES,
    DUTY_CATEGORIES: DUTY_CATEGORIES,
    dutyCalc: dutyCalc,
    weeklyHolidayPay: weeklyHolidayPay,
    annualLeave: annualLeave,
    charCount: charCount,
    rentDeduction: rentDeduction,
    overtimePay: overtimePay,
    subscriptionScore: subscriptionScore,
    electricityBill: electricityBill,
    isaTaxCompare: isaTaxCompare,
    severanceIrpCompare: severanceIrpCompare,
    carFinanceCompare: carFinanceCompare,
    yearProfile: yearProfile,
    manAge: manAge,
    dateDiff: dateDiff,
    dday: dday,
    addBusinessDays: addBusinessDays,
    businessDaysBetween: businessDaysBetween,
    formatDate: formatDate,
    percentOf: percentOf,
    percentAdd: percentAdd,
    percentChange: percentChange,
    discountPrice: discountPrice,
    stackedDiscount: stackedDiscount,
    ratioPct: ratioPct,
    valueFromPct: valueFromPct,
    vatCalc: vatCalc,
    unitConvert: unitConvert,
    unitConvertAll: unitConvertAll,
    unitList: unitList,
    cbmCalc: cbmCalc,
    UNIT_TABLES: UNIT_TABLES,
    bmiCalc: bmiCalc,
    BMI_CATEGORIES: BMI_CATEGORIES,
    ACTIVITY_LEVELS: ACTIVITY_LEVELS,
    gpaCalc: gpaCalc,
    gpaConvert: gpaConvert,
    GPA_SCALES: GPA_SCALES,
    GPA_GRADE_ORDER: GPA_GRADE_ORDER,
    payslipCheck: payslipCheck,
    YE2026: YE2026,
    childCredit2026: childCredit2026,
    pensionTax: pensionTax,
    medicalDeduction: medicalDeduction,
    donationTax: donationTax,
    yearendRefund: yearendRefund
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FC;
}
