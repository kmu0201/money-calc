/* =========================================================
   생활·금융 간편계산기 — 계산 코어 (calc-core.js)
   2026년 기준 한국 제도(4대보험·소득세·퇴직금·구직급여·전월세전환율)를
   반영한 순수 계산 함수 모음. 브라우저와 Node.js 양쪽에서 쓸 수 있습니다.
   화면 표시·입출력은 각 페이지 스크립트가 담당합니다.
   ========================================================= */
var FC = (function () {
  "use strict";

  /* ---------------- 기준 상수 (2026년) ---------------- */
  var RATES = {
    year: 2026,
    // 국민연금: 2025년 연금개혁으로 2026년 9.5%(근로자 4.75%). 기준소득월액 상·하한은 2026.7~2027.6 적용분
    pension: { employee: 0.0475, total: 0.095, minBase: 410000, maxBase: 6590000 },
    // 건강보험 7.19%(근로자 3.595%), 보수월액보험료 하한(노사 합산) 20,160원
    health: { employee: 0.03595, total: 0.0719, minPremiumTotal: 20160 },
    // 장기요양: 건강보험료 × (0.9448% / 7.19%)
    ltc: { rate: 0.009448, healthRate: 0.0719 },
    // 고용보험 실업급여분 1.8%(근로자 0.9%)
    employment: { employee: 0.009 },
    // 구직급여 2026년 이직자 기준
    unemployment: { dailyMax: 68100, dailyMin: 66048, baseMax: 113500, rate: 0.6 },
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
    }
  };

  // 자동차 취득세 차종 구분(지방세법 §12①2, 지방세특례제한법 §66④·§67①, 2026년 기준)
  var CAR_TYPES = {
    sedan: { name: "비영업용 승용차", rate: 0.07, exemption: 0, flatTax: false },
    compact: { name: "경형 승용차", rate: 0.04, exemption: 750000, flatTax: false },
    van: { name: "승합·화물(비영업용)", rate: 0.05, exemption: 0, flatTax: false },
    ev: { name: "전기자동차", rate: 0.07, exemption: 1400000, flatTax: true },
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

  function loanSchedule(input) {
    var principal = Math.max(0, num(input.principal));
    var annualRate = Math.max(0, num(input.annualRate));
    var months = Math.max(1, Math.round(num(input.months)));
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
    var months = Math.max(1, Math.round(num(input.months)));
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
    var sixty = dailyBase * RATES.unemployment.rate;
    var applied = clamp(sixty, RATES.unemployment.dailyMin, RATES.unemployment.dailyMax);
    var capped = sixty > RATES.unemployment.dailyMax
      ? "max"
      : (sixty < RATES.unemployment.dailyMin ? "min" : "rate");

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
      dailyMin: RATES.unemployment.dailyMin,
      dailyMax: RATES.unemployment.dailyMax,
      total: round(applied) * days,
      monthlyEstimate: round(applied) * 30,
      meetsInsuredPeriod: insuredMonths >= 6 // 180일 ≈ 6개월
    };
  }

  /* =========================================================
     5. 연봉 실수령액 (2026년 4대보험 + 근로소득세 근사)
     ========================================================= */
  function salaryNet(input) {
    var annualSalary = Math.max(0, num(input.annualSalary));
    var nontaxMonthly = Math.max(0, num(input.nontaxableMonthly));
    var dependents = clamp(Math.round(num(input.dependents)), 0, 10); // 부양가족 수(본인 제외)

    var monthlyGross = annualSalary / 12;
    var taxableMonthly = Math.max(0, monthlyGross - nontaxMonthly);

    /* --- 4대보험 (근로자 부담, 10원 미만 절사) --- */
    var pensionBase = floorUnit(taxableMonthly, 1000); // 기준소득월액: 천원 미만 버림
    pensionBase = clamp(pensionBase, RATES.pension.minBase, RATES.pension.maxBase);
    var pension = floorUnit(pensionBase * RATES.pension.employee, 10);

    var health = floorUnit(taxableMonthly * RATES.health.employee, 10);
    if (taxableMonthly * RATES.health.total < RATES.health.minPremiumTotal) {
      health = RATES.health.minPremiumTotal / 2; // 하한: 노사 합산 20,160원의 절반
    }

    var ltc = Math.floor(health * (RATES.ltc.rate / RATES.ltc.healthRate));
    var employment = floorUnit(taxableMonthly * RATES.employment.employee, 10);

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
    var standardCredit = 130000; // 표준세액공제(근로소득자)
    var annualTax = Math.max(0, calculatedTax - earnedCredit - standardCredit);
    var incomeTaxMonthly = floorUnit(annualTax / 12, 10);
    var localTaxMonthly = floorUnit(incomeTaxMonthly * 0.1, 10);

    var totalDeduction = insuranceTotal + incomeTaxMonthly + localTaxMonthly;
    var netMonthly = monthlyGross - totalDeduction;

    return {
      annualSalary: annualSalary,
      monthlyGross: monthlyGross,
      nontaxableMonthly: nontaxMonthly,
      taxableMonthly: taxableMonthly,
      dependents: dependents,
      pension: pension,
      pensionBase: pensionBase,
      health: health,
      ltc: ltc,
      employment: employment,
      insuranceTotal: insuranceTotal,
      incomeTax: incomeTaxMonthly,
      localTax: localTaxMonthly,
      totalDeduction: totalDeduction,
      netMonthly: netMonthly,
      netAnnual: netMonthly * 12,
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
        standardCredit: standardCredit,
        incomeTax: annualTax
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
    } else if (totalUse <= threshold) {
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
    var months = Math.max(1, Math.round(num(input.months)));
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
    savings: savings,
    incomeTax: incomeTax,
    earnedIncomeDeduction: earnedIncomeDeduction,
    earnedIncomeTaxCredit: earnedIncomeTaxCredit,
    carCost: carCost,
    cardDeduction: cardDeduction
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FC;
}
