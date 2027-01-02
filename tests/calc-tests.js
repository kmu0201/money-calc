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
    check("구직급여(2026 이직): 35세·5년·월 300만 → 하한 적용 210일", function () {
      var u = FC.unemployment({ age: 35, insuredMonths: 60, monthlyWage: 3000000, year: 2026 });
      near(u.dailyBenefit, 66048, 0, "1일 급여");
      ok(u.capped === "min", "하한 적용");
      ok(u.days === 210, "수급일수");
      near(u.total, 66048 * 210, 0, "총 수령액");
    });

    check("구직급여(2026 이직): 52세·3년 → 50세 이상 표 적용", function () {
      var u = FC.unemployment({ age: 52, insuredMonths: 36, monthlyWage: 3000000, year: 2026 });
      ok(u.days === 210, "3~5년·50세 이상 = 210일");
    });

    check("구직급여(2026 이직): 월 500만 → 상한 적용", function () {
      var u = FC.unemployment({ age: 40, insuredMonths: 120, monthlyWage: 5000000, year: 2026 });
      near(u.dailyBenefit, 68100, 0, "1일 급여");
      ok(u.capped === "max", "상한 적용");
      ok(u.days === 240, "10년 이상·50세 미만 = 240일");
    });

    check("구직급여(2026 이직): 60% 구간(월 340만)", function () {
      var u = FC.unemployment({ age: 30, insuredMonths: 24, monthlyWage: 3400000, year: 2026 });
      ok(u.capped === "rate", "60% 그대로 적용");
      near(u.dailyBenefit, Math.round((3400000 / 30) * 0.6), 1, "1일 급여");
    });

    check("구직급여(2026 이직): 1년 미만 가입 120일", function () {
      var u = FC.unemployment({ age: 28, insuredMonths: 10, monthlyWage: 2800000, year: 2026 });
      ok(u.days === 120, "120일");
      ok(u.meetsInsuredPeriod, "10개월(약 300일)은 180일 이상");
      var short = FC.unemployment({ age: 28, insuredMonths: 4, monthlyWage: 2800000, year: 2026 });
      ok(!short.meetsInsuredPeriod, "4개월은 180일 미만");
    });

    check("구직급여(2027 이직): 하한 68,480원·상한 70,568원 (기본값)", function () {
      var lo = FC.unemployment({ age: 35, insuredMonths: 60, monthlyWage: 3000000 });
      ok(lo.year === 2027, "기본 연도 2027");
      ok(lo.capped === "min" && lo.dailyBenefit === 68480, "하한 " + lo.dailyBenefit);
      ok(lo.dailyMin === 68480 && lo.dailyMax === 70568, "한도 " + lo.dailyMin + "/" + lo.dailyMax);
      near(lo.total, 68480 * 210, 0, "총 수령액");
      var hi = FC.unemployment({ age: 40, insuredMonths: 120, monthlyWage: 5000000 });
      ok(hi.capped === "max" && hi.dailyBenefit === 70568, "상한 " + hi.dailyBenefit);
      ok(hi.days === 240 && hi.total === 70568 * 240, "총액 " + hi.total);
      var mid = FC.unemployment({ age: 30, insuredMonths: 24, monthlyWage: 3480000 });
      ok(mid.capped === "rate" && mid.dailyBenefit === 69600, "60% 구간 " + mid.dailyBenefit);
    });

    /* ---------- 연봉 실수령액 ---------- */
    check("실수령액(2026): 연봉 3,000만·식대 20만", function () {
      var s = FC.salaryNet({ annualSalary: 30000000, nontaxableMonthly: 200000, dependents: 0, year: 2026 });
      near(s.monthlyGross, 2500000, 0, "월 급여");
      near(s.taxableMonthly, 2300000, 0, "과세 대상");
      near(s.pension, 109250, 10, "국민연금");
      near(s.health, 82680, 10, "건강보험");
      near(s.ltc, 10860, 10, "장기요양");
      near(s.employment, 20700, 0, "고용보험");
      between(s.incomeTax, 27000, 30000, "소득세");
      between(s.netMonthly, 2240000, 2250000, "실수령액");
    });

    check("실수령액(2026): 국민연금 상한 659만", function () {
      var s = FC.salaryNet({ annualSalary: 120000000, nontaxableMonthly: 200000, dependents: 0, year: 2026 });
      ok(s.pensionBase === 6590000, "기준소득월액 상한");
      near(s.pension, 313020, 10, "국민연금 상한액");
    });

    check("실수령액(2026): 부양가족 증가 시 소득세 감소", function () {
      var a = FC.salaryNet({ annualSalary: 50000000, dependents: 0, year: 2026 });
      var b = FC.salaryNet({ annualSalary: 50000000, dependents: 2, year: 2026 });
      ok(b.incomeTax < a.incomeTax, "부양가족 2명 소득세 감소");
    });

    check("실수령액(2026): 비과세 0원이면 과세 대상 = 월 급여", function () {
      var s = FC.salaryNet({ annualSalary: 36000000, nontaxableMonthly: 0, year: 2026 });
      near(s.taxableMonthly, 3000000, 0, "과세 대상");
      near(s.health, 107850, 10, "건강보험 3.595%");
    });

    check("실수령액(2027 기본): 연봉 3,000만·식대 20만 → 국민연금 5%·장기요양 13.90%·고용보험 1.0%", function () {
      var s = FC.salaryNet({ annualSalary: 30000000, nontaxableMonthly: 200000, dependents: 0 });
      ok(s.year === 2027, "기본 연도 2027");
      ok(s.rates.pensionPct === 5 && s.rates.healthPct === 3.595 && s.rates.ltcPct === 13.9 && s.rates.employmentPct === 1, "요율 " + JSON.stringify(s.rates));
      near(s.pension, 115000, 0, "국민연금 5%");
      near(s.health, 82680, 10, "건강보험 3.595%");
      near(s.ltc, 11492, 1, "장기요양 13.90%");
      near(s.employment, 23000, 0, "고용보험 1.0%");
      between(s.netMonthly, 2230000, 2240000, "실수령액");
    });

    check("실수령액: 연봉 0원(빈 값)이면 최소 보험료를 차감하지 않고 0원", function () {
      var s = FC.salaryNet({ annualSalary: 0, nontaxableMonthly: 200000, dependents: 0 });
      near(s.insuranceTotal, 0, 0, "4대보험 합계");
      near(s.totalDeduction, 0, 0, "공제 합계");
      near(s.netMonthly, 0, 0, "월 실수령액");
      near(s.netAnnual, 0, 0, "연 실수령액");
    });

    check("실수령액(2027): 국민연금 상한 659만 → 329,500원", function () {
      var s = FC.salaryNet({ annualSalary: 120000000, nontaxableMonthly: 200000, dependents: 0, year: 2027 });
      ok(s.pensionBase === 6590000, "기준소득월액 상한");
      near(s.pension, 329500, 0, "국민연금 상한액");
      near(s.employment, 98000, 0, "고용보험 1.0%");
    });

    check("자녀세액공제 금액: 1명 25만·2명 55만·3명 95만·4명 135만", function () {
      ok(FC.childTaxCredit(0) === 0, "0명");
      ok(FC.childTaxCredit(1) === 250000, "1명 " + FC.childTaxCredit(1));
      ok(FC.childTaxCredit(2) === 550000, "2명 " + FC.childTaxCredit(2));
      ok(FC.childTaxCredit(3) === 950000, "3명 " + FC.childTaxCredit(3));
      ok(FC.childTaxCredit(4) === 1350000, "4명 " + FC.childTaxCredit(4));
    });

    check("실수령액: 자녀 수를 넣으면 자녀세액공제 만큼 소득세 감소(표준세액공제 13만은 미적용)", function () {
      var a = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, children: 0 });
      var b = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, children: 1 });
      ok(a.annual.standardCredit === 130000, "자녀 없음 표준세액공제");
      ok(b.annual.standardCredit === 0, "자녀 있음 표준세액공제 0");
      ok(b.annual.childCredit === 250000, "자녀세액공제 25만");
      ok(b.netMonthly > a.netMonthly, "자녀 1명 실수령 증가");
      near(a.annual.incomeTax - b.annual.incomeTax, 120000, 0, "연간 소득세 감소 = 자녀세액공제 25만 − 표준세액공제 13만");
    });

    check("실수령액: 퇴직금 포함 연봉은 월 급여 = 연봉÷13, 1개월분은 퇴직금 적립", function () {
      var sep = FC.salaryNet({ annualSalary: 52000000, nontaxableMonthly: 200000, dependents: 0, severance: "separate" });
      var inc = FC.salaryNet({ annualSalary: 52000000, nontaxableMonthly: 200000, dependents: 0, severance: "included" });
      near(sep.monthlyGross, 52000000 / 12, 0.01, "별도 월 급여");
      near(inc.monthlyGross, 4000000, 0.01, "포함 월 급여");
      ok(inc.monthsDivisor === 13 && inc.severanceMode === "included", "모드");
      near(inc.severanceReserve, 4000000, 0.01, "퇴직금 적립");
      near(sep.severanceReserve, 0, 0, "별도 적립 0");
      ok(inc.netMonthly < sep.netMonthly, "포함이면 월 실수령 감소");
      near(inc.annual.totalSalary, 4000000 * 12 - 200000 * 12, 1, "과세 총급여는 12개월분");
    });

    check("실수령액: 원천징수 80·100·120% — 월 실수령만 달라지고 연 실수령(연말정산 후)은 같다", function () {
      var b = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, withholdingRate: 100 });
      var hi = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, withholdingRate: 120 });
      var lo = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, withholdingRate: 80 });
      ok(hi.withholdingPct === 120 && lo.withholdingPct === 80, "비율");
      near(hi.incomeTax, Math.floor(b.incomeTaxBase * 1.2 / 10) * 10, 0, "120% 원천징수");
      near(lo.incomeTax, Math.floor(b.incomeTaxBase * 0.8 / 10) * 10, 0, "80% 원천징수");
      ok(hi.netMonthly < b.netMonthly && lo.netMonthly > b.netMonthly, "월 실수령 방향");
      near(hi.netAnnual, b.netAnnual, 0, "연 실수령 동일");
      near(lo.netAnnual, b.netAnnual, 0, "연 실수령 동일");
      ok(hi.settlementEstimate > 0, "120%는 환급 예상 " + hi.settlementEstimate);
      ok(lo.settlementEstimate < 0, "80%는 추가 납부 예상 " + lo.settlementEstimate);
    });

    check("월 실수령액 → 필요 연봉 역산: 목표 이상을 주는 최소 연봉(1만 원 단위)", function () {
      var r = FC.salaryGrossFromNet({ targetNetMonthly: 3500000, nontaxableMonthly: 200000, dependents: 0 });
      ok(r.annualSalary % 10000 === 0, "1만 원 단위");
      ok(r.netMonthly >= 3500000, "목표 이상 " + r.netMonthly);
      var prev = FC.salaryNet({ annualSalary: r.annualSalary - 10000, nontaxableMonthly: 200000, dependents: 0 });
      ok(prev.netMonthly < 3500000, "1만 원 낮으면 미달 " + prev.netMonthly);
      near(r.result.netMonthly, r.netMonthly, 0.001, "결과 일치");
      var zero = FC.salaryGrossFromNet({ targetNetMonthly: 0 });
      ok(zero.annualSalary === 0 && zero.netMonthly === 0, "0원 목표");
    });

    check("저축 목표: 월 필요 적립액·도달 개월(복리 0%·양수)", function () {
      ok(FC.requiredMonthlySaving(12000000, 12, 0) === 1000000, "무이자 12개월");
      var m = FC.requiredMonthlySaving(30000000, 60, 3.5);
      var r = 0.035 / 12, fv = m * (Math.pow(1 + r, 60) - 1) / r;
      ok(fv >= 30000000 && fv - 30000000 < m * 1.02, "목표 이상·최소 " + m + "/" + fv);
      ok(FC.monthsToTarget(12000000, 1000000, 0) === 12, "무이자 12개월");
      ok(FC.monthsToTarget(30000000, 458253, 3.5) <= 60, "목표 월 적립액이면 60개월 이내");
      ok(FC.monthsToTarget(30000000, 0, 3.5) === 0, "저축 0이면 도달 불가");
    });

    check("내 상황 한 장 리포트: 월 실수령 − (생활비+주거+자동차) = 월 저축 여력", function () {
      var rep = FC.householdReport({
        annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0,
        housingType: "loan", housingLoanPrincipal: 200000000, housingLoanRate: 4.2, housingLoanMonths: 360,
        carPrice: 30000000, carDown: 5000000, carRate: 5.5, carMonths: 48, carRunningMonthly: 250000,
        livingCost: 1200000, targetAmount: 30000000, targetMonths: 60, annualReturn: 3.5
      });
      var sal = FC.salaryNet({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0 });
      near(rep.monthlyNet, sal.netMonthly, 0.001, "월 실수령");
      near(rep.housing.monthly, 978034, 1, "주택대출 월 납입");
      near(rep.car.monthly, 581412, 1, "자동차 할부 월 납입");
      near(rep.fixedExpense, 1200000 + 978034 + 581412 + 250000, 2, "월 고정지출");
      near(rep.monthlySurplus, rep.monthlyNet - rep.fixedExpense, 0.001, "월 저축 여력");
      near(rep.annualSurplus, rep.monthlySurplus * 12, 0.001, "연 저축 여력");
      near(rep.goal.requiredMonthly, FC.requiredMonthlySaving(30000000, 60, 3.5), 0, "목표 월 필요액");
      ok(rep.goal.reachMonths > 0 && rep.goal.reachMonths <= 60, "도달 개월 " + rep.goal.reachMonths);
      ok(rep.goal.onTrack === (rep.monthlySurplus >= rep.goal.requiredMonthly), "달성 가능 여부");
      var none = FC.householdReport({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, livingCost: 1000000 });
      near(none.fixedExpense, 1000000, 0, "주거·차량 없음");
      ok(none.goal.targetAmount === 0, "목표 없음");
      var deficit = FC.householdReport({ annualSalary: 30000000, nontaxableMonthly: 200000, dependents: 0, livingCost: 5000000 });
      ok(deficit.monthlySurplus < 0 && deficit.goal.reachMonths === 0, "적자면 도달 불가");
      var jeonse = FC.householdReport({ annualSalary: 50000000, nontaxableMonthly: 200000, dependents: 0, housingType: "jeonse", jeonseLoanPrincipal: 300000000, jeonseLoanRate: 3.5, livingCost: 1000000 });
      ok(jeonse.housing.type === "jeonse" && jeonse.housing.label === "전세대출 이자", "전세 유형");
      near(jeonse.housing.monthly, 875000, 1, "전세대출 월 이자 30만·?");
      near(jeonse.fixedExpense, 1000000 + 875000, 0, "전세 주거비 반영");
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

    check("취득세: 승합·화물 5%, 전기차 2027년 90만 원·수소 140만 원 감면, 하이브리드 감면 없음", function () {
      near(FC.carCost({ carType: "van", price: 20000000 }).acquisitionTax, 1000000, 0, "승합·화물 5%");
      near(FC.carCost({ carType: "ev", price: 40000000 }).acquisitionTax, 1900000, 0, "전기차 2,800,000 − 900,000(2027)");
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

    /* ---------- 연말정산 카드 25% 황금비율 (2026년 귀속) ---------- */
    check("카드황금비율: 총급여 5,000만 원 → 25% 문턱 1,250만 원, 문턱까지 남은 금액", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, credit: 5000000, debit: 3000000, special: 0 });
      near(r.threshold, 12500000, 0, "최저사용금액");
      near(r.totalUse, 8000000, 0, "사용액 합계");
      near(r.remainingThreshold, 4500000, 0, "문턱까지 남은 금액");
      near(r.progress, 0.64, 1e-9, "달성률 64%");
      ok(r.crossed === false, "문턱 미달");
      near(r.totalDeduction, 0, 0, "공제 0원");
      near(r.gain, 0, 0, "이동 이득 없음");
      near(r.recShares.credit, 1, 1e-9, "문턱 이내 추천은 신용 100%");
      near(r.recShares.debit, 0, 1e-9, "문턱 이내 추천 체크 0%");
    });

    check("카드황금비율: 문턱에 정확히 도달(>=)하면 미달이 아니라 도달로 판정", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, credit: 12500000, debit: 0, special: 0 });
      near(r.threshold, 12500000, 0, "문턱 1,250만");
      near(r.totalUse, 12500000, 0, "사용액 = 문턱");
      near(r.remainingThreshold, 0, 0, "남은 문턱 0");
      near(r.progress, 1, 1e-9, "달성률 100%");
      ok(r.crossed === true, "문턱 도달은 통과로 판정");
      near(r.totalDeduction, 0, 0, "공제 0원");
      near(r.gain, 0, 0, "이동 이득 0원");
      near(r.creditOver, 0, 0, "초과 신용 0원");
    });

    check("카드황금비율: 문턱 1원 초과 — 이동 이득이 1원 미만이면 반올림 0원", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, credit: 12500001, debit: 0, special: 0 });
      ok(r.crossed === true, "문턱 통과");
      near(r.creditOver, 1, 0, "초과 신용 1원");
      ok(Math.round(r.gain) === 0, "반올림 공제 증가 0원 (" + r.gain + ")");
    });

    check("카드황금비율: 문턱 초과 신용카드분을 체크·현금으로 옮긴 추천 비율과 공제 증가", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, credit: 18000000, debit: 6000000, special: 3000000 });
      near(r.threshold, 12500000, 0, "문턱 1,250만");
      near(r.totalUse, 27000000, 0, "사용액 2,700만");
      near(r.remainingThreshold, 0, 0, "남은 문턱 0");
      ok(r.crossed === true, "문턱 초과");
      near(r.totalDeduction, 3825000, 1, "현재 예상 공제 382만 5,000원");
      near(r.creditOver, 5500000, 0, "문턱 초과 신용 550만");
      near(r.optimizedDeduction, 4200000, 1, "추천 배분 공제 420만");
      near(r.gain, 375000, 1, "공제 증가 37만 5,000원");
      near(r.recAmounts.credit, 12500000, 0, "추천 신용 = 문턱");
      near(r.recAmounts.debit, 11500000, 0, "추천 체크·현금 = 600만 + 550만");
      near(r.recAmounts.special, 3000000, 0, "전통시장·대중교통 유지");
      near(r.recShares.credit, 12500000 / 27000000, 1e-9, "추천 신용 비중");
      near(r.recShares.debit, 11500000 / 27000000, 1e-9, "추천 체크 비중");
      near(r.recShares.special, 3000000 / 27000000, 1e-9, "추천 전통·교통 비중");
      near(r.currentShares.credit, 18000000 / 27000000, 1e-9, "현재 신용 비중");
      near(r.toBaseByDebit, 0, 0, "기본 한도 이미 초과");
    });

    check("카드황금비율: 신용카드를 문턱 이내로 쓴 경우 이동 이득 0원", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, credit: 10000000, debit: 10000000, special: 2000000 });
      near(r.threshold, 12500000, 0, "문턱");
      near(r.creditOver, 0, 0, "초과 신용 0");
      near(r.totalDeduction, 3050000, 1, "현재 공제");
      near(r.optimizedDeduction, r.totalDeduction, 1e-9, "추천해도 같음");
      near(r.gain, 0, 0, "이득 0");
      near(r.recAmounts.credit, 10000000, 0, "신용 그대로");
      near(r.recAmounts.debit, 10000000, 0, "체크 그대로");
    });

    check("카드황금비율: 자녀 2명·7천만 원 초과 한도와 기본 한도까지 남은 금액 안내", function () {
      var r = FC.cardRatio({ totalSalary: 80000000, children: 2, credit: 25000000, debit: 5000000, special: 0 });
      near(r.threshold, 20000000, 0, "문턱 2,000만");
      near(r.baseLimit, 3000000, 0, "7천만 초과 자녀 2명 기본 한도 300만");
      near(r.totalDeduction, 2250000, 1, "현재 공제");
      near(r.remainingBase, 750000, 0, "남은 기본 한도");
      near(r.toBaseByDebit, 2500000, 0, "체크·현금으로 더 쓸 금액");
      near(r.toBaseBySpecial, 1875000, 0, "전통시장·대중교통으로 더 쓸 금액");
      near(r.optimizedDeduction, 3000000, 1, "추천 배분 공제 300만");
      near(r.gain, 750000, 1, "공제 증가 75만");
    });

    check("카드황금비율: 이미 한도를 채우면 초과 신용을 옮겨도 공제 증가 0원", function () {
      var r = FC.cardRatio({ totalSalary: 50000000, children: 2, credit: 30000000, debit: 20000000, special: 5000000 });
      near(r.totalDeduction, 6000000, 1, "기본 400만 + 추가 200만");
      near(r.optimizedDeduction, 6000000, 1, "추천도 600만");
      near(r.gain, 0, 0, "이득 0");
      near(r.remainingBase, 0, 0, "남은 기본 한도 0");
      near(r.remainingExtra, 1000000, 0, "남은 추가 한도 100만(추가 공제는 전통·교통 공제액 200만에서 먼저 막힘)");
      ok(r.creditOver === 17500000, "문턱 초과 신용 1,750만");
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

    check("대출 기간 초대형 입력: 600개월로 클램프(탭 크래시 방지)", function () {
      var s = FC.loanSchedule({ principal: 10000000, annualRate: 5, months: 1234567, method: "equal" });
      ok(s.months === 600, "월수 600 클램프 (" + s.months + ")");
      ok(s.rows.length === 600, "상환표 600행 (" + s.rows.length + ")");
      var e = FC.loanEarlyRepayment({ principal: 10000000, annualRate: 5, months: 999999999999, paidMonths: 12, repayAmount: 1000000, feeRate: 1.2 });
      ok(e.remainingMonths === 588, "중도상환 남은 기간 588개월(600−12) 클램프 (" + e.remainingMonths + ")");
      var r = FC.refinance({ principal: 100000000, oldRate: 5, newRate: 3.9, months: 999999999999, method: "equal", feeRate: 1.2 });
      ok(r.months === 600, "대환 월수 600 클램프 (" + r.months + ")");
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

    /* ---------- 스트레스 DSR ---------- */
    check("DSR: 수도권 변동형 6천·4.98%·30년 → 2억 7,308만", function () {
      var r = FC.dsr({ annualIncome: 60000000, rate: 4.98, years: 30, loanType: "mortgageVariable", region: "capital", limitPct: 40 });
      near(r.stressAdd, 3.0, 0.0001, "가산");
      near(r.stressRate, 7.98, 0.0001, "심사금리");
      ok(r.maxLoan === 273080000, "한도 " + r.maxLoan);
      near(r.maxLoanNoStress, 373410000, 10, "미적용 한도");
      ok(r.dsrExistingPct === 0, "기존 DSR 0");
    });

    check("DSR: 지방 변동형 0.75%p → 3억 4,346만", function () {
      var r = FC.dsr({ annualIncome: 60000000, rate: 4.98, years: 30, loanType: "mortgageVariable", region: "local", limitPct: 40 });
      near(r.stressAdd, 0.75, 0.0001, "가산");
      ok(r.maxLoan === 343460000, "한도 " + r.maxLoan);
      ok(r.stage2 === true, "2단계");
    });

    check("DSR: 기존 대출 1,200만·제2금융 50% → 2억 481만", function () {
      var r = FC.dsr({ annualIncome: 60000000, rate: 4.98, years: 30, loanType: "mortgageVariable", region: "capital", limitPct: 50, existingAnnual: 12000000 });
      ok(r.maxLoan === 204810000, "한도 " + r.maxLoan);
      ok(r.annualCapacity === 18000000, "연 상환 여력");
    });

    check("DSR: 혼합형 비중 30~50% → 가산 60%·지방 40%", function () {
      var c = FC.dsr({ annualIncome: 60000000, rate: 4.5, years: 30, loanType: "mortgageMixed50", region: "capital" });
      near(c.stressAdd, 1.8, 0.0001, "수도권 혼합 60%");
      var l = FC.dsr({ annualIncome: 60000000, rate: 4.5, years: 30, loanType: "mortgageMixed50", region: "local" });
      near(l.stressAdd, 0.3, 0.0001, "지방 혼합 2단계 40%");
      var o = FC.dsr({ annualIncome: 60000000, rate: 4.5, years: 30, loanType: "mortgageMixedOver", region: "capital" });
      near(o.stressAdd, 0, 0.0001, "70% 이상 미적용");
    });

    check("DSR: 신용대출·기타 1.5%p, 기존 대출이 한도 초과면 0원", function () {
      var c = FC.dsr({ annualIncome: 60000000, rate: 4.98, years: 5, loanType: "credit", existingAnnual: 12000000 });
      near(c.stressAdd, 1.5, 0.0001, "신용 가산");
      ok(c.maxLoan === 51130000, "신용 한도 " + c.maxLoan);
      var z = FC.dsr({ annualIncome: 30000000, rate: 4.5, years: 30, existingAnnual: 20000000 });
      ok(z.annualCapacity === 0 && z.maxLoan === 0, "여력 없음");
    });

    check("DSR: 원금균등은 첫 1년 기준으로 한도를 구한다", function () {
      var e = FC.dsr({ annualIncome: 60000000, rate: 4.5, years: 30, loanType: "mortgageVariable", region: "capital", method: "equal" });
      var p = FC.dsr({ annualIncome: 60000000, rate: 4.5, years: 30, loanType: "mortgageVariable", region: "capital", method: "equalPrincipal" });
      ok(p.maxLoan !== e.maxLoan, "방식별 한도 차이");
      ok(p.monthlyStress > 0 && e.monthlyStress > 0, "월 상환액");
      ok(p.totalDsrPct <= 40.05 && p.totalDsrPct > 39.9, "DSR 40% 근사 " + p.totalDsrPct);
    });

    /* ---------- 부동산 취득세·중개보수 ---------- */
    check("취득세: 5억 생애최초 84㎡ → 취득세 300만·지교세 50만·농특세 0", function () {
      var r = FC.realestate({ mode: "sale", property: "house", price: 500000000, households: 1, areaOver85: false, firstHome: true, vatType: "general" });
      near(r.ratePct, 1, 0.001, "세율");
      ok(r.acquisitionTax === 3000000, "취득세 " + r.acquisitionTax);
      ok(r.localEducationTax === 500000, "지교세 " + r.localEducationTax);
      ok(r.ruralTax === 0, "농특세");
      ok(r.brokerage === 2000000 && r.vatAmount === 200000 && r.brokerageTotal === 2200000, "복비");
      ok(r.totalCost === 5700000, "총액 " + r.totalCost);
    });

    check("취득세: 5억 생애최초 100㎡ → 농특세 140만(0.2% + 감면액 20%)", function () {
      var r = FC.realestate({ mode: "sale", property: "house", price: 500000000, households: 1, areaOver85: true, firstHome: true });
      ok(r.ruralTax === 1400000, "농특세 " + r.ruralTax);
      ok(r.acquisitionTotal === 4900000, "합계 " + r.acquisitionTotal);
    });

    check("취득세: 1.5억 생애최초 → 취득세·지교세 전액 면제", function () {
      var r = FC.realestate({ mode: "sale", property: "house", price: 150000000, households: 1, firstHome: true });
      ok(r.deduction === 1500000 && r.acquisitionTax === 0 && r.localEducationTax === 0, "전액 면제");
    });

    check("취득세: 8억 2주택 조정대상지역 → 8%·지교세 0.4%·농특세 0.6%(85㎡ 초과)", function () {
      var r = FC.realestate({ mode: "sale", property: "house", price: 800000000, households: 2, regulated: true, areaOver85: true });
      near(r.ratePct, 8, 0.001, "세율");
      ok(r.acquisitionTax === 64000000, "취득세");
      ok(r.localEducationTax === 3200000, "지교세");
      ok(r.ruralTax === 4800000, "농특세");
      ok(r.acquisitionTotal === 72000000, "합계");
      ok(r.brokerage === 3200000 && r.brokerageTotal === 3520000, "복비");
    });

    check("취득세: 6~9억 표준세율 누진(8억 2.33%)·3주택 비조정 8%·4주택 12%", function () {
      var a = FC.realestate({ mode: "sale", property: "house", price: 800000000, households: 1 });
      near(a.ratePct, 2.33, 0.0001, "8억 세율");
      var b = FC.realestate({ mode: "sale", property: "house", price: 800000000, households: 3, regulated: false });
      near(b.ratePct, 8, 0.001, "3주택 비조정");
      var c = FC.realestate({ mode: "sale", property: "house", price: 800000000, households: 4, regulated: false });
      near(c.ratePct, 12, 0.001, "4주택");
    });

    check("취득세: 오피스텔 3억 → 4.6%(1,380만)·복비 0.5%", function () {
      var r = FC.realestate({ mode: "sale", property: "officetel", price: 300000000, areaOver85: false });
      ok(r.acquisitionTax === 12000000 && r.localEducationTax === 1200000 && r.ruralTax === 600000, "세금");
      ok(r.acquisitionTotal === 13800000, "합계");
      ok(r.brokerage === 1500000, "복비 " + r.brokerage);
    });

    check("중개보수: 매매 8억 0.4%, 4,500만 0.6% 한도 25만", function () {
      var a = FC.realestate({ mode: "sale", property: "house", price: 800000000, households: 1 });
      ok(a.brokerage === 3200000, "8억 복비");
      var b = FC.realestate({ mode: "sale", property: "house", price: 45000000, households: 1 });
      ok(b.brokerage === 250000 && b.brokerageCapApplied === true, "한도 " + b.brokerage);
    });

    check("중개보수: 전세 3억 0.3%→90만, 월세 1천/50→환산 6천 0.4%→24만", function () {
      var j = FC.realestate({ mode: "jeonse", property: "house", deposit: 300000000 });
      ok(j.convertedDeposit === 300000000 && j.brokerage === 900000, "전세");
      var m = FC.realestate({ mode: "monthly", property: "house", deposit: 10000000, monthlyRent: 500000 });
      ok(m.convertedDeposit === 60000000 && m.brokerage === 240000, "월세1 " + m.brokerage);
    });

    check("중개보수: 월세 500/30→×70 재산정 2,600만·0.5%→13만, 2천/60→8천·한도 30만", function () {
      var a = FC.realestate({ mode: "monthly", property: "house", deposit: 5000000, monthlyRent: 300000 });
      ok(a.usedSeventyRule === true && a.convertedDeposit === 26000000, "70배");
      ok(a.brokerage === 130000, "복비 " + a.brokerage);
      var b = FC.realestate({ mode: "monthly", property: "house", deposit: 20000000, monthlyRent: 600000 });
      ok(b.convertedDeposit === 80000000 && b.brokerage === 300000 && b.brokerageCapApplied === true, "한도");
    });

    check("중개보수 부가세: 일반 10% / 간이 4% / 없음", function () {
      var g = FC.realestate({ mode: "jeonse", property: "house", deposit: 300000000, vatType: "general" });
      var s = FC.realestate({ mode: "jeonse", property: "house", deposit: 300000000, vatType: "simple" });
      var n = FC.realestate({ mode: "jeonse", property: "house", deposit: 300000000, vatType: "none" });
      ok(g.brokerageTotal === 990000, "일반 " + g.brokerageTotal);
      ok(s.vatAmount === 36000 && s.brokerageTotal === 936000, "간이 " + s.brokerageTotal);
      ok(n.brokerageTotal === 900000, "없음");
    });

    /* ---------- 프리랜서 원천징수(2026년 3.3% / 2027년 이후 2.2%) ---------- */
    check("프리랜서: 2026년 지급분 3천만 원·프로그래머 → 455,180원 환급 (3.3%)", function () {
      var r = FC.freelanceTax({ income: 30000000, industry: "programmer", payYear: 2026 });
      ok(r.expense === 19230000, "필요경비 " + r.expense);
      ok(r.incomeAmount === 10770000, "소득금액");
      ok(r.taxableBase === 9270000, "과세표준");
      ok(r.calculatedTax === 556200 && r.nationalTax === 486200, "국세");
      ok(r.localTax === 48620 && r.totalTax === 534820, "총세액");
      ok(r.withholdingRatePct === 3.3 && r.withholdingIncomeRatePct === 3 && r.withholdingLocalRatePct === 0.3, "세율 " + r.withholdingRatePct);
      ok(r.prepaidIncome === 900000 && r.prepaidLocal === 90000, "기납부 구성");
      ok(r.prepaidTotal === 990000 && r.refund === 455180 && r.additional === 0, "환급");
    });

    check("프리랜서: 2027년 지급분은 2.2% → 3천만 원 660,000원 기납부·125,180원 환급", function () {
      var r = FC.freelanceTax({ income: 30000000, industry: "programmer", payYear: 2027 });
      ok(r.totalTax === 534820, "결정세액은 그대로 " + r.totalTax);
      ok(r.withholdingRatePct === 2.2 && r.withholdingIncomeRatePct === 2 && r.withholdingLocalRatePct === 0.2, "세율 " + r.withholdingRatePct);
      ok(r.prepaidIncome === 600000 && r.prepaidLocal === 60000 && r.prepaidTotal === 660000, "기납부 " + r.prepaidTotal);
      ok(r.refund === 125180 && r.additional === 0, "환급 " + r.refund);
      ok(r.withholdingBasis.indexOf("2027") !== -1 && r.withholdingBasis.indexOf("2%") !== -1, "근거 문구");
    });

    check("프리랜서: 2027년에도 의료보건·보험모집 등은 3.3% 유지", function () {
      var r = FC.freelanceTax({ income: 30000000, industry: "programmer", payYear: 2027, specialWithholding: true });
      ok(r.withholdingRatePct === 3.3 && r.prepaidTotal === 990000 && r.refund === 455180, "3.3% 유지 " + r.refund);
      ok(r.withholdingBasis.indexOf("유지") !== -1, "유지 근거 " + r.withholdingBasis);
      var old = FC.freelanceTax({ income: 30000000, industry: "programmer", payYear: 2026, specialWithholding: true });
      ok(old.withholdingRatePct === 3.3 && old.prepaidTotal === 990000, "2026년은 항상 3.3%");
      ok(old.specialWithholding === false, "2026년 special 플래그는 의미 없음");
    });

    check("프리랜서: 2027년 지급분 5천만·6천만 → 추가 납부 확대, 2026년 기납부는 3.3%", function () {
      var a = FC.freelanceTax({ income: 50000000, industry: "programmer", payYear: 2026 });
      ok(a.expense === 30610000, "5천 경비 " + a.expense);
      ok(a.prepaidTotal === 1650000 && a.refund === 161150, "5천 환급 " + a.refund);
      var a27 = FC.freelanceTax({ income: 50000000, industry: "programmer", payYear: 2027 });
      ok(a27.prepaidTotal === 1100000 && a27.additional === 388850 && a27.refund === 0, "5천 2027 추가 " + a27.additional);
      var b = FC.freelanceTax({ income: 60000000, industry: "programmer", payYear: 2026 });
      ok(b.expense === 35580000 && b.totalTax === 2318800, "6천 세액");
      ok(b.additional === 338800 && b.refund === 0, "6천 추가 " + b.additional);
      var b27 = FC.freelanceTax({ income: 60000000, industry: "programmer", payYear: 2027 });
      ok(b27.prepaidTotal === 1320000 && b27.additional === 998800, "6천 2027 추가 " + b27.additional);
    });

    check("프리랜서: 부양가족 2명 추가 → 2026년 653,180원·2027년 323,180원 환급, 직접 입력·표준세액공제 해제", function () {
      var a = FC.freelanceTax({ income: 30000000, industry: "programmer", dependents: 2, payYear: 2026 });
      ok(a.refund === 653180, "환급 " + a.refund);
      var a27 = FC.freelanceTax({ income: 30000000, industry: "programmer", dependents: 2, payYear: 2027 });
      ok(a27.totalTax === 336820 && a27.refund === 323180, "2027 환급 " + a27.refund);
      var c = FC.freelanceTax({ income: 30000000, industry: "custom", customBasic: 60, customExcess: 50, stdCredit: false, payYear: 2026 });
      ok(c.expense === 18000000, "직접 경비 " + c.expense);
      ok(c.standardCredit === 0, "표준세액공제 해제");
    });

    check("프리랜서: 4천만 원은 기본율 100%, 5천만 원은 4천만까지 기본율+초과분 초과율", function () {
      var a = FC.freelanceTax({ income: 40000000, industry: "programmer", payYear: 2026 });
      ok(a.expense === 25640000, "4천 경비 " + a.expense);
      var b = FC.freelanceTax({ income: 50000000, industry: "programmer", payYear: 2026 });
      near(b.expense, 40000000 * 0.641 + 10000000 * 0.497, 1, "혼합 경비");
    });

    /* ---------- 해외직구 관세·부가세 (2026-12-28 기준) ---------- */
    check("직구: 면세 — 물품가격 $150 이하(운송비 제외), $150.01은 과세", function () {
      var a = FC.dutyCalc({ price: 150, currency: "USD", shipping: 30, insurance: 5, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(a.ok && a.exempt === true && a.freeLimitUsd === 150, "150달러 면세");
      ok(a.duty === 0 && a.vat === 0 && a.total === 0 && a.collected === 0, "세액 0");
      var b = FC.dutyCalc({ price: 150.01, currency: "USD", shipping: 30, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(b.exempt === false && b.taxableValueKrw === Math.round((150.01 + 30) * 1350), "150.01달러 과세 " + b.taxableValueKrw);
    });

    check("직구: 미국산 특송 200달러 면세 — 일반 특송·미국산 우편물은 150달러", function () {
      var us = FC.dutyCalc({ price: 200, currency: "USD", shipping: 20, method: "express", origin: "us", category: "apparel", exchangeRate: 1350 });
      ok(us.exempt === true && us.freeLimitUsd === 200, "미국산 특송 200 면세");
      ok(us.warnings.length === 1 && us.warnings[0].indexOf("우편물") !== -1, "미국산 150~200달러 안내 문구");
      var us180 = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "express", origin: "us", category: "apparel", exchangeRate: 1350 });
      ok(us180.exempt === true && us180.warnings.length === 1, "150~200달러 미국산 특송 경고");
      var gen = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(gen.exempt === false && gen.freeLimitUsd === 150, "일반 특송은 150 기준");
      var usPostal = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "postal", origin: "us", category: "apparel", exchangeRate: 1350 });
      ok(usPostal.exempt === false && usPostal.freeLimitUsd === 150, "미국산 우편물은 150 기준");
    });

    check("직구: 우편 간이세율 18%·15%·관세 0%는 부가세 10%만 (CIF 과세가격)", function () {
      var a = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, insurance: 0, method: "postal", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(a.taxableValueKrw === 270000, "과세가격 " + a.taxableValueKrw);
      ok(a.dutyRate === 0.18 && a.duty === 48600 && a.vat === 0 && a.total === 48600, "의류 18% " + a.duty);
      var b = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "postal", origin: "general", category: "beauty", exchangeRate: 1350 });
      ok(b.dutyRate === 0.15 && b.duty === 40500 && b.vat === 0, "화장품 15% " + b.duty);
      var z = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "postal", origin: "general", category: "zero", exchangeRate: 1350 });
      ok(z.dutyRate === 0.10 && z.duty === 0 && z.vat === 27000 && z.total === 27000, "도서 부가세 10%만 " + z.vat);
    });

    check("직구: 특송 기본관세율 + 부가세 10% (관세 포함 과세표준)", function () {
      var r = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, insurance: 0, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(r.taxableValueKrw === 270000 && r.dutyRate === 0.13, "과세가격·세율");
      ok(r.duty === 35100, "관세 " + r.duty);
      ok(r.vat === 30510, "부가세 " + r.vat);
      ok(r.total === 65610 && r.collected === 65610, "합계 " + r.total);
      var g = FC.dutyCalc({ price: 200, currency: "USD", shipping: 10, method: "express", origin: "general", category: "zero", exchangeRate: 1350 });
      ok(g.duty === 0 && g.vat === 28350 && g.total === 28350, "기본관세 0% + 부가세 " + g.vat);
    });

    check("직구: 세액 1만원 미만은 징수 제외(경고), 1만원 이상은 전액", function () {
      var r = FC.dutyCalc({ price: 151, currency: "USD", shipping: 0, method: "postal", origin: "general", category: "zero", exchangeRate: 500 });
      ok(r.taxableValueKrw === 75500 && r.duty === 0 && r.vat === 7550, "세액 구성 " + r.vat);
      ok(r.total === 7550 && r.total > 0 && r.total < 10000 && r.collected === 0, "1만원 미만 징수 제외 " + r.total);
      ok(r.warnings.length === 1 && r.warnings[0].indexOf("1만원 미만") !== -1, "경고 문구");
      var over = FC.dutyCalc({ price: 180, currency: "USD", shipping: 20, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(over.total === 65610 && over.collected === 65610, "1만원 이상 전액 징수");
    });

    check("직구: 원화 입력·과세환율 환산, 일반수입신고 구간, 잘못된 입력", function () {
      var krw = FC.dutyCalc({ price: 250000, currency: "KRW", shipping: 30000, insurance: 0, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      near(krw.goodsUsd, 250000 / 1350, 0.0001, "물품가격 USD");
      ok(krw.taxableValueKrw === 280000 && krw.duty === 36400 && krw.vat === 31640 && krw.total === 68040, "원화 계산 " + krw.total);
      var post = FC.dutyCalc({ price: 1500, currency: "USD", shipping: 0, method: "postal", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(post.generalDeclaration === true && post.total === 263250 + 228825, "우편 1,000달러 초과 일반신고 " + post.total);
      var ex = FC.dutyCalc({ price: 2500, currency: "USD", shipping: 0, method: "express", origin: "general", category: "apparel", exchangeRate: 1350 });
      ok(ex.generalDeclaration === true && ex.warnings.length === 1, "특송 2,000달러 초과 일반신고");
      var bad = FC.dutyCalc({ price: 180, currency: "USD", shipping: 0, method: "express", origin: "general", category: "apparel", exchangeRate: 0 });
      ok(bad.ok === false && bad.error === "invalid_exchange_rate", "환율 0 오류");
      var noCat = FC.dutyCalc({ price: 180, currency: "USD", shipping: 0, method: "express", origin: "general", category: "nope", exchangeRate: 1350 });
      ok(noCat.ok === false && noCat.error === "unknown_category", "품목군 오류");
      ok(FC.DUTY_RULES.freeLimitUsd === 150 && FC.DUTY_RULES.usExpressLimitUsd === 200 && FC.DUTY_CATEGORIES.length === 6, "규칙 상수");
    });

    /* ---------- 증여세 ---------- */
    check("증여세: 성인 자녀 3억 → 과표 2.5억·산출 4천만·납부 3,880만", function () {
      var r = FC.giftTax({ relation: "childAdult", giftAmount: 300000000 });
      ok(r.limit === 50000000 && r.totalDeduction === 50000000, "공제");
      ok(r.taxableBase === 250000000, "과표");
      near(r.bracketRatePct, 20, 0.001, "세율");
      ok(r.calculatedTax === 40000000, "산출");
      ok(r.selfReportCredit === 1200000 && r.finalTax === 38800000, "최종 " + r.finalTax);
      ok(r.remainingExemption === 0, "잔여 한도");
    });

    check("증여세: 손주 3억 세대생략 30% → 5,044만, 미성년 20억 초과 40%", function () {
      var r = FC.giftTax({ relation: "childAdult", giftAmount: 300000000, generationSkip: true });
      ok(r.surcharge === 12000000 && r.finalTax === 50440000, "30% " + r.finalTax);
      var m = FC.giftTax({ relation: "childMinor", giftAmount: 2500000000, generationSkip: true, skipMinorBig: true });
      near(m.surchargeRate, 0.40, 0.0001, "40% 할증");
    });

    check("증여세: 혼인·출산 공제 1억 → 성인 자녀 1억 증여 0원, 잔여 5천만", function () {
      var r = FC.giftTax({ relation: "childAdult", giftAmount: 100000000, marriageChild: true });
      ok(r.totalDeduction === 100000000 && r.taxableBase === 0 && r.finalTax === 0, "0원");
      ok(r.remainingExemption === 50000000, "잔여 " + r.remainingExemption);
      var p = FC.giftTax({ relation: "spouse", giftAmount: 100000000, marriageChild: true });
      ok(p.marriageChild === false && p.taxableBase === 0, "배우자에는 혼인 공제 미적용");
    });

    check("증여세: 사전증여 1억 + 5천 → 합산 과표 1억, 종전 납부 공제 후 485만", function () {
      var r = FC.giftTax({ relation: "childAdult", giftAmount: 50000000, priorGift: 100000000 });
      ok(r.combined === 150000000 && r.taxableBase === 100000000, "합산");
      ok(r.calculatedTax === 10000000 && r.priorPaid === 5000000, "산출·기납부");
      ok(r.taxAfterPrior === 5000000 && r.finalTax === 4850000, "최종 " + r.finalTax);
    });

    check("증여세: 배우자 7억 → 과표 1억·납부 970만, 타인 1억 → 900만+3% 공제", function () {
      var s = FC.giftTax({ relation: "spouse", giftAmount: 700000000 });
      ok(s.taxableBase === 100000000 && s.calculatedTax === 10000000 && s.finalTax === 9700000, "배우자");
      var o = FC.giftTax({ relation: "other", giftAmount: 100000000 });
      ok(o.totalDeduction === 0 && o.calculatedTax === 10000000 && o.finalTax === 9700000, "타인");
    });

    /* ---------- 주휴수당 · 2026·2027 최저임금 ---------- */
    check("주휴수당: 2026 최저임금 10,320원·주 5일 8시간 → 주휴 8시간 82,560원", function () {
      ok(FC.RATES.byYear[2026].minimumWage.hourly === 10320 && FC.RATES.byYear[2026].minimumWage.monthly === 2156880, "2026 최저임금 상수");
      ok(FC.RATES.byYear[2026].minimumWage.monthlyHours === 209, "209시간");
      var r = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 5, hoursPerDay: 8, perfectAttendance: true, year: 2026 });
      ok(r.eligible === true && r.holidayHours === 8, "주휴시간 " + r.holidayHours);
      ok(r.holidayPayWeekly === 82560, "주휴수당 " + r.holidayPayWeekly);
      ok(r.weeklyTotal === 495360, "주급 " + r.weeklyTotal);
      ok(r.monthlyEstimate === 2152460, "월급 예상 " + r.monthlyEstimate);
      ok(r.monthly209 === 2156880, "209시간 기준 " + r.monthly209);
      ok(r.meetsMinimum === true && r.hourlyShortfall === 0 && r.monthlyShortfall === 0, "최저임금 충족");
      near(r.holidayPayMonthly, 358740, 0, "월 주휴수당");
    });

    check("주휴수당: 15시간 미만은 자동 미발생, 개근 아님도 0원 (2026 기준)", function () {
      var a = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 3, hoursPerDay: 5, perfectAttendance: true, year: 2026 });
      ok(a.weeklyHours === 15 && a.eligible === true && a.holidayHours === 3 && a.holidayPayWeekly === 30960, "15시간 " + a.holidayPayWeekly);
      var b = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 2, hoursPerDay: 5, perfectAttendance: true, year: 2026 });
      ok(b.weeklyHours === 10 && b.eligible === false && b.reason === "under15" && b.holidayPayWeekly === 0, "10시간 미발생");
      ok(b.holidayPayMonthly === 0 && b.weeklyTotal === 103200, "근무분만 계산");
      var c = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 5, hoursPerDay: 8, perfectAttendance: false, year: 2026 });
      ok(c.eligible === false && c.reason === "notPerfect" && c.holidayPayWeekly === 0, "개근 아님");
    });

    check("주휴수당: 주 40시간 초과도 주휴시간 8시간 상한, 최저임금 미달 차액 (2026 기준)", function () {
      var a = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 6, hoursPerDay: 8, perfectAttendance: true, year: 2026 });
      ok(a.weeklyHours === 48 && a.holidayHours === 8 && a.holidayPayWeekly === 82560, "8시간 상한 " + a.holidayHours);
      var b = FC.weeklyHolidayPay({ hourlyWage: 9000, daysPerWeek: 5, hoursPerDay: 8, perfectAttendance: true, year: 2026 });
      ok(b.meetsMinimum === false && b.hourlyShortfall === 1320 && b.monthlyShortfall === 275880, "미달 차액 " + b.hourlyShortfall + "/" + b.monthlyShortfall);
    });

    check("주휴수당: 참고 공제(3.3%·4대보험)는 세전 금액보다 작다 (2026 기준)", function () {
      var f = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 5, hoursPerDay: 8, deduction: "freelance", year: 2026 });
      ok(f.netWeekly === 495360 - Math.round(495360 * 0.033) && f.netWeekly === 479013, "3.3% 주급 " + f.netWeekly);
      ok(f.netMonthly === 2152460 - Math.round(2152460 * 0.033), "3.3% 월급 " + f.netMonthly);
      var i = FC.weeklyHolidayPay({ hourlyWage: 10320, daysPerWeek: 5, hoursPerDay: 8, deduction: "insurance", year: 2026 });
      ok(i.insurance && i.insurance.insuranceTotal > 0 && i.netMonthly < i.monthlyEstimate, "4대보험 공제");
      near(i.netMonthly, 1920650, 10, "4대보험 공제 후 월급");
    });

    check("주휴수당: 2027 최저임금 10,700원·월 2,236,300원 (기본값) → 주휴 8시간 85,600원", function () {
      ok(FC.RATES.minimumWage.year === 2027 && FC.RATES.minimumWage.hourly === 10700 && FC.RATES.minimumWage.monthly === 2236300, "2027 최저임금 상수");
      var r = FC.weeklyHolidayPay({ hourlyWage: 10700, daysPerWeek: 5, hoursPerDay: 8, perfectAttendance: true });
      ok(r.minimumYear === 2027 && r.eligible === true && r.holidayHours === 8, "연도·주휴시간 " + r.minimumYear);
      ok(r.holidayPayWeekly === 85600 && r.weeklyTotal === 513600, "주휴·주급 " + r.holidayPayWeekly + "/" + r.weeklyTotal);
      ok(r.monthlyEstimate === 2231710 && r.monthly209 === 2236300, "월급 " + r.monthlyEstimate + "/" + r.monthly209);
      near(r.holidayPayMonthly, 371950, 0, "월 주휴수당");
      var b = FC.weeklyHolidayPay({ hourlyWage: 9000, daysPerWeek: 5, hoursPerDay: 8, perfectAttendance: true });
      ok(b.meetsMinimum === false && b.hourlyShortfall === 1700 && b.monthlyShortfall === 355300, "미달 차액 " + b.hourlyShortfall + "/" + b.monthlyShortfall);
      var i = FC.weeklyHolidayPay({ hourlyWage: 10700, daysPerWeek: 5, hoursPerDay: 8, deduction: "insurance" });
      near(i.netMonthly, 1979580, 10, "4대보험 공제 후 월급");
    });

    /* ---------- 월세 세액공제 (2026년 귀속) ---------- */
    check("월세 세액공제: 총급여 5,000만·월세 70만×12 → 8,400,000×17% = 1,428,000원", function () {
      var r = FC.rentDeduction({ totalSalary: 50000000, monthlyRent: 700000, months: 12 });
      ok(r.eligible === true && r.reason === "ok" && r.lowIncome === true, "대상·구간");
      ok(r.annualRent === 8400000 && r.cappedRent === 8400000, "연간 월세 " + r.annualRent);
      ok(r.ratePct === 17 && r.credit === 1428000, "공제액 " + r.credit);
      ok(r.localTax === 142800 && r.totalSaving === 1570800, "지방세 포함 " + r.totalSaving);
      ok(r.betterThanStandard === true && r.diffToStandard === 1298000, "표준세액공제 대비 " + r.diffToStandard);
    });

    check("월세 세액공제: 총급여 6,000만·월세 90만×12 → 1,000만 원 한도 · 15% = 1,500,000원", function () {
      var r = FC.rentDeduction({ totalSalary: 60000000, monthlyRent: 900000, months: 12 });
      ok(r.lowIncome === false && r.ratePct === 15, "15% 구간");
      ok(r.annualRent === 10800000 && r.cappedRent === 10000000 && r.capReached === true, "한도 " + r.cappedRent);
      ok(r.credit === 1500000 && r.localTax === 150000, "공제액 " + r.credit);
    });

    check("월세 세액공제: 경계값·총급여 초과·기본값", function () {
      ok(FC.rentDeduction({ totalSalary: 55000000, monthlyRent: 500000, months: 12 }).ratePct === 17, "5,500만 이하 17%");
      ok(FC.rentDeduction({ totalSalary: 55000001, monthlyRent: 500000, months: 12 }).ratePct === 15, "5,500만 초과 15%");
      var over = FC.rentDeduction({ totalSalary: 80000001, monthlyRent: 500000, months: 12 });
      ok(over.eligible === false && over.reason === "over_income" && over.credit === 0, "8천만 초과 제외");
      var def = FC.rentDeduction({ totalSalary: 40000000, monthlyRent: 600000 });
      ok(def.months === 12 && def.annualRent === 7200000 && def.credit === 1224000, "기본 12개월 " + def.credit);
      var none = FC.rentDeduction({ totalSalary: 0, monthlyRent: 500000, months: 12 });
      ok(none.eligible === false && none.reason === "no_income", "총급여 0");
    });

    /* ---------- 연장 · 야간 · 휴일근로 가산수당 (근로기준법 §56) ---------- */
    check("가산수당: 시급 12,000·5인 이상 — 연장 10h·야간 4h·휴일 8h+2h", function () {
      var r = FC.overtimePay({ wageMode: "hourly", hourlyWage: 12000, overtimeHours: 10, nightHours: 4, holidayHours8: 8, holidayHoursOver: 2, fiveOrMore: true });
      ok(r.rates.overtime === 1.5 && r.rates.night === 0.5 && r.rates.holiday8 === 1.5 && r.rates.holidayOver === 2, "가산율");
      ok(r.amounts.overtime === 180000, "연장 " + r.amounts.overtime);
      ok(r.amounts.night === 24000, "야간 가산 " + r.amounts.night);
      ok(r.amounts.holiday8 === 144000, "휴일 8h 이내 " + r.amounts.holiday8);
      ok(r.amounts.holidayOver === 48000, "휴일 8h 초과 " + r.amounts.holidayOver);
      ok(r.totalPay === 396000 && r.premiumPay === 156000 && r.basePay === 240000, "총액·가산 " + r.totalPay + "/" + r.premiumPay);
      ok(r.totalHours === 24, "총 시간 " + r.totalHours);
    });

    check("가산수당: 월급 2,508,000 ÷ 209 = 시급 12,000 · 5인 미만은 가산 없음", function () {
      var m = FC.overtimePay({ wageMode: "monthly", monthlyWage: 2508000, overtimeHours: 10, nightHours: 4, holidayHours8: 8, holidayHoursOver: 2 });
      ok(m.hourlyWage === 12000 && m.hourlyDisplay === 12000, "통상시급 " + m.hourlyWage);
      ok(m.totalPay === 396000, "월급 모드 총액 " + m.totalPay);
      var s = FC.overtimePay({ wageMode: "hourly", hourlyWage: 12000, overtimeHours: 10, nightHours: 4, holidayHours8: 8, holidayHoursOver: 2, fiveOrMore: false });
      ok(s.fiveOrMore === false && s.premiumPay === 0, "5인 미만 가산 0");
      ok(s.amounts.overtime === 120000 && s.amounts.night === 0 && s.amounts.holiday8 === 96000 && s.amounts.holidayOver === 24000, "5인 미만 항목 " + JSON.stringify(s.amounts));
      ok(s.totalPay === 240000, "5인 미만 총액 " + s.totalPay);
    });

    check("가산수당: 0시간·0시급 안전, 설날 휴일 8시간 예시", function () {
      var z = FC.overtimePay({ wageMode: "hourly", hourlyWage: 0, overtimeHours: 5 });
      ok(z.totalPay === 0 && z.totalHours === 5, "시급 0");
      var n = FC.overtimePay({ hourlyWage: 12000, holidayHours8: 8, fiveOrMore: true });
      ok(n.amounts.holiday8 === 144000 && n.totalPay === 144000 && n.premiumPay === 48000, "휴일 8시간 " + n.totalPay);
    });

    /* ---------- 연차 유급휴가 · 연차수당 ---------- */
    check("연차: 2023-01-01 입사·2026-12-31 기준 → 3년차 16일, 월급 300만 → 1,837,321원", function () {
      var r = FC.annualLeave({ hireDate: "2023-01-01", refDate: "2026-12-31", wageType: "monthly", monthlyWage: 3000000 });
      ok(r.ok === true && r.serviceYears === 3 && r.serviceMonths === 11 && r.serviceDaysRest === 30, "재직 기간");
      ok(r.serviceDays === 1460, "재직 일수 " + r.serviceDays);
      ok(r.accruedDays === 16 && r.extraDays === 1, "연차 " + r.accruedDays);
      ok(r.dailyWage === 114833, "1일 통상임금 " + r.dailyWage);
      ok(r.unusedProvided === false && r.unusedDays === 16, "전액 미사용 가정");
      ok(r.allowance === 1837321, "연차수당 " + r.allowance);
      var u = FC.annualLeave({ hireDate: "2023-01-01", refDate: "2026-12-31", wageType: "monthly", monthlyWage: 3000000, unusedDays: 5 });
      ok(u.unusedProvided === true && u.unusedDays === 5 && u.allowance === 574163, "미사용 5일 " + u.allowance);
    });

    check("연차: 1년 미만은 매월 1일(최대 11일), 시급 모드", function () {
      var a = FC.annualLeave({ hireDate: "2026-03-15", refDate: "2026-12-31", wageType: "hourly", hourlyWage: 12000, dailyHours: 8 });
      ok(a.underOneYear === true && a.accruedDays === 9, "9개월 9일 " + a.accruedDays);
      ok(a.dailyWage === 96000 && a.allowance === 864000, "시급 모드 " + a.allowance);
      var b = FC.annualLeave({ hireDate: "2026-01-01", refDate: "2026-12-31", wageType: "hourly", hourlyWage: 10000, dailyHours: 8 });
      ok(b.accruedDays === 11, "1년 직전 11일 상한 " + b.accruedDays);
      var c = FC.annualLeave({ hireDate: "2026-01-01", refDate: "2027-01-01", wageType: "hourly", hourlyWage: 10000, dailyHours: 8 });
      ok(c.underOneYear === false && c.accruedDays === 15, "1년 후 15일 " + c.accruedDays);
    });

    check("연차: 근속연수별 15일 + 매 2년 1일 가산·최대 25일", function () {
      var expect = { 1: 15, 2: 15, 3: 16, 4: 16, 5: 17, 7: 18, 9: 19, 11: 20, 13: 21, 15: 22, 17: 23, 19: 24, 21: 25, 22: 25 };
      for (var y in expect) {
        var hire = (2026 - Number(y)) + "-01-01";
        var r = FC.annualLeave({ hireDate: hire, refDate: "2026-12-31", wageType: "monthly", monthlyWage: 3000000 });
        ok(r.serviceYears === Number(y) && r.accruedDays === expect[y], y + "년차 " + r.accruedDays);
      }
      var capped = FC.annualLeave({ hireDate: "2000-01-01", refDate: "2026-12-31", wageType: "monthly", monthlyWage: 3000000 });
      ok(capped.capped === true && capped.accruedDays === 25, "25일 한도");
    });

    check("연차: 말일 입사 월 계산·미사용 초과 경고·잘못된 날짜", function () {
      var a = FC.annualLeave({ hireDate: "2026-01-31", refDate: "2026-02-28", wageType: "hourly", hourlyWage: 10000, dailyHours: 8 });
      ok(a.totalServiceMonths === 1 && a.accruedDays === 1, "말일 입사 " + a.totalServiceMonths);
      var b = FC.annualLeave({ hireDate: "2023-01-01", refDate: "2026-12-31", wageType: "monthly", monthlyWage: 3000000, unusedDays: 20 });
      ok(b.warning === "over_accrued" && b.allowance === Math.round(14354.066985645934 * 8 * 20), "초과 경고");
      ok(FC.annualLeave({ hireDate: "2026-12-31", refDate: "2026-01-01" }).error === "before_hire", "기준일<입사일");
      ok(FC.annualLeave({ hireDate: "", refDate: "2026-01-01" }).error === "invalid_date", "빈 입사일");
    });

    /* ---------- 글자수 세기 ---------- */
    check("글자수: 공백·바이트·단어·줄·문장·읽기 시간", function () {
      var r = FC.charCount("안녕하세요. Hello world!\n둘째 줄 😀");
      ok(r.charsWithSpace === 26 && r.charsNoSpace === 21, "글자수 " + r.charsWithSpace + "/" + r.charsNoSpace);
      ok(r.utf8Bytes === 45 && r.eucKrBytes === 35, "바이트 " + r.utf8Bytes + "/" + r.eucKrBytes);
      ok(r.words === 6 && r.lines === 2 && r.sentences === 3, "단어·줄·문장 " + r.words + "/" + r.lines + "/" + r.sentences);
      ok(r.readingSeconds === 3, "읽기 시간 " + r.readingSeconds);
    });

    check("글자수: 한글 2바이트·UTF-8 3바이트, 빈 문자열 0", function () {
      var a = FC.charCount("한글");
      ok(a.charsWithSpace === 2 && a.utf8Bytes === 6 && a.eucKrBytes === 4 && a.words === 1 && a.sentences === 1, "한글");
      var b = FC.charCount("A\nB");
      ok(b.lines === 2 && b.words === 2 && b.utf8Bytes === 3 && b.eucKrBytes === 3 && b.sentences === 1, "A/B");
      var e = FC.charCount("");
      ok(e.charsWithSpace === 0 && e.charsNoSpace === 0 && e.words === 0 && e.lines === 0 && e.sentences === 0 && e.readingSeconds === 0, "빈 문자열");
      var f = FC.charCount("   \n  ");
      ok(f.charsNoSpace === 0 && f.words === 0 && f.lines === 2 && f.sentences === 0, "공백만");
    });

    /* ---------- 주택청약 가점 ---------- */
    check("청약 가점: 무주택 8년·부양가족 2명·통장 10년 → 18+15+12 = 45점", function () {
      var r = FC.subscriptionScore({ noHouseYears: 8, dependents: 2, accountYears: 10 });
      ok(r.noHouseScore === 18 && r.dependentScore === 15 && r.accountScore === 12, "항목 점수 " + r.noHouseScore + "/" + r.dependentScore + "/" + r.accountScore);
      ok(r.totalScore === 45, "총점 " + r.totalScore);
      near(r.noHouseNextYears, 1, 0.0001, "무주택 다음 점수까지");
    });

    check("청약 가점: 30세 미만 미혼 0점, 84점 만점, 배우자 통장 3점 한도", function () {
      var u = FC.subscriptionScore({ noHouseYears: 3, dependents: 0, accountYears: 0.4, under30Single: true });
      ok(u.noHouseScore === 0 && u.dependentScore === 5 && u.ownAccountScore === 1 && u.totalScore === 6, "30세 미만 " + u.totalScore);
      var m = FC.subscriptionScore({ noHouseYears: 15, dependents: 6, accountYears: 14, spouseAccountYears: 10 });
      ok(m.noHouseScore === 32 && m.dependentScore === 35, "최고 구간");
      ok(m.ownAccountScore === 16 && m.spouseBonus === 3 && m.accountScore === 17, "배우자 합산 17점 한도 " + m.accountScore);
      ok(m.totalScore === 84, "만점 " + m.totalScore);
    });

    /* ---------- 전기요금 누진세 ---------- */
    check("전기요금: 주택용 저압 350kWh 기타 계절 = 70,640원, 하계 = 59,980원", function () {
      var a = FC.electricityBill({ usage: 350, voltage: "low", season: "other" });
      ok(a.tier === 1 && a.baseFee === 1600 && a.usageCharge === 56190, "기타 계절 구성");
      ok(a.climateCharge === 3150 && a.fuelCharge === 1750 && a.vat === 6269 && a.fund === 1690, "요금 항목");
      ok(a.bill === 70640, "기타 계절 청구 " + a.bill);
      ok(a.nextBoundary === 400 && a.nextRemaining === 50, "다음 구간까지 " + a.nextRemaining);
      var b = FC.electricityBill({ usage: 350, voltage: "low", season: "summer" });
      ok(b.usageCharge === 46730 && b.bill === 59980, "하계 청구 " + b.bill);
    });

    check("전기요금: 경계 400→401kWh 83,530→90,310원, 슈퍼유저·고압", function () {
      ok(FC.electricityBill({ usage: 400, voltage: "low", season: "other" }).bill === 83530, "400kWh");
      ok(FC.electricityBill({ usage: 401, voltage: "low", season: "other" }).bill === 90310, "401kWh");
      ok(FC.electricityBill({ usage: 350, voltage: "high", season: "other" }).bill === 60010, "고압 350");
      var w = FC.electricityBill({ usage: 1200, voltage: "low", season: "winter" });
      ok(w.isSuper === true && w.tierUsage[3] === 200 && w.bill === 476310, "동계 슈퍼유저 " + w.bill);
      var s = FC.electricityBill({ usage: 1200, voltage: "low", season: "summer" });
      ok(s.bill === 460430, "하계 슈퍼유저 " + s.bill);
      ok(FC.electricityBill({ usage: 1200, voltage: "low", season: "other" }).isSuper === false, "기타 계절 슈퍼유저 없음");
    });

    /* ---------- ISA 절세 ---------- */
    check("ISA: 3,000만·4%·3년 → 순이익 3,745,920, 일반형 세금 172,846·절세 404,026", function () {
      var r = FC.isaTaxCompare({ accountType: "general", principal: 30000000, annualRate: 4, years: 3 });
      ok(r.profit === 3745920, "순이익 " + r.profit);
      ok(r.generalAccountTax === 576872, "일반 계좌 세금 " + r.generalAccountTax);
      ok(r.generalType.tax === 172846 && r.generalType.saving === 404026, "일반형 " + r.generalType.tax);
      ok(r.lowIncomeType.tax === 0 && r.lowIncomeType.saving === 576872, "서민형");
      ok(r.chosen.tax === 172846 && r.conversionCredit === 3000000, "전환 세액공제 한도 " + r.conversionCredit);
    });

    /* ---------- 퇴직금 vs IRP ---------- */
    check("퇴직금 vs IRP: 3,000만·근속 10년 → 일시금 330,000, 10년 수령 30% 감면 231,000", function () {
      var r = FC.severanceIrpCompare({ severancePay: 30000000, serviceYears: 10, pensionYears: 10, annualReturn: 3.5, startAge: 60 });
      ok(r.lumpSumTax === 330000, "일시금 세금 " + r.lumpSumTax);
      ok(r.reductionPct === 30 && r.deferredTotal === 231000 && r.taxSaved === 99000, "감면 " + r.deferredTotal);
      near(r.earnings, 6072410, 2, "운용수익");
      near(r.earningsTax, 303621, 2, "운용수익 연금소득세");
      ok(r.startAge === 60 && r.pensionTaxRate === 0.05, "연금소득세율");
    });

    check("퇴직금 vs IRP: 15년 수령 40%, 21년 수령 50% 감면과 75세 4%", function () {
      var a = FC.severanceIrpCompare({ severancePay: 30000000, serviceYears: 10, pensionYears: 15, annualReturn: 0, startAge: 60 });
      ok(a.reductionPct === 40 && a.deferredTotal === 198000 && a.taxSaved === 132000, "15년 " + a.deferredTotal);
      var b = FC.severanceIrpCompare({ severancePay: 30000000, serviceYears: 10, pensionYears: 21, annualReturn: 0, startAge: 75 });
      ok(b.reductionPct === 50 && b.deferredTotal === 165000 && b.pensionTaxRate === 0.04, "21년 " + b.deferredTotal);
      ok(b.netGain === 165000, "세후 차이 " + b.netGain);
    });

    /* ---------- 자동차 할부·리스·장기렌트 ---------- */
    check("자동차 비교: 4,000만·48개월 기본 → 할부 44,267,384, 리스 43,839,998, 렌트 38,400,000", function () {
      var r = FC.carFinanceCompare({ price: 40000000, carType: "sedan", cc: 1998, months: 48, downPayment: 8000000, installmentRate: 5.5, leaseMonthly: 580000, rentMonthly: 650000, residualRate: 45, leaseEnd: "return", insuranceAnnual: 1100000, maintenanceAnnual: 600000, fuelAnnual: 1800000 });
      ok(r.acquisitionTax === 2545450, "취득세 " + r.acquisitionTax);
      ok(r.carTaxSum === 1999998, "자동차세 합계 " + r.carTaxSum);
      ok(r.instMonthly === 744207, "할부 월납 " + r.instMonthly);
      ok(r.instTco === 44267384, "할부 TCO " + r.instTco);
      ok(r.leaseTco === 43839998, "리스 TCO " + r.leaseTco);
      ok(r.rentTco === 38400000, "렌트 TCO " + r.rentTco);
      ok(r.bestKey === "rent" && r.monthlyRent === 800000, "최저 방식 " + r.bestKey);
    });

    check("자동차 비교: 전기차 2027년 90만 원 감면·리스 인수 추가 취득세", function () {
      var r = FC.carFinanceCompare({ price: 40000000, carType: "ev", cc: 0, months: 36, downPayment: 0, installmentRate: 5.5, leaseMonthly: 500000, rentMonthly: 600000, residualRate: 45, leaseEnd: "buy", insuranceAnnual: 1000000, maintenanceAnnual: 500000, fuelAnnual: 1000000 });
      ok(r.acquisitionTax === 1645450, "전기차 취득세 " + r.acquisitionTax);
      ok(r.leaseAcqTaxOnBuy === 245450, "인수 취득세 " + r.leaseAcqTaxOnBuy);
      ok(r.carTaxSum === 390000 && r.carTaxYear1 === 130000, "전기차 자동차세 " + r.carTaxSum);
      ok(r.leaseTco === 26135450 && r.rentTco === 24600000, "총비용 " + r.leaseTco + "/" + r.rentTco);
    });

    /* ---------- 만나이·D-day·날짜 차이·영업일 ---------- */
    check("만나이: 1990-01-01 @ 2027-01-02 → 37세 0개월 1일, 다음 생일 364일 후", function () {
      var r = FC.manAge("1990-01-01", "2027-01-02");
      ok(r.years === 37 && r.months === 0 && r.days === 1, "만나이 " + r.years + "/" + r.months + "/" + r.days);
      ok(r.totalDays === 13515, "생후 일수 " + r.totalDays);
      ok(r.nextBirthday === "2028-01-01" && r.daysToNextBirthday === 364 && r.isBirthday === false, "다음 생일 " + r.nextBirthday + " " + r.daysToNextBirthday);
      var b = FC.manAge("1990-01-01", "2027-01-01");
      ok(b.years === 37 && b.months === 0 && b.days === 0 && b.isBirthday === true && b.daysToNextBirthday === 0, "생일 당일 " + b.years);
      ok(FC.manAge("2027-01-02", "2000-01-01") === null, "기준일이 출생 전이면 null");
    });

    check("날짜 차이·D-day·영업일: 2027-01-01~03-01 59일, 토·일 제외", function () {
      var d = FC.dateDiff("2027-01-01", "2027-03-01");
      ok(d.days === 59 && d.weeks === 8 && d.remDays === 3 && d.sign === 1, "차이 " + d.days);
      ok(FC.dateDiff("2027-03-01", "2027-01-01").days === -59, "역방향");
      ok(FC.dday("2027-02-07", "2027-01-02").label === "D-36", "D-36");
      ok(FC.dday("2027-01-02", "2027-01-02").label === "D-day", "D-day");
      ok(FC.dday("2026-12-28", "2027-01-02").label === "D+5", "D+5");
      var a = FC.addBusinessDays("2027-01-02", 5);
      ok(a.date === "2027-01-08" && a.weekday === "금", "영업일 5일 후 " + a.date + " " + a.weekday);
      ok(FC.addBusinessDays("2027-01-04", -1).date === "2027-01-01", "이전 영업일");
      var b = FC.businessDaysBetween("2027-01-01", "2027-01-31");
      ok(b.absDays === 20 && b.totalDays === 30, "사이 영업일 " + b.absDays);
      ok(FC.businessDaysBetween("2027-01-01", "2027-01-02").absDays === 0, "토요일은 영업일 아님");
    });

    /* ---------- 퍼센트·증감률·할인율 ---------- */
    check("퍼센트: 100,000의 15% = 15,000, 100,000→120,000 = +20%, 중복 할인 20%+10% = 36,000", function () {
      ok(FC.percentOf(100000, 15) === 15000, "N%");
      near(FC.percentAdd(100000, 15), 115000, 1e-6, "N% 더한 값");
      near(FC.percentChange(100000, 120000), 20, 1e-9, "증감률");
      ok(FC.percentChange(0, 100) === null, "원래 값 0");
      ok(FC.discountPrice(50000, 20) === 40000, "할인가");
      ok(FC.stackedDiscount(50000, [20, 10]) === 36000, "중복 할인");
      near(FC.ratioPct(30000, 200000), 15, 1e-9, "비율");
      ok(FC.ratioPct(1, 0) === null, "전체 0");
      ok(FC.valueFromPct(30000, 15) === 200000, "전체 역산");
    });

    /* ---------- 부가세(VAT) ---------- */
    check("부가세: 별도 1,000,000 → 세액 100,000·합계 1,100,000 / 포함 1,100,000 → 공급가액 1,000,000", function () {
      var a = FC.vatCalc({ mode: "exclusive", amount: 1000000 });
      ok(a.supply === 1000000 && a.vat === 100000 && a.total === 1100000, "별도 " + a.vat);
      var b = FC.vatCalc({ mode: "inclusive", amount: 1100000 });
      ok(b.supply === 1000000 && b.vat === 100000 && b.total === 1100000, "포함 역산");
      var c = FC.vatCalc({ mode: "inclusive", amount: 10000 });
      ok(c.supply === 9091 && c.vat === 909 && c.total === 10000, "포함 끝수 " + c.supply);
      ok(FC.vatCalc({ mode: "exclusive", amount: 0 }).total === 0, "0원");
    });

    /* ---------- 단위 변환 ---------- */
    check("단위: 25평=82.6446㎡, 84㎡=25.41평, 1in=2.54cm, 1lb=0.4536kg, 100℃=212℉, 1CBM=1,000L", function () {
      near(FC.unitConvert("area", 25, "pyeong", "m2"), 82.644628, 0.0001, "25평→㎡");
      near(FC.unitConvert("area", 84, "m2", "pyeong"), 25.4102, 0.0005, "84㎡→평");
      near(FC.unitConvert("length", 1, "in", "cm"), 2.54, 1e-9, "1in→cm");
      near(FC.unitConvert("length", 1, "mile", "km"), 1.609344, 1e-9, "1mile→km");
      near(FC.unitConvert("weight", 1, "lb", "kg"), 0.45359237, 1e-9, "1lb→kg");
      near(FC.unitConvert("weight", 1, "geun", "g"), 600, 1e-9, "1근→g");
      near(FC.unitConvert("temp", 100, "C", "F"), 212, 1e-9, "100℃→℉");
      near(FC.unitConvert("temp", 32, "F", "C"), 0, 1e-9, "32℉→℃");
      near(FC.unitConvert("temp", 0, "C", "K"), 273.15, 1e-9, "0℃→K");
      near(FC.unitConvert("volume", 1, "m3", "L"), 1000, 1e-9, "1m³→L");
      ok(FC.unitConvert("nope", 1, "a", "b") === null, "없는 분류");
      var c = FC.cbmCalc(50, 40, 30, "cm");
      near(c.m3, 0.06, 1e-9, "CBM");
      near(c.liters, 60, 1e-9, "리터");
    });

    /* ---------- BMI·BMR·TDEE ---------- */
    check("BMI: 170cm·70kg·30세 남성 가벼운 활동 → BMI 24.2 과체중, BMR 1,618, TDEE 2,224", function () {
      var r = FC.bmiCalc({ heightCm: 170, weightKg: 70, age: 30, gender: "male", activityLevel: "light" });
      ok(r.bmi === 24.2 && r.category === "과체중(위험체중)", "BMI " + r.bmi + " " + r.category);
      ok(r.bmr === 1618 && r.tdee === 2224 && r.cut === 1724, "BMR/TDEE " + r.bmr + "/" + r.tdee + "/" + r.cut);
      var f = FC.bmiCalc({ heightCm: 165, weightKg: 60, age: 28, gender: "female", activityLevel: "moderate" });
      ok(f.bmi === 22 && f.category === "정상" && f.bmr === 1330 && f.tdee === 2062, "여성 " + f.bmi + " " + f.bmr + " " + f.tdee);
    });

    check("BMI 경계: 18.5 미만 저체중, 23 과체중, 25 비만 1단계, 30 비만 2단계, 35 비만 3단계", function () {
      function cat(w) { return FC.bmiCalc({ heightCm: 100, weightKg: w, age: 30, gender: "male" }).category; }
      ok(cat(18.4) === "저체중" && cat(18.5) === "정상" && cat(22.9) === "정상", "정상 경계");
      ok(cat(23) === "과체중(위험체중)" && cat(24.9) === "과체중(위험체중)", "과체중 경계");
      ok(cat(25) === "비만 1단계" && cat(29.9) === "비만 1단계", "비만 1단계");
      ok(cat(30) === "비만 2단계" && cat(34.9) === "비만 2단계" && cat(35) === "비만 3단계", "비만 2·3단계");
    });

    /* ---------- 학점(GPA) ---------- */
    check("GPA: 4.5 만점 A+·A·B+·B(3·3·3·2학점) → 가중 3.82, 4.3 환산 3.65, 100점 84.8", function () {
      var r = FC.gpaCalc({ scale: "4.5", mode: "grade", rows: [
        { credits: 3, grade: "A+" }, { credits: 3, grade: "A" }, { credits: 3, grade: "B+" }, { credits: 2, grade: "B" }
      ] });
      ok(r.weighted === 3.82 && r.simple === 3.75 && r.totalCredits === 11, "가중/단순/학점 " + r.weighted + "/" + r.simple);
      ok(r.gpa45 === 3.82 && r.gpa43 === 3.65 && r.score100 === 84.8, "환산 " + r.gpa43 + "/" + r.score100);
      ok(r.detail.length === 4 && r.detail[0].point === 4.5, "과목 내역");
    });

    check("GPA: 4.3 만점 100점 입력(92·85점) → 가중 3.84, 4.5 환산 4.01 / 빈 입력 0", function () {
      var r = FC.gpaCalc({ scale: "4.3", mode: "score", rows: [{ credit: 3, score: 92 }, { credit: 2, score: 85 }] });
      ok(r.weighted === 3.84 && r.gpa45 === 4.01 && r.score100 === 89.2, "점수 입력 " + r.weighted + "/" + r.gpa45 + "/" + r.score100);
      var e = FC.gpaCalc({ scale: "4.5", mode: "grade", rows: [{ credits: 3, grade: "" }, { credits: 0, grade: "A+" }] });
      ok(e.count === 0 && e.weighted === 0, "빈 입력 " + e.count);
      near(FC.gpaConvert(4.0, 4.5, 4.3), 3.8222, 0.001, "4.0/4.5→4.3");
    });

    /* ---------- 급여명세서 역검증 ---------- */
    check("급여명세서: 월 350만·비과세 20만·부양가족 1(2027) → 국민연금 165,000·건강 118,630·장기요양 16,489·고용 33,000·소득세 119,770·지방 11,970", function () {
      var r = FC.payslipCheck({ year: 2027, payMode: "monthly", monthlyGross: 3500000, nontaxableMonthly: 200000, dependents: 1, children: 0, monthlyHours: 209,
        actual: { pension: 165000, health: 118630, ltc: 16489, employment: 33000, incomeTax: 119770, localTax: 11970 } });
      ok(r.expected.pension === 165000 && r.expected.health === 118630 && r.expected.ltc === 16489 && r.expected.employment === 33000, "4대보험 " + [r.expected.pension, r.expected.health, r.expected.ltc, r.expected.employment]);
      ok(r.expected.incomeTax === 119770 && r.expected.localTax === 11970 && r.expected.netPay === 3035141, "세금·실수령 " + r.expected.incomeTax + "/" + r.expected.netPay);
      ok(r.summary.level === "good" && r.summary.headline === "전부 정상 범위" && r.counts.match === 6 && r.counts.warn === 0, "판정 " + r.summary.headline);
    });

    check("급여명세서: 국민연금 210,000 입력 → '국민연금 과다 공제 의심' (차액 +45,000) / 2026년 요율 4.75%", function () {
      var r = FC.payslipCheck({ year: 2027, payMode: "monthly", monthlyGross: 3500000, nontaxableMonthly: 200000, dependents: 1, monthlyHours: 209,
        actual: { pension: 210000, health: 118630, ltc: 16489, employment: 33000, incomeTax: 119770, localTax: 11970 } });
      ok(r.summary.level === "warn" && r.summary.headline === "국민연금 과다 공제 의심" && r.worstKey === "pension", "판정 " + r.summary.headline);
      var p = r.rows[0];
      ok(p.status === "warn" && p.direction === "over" && p.diff === 45000, "행 " + p.status + " " + p.diff);
      var old = FC.payslipCheck({ year: 2026, payMode: "monthly", monthlyGross: 3000000, nontaxableMonthly: 0, dependents: 0 });
      ok(old.expected.pension === 142500 && old.expected.employment === 26990, "2026 요율 " + old.expected.pension + "/" + old.expected.employment);
    });

    check("급여명세서: 시급 10,700·209시간·연장 10h·야간 4h → 총 2,503,800, 주휴 85,600, 연장 160,500, 야간 21,400", function () {
      var r = FC.payslipCheck({ year: 2027, payMode: "hourly", hourlyWage: 10700, monthlyHours: 209, nontaxableMonthly: 200000, dependents: 1,
        overtimeHours: 10, nightHours: 4 });
      ok(r.expected.gross === 2503800, "총액 " + r.expected.gross);
      ok(r.expected.holidayPay === 85600 && r.expected.overtimePay === 160500 && r.expected.nightPay === 21400, "수당 " + [r.expected.holidayPay, r.expected.overtimePay, r.expected.nightPay]);
      ok(r.expected.pension === 115150 && r.expected.health === 82820 && r.expected.incomeTax === 20360, "보험·세금 " + r.expected.pension + "/" + r.expected.health + "/" + r.expected.incomeTax);
      ok(r.expected.holidayHours === 8 && r.belowMinimum === false, "주휴시간 " + r.expected.holidayHours);
    });

    /* ---------- 2026년 귀속 연말정산 4종 ---------- */
    check("자녀세액공제(2026년 귀속): 1명 25만·2명 55만·3명 95만·4명 135만 + 출산·입양 첫째 30만·둘째 50만·셋째 70만", function () {
      ok(FC.childCredit2026(1, 0) === 250000, "1명");
      ok(FC.childCredit2026(2, 0) === 550000, "2명");
      ok(FC.childCredit2026(3, 0) === 950000, "3명");
      ok(FC.childCredit2026(4, 0) === 1350000, "4명");
      ok(FC.childCredit2026(0, 1) === 300000 && FC.childCredit2026(0, 2) === 500000 && FC.childCredit2026(0, 3) === 700000, "출산·입양");
      ok(FC.childCredit2026(1, 3) === 950000, "1명+셋째 출산");
      ok(FC.childCredit2026(2, 2) === 1050000, "2명+둘째 출산");
      ok(FC.childCredit2026(0, 0) === 0, "없음");
    });

    check("연금계좌 세액공제: 총급여 5,000만·연금저축 600만·IRP 300만 → 공제대상 900만·15%·소득세 135만·지방세 포함 148.5만", function () {
      var r = FC.pensionTax({ totalSalary: 50000000, pensionSavings: 6000000, irp: 3000000 });
      ok(r.eligible === 9000000 && r.ratePct === 15 && r.credit === 1350000, "공제 " + r.eligible + "/" + r.credit);
      ok(r.localTax === 135000 && r.totalSaving === 1485000 && r.remaining === 0 && r.full === true, "절세 " + r.totalSaving);
    });

    check("연금계좌 세액공제: 연금저축만 1,000만 → 600만만 인정(한도 초과 400만) · 남은 300만 채우면 +49.5만 절세", function () {
      var r = FC.pensionTax({ totalSalary: 40000000, pensionSavings: 10000000 });
      ok(r.eligible === 6000000 && r.excess === 4000000 && r.remaining === 3000000, "공제 " + r.eligible + "/" + r.remaining);
      ok(r.credit === 900000 && r.totalSaving === 990000, "15% " + r.totalSaving);
      ok(r.moreSaving === 495000, "추가 절세 " + r.moreSaving);
    });

    check("연금계좌 세액공제: 총급여 6,000만(12%) + ISA 전환 3,000만 → 추가 한도 300만, 공제대상 1,200만·소득세 144만", function () {
      var r = FC.pensionTax({ totalSalary: 60000000, pensionSavings: 6000000, irp: 3000000, isaConversion: 30000000 });
      ok(r.ratePct === 12 && r.isaAddLimit === 3000000 && r.eligible === 12000000, "공제 " + r.eligible + "/" + r.ratePct);
      ok(r.credit === 1440000 && r.totalSaving === 1584000 && r.limitTotal === 12000000, "절세 " + r.totalSaving);
      var small = FC.pensionTax({ totalSalary: 60000000, pensionSavings: 6000000, irp: 3000000, isaConversion: 20000000 });
      ok(small.isaAddLimit === 2000000 && small.eligible === 11000000 && small.totalSaving === 1452000, "ISA 2,000만 " + small.totalSaving);
    });

    check("의료비 세액공제: 총급여 4,000만·일반 150만·본인 등 250만 → 문턱 120만 차감 후 280만 × 15% = 42만", function () {
      var r = FC.medicalDeduction({ totalSalary: 40000000, general: 1500000, special: 2500000 });
      ok(r.threshold === 1200000 && r.generalEligible === 300000 && r.specialEligible === 2500000, "대상 " + r.generalEligible + "/" + r.specialEligible);
      ok(r.credit === 420000 && r.totalSaving === 462000, "세액공제 " + r.credit);
    });

    check("의료비 세액공제: 일반이 문턱에 못 미치면 본인·65세 의료비에서 차감 (총급여 5,000만·일반 100만·본인 200만 → 150만 × 15% = 22.5만)", function () {
      var r = FC.medicalDeduction({ totalSalary: 50000000, general: 1000000, special: 2000000 });
      ok(r.cutSpecial === 500000 && r.specialEligible === 1500000 && r.credit === 225000, "차감 " + r.cutSpecial + "/" + r.credit);
    });

    check("의료비 세액공제: 일반 한도 700만 (총급여 5,000만·일반 1,000만 → 문턱 150만 차감 850만 중 700만 인정 → 105만)", function () {
      var r = FC.medicalDeduction({ totalSalary: 50000000, general: 10000000 });
      ok(r.generalAfterThreshold === 8500000 && r.generalEligible === 7000000 && r.generalCapCut === 1500000, "한도 " + r.generalEligible);
      ok(r.credit === 1050000, "세액공제 " + r.credit);
    });

    check("의료비 세액공제: 실손보험금 차감·안경 1인 50만·산후조리원 200만·난임 30%·미숙아 20%", function () {
      var r = FC.medicalDeduction({ totalSalary: 50000000, general: 3000000, glasses: 700000, glassesPersons: 1, postpartum: 3000000, postpartumCount: 1, reimbursement: 500000 });
      ok(r.glassesCapped === 500000 && r.postpartumCapped === 2000000 && r.generalGross === 5500000, "한도 " + r.generalGross);
      ok(r.generalAfterReimb === 5000000 && r.generalAfterThreshold === 3500000 && r.credit === 525000, "일반 " + r.credit);
      var n = FC.medicalDeduction({ totalSalary: 30000000, special: 500000, premature: 2000000, infertility: 4000000 });
      ok(n.threshold === 900000 && n.cutSpecial === 500000 && n.cutPremature === 400000, "문턱 " + n.cutSpecial + "/" + n.cutPremature);
      ok(n.prematureEligible === 1600000 && n.infertilityEligible === 4000000, "대상 " + n.prematureEligible + "/" + n.infertilityEligible);
      ok(n.creditPremature === 320000 && n.creditInfertility === 1200000 && n.credit === 1520000, "세액공제 " + n.credit);
    });

    check("고향사랑기부금(2026년 개정): 10만 원 → 90,909원·10만~20만 원 40%·200만 원 → 144,000원 수준", function () {
      var a = FC.donationTax({ totalSalary: 50000000, hometown: 100000 });
      ok(a.hometownCredit === 90909 && a.localTax === 9090 && a.totalSaving === 99999 && a.returnGift === 30000, "10만 " + a.hometownCredit + "/" + a.totalSaving);
      var b = FC.donationTax({ totalSalary: 50000000, hometown: 200000 });
      ok(b.hometownParts.second === 40000 && b.hometownCredit === 130909 && b.totalSaving === 143999 && b.returnGift === 60000, "20만 " + b.hometownCredit);
      var c = FC.donationTax({ totalSalary: 50000000, hometown: 1000000 });
      ok(c.hometownCredit === 250909 && c.localTax === 25090 && c.totalSaving === 275999, "100만 " + c.hometownCredit);
      var d = FC.donationTax({ totalSalary: 50000000, hometown: 1000000, disaster: true });
      ok(d.hometownCredit === 370909 && d.totalSaving === 407999, "특별재난 " + d.hometownCredit);
    });

    check("특례·일반 기부금: 1,000만 원 이하 15%·초과 30% · 한도 초과분은 이월 · 결정세액 한도", function () {
      var r = FC.donationTax({ totalSalary: 50000000, specialDonation: 5000000, generalDonation: 5000000 });
      ok(r.specialEligible === 5000000 && r.generalEligible === 5000000 && r.generalCredit === 1500000, "10%·15% " + r.generalCredit);
      ok(r.localTax === 150000 && r.totalSaving === 1650000 && r.carryOver === 0, "절세 " + r.totalSaving);
      var over = FC.donationTax({ totalSalary: 30000000, specialDonation: 3000000, generalDonation: 8000000 });
      ok(over.earnedIncome === 20250000 && over.generalLimit === 5175000 && over.generalEligible === 5175000, "한도 " + over.generalLimit);
      ok(over.generalCredit === 1226250 && over.carryOver === 2825000, "이월 " + over.carryOver);
      var big = FC.donationTax({ totalSalary: 100000000, specialDonation: 5000000, generalDonation: 15000000 });
      ok(big.generalBase === 20000000 && big.generalCredit === 4500000, "30% 구간 " + big.generalCredit);
      var zero = FC.donationTax({ totalSalary: 50000000, hometown: 200000, taxAmount: 0 });
      ok(zero.taxProvided === true && zero.usableCredit === 0 && zero.excessCredit === 130909, "결정세액 0원");
    });

    check("연말정산 환급금: 총급여 5,000만·부양가족 1·카드 소득공제 300만·기납부 300만 → 결정세액 2,338,783·환급 661,217", function () {
      var r = FC.yearendRefund({ totalSalary: 50000000, dependents: 1, prepaidMode: "direct", prepaid: 3000000, cardDeduction: 3000000 });
      ok(r.insuranceAuto === true && r.earnedDeduction === 12250000 && r.basicDeduction === 1500000, "소득공제 " + r.earnedDeduction);
      ok(r.pensionInsurance === 2374560 && r.healthInsurance === 2033676 && r.employmentInsurance === 449880, "4대보험 자동추정 " + r.pensionInsurance);
      ok(r.taxBase === 28391884 && r.calculatedTax === 2998783, "과세표준 " + r.taxBase + "/" + r.calculatedTax);
      ok(r.earnedCredit === 660000 && r.creditApplied === 660000 && r.determinedTax === 2338783, "세액공제·결정세액 " + r.determinedTax);
      ok(r.diff === -661217 && r.refund === 661217 && r.extraPayment === 0 && r.localTax === 233878, "환급 " + r.refund);
      ok(r.refundInclLocal === 727338, "지방세 포함 " + r.refundInclLocal);
    });

    check("연말정산: 자녀 2명+둘째 출산 → 자녀세액공제 105만 / 추가 납부 10만 원 초과 시 2~4월 분납 한도", function () {
      var r = FC.yearendRefund({ totalSalary: 50000000, dependents: 2, childCount: 2, birthOrder: 2, prepaidMode: "direct", prepaid: 2000000 });
      ok(r.childCredit === 1050000 && r.basicDeduction === 3000000 && r.determinedTax === 1513783 && r.refund === 486217, "자녀 " + r.childCredit + "/" + r.refund);
      var e = FC.yearendRefund({ totalSalary: 50000000, dependents: 1, prepaidMode: "direct", prepaid: 100000 });
      ok(e.extraPayment === 2688783 && e.diff === 2688783 && e.installmentEligible === true && e.installmentMax === 1294390, "분납 " + e.installmentMax);
      var small = FC.yearendRefund({ totalSalary: 20000000, dependents: 1, prepaidMode: "direct", prepaid: 100000, pensionInsurance: 1000000 });
      ok(small.standardEligible === true && small.standardCredit === 130000 && small.determinedTax === 119750, "표준세액공제 " + small.determinedTax);
      ok(small.installmentEligible === false && small.installmentMax === 0, "분납 대상 아님");
    });

    check("연말정산: 연금·의료비·월세·고향사랑기부금 공제 + 세액공제는 산출세액 한도", function () {
      var r = FC.yearendRefund({ totalSalary: 30000000, dependents: 1, prepaidMode: "direct", prepaid: 50000, monthlyRent: 6000000,
        pensionPaid: 3000000, hometown: 200000, specialDonation: 1000000, generalDonation: 1000000 });
      ok(r.rentCredit === 1020000 && r.rentRatePct === 17, "월세 " + r.rentCredit);
      ok(r.pensionCredit === 450000 && r.hometownCredit === 130909 && r.donationCredit === 300000, "연금·기부 " + [r.pensionCredit, r.hometownCredit, r.donationCredit]);
      ok(r.standardEligible === false && r.determinedTax === 0 && r.creditUnused > 0 && r.refund === 50000, "한도 " + r.creditUnused);
      var est = FC.yearendRefund({ totalSalary: 50000000, dependents: 1, prepaidMode: "100", cardDeduction: 0 });
      ok(est.hasPrepaid === true && est.prepaid === 2788780 && est.diff === 3 && est.extraPayment === 3, "간이세액 100% 추정 " + est.prepaid);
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
