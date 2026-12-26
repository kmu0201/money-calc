/* =========================================================
   생활·금융 간편계산기 — 계산식 단위 테스트
   실행 1) Node.js:  node tests/calc-tests.js
   실행 2) QuickJS:  tests/run-tests.py (Node 없이도 검증)
   ========================================================= */
(function (root) {
  "use strict";

  function run(FC) {
    var results = { passed: 0, failed: 0, failures: [], total: 0 };

    function check(name, fn) {
      results.total++;
      try {
        fn();
        results.passed++;
      } catch (e) {
        results.failed++;
        results.failures.push(name + " → " + (e && e.message ? e.message : String(e)));
      }
    }
    function ok(cond, msg) {
      if (!cond) throw new Error(msg || "조건 실패");
    }
    function near(actual, expected, tol, label) {
      var t = tol == null ? 1 : tol;
      if (Math.abs(actual - expected) > t) {
        throw new Error((label || "") + " 기대 " + expected + " ± " + t + ", 실제 " + actual + " (차 " + (actual - expected) + ")");
      }
    }
    function between(actual, lo, hi, label) {
      if (actual < lo || actual > hi) {
        throw new Error((label || "") + " 기대 " + lo + "~" + hi + ", 실제 " + actual);
      }
    }

    /* ---------- 대출 ---------- */
    check("원리금균등: 1억·5%·60개월 월납입/총이자", function () {
      var s = FC.loanSchedule({ principal: 100000000, annualRate: 5, months: 60, method: "equal" });
      near(s.rows[0].payment, 1887123, 3, "월 납입");
      near(s.totalInterest, 13227380, 20000, "총이자");
      ok(s.rows.length === 60, "회차 수");
      ok(s.rows[59].balance === 0, "잔액 0");
    });

    check("원리금균등: 원금 합계 = 대출금액", function () {
      var s = FC.loanSchedule({ principal: 30000000, annualRate: 4.2, months: 36, method: "equal" });
      var p = 0;
      for (var i = 0; i < s.rows.length; i++) p += s.rows[i].principal;
      near(p, 30000000, 2, "원금 합계");
    });

    check("원금균등: 1,200만·6%·12개월", function () {
      var s = FC.loanSchedule({ principal: 12000000, annualRate: 6, months: 12, method: "equalPrincipal" });
      near(s.rows[0].payment, 1060000, 1, "1회차");
      near(s.rows[0].principal, 1000000, 1, "월 원금");
      near(s.rows[11].payment, 1005000, 1, "마지막 회차");
      near(s.totalInterest, 390000, 1, "총이자");
      near(s.totalPayment, 12390000, 1, "총상환");
    });

    check("만기일시: 1,000만·4%·12개월", function () {
      var s = FC.loanSchedule({ principal: 10000000, annualRate: 4, months: 12, method: "bullet" });
      near(s.rows[0].payment, 33333, 1, "월 이자");
      near(s.totalInterest, 400000, 400, "총이자");
      near(s.rows[11].payment, 10033333, 2, "만기 상환");
      ok(s.rows[11].principal === 10000000, "만기 원금");
    });

    check("금리 0%: 원리금균등 = 원금/회차", function () {
      var s = FC.loanSchedule({ principal: 1200000, annualRate: 0, months: 12, method: "equal" });
      near(s.rows[0].payment, 100000, 1, "월 납입");
      near(s.totalInterest, 0, 0, "이자");
    });

    check("체증식: 1억·4.5%·60개월·연 3%", function () {
      var s = FC.loanSchedule({ principal: 100000000, annualRate: 4.5, months: 60, method: "graduated", annualIncrease: 3 });
      ok(s.rows.length === 60, "회차 수");
      ok(s.rows[59].balance === 0, "잔액 0");
      near(s.firstPayment, 1760415, 2, "첫 달 납입");
      near(s.totalInterest, 12155413, 5000, "총이자");
      ok(s.firstPayment < s.rows[50].payment, "후반 납입액이 더 큼");
      var eq = FC.loanSchedule({ principal: 100000000, annualRate: 4.5, months: 60, method: "equal" });
      ok(s.totalInterest > eq.totalInterest, "원리금균등보다 총이자 많음");
    });

    check("체증식: 원금 합계 = 대출금액 (30년)", function () {
      var s = FC.loanSchedule({ principal: 300000000, annualRate: 4.5, months: 360, method: "graduated", annualIncrease: 3 });
      var p = 0;
      for (var i = 0; i < s.rows.length; i++) p += s.rows[i].principal;
      near(p, 300000000, 2, "원금 합계");
      ok(s.rows.length === 360, "회차 수");
      ok(s.firstPayment < s.lastPayment, "초기 회차 < 후기 회차");
    });

    check("체증식: 증가율 0%면 원리금균등과 같다", function () {
      var g = FC.loanSchedule({ principal: 50000000, annualRate: 4, months: 36, method: "graduated", annualIncrease: 0 });
      var e = FC.loanSchedule({ principal: 50000000, annualRate: 4, months: 36, method: "equal" });
      near(g.firstPayment, e.firstPayment, 1, "첫 달 납입");
      near(g.totalInterest, e.totalInterest, 100, "총이자");
    });

    check("체증식: 12개월마다 한 단계 상승", function () {
      var s = FC.loanSchedule({ principal: 100000000, annualRate: 4.5, months: 60, method: "graduated", annualIncrease: 3 });
      near(s.rows[11].payment, s.rows[0].payment, 1, "1년차 12회는 같은 수준");
      ok(s.rows[12].payment > s.rows[0].payment, "2년차 > 1년차");
      near(s.rows[12].payment / s.rows[0].payment, 1.03, 0.01, "2년차 증가율 3%");
    });

    check("체증식: 중도상환도 계산된다", function () {
      var r = FC.loanEarlyRepayment({
        principal: 100000000, annualRate: 4.5, months: 60, method: "graduated", annualIncrease: 3,
        paidMonths: 24, repayAmount: 20000000, feeRate: 1.2
      });
      ok(r.interestSaved > 0, "이자 절감 > 0");
      ok(r.newBalance < r.balanceAfterPaid, "잔액 감소");
      near(r.netBenefit, r.interestSaved - r.fee, 0, "순편익");
    });

    check("중도상환수수료: 남은 기간 비례", function () {
      var r = FC.loanEarlyRepayment({
        principal: 100000000, annualRate: 5, months: 60, method: "equal",
        paidMonths: 24, repayAmount: 20000000, feeRate: 1.2
      });
      near(r.fee, 144000, 1, "수수료(2,000만×1.2%×36/60)");
      ok(r.interestSaved > 0, "이자 절감액 > 0");
      near(r.netBenefit, r.interestSaved - r.fee, 0, "순편익");
      ok(r.newBalance < r.balanceAfterPaid, "잔액 감소");
    });

    check("중도상환수수료: 면제 선택 시 0원", function () {
      var r = FC.loanEarlyRepayment({
        principal: 50000000, annualRate: 4, months: 60, method: "equal",
        paidMonths: 40, repayAmount: 10000000, feeRate: 1.4, feeExempt: true
      });
      ok(r.fee === 0, "면제");
      ok(r.interestSaved > 0, "이자 절감");
    });

    check("중도상환: 상환액이 잔액보다 크면 잔액까지만", function () {
      var r = FC.loanEarlyRepayment({
        principal: 10000000, annualRate: 5, months: 12, method: "equal",
        paidMonths: 6, repayAmount: 99000000, feeRate: 1
      });
      near(r.repayAmount, r.balanceAfterPaid, 1, "상환액 상한");
      ok(r.newBalance === 0, "잔액 0");
    });

    /* ---------- 전월세 ---------- */
    check("전월세: 법정 전환율 = 기준금리 + 2%p (3.25% → 5.25%)", function () {
      var r = FC.rentConversion({ direction: "toMonthly", baseRate: 3.25, depositJeonse: 300000000, depositMonthly: 100000000 });
      near(r.statutoryRate, 5.25, 0.001, "법정 전환율");
      near(r.convertedAmount, 200000000, 1, "전환 대상");
      near(r.legalMonthly, 875000, 1, "법정 월세 상한");
    });

    check("전월세: 전환율 상한은 연 10%", function () {
      var r = FC.rentConversion({ direction: "toMonthly", baseRate: 9, depositJeonse: 100000000, depositMonthly: 0 });
      near(r.statutoryRate, 10, 0.001, "상한");
    });

    check("전월세: 월세→전세 환산", function () {
      var r = FC.rentConversion({ direction: "toJeonse", baseRate: 3.25, depositMonthly: 100000000, monthlyRent: 500000 });
      near(r.statutoryRate, 5.25, 0.001, "법정 전환율");
      near(r.jeonseAtLegal, 100000000 + (500000 * 12) / 0.0525, 2, "법정 전세 환산");
      near(r.jeonseAmount, r.jeonseAtLegal, 2, "기본 적용");
    });

    check("전월세: 실제 전환율(역산)과 초과분", function () {
      var r = FC.rentConversion({
        direction: "toMonthly", baseRate: 3.25, depositJeonse: 300000000, depositMonthly: 100000000,
        monthlyRent: 1000000
      });
      near(r.effectiveRate, 6, 0.001, "실제 전환율");
      near(r.overLegal, 125000, 1, "법정 상한 초과분");
    });

    /* ---------- 퇴직금 ---------- */
    check("퇴직금: 10년 근속·월 300만", function () {
      var s = FC.severance({
        startDate: "2016-01-01", endDate: "2026-01-01",
        monthlySalary: 3000000, annualBonus: 0, annualLeave: 0
      });
      near(s.serviceDays, 3654, 0, "재직일수(양끝 포함)");
      near(s.periodDays, 92, 0, "3개월 일수");
      near(s.wages3m, 9000000, 1, "3개월 임금");
      near(s.avgDaily, 9000000 / 92, 1, "1일 평균임금");
      near(s.gross, (9000000 / 92) * 30 * (3654 / 365), 2, "퇴직금");
      ok(s.isEligible, "1년 이상");
    });

    check("퇴직금: 상여금·연차수당 3개월분 반영", function () {
      var base = FC.severance({ startDate: "2020-01-01", endDate: "2023-01-01", monthlySalary: 3000000 });
      var withBonus = FC.severance({
        startDate: "2020-01-01", endDate: "2023-01-01",
        monthlySalary: 3000000, annualBonus: 12000000, annualLeave: 1200000
      });
      near(withBonus.wages3m - base.wages3m, 12000000 / 4 + 1200000 / 4, 1, "3개월분 가산");
    });

    check("퇴직금: 1년 미만은 지급 대상 아님", function () {
      var s = FC.severance({ startDate: "2025-03-01", endDate: "2025-12-31", monthlySalary: 3000000 });
      ok(!s.isEligible, "1년 미만");
      ok(s.serviceDays < 365, "재직일수");
    });

    check("퇴직소득세: 2,000만·10년 → 0원", function () {
      var t = FC.severanceTax(20000000, 10);
      ok(t.tax === 0, "세금 0");
      near(t.yearsDeduction, 15000000, 0, "근속연수공제");
    });

    check("퇴직소득세: 1억·20년", function () {
      var t = FC.severanceTax(100000000, 20);
      near(t.yearsDeduction, 40000000, 0, "근속연수공제");
      near(t.convertedSalary, 36000000, 1, "환산급여");
      near(t.convertedDeduction, 19200000, 1, "환산급여공제");
      near(t.taxBase, 16800000, 1, "과세표준");
      near(t.tax, 2100000, 2, "퇴직소득세");
      near(t.localTax, 210000, 1, "지방소득세");
    });

    /* ---------- 실업급여 ---------- */
    check("구직급여: 35세·5년·월 300만 → 하한 적용 210일", function () {
      var u = FC.unemployment({ age: 35, insuredMonths: 60, monthlyWage: 3000000 });
      near(u.dailyBenefit, 66048, 0, "1일 급여");
      ok(u.capped === "min", "하한 적용");
      ok(u.days === 210, "수급일수");
      near(u.total, 66048 * 210, 0, "총 수령액");
    });

    check("구직급여: 52세·3년 → 50세 이상 표 적용", function () {
      var u = FC.unemployment({ age: 52, insuredMonths: 36, monthlyWage: 3000000 });
      ok(u.days === 210, "3~5년·50세 이상 = 210일");
    });

    check("구직급여: 월 500만 → 상한 적용", function () {
      var u = FC.unemployment({ age: 40, insuredMonths: 120, monthlyWage: 5000000 });
      near(u.dailyBenefit, 68100, 0, "1일 급여");
      ok(u.capped === "max", "상한 적용");
      ok(u.days === 240, "10년 이상·50세 미만 = 240일");
    });

    check("구직급여: 60% 구간(월 340만)", function () {
      var u = FC.unemployment({ age: 30, insuredMonths: 24, monthlyWage: 3400000 });
      ok(u.capped === "rate", "60% 그대로 적용");
      near(u.dailyBenefit, Math.round((3400000 / 30) * 0.6), 1, "1일 급여");
    });

    check("구직급여: 1년 미만 가입 120일", function () {
      var u = FC.unemployment({ age: 28, insuredMonths: 10, monthlyWage: 2800000 });
      ok(u.days === 120, "120일");
      ok(u.meetsInsuredPeriod, "10개월(약 300일)은 180일 이상");
      var short = FC.unemployment({ age: 28, insuredMonths: 4, monthlyWage: 2800000 });
      ok(!short.meetsInsuredPeriod, "4개월은 180일 미만");
    });

    /* ---------- 연봉 실수령액 ---------- */
    check("실수령액: 연봉 3,000만·식대 20만", function () {
      var s = FC.salaryNet({ annualSalary: 30000000, nontaxableMonthly: 200000, dependents: 0 });
      near(s.monthlyGross, 2500000, 0, "월 급여");
      near(s.taxableMonthly, 2300000, 0, "과세 대상");
      near(s.pension, 109250, 10, "국민연금");
      near(s.health, 82680, 10, "건강보험");
      near(s.ltc, 10860, 10, "장기요양");
      near(s.employment, 20700, 0, "고용보험");
      between(s.incomeTax, 27000, 30000, "소득세");
      between(s.netMonthly, 2240000, 2250000, "실수령액");
    });

    check("실수령액: 국민연금 상한 659만", function () {
      var s = FC.salaryNet({ annualSalary: 120000000, nontaxableMonthly: 200000, dependents: 0 });
      ok(s.pensionBase === 6590000, "기준소득월액 상한");
      near(s.pension, 313020, 10, "국민연금 상한액");
    });

    check("실수령액: 부양가족 증가 시 소득세 감소", function () {
      var a = FC.salaryNet({ annualSalary: 50000000, dependents: 0 });
      var b = FC.salaryNet({ annualSalary: 50000000, dependents: 2 });
      ok(b.incomeTax < a.incomeTax, "부양가족 2명 소득세 감소");
    });

    check("실수령액: 비과세 0원이면 과세 대상 = 월 급여", function () {
      var s = FC.salaryNet({ annualSalary: 36000000, nontaxableMonthly: 0 });
      near(s.taxableMonthly, 3000000, 0, "과세 대상");
      near(s.health, 107850, 10, "건강보험 3.595%");
    });

    check("근로소득공제·세액공제 한도", function () {
      near(FC.earnedIncomeDeduction(30000000), 9750000, 1, "총급여 3,000만 공제");
      near(FC.earnedIncomeDeduction(80000000), 13750000, 1, "총급여 8,000만 공제");
      near(FC.earnedIncomeDeduction(200000000), 16750000, 1, "총급여 2억 공제");
      near(FC.earnedIncomeDeduction(500000000), 20000000, 1, "공제 한도 2,000만");
      near(FC.earnedIncomeTaxCredit(1552500, 30000000), 740000, 1, "세액공제 한도 74만");
      near(FC.earnedIncomeTaxCredit(9780000, 80000000), 500000, 1, "세액공제 한도 50만");
    });

    check("종합소득세율 구간 경계", function () {
      near(FC.incomeTax(14000000), 840000, 0.01, "1,400만");
      near(FC.incomeTax(50000000), 6240000, 0.01, "5,000만");
      near(FC.incomeTax(88000000), 15360000, 0.01, "8,800만");
    });

    /* ---------- 예적금 ---------- */
    check("예금 단리: 1,000만·3%·12개월", function () {
      var d = FC.savings({ type: "deposit", principal: 10000000, annualRate: 3, months: 12, compound: false, tax: "general" });
      near(d.grossInterest, 300000, 1, "세전이자");
      near(d.tax, 46200, 1, "세금 15.4%");
      near(d.netInterest, 253800, 1, "세후이자");
      near(d.maturity, 10253800, 1, "만기 수령액");
    });

    check("예금 월복리: 1,000만·3%·12개월", function () {
      var d = FC.savings({ type: "deposit", principal: 10000000, annualRate: 3, months: 12, compound: true });
      near(d.grossInterest, 304150, 50, "월복리 이자");
      ok(d.grossInterest > 300000, "단리보다 큼");
    });

    check("적금 단리: 월 50만·3%·12개월", function () {
      var s = FC.savings({ type: "savings", monthly: 500000, annualRate: 3, months: 12, compound: false });
      near(s.totalDeposit, 6000000, 0, "납입 총액");
      near(s.grossInterest, 97500, 1, "세전이자");
      near(s.maturity, 6000000 + 97500 * (1 - 0.154), 2, "만기 수령액");
    });

    check("적금 월복리 > 단리", function () {
      var a = FC.savings({ type: "savings", monthly: 500000, annualRate: 3, months: 12, compound: false });
      var b = FC.savings({ type: "savings", monthly: 500000, annualRate: 3, months: 12, compound: true });
      ok(b.grossInterest > a.grossInterest, "복리 우위");
    });

    check("과세 비교: 비과세 > 세금우대 > 일반과세", function () {
      var d = FC.savings({ type: "deposit", principal: 10000000, annualRate: 3, months: 12 });
      ok(d.compare[2].maturity > d.compare[1].maturity, "비과세 우위");
      ok(d.compare[1].maturity > d.compare[0].maturity, "세금우대 > 일반");
      near(d.compare[1].tax, 300000 * 0.095, 1, "세금우대 9.5%");
      near(d.compare[2].tax, 0, 0, "비과세 0");
    });

    check("금리 0% 예금", function () {
      var d = FC.savings({ type: "deposit", principal: 5000000, annualRate: 0, months: 24 });
      near(d.grossInterest, 0, 0, "이자 0");
      near(d.maturity, 5000000, 0, "만기");
    });

    check("실효수익률 계산", function () {
      var d = FC.savings({ type: "deposit", principal: 10000000, annualRate: 3, months: 12, tax: "none" });
      near(d.effectiveRate, 3.0, 0.01, "세전 실효수익률");
    });

    /* ---------- 자동차 취득세·유지비 ---------- */
    check("취득세: 비영업용 승용 7%와 시가표준액 과세", function () {
      var a = FC.carCost({ carType: "sedan", price: 15000000 });
      near(a.grossTax, 1050000, 0, "1,500만×7%");
      near(a.acquisitionTax, 1050000, 0, "납부 취득세");
      var b = FC.carCost({ carType: "sedan", price: 10000000, standardValue: 15000000 });
      ok(b.taxableBase === 15000000, "시가표준액이 더 크면 시가표준액");
      near(b.acquisitionTax, 1050000, 0, "시가표준액 기준 세액");
    });

    check("취득세: 경차 4%와 75만 원 감면", function () {
      var a = FC.carCost({ carType: "compact", price: 15000000 });
      near(a.grossTax, 600000, 0, "1,500만×4%");
      near(a.acquisitionTax, 0, 0, "75만 이하 전액 면제");
      var b = FC.carCost({ carType: "compact", price: 22000000 });
      near(b.grossTax, 880000, 0, "2,200만×4%");
      near(b.acquisitionTax, 130000, 0, "75만 원 공제 후");
    });

    check("취득세: 승합·화물 5%, 전기·수소 140만 원 감면, 하이브리드 감면 없음", function () {
      near(FC.carCost({ carType: "van", price: 20000000 }).acquisitionTax, 1000000, 0, "승합·화물 5%");
      near(FC.carCost({ carType: "ev", price: 40000000 }).acquisitionTax, 1400000, 0, "전기차 2,800,000 − 1,400,000");
      near(FC.carCost({ carType: "hydrogen", price: 20000000 }).acquisitionTax, 0, 0, "수소차 140만 이하 면제");
      near(FC.carCost({ carType: "hybrid", price: 40000000 }).acquisitionTax, 2800000, 0, "하이브리드 7% 그대로");
    });

    check("자동차세: 1,598cc 5년차 경감 15% + 지방교육세 30%", function () {
      var r = FC.carCost({ carType: "sedan", cc: 1598, age: 5 });
      near(r.baseAnnualTax, 223720, 0, "본세");
      near(r.discountRate, 0.15, 0.0001, "경감률");
      near(r.annualCarTax, 247211, 0, "연세액");
      var n = FC.carCost({ carType: "sedan", cc: 2000, age: 12 });
      near(n.discountRate, 0.5, 0.0001, "12년차 50%");
      near(n.annualCarTax, 260000, 0, "2,000cc 12년차");
      var y = FC.carCost({ carType: "sedan", cc: 1000, age: 2 });
      near(y.discountRate, 0, 0.0001, "2년차 경감 없음");
      near(y.annualCarTax, 104000, 0, "1,000cc 2년차");
    });

    check("자동차세: 전기차는 정액 13만 원(차령 경감 없음)", function () {
      var r = FC.carCost({ carType: "ev", cc: 0, age: 10 });
      near(r.baseAnnualTax, 100000, 0, "정액 본세");
      near(r.discountRate, 0, 0, "경감 없음");
      near(r.annualCarTax, 130000, 0, "연 130,000원");
    });

    check("월 유지비: 연료비와 초기 구매 총비용", function () {
      var r = FC.carCost({ carType: "sedan", price: 15000000, extraCost: 300000, age: 5, cc: 1598,
        annualKm: 12000, efficiency: 12.5, fuelPrice: 1650, insurance: 1000000, maintenance: 500000 });
      near(r.fuelCost, 1584000, 0, "연료비");
      near(r.initialTotal, 16350000, 0, "초기 구매 총비용");
      near(r.annualTotal, 1584000 + 247211 + 1000000 + 500000, 1, "연간 합계");
      near(r.monthlyTotal, r.annualTotal / 12, 0.01, "월 평균");
    });

    /* ---------- 카드 소득공제 (2026년 귀속) ---------- */
    check("카드공제: 최저사용금액 25% 미달이면 0원", function () {
      var r = FC.cardDeduction({ totalSalary: 40000000, credit: 6000000, debit: 3000000 });
      near(r.threshold, 10000000, 0, "최저사용금액");
      near(r.totalDeduction, 0, 0, "공제 0");
      ok(r.tips[0].type === "warn", "미달 팁");
    });

    check("카드공제: 25% 초과분에 공제율 적용, 기본 한도 이내", function () {
      var r = FC.cardDeduction({ totalSalary: 40000000, credit: 12000000, debit: 2000000 });
      near(r.deductionBeforeLimit, 2000000 * 0.15 + 2000000 * 0.30, 1, "공제가능금액");
      near(r.totalDeduction, 900000, 1, "최종 공제");
      near(r.remainingBase, 2100000, 1, "남은 기본 한도");
    });

    check("카드공제: 신용 → 체크 → 전통시장 순으로 25% 차감", function () {
      var r = FC.cardDeduction({ totalSalary: 40000000, credit: 4000000, debit: 4000000, traditional: 4000000 });
      near(r.excess.credit, 0, 0, "신용 초과분 0");
      near(r.excess.debit, 0, 0, "체크 초과분 0");
      near(r.excess.traditional, 2000000, 0, "전통시장 초과분 200만");
      near(r.deductionBeforeLimit, 800000, 1, "2,000,000×40%");
      near(r.totalDeduction, 800000, 1, "최종 공제");
    });

    check("카드공제: 기본 한도 + 추가 공제(전통시장·대중교통)", function () {
      var r = FC.cardDeduction({ totalSalary: 50000000, credit: 18000000, debit: 6000000, traditional: 2000000, transit: 1000000 });
      near(r.deductionBeforeLimit, 3825000, 1, "공제가능금액");
      near(r.baseDeduction, 3000000, 0, "기본 공제 300만");
      near(r.limitExcess, 825000, 1, "한도 초과금액");
      near(r.specialDeduction, 1200000, 0, "전통·대중 공제액");
      near(r.extraDeduction, 825000, 1, "추가 공제");
      near(r.totalDeduction, 3825000, 1, "최종 공제");
    });

    check("카드공제: 추가 한도 300만 원 상한", function () {
      var r = FC.cardDeduction({ totalSalary: 50000000, credit: 12500000, debit: 20000000, traditional: 10000000, transit: 2000000 });
      near(r.deductionBeforeLimit, 6000000 + 4000000 + 800000, 1, "공제가능금액");
      near(r.extraDeduction, 3000000, 0, "추가 공제 300만 상한");
      near(r.totalDeduction, 6000000, 0, "기본 300만 + 추가 300만");
    });

    check("카드공제: 2026년 자녀 가산 한도와 고소득 구간", function () {
      var low = FC.cardDeduction({ totalSalary: 50000000, children: 2 });
      near(low.baseLimit, 4000000, 0, "7천만 이하 자녀 2명");
      near(FC.cardDeduction({ totalSalary: 80000000, children: 0 }).baseLimit, 2500000, 0, "7천만 초과 0명");
      near(FC.cardDeduction({ totalSalary: 80000000, children: 1 }).baseLimit, 2750000, 0, "7천만 초과 1명");
      near(FC.cardDeduction({ totalSalary: 80000000, children: 2 }).baseLimit, 3000000, 0, "7천만 초과 2명 이상");
      near(FC.cardDeduction({ totalSalary: 80000000, children: 0 }).extraLimit, 2000000, 0, "추가 한도 200만");
    });

    check("카드공제: 문화체육은 7천만 이하만 30% 별도 적용", function () {
      var low = FC.cardDeduction({ totalSalary: 50000000, credit: 12500000, culture: 2000000 });
      near(low.deductionBeforeLimit, 600000, 0, "문화체육 200만×30%");
      var high = FC.cardDeduction({ totalSalary: 80000000, credit: 20000000, culture: 2000000 });
      near(high.culture, 0, 0, "7천만 초과는 별도 적용 안 함");
    });

    /* ---------- 대환(갈아타기) 손익분기 ---------- */
    check("대환: 3억·5.0→3.9%·60개월 원리금균등 순절감과 손익분기", function () {
      var r = FC.refinance({ principal: 300000000, oldRate: 5, newRate: 3.9, months: 60, method: "equal", feeRate: 1.2, feeMode: "prorated", feeYears: 3, extraCost: 0 });
      near(r.oldTotalInterest, 39682205, 30, "기존 유지 총이자");
      near(r.newTotalInterest, 30685717, 30, "대환 후 총이자");
      near(r.interestSaving, r.oldTotalInterest - r.newTotalInterest, 0, "이자 절감");
      near(r.fee, 3600000, 0, "수수료 100%");
      near(r.netSaving, 5396488, 100, "순절감액");
      near(r.oldMonthly, 5661370, 2, "기존 월납입");
      near(r.newMonthly, 5511429, 2, "대환 월납입");
      near(r.monthlySaving, 149941, 3, "월 절감액");
      ok(r.breakEvenMonth === 25, "손익분기 25개월 차 (실제 " + r.breakEvenMonth + ")");
      ok(r.verdict === "switch", "판정 대환 유리");
      ok(r.yearly.length === 5, "연도별 5구간");
      near(r.yearly[4].cumulativeNet, r.netSaving, 0, "누적 순절감 = 순절감액");
    });

    check("대환: 잔여기간 비례 일할 수수료와 부대비용", function () {
      var r = FC.refinance({ principal: 100000000, oldRate: 5, newRate: 3.7, months: 24, method: "equal", feeRate: 1.2, feeMode: "prorated", feeYears: 3, extraCost: 500000 });
      near(r.feeRatio, 2 / 3, 1e-9, "24/36");
      near(r.fee, 800000, 1, "수수료");
      near(r.switchingCost, 1300000, 0, "전환비용");
      near(r.interestSaving, 1391690, 30, "이자 절감");
      near(r.netSaving, 91690, 200, "순절감액");
      near(r.monthlySaving, 57987, 5, "월 절감액");
      ok(r.breakEvenMonth === 23, "손익분기 23개월 차 (실제 " + r.breakEvenMonth + ")");
      ok(r.verdict === "switch", "판정 대환 유리");
    });

    check("대환: 신규 금리가 더 높으면 유지 유리, 면제 옵션은 수수료 0", function () {
      var bad = FC.refinance({ principal: 300000000, oldRate: 5, newRate: 5.5, months: 60, method: "equal", feeRate: 1.2 });
      ok(bad.netSaving < 0, "순절감 음수");
      ok(bad.verdict === "stay", "판정 유지 유리");
      ok(bad.breakEvenMonth === null, "손익분기 없음");
      near(bad.fee, 3600000, 0, "수수료");
      var free = FC.refinance({ principal: 300000000, oldRate: 5, newRate: 3.9, months: 60, method: "equal", feeRate: 1.2, feeMode: "exempt" });
      ok(free.fee === 0, "면제 수수료 0");
      near(free.netSaving, free.interestSaving, 0, "순절감 = 이자 절감");
      ok(free.breakEvenMonth === 0, "비용 0이면 즉시 손익분기");
    });

    check("대환: 원금균등·만기일시의 월 절감액과 손익분기", function () {
      var eq = FC.refinance({ principal: 300000000, oldRate: 5, newRate: 3.9, months: 60, method: "equalPrincipal", feeRate: 1.2 });
      near(eq.monthlySaving, 275000, 5, "원금균등 첫 달 절감");
      near(eq.netSaving, 4787500, 200, "원금균등 순절감");
      ok(eq.breakEvenMonth === 15, "원금균등 손익분기 (실제 " + eq.breakEvenMonth + ")");
      var bl = FC.refinance({ principal: 300000000, oldRate: 5, newRate: 3.9, months: 60, method: "bullet", feeRate: 1.2 });
      near(bl.monthlySaving, 275000, 5, "만기일시 월 이자 절감");
      near(bl.interestSaving, 16500000, 200, "만기일시 이자 절감");
      ok(bl.breakEvenMonth === 14, "만기일시 손익분기 (실제 " + bl.breakEvenMonth + ")");
    });

    check("대환: 부대비용이 절감액을 넘으면 유지 유리", function () {
      var r = FC.refinance({ principal: 100000000, oldRate: 5, newRate: 3.7, months: 24, method: "equal", feeRate: 1.2, extraCost: 1500000 });
      ok(r.netSaving < 0, "순절감 음수");
      ok(r.verdict === "stay", "판정 유지 유리");
      ok(r.breakEvenMonth === null, "손익분기 없음");
      var zero = FC.refinance({ principal: 0, oldRate: 5, newRate: 3.9, months: 60 });
      ok(zero.oldTotalInterest === 0 && zero.netSaving === 0, "원금 0이면 0");
    });

    /* ---------- 해외주식 양도소득세 ---------- */
    check("해외주식: 기본공제 250만 원 이하면 0원", function () {
      var a = FC.overseasStockTax({ items: [{ name: "A", currency: "KRW", gain: 2500000, fee: 0 }] });
      near(a.netGain, 2500000, 0, "양도소득금액");
      near(a.deductionUsed, 2500000, 0, "공제 적용");
      near(a.taxableBase, 0, 0, "과세표준");
      ok(a.tax === 0, "세금 0원");
      var b = FC.overseasStockTax({ items: [{ gain: 1800000, fee: 0 }] });
      ok(b.tax === 0, "180만 세금 0원");
      near(b.remainingAllowance, 700000, 0, "남은 공제 여력 70만");
    });

    check("해외주식: 250만 원 초과분에 22% (양도소득세 20% + 지방소득세 2%)", function () {
      var r = FC.overseasStockTax({ items: [{ gain: 5000000, fee: 0 }] });
      near(r.taxableBase, 2500000, 0, "과세표준");
      near(r.nationalTax, 500000, 0, "양도소득세 20%");
      near(r.localTax, 50000, 0, "지방소득세 2%");
      near(r.tax, 550000, 0, "합계 22%");
      var edge = FC.overseasStockTax({ items: [{ gain: 3500000, fee: 0 }] });
      near(edge.taxableBase, 1000000, 0, "경계 과세표준");
      near(edge.tax, 220000, 0, "경계 세액");
    });

    check("해외주식: 연간 손익통산 (이익 − 손실)", function () {
      var r = FC.overseasStockTax({ items: [{ gain: 10000000, fee: 0 }, { gain: -8000000, fee: 0 }] });
      near(r.totalProfit, 10000000, 0, "이익 합계");
      near(r.totalLoss, 8000000, 0, "손실 합계");
      near(r.netGain, 2000000, 0, "통산");
      ok(r.tax === 0, "200만은 비과세");
      near(r.remainingAllowance, 500000, 0, "남은 여력 50만");
      var l = FC.overseasStockTax({ items: [{ gain: -1000000, fee: 0 }] });
      ok(l.tax === 0, "손실만 있으면 0원");
      near(l.netGain, -1000000, 0, "손실");
      near(l.remainingAllowance, 3500000, 0, "손실 100만 + 공제 250만까지 비과세");
    });

    check("해외주식: 외화+환율 환산과 수수료 필요경비 공제", function () {
      var items = [{ name: "애플(AAPL)", currency: "FX", gain: 5000, rate: 1400, fee: 10 }, { name: "테슬라(TSLA)", currency: "KRW", gain: -2000000, fee: 20000 }];
      var r = FC.overseasStockTax({ items: items, deductFees: true });
      near(r.rows[0].gainWon, 7000000, 0, "외화 환산");
      near(r.rows[0].feeWon, 14000, 0, "외화 수수료");
      near(r.rows[0].adjusted, 6986000, 0, "애플 반영 손익");
      near(r.rows[1].adjusted, -2020000, 0, "테슬라 반영 손익");
      near(r.totalFees, 34000, 0, "수수료 합계");
      near(r.netGain, 4966000, 0, "통산");
      near(r.taxableBase, 2466000, 0, "과세표준");
      near(r.tax, 542520, 0, "세액");
      var off = FC.overseasStockTax({ items: items, deductFees: false });
      near(off.netGain, 5000000, 0, "수수료 미공제 시 통산");
      near(off.tax, 550000, 0, "수수료 미공제 세액");
    });

    check("해외주식: 연말 추가 손실 상계 시뮬레이션", function () {
      var base = FC.overseasStockTax({ items: [{ gain: 10000000, fee: 0 }] });
      near(base.tax, 1650000, 0, "기본 세액");
      var sim = FC.overseasStockTax({ items: [{ gain: 10000000, fee: 0 }], additional: -1000000 });
      near(sim.taxAfter, 1430000, 0, "손실 100만 상계 후");
      near(sim.taxSaved, 220000, 0, "절세액 22만");
      var gain = FC.overseasStockTax({ items: [{ gain: 3000000, fee: 0 }], additional: 300000 });
      near(gain.tax, 110000, 0, "추가 전 세액");
      near(gain.taxAfter, 176000, 0, "추가 이익 30만 → 과세표준 80만");
      near(gain.taxSaved, -66000, 0, "증가한 세금 66,000원");
    });

    /* ---------- 공통 ---------- */
    check("금액 포맷", function () {
      ok(FC.formatWon(1234567) === "1,234,567", "천단위");
      ok(FC.formatWon(-5000) === "-5,000", "음수");
      ok(FC.formatWon(0) === "0", "0");
    });

    return results;
  }

  if (typeof module !== "undefined" && module.exports) {
    var FC = require("../assets/calc-core.js");
    var r = run(FC);
    var i;
    if (r.failed) {
      console.error("실패 " + r.failed + "건 / 전체 " + r.total + "건");
      for (i = 0; i < r.failures.length; i++) console.error(" ✗ " + r.failures[i]);
      process.exitCode = 1;
    } else {
      console.log("통과 " + r.passed + "건 / 전체 " + r.total + "건");
    }
  } else {
    root.__runCalcTests = run;
  }
})(this);
