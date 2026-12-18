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
    ]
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

  /* ---------------- 노출 ---------------- */
  return {
    RATES: RATES,
    TAX_BRACKETS: TAX_BRACKETS,
    TAX_TYPES: TAX_TYPES,
    formatWon: formatWon,
    formatNumber: formatNumber,
    num: num,
    loanSchedule: loanSchedule,
    graduatedPayment: graduatedPayment,
    loanEarlyRepayment: loanEarlyRepayment,
    rentConversion: rentConversion,
    severance: severance,
    severanceTax: severanceTax,
    unemployment: unemployment,
    salaryNet: salaryNet,
    savings: savings,
    incomeTax: incomeTax,
    earnedIncomeDeduction: earnedIncomeDeduction,
    earnedIncomeTaxCredit: earnedIncomeTaxCredit
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FC;
}
