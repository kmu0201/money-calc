#!/usr/bin/env python3
"""계산 코어를 파이썬으로 독립 재계산해 교차 검증한다 (JS 구현과 별개 경로)."""
import json
import pathlib

import quickjs

ROOT = pathlib.Path(__file__).resolve().parents[1]
ctx = quickjs.Context()
ctx.eval((ROOT / "assets" / "calc-core.js").read_text(encoding="utf-8"))


def js(code):
    return json.loads(ctx.eval(f"JSON.stringify({code})"))


def amort(principal, annual_rate, months):
    r = annual_rate / 100 / 12
    pay = principal * r / (1 - (1 + r) ** -months)
    bal, total_int = principal, 0.0
    for _ in range(months):
        interest = bal * r
        total_int += interest
        bal -= pay - interest
    return pay, total_int


def equal_principal(principal, annual_rate, months):
    r = annual_rate / 100 / 12
    per = principal / months
    bal, total_int = principal, 0.0
    for _ in range(months):
        total_int += bal * r
        bal -= per
    return per, total_int


checks = []

# 1) 원리금균등
for p, rate, n in [(100_000_000, 5.0, 60), (25_000_000, 3.6, 24), (7_500_000, 12.5, 120)]:
    pay, interest = amort(p, rate, n)
    s = js(f"FC.loanSchedule({{principal:{p},annualRate:{rate},months:{n},method:'equal'}})")
    checks.append((f"원리금균등 {p:,}·{rate}%·{n}개월 월납입", s["rows"][0]["payment"], round(pay), 2))
    checks.append((f"원리금균등 {p:,}·{rate}%·{n}개월 총이자", s["totalInterest"], round(interest), max(5, n)))

# 2) 원금균등
per, interest = equal_principal(40_000_000, 4.8, 48)
s = js("FC.loanSchedule({principal:40000000,annualRate:4.8,months:48,method:'equalPrincipal'})")
checks.append(("원금균등 월 원금", s["rows"][0]["principal"], round(per), 2))
checks.append(("원금균등 총이자", s["totalInterest"], round(interest), 5))

# 3) 만기일시
s = js("FC.loanSchedule({principal:20000000,annualRate:6,months:36,method:'bullet'})")
checks.append(("만기일시 총이자", s["totalInterest"], 20_000_000 * 0.06 * 3, 5))

# 4) 예금 복리
p, rate, n = 15_000_000, 4.2, 30
s = js(f"FC.savings({{type:'deposit',principal:{p},annualRate:{rate},months:{n},compound:true}})")
checks.append(("예금 월복리 이자", s["grossInterest"], p * ((1 + rate / 100 / 12) ** n - 1), 2))

# 5) 적금 단리
m, rate, n = 800_000, 3.5, 24
s = js(f"FC.savings({{type:'savings',monthly:{m},annualRate:{rate},months:{n},compound:false}})")
checks.append(("적금 단리 이자", s["grossInterest"], m * (rate / 100 / 12) * n * (n + 1) / 2, 2))

# 6) 퇴직금
s = js("FC.severance({startDate:'2015-03-02',endDate:'2026-12-31',monthlySalary:4200000,annualBonus:8400000,annualLeave:600000})")
avg_daily = (4_200_000 * 3 + 8_400_000 / 4 + 600_000 / 4) / s["periodDays"]
checks.append(("퇴직금 총액", s["gross"], avg_daily * 30 * s["serviceDays"] / 365, 2))

# 7) 전월세
s = js("FC.rentConversion({direction:'toMonthly',baseRate:3.25,depositJeonse:450000000,depositMonthly:200000000})")
checks.append(("전월세 법정 월세", s["legalMonthly"], 250_000_000 * 0.0525 / 12, 2))

# 8) 구직급여 총액
s = js("FC.unemployment({age:58,insuredMonths:150,monthlyWage:4100000,year:2026})")
checks.append(("구직급여 총액 (2026 이직)", s["total"], 68_100 * 270, 1))
s = js("FC.unemployment({age:58,insuredMonths:150,monthlyWage:4100000})")
checks.append(("구직급여 총액 (2027 이직)", s["total"], 70_568 * 270, 1))
s = js("FC.unemployment({age:35,insuredMonths:60,monthlyWage:3000000})")
checks.append(("구직급여 하한 (2027 이직)", s["dailyBenefit"], 68_480, 0))

# 9) 자동차 취득세·자동차세 (파이썬 독립 계산)
def car_tax_acq(price, std, rate, limit):
    base = max(price, std)
    gross = int(base * rate // 10) * 10
    return gross, max(0, gross - min(gross, limit))

gross, tax = car_tax_acq(15_000_000, 0, 0.07, 0)
s = js("FC.carCost({carType:'sedan',price:15000000})")
checks.append(("자동차 취득세(승용 7%)", s["acquisitionTax"], tax, 0))

gross, tax = car_tax_acq(22_000_000, 0, 0.04, 750_000)
s = js("FC.carCost({carType:'compact',price:22000000})")
checks.append(("경차 취득세(4%−75만)", s["acquisitionTax"], tax, 0))

gross, tax = car_tax_acq(40_000_000, 0, 0.07, 900_000)
s = js("FC.carCost({carType:'ev',price:40000000})")
checks.append(("전기차 취득세(7%−90만, 2027)", s["acquisitionTax"], tax, 0))

cc, age = 1598, 5
base_tax = cc * 140
disc = min(0.5, max(0.0, (age - 2) * 0.05)) if age >= 3 else 0.0
expected_car_tax = round(base_tax * (1 - disc) * 1.3)
s = js(f"FC.carCost({{carType:'sedan',cc:{cc},age:{age}}})")
checks.append(("자동차세 1,598cc 5년차", s["annualCarTax"], expected_car_tax, 0))

s = js("FC.carCost({carType:'ev',cc:0,age:10})")
checks.append(("전기차 자동차세 정액", s["annualCarTax"], 130_000, 0))

s = js("FC.carCost({carType:'sedan',price:15000000,cc:1598,age:5,annualKm:12000,efficiency:12.5,fuelPrice:1650,insurance:1000000,maintenance:500000})")
checks.append(("연간 연료비", s["fuelCost"], 12000 / 12.5 * 1650, 1))

# 10) 카드 소득공제 (파이썬 독립 계산)
def card_ded(salary, credit, debit, trad, transit, culture=0, children=0):
    low = salary <= 70_000_000
    if not low:
        culture = 0
    threshold = salary * 0.25
    buckets = [
        (credit, 0.15), (debit, 0.30), (culture, 0.30), (trad, 0.40), (transit, 0.40),
    ]
    remaining = min(threshold, credit + debit + trad + transit + culture)
    ded = 0.0
    for amount, rate in buckets:
        used = min(amount, remaining)
        remaining -= used
        ded += (amount - used) * rate
    base = ([3_000_000, 3_500_000, 4_000_000] if low else [2_500_000, 2_750_000, 3_000_000])[min(children, 2)]
    extra_lim = 3_000_000 if low else 2_000_000
    special = trad * 0.40 + transit * 0.40 + culture * 0.30
    base_ded = min(ded, base)
    extra = min(max(0.0, ded - base), special, extra_lim)
    return ded, base_ded + extra

for args in [
    (40_000_000, 6_000_000, 3_000_000, 0, 0),
    (40_000_000, 4_000_000, 4_000_000, 4_000_000, 0),
    (50_000_000, 18_000_000, 6_000_000, 2_000_000, 1_000_000),
    (50_000_000, 12_500_000, 20_000_000, 10_000_000, 2_000_000),
    (80_000_000, 20_000_000, 10_000_000, 3_000_000, 1_000_000),
]:
    salary, credit, debit, trad, transit = args
    ded, total = card_ded(*args)
    s = js(f"FC.cardDeduction({{totalSalary:{salary},credit:{credit},debit:{debit},traditional:{trad},transit:{transit}}})")
    checks.append((f"카드공제 공제가능금액 {salary/10000:.0f}만", s["deductionBeforeLimit"], ded, 1))
    checks.append((f"카드공제 최종 {salary/10000:.0f}만", s["totalDeduction"], total, 1))

# 10-2) 카드 25% 황금비율 (파이썬 독립 계산)
def card_ratio_py(salary, credit, debit, special, children=0):
    threshold = salary * 0.25
    total = credit + debit + special
    remaining = min(threshold, total)
    ex_c = max(0.0, credit - remaining); remaining -= min(credit, remaining)
    ex_d = max(0.0, debit - remaining); remaining -= min(debit, remaining)
    ex_s = max(0.0, special - remaining); remaining -= min(special, remaining)
    low = salary <= 70_000_000
    base = ([3_000_000, 3_500_000, 4_000_000] if low else [2_500_000, 2_750_000, 3_000_000])[min(children, 2)]
    extra_lim = 3_000_000 if low else 2_000_000
    def total_ded(e_c, e_d, e_s):
        ded = e_c * 0.15 + e_d * 0.30 + e_s * 0.40
        return min(ded, base) + min(max(0.0, ded - base), special * 0.40, extra_lim)
    cur = total_ded(ex_c, ex_d, ex_s)
    credit_over = max(0.0, credit - threshold)
    opt = total_ded(0.0, ex_d + credit_over, ex_s) if total > threshold else cur
    return {
        "threshold": threshold, "remaining": max(0.0, threshold - total),
        "totalDeduction": cur, "optimizedDeduction": opt, "gain": max(0.0, opt - cur),
        "creditOver": credit_over,
    }

for args in [
    (50_000_000, 5_000_000, 3_000_000, 0),
    (50_000_000, 18_000_000, 6_000_000, 3_000_000),
    (50_000_000, 10_000_000, 10_000_000, 2_000_000),
    (80_000_000, 25_000_000, 5_000_000, 0, 2),
    (50_000_000, 30_000_000, 20_000_000, 5_000_000, 2),
]:
    salary, credit, debit, special = args[:4]
    children = args[4] if len(args) > 4 else 0
    exp = card_ratio_py(salary, credit, debit, special, children)
    s = js(f"FC.cardRatio({{totalSalary:{salary},children:{children},credit:{credit},debit:{debit},special:{special}}})")
    tag = f"카드황금비율 {salary/10000:.0f}만·{credit/10000:.0f}/{debit/10000:.0f}/{special/10000:.0f}"
    checks.append((tag + " 문턱", s["threshold"], exp["threshold"], 0))
    checks.append((tag + " 남은 문턱", s["remainingThreshold"], exp["remaining"], 0))
    checks.append((tag + " 예상 공제", s["totalDeduction"], exp["totalDeduction"], 1))
    checks.append((tag + " 추천 공제", s["optimizedDeduction"], exp["optimizedDeduction"], 1))
    checks.append((tag + " 증가", s["gain"], exp["gain"], 1))
    checks.append((tag + " 초과 신용", s["creditOver"], exp["creditOver"], 0))

# 11) 대환 손익분기 (파이썬 독립 계산)
def amort_sched(principal, annual_rate, months, method):
    r = annual_rate / 100 / 12
    rows = []
    bal = principal
    if method == "equal":
        pay = principal * r / (1 - (1 + r) ** -months) if r else principal / months
    elif method == "equalPrincipal":
        pay = principal / months
    for i in range(months):
        interest = bal * r
        if method == "equal":
            princ = bal if i == months - 1 else min(pay - interest, bal)
        elif method == "equalPrincipal":
            princ = bal if i == months - 1 else min(pay, bal)
        else:  # bullet
            princ = bal if i == months - 1 else 0
        rows.append((princ + interest, interest))
        bal = max(0.0, bal - princ)
    return rows, sum(x[1] for x in rows)


for p, old, new, n, method, fee_rate, extra in [
    (300_000_000, 5.0, 3.9, 60, "equal", 1.2, 0),
    (100_000_000, 5.0, 3.7, 24, "equal", 1.2, 500_000),
    (300_000_000, 5.0, 3.9, 60, "equalPrincipal", 1.2, 0),
]:
    old_rows, old_int = amort_sched(p, old, n, method)
    new_rows, new_int = amort_sched(p, new, n, method)
    fee = round(p * fee_rate / 100 * min(n, 36) / 36)
    cost = fee + extra
    net = (old_int - new_int) - cost
    cum = 0.0
    be = None
    for i in range(n):
        cum += old_rows[i][0] - new_rows[i][0]
        if cum >= cost:
            be = i + 1
            break
    s = js(f"FC.refinance({{principal:{p},oldRate:{old},newRate:{new},months:{n},method:'{method}',feeRate:{fee_rate},feeMode:'prorated',feeYears:3,extraCost:{extra}}})")
    checks.append((f"대환 이자 절감 {p/100000000:g}억·{method}", s["interestSaving"], round(old_int - new_int), max(60, n)))
    checks.append((f"대환 중도상환수수료 {p/100000000:g}억·{n}개월", s["fee"], fee, 1))
    checks.append((f"대환 전환비용 {p/100000000:g}억·{n}개월", s["switchingCost"], cost, 0))
    checks.append((f"대환 순절감액 {p/100000000:g}억·{method}", s["netSaving"], round(net), max(60, n)))
    checks.append((f"대환 손익분기 {p/100000000:g}억·{method}", s["breakEvenMonth"], be, 0))

# 12) 해외주식 양도소득세 (파이썬 독립 계산)
def overseas_tax(items, deduct=True, additional=0):
    profit = loss = fees = 0
    for cur, gain, rate, fee in items:
        mult = rate if cur == "FX" else 1
        g = round(gain * mult)
        f = round(fee * mult)
        if g > 0:
            profit += g
        else:
            loss += -g
        fees += f
    net = profit - loss - (fees if deduct else 0)
    base = max(0, net - 2_500_000)
    base_after = max(0, net + additional - 2_500_000)
    tax = round(base * 0.20) + round(base * 0.02)
    tax_after = round(base_after * 0.20) + round(base_after * 0.02)
    return net, base, tax, tax_after


for items, deduct, add in [
    ([("KRW", 2_500_000, 1, 0)], True, 0),
    ([("KRW", 5_000_000, 1, 0)], True, 0),
    ([("KRW", 10_000_000, 1, 0), ("KRW", -8_000_000, 1, 0)], True, 0),
    ([("FX", 5_000, 1_400, 10), ("KRW", -2_000_000, 1, 20_000)], True, 0),
    ([("FX", 5_000, 1_400, 10), ("KRW", -2_000_000, 1, 20_000)], False, 0),
    ([("KRW", 10_000_000, 1, 0)], True, -1_000_000),
]:
    net, base, tax, tax_after = overseas_tax(items, deduct, add)
    pay_items = ",".join(
        "{name:'x',currency:'%s',gain:%d,rate:%s,fee:%s}" % (c, g, r, f) for c, g, r, f in items
    )
    s = js("FC.overseasStockTax({items:[%s],deductFees:%s,additional:%d})" % (pay_items, "true" if deduct else "false", add))
    tag = f"{len(items)}종목·공제{'Y' if deduct else 'N'}·추가{add}"
    checks.append((f"해외주식 양도소득금액 ({tag})", s["netGain"], net, 0))
    checks.append((f"해외주식 과세표준 ({tag})", s["taxableBase"], base, 0))
    checks.append((f"해외주식 세액 22% ({tag})", s["tax"], tax, 0))
    checks.append((f"해외주식 추가실현 세액 ({tag})", s["taxAfter"], tax_after, 0))

# 13) 스트레스 DSR (파이썬 독립 재계산)
def dsr_limit(income, rate, years, stress_add, limit_pct):
    cap = income * limit_pct / 100.0
    r = (rate + stress_add) / 100.0 / 12.0
    n = years * 12
    f = r * (1 + r) ** n / ((1 + r) ** n - 1)
    p = cap / (f * 12)
    return int(p // 10000) * 10000

for income, rate, years, add, lim, stype, region in [
    (60_000_000, 4.98, 30, 3.0, 40, "mortgageVariable", "capital"),
    (60_000_000, 4.98, 30, 0.75, 40, "mortgageVariable", "local"),
    (80_000_000, 4.98, 30, 0.75, 40, "mortgageVariable", "local"),
]:
    s = js(f"FC.dsr({{annualIncome:{income},rate:{rate},years:{years},loanType:'{stype}',region:'{region}',limitPct:{lim}}})")
    checks.append((f"DSR 한도 {income/10000:.0f}만·{region}", s["maxLoan"], dsr_limit(income, rate, years, add, lim), 0))
    checks.append((f"DSR 가산 {region}", s["stressAdd"], add, 0.0001))
# 혼합형 60%·2단계 40%
s = js("FC.dsr({annualIncome:60000000,rate:4.5,years:30,loanType:'mortgageMixed50',region:'capital'})")
checks.append(("DSR 혼합형 3단계 가산 60%", s["stressAdd"], 1.8, 0.0001))
s = js("FC.dsr({annualIncome:60000000,rate:4.5,years:30,loanType:'mortgageMixed50',region:'local'})")
checks.append(("DSR 혼합형 2단계 가산 40%", s["stressAdd"], 0.3, 0.0001))

# 14) 부동산 취득세·중개보수 (파이썬 독립 재계산)
def broker_fee(amount, table):
    for under, rate, cap in table:
        if amount < under:
            fee = int(amount * rate)
            if cap:
                fee = min(fee, cap)
            return round(fee) + round(round(fee) * 0.10)
    return 0

SALE = [(50_000_000, 0.006, 250_000), (200_000_000, 0.005, 800_000), (900_000_000, 0.004, 0),
        (1_200_000_000, 0.005, 0), (1_500_000_000, 0.006, 0), (float("inf"), 0.007, 0)]
RENT = [(50_000_000, 0.005, 200_000), (100_000_000, 0.004, 300_000), (600_000_000, 0.003, 0),
        (1_200_000_000, 0.004, 0), (1_500_000_000, 0.005, 0), (float("inf"), 0.006, 0)]

s = js("FC.realestate({mode:'sale',property:'house',price:500000000,households:1,areaOver85:false,firstHome:true})")
checks.append(("취득세 5억 생애최초 납부", s["acquisitionTax"], 5_000_000 - 2_000_000, 0))
checks.append(("복비 5억 매매 VAT 포함", s["brokerageTotal"], broker_fee(500_000_000, SALE), 0))

s = js("FC.realestate({mode:'sale',property:'house',price:500000000,households:1,areaOver85:true,firstHome:true})")
checks.append(("농특세 5억 생애최초 100㎡", s["ruralTax"], int(500_000_000 * 0.002) + int(2_000_000 * 0.20), 0))

s = js("FC.realestate({mode:'sale',property:'house',price:800000000,households:2,regulated:true,areaOver85:true})")
checks.append(("취득세 8억 2주택 조정 8%", s["acquisitionTax"], int(800_000_000 * 0.08), 0))
checks.append(("지교세 8억 중과 0.4%", s["localEducationTax"], int(800_000_000 * 0.004), 0))
checks.append(("농특세 8억 중과 0.6%", s["ruralTax"], int(800_000_000 * 0.006), 0))
checks.append(("복비 8억 매매 VAT 포함", s["brokerageTotal"], broker_fee(800_000_000, SALE), 0))

s = js("FC.realestate({mode:'sale',property:'officetel',price:300000000})")
checks.append(("오피스텔 3억 합계 4.6%", s["acquisitionTotal"], 12_000_000 + 1_200_000 + 600_000, 0))

s = js("FC.realestate({mode:'monthly',property:'house',deposit:5000000,monthlyRent:300000})")
conv = 5_000_000 + 300_000 * 70
checks.append(("월세 ×70 재산정 환산", s["convertedDeposit"], conv, 0))
checks.append(("월세 재산정 복비 VAT 포함", s["brokerageTotal"], broker_fee(conv, RENT), 0))

s = js("FC.realestate({mode:'monthly',property:'house',deposit:20000000,monthlyRent:600000})")
conv = 20_000_000 + 600_000 * 100
checks.append(("월세 2천/60 환산", s["convertedDeposit"], conv, 0))
checks.append(("월세 2천/60 한도 30만", s["brokerage"], 300_000, 0))

# 15) 프리랜서 원천징수(2026년 3.3% / 2027년 이후 2.2%) 종합소득세 (파이썬 독립 재계산)
def income_tax_py(base):
    brackets = [(14_000_000, 0.06, 0), (50_000_000, 0.15, 1_260_000), (88_000_000, 0.24, 5_760_000),
                (150_000_000, 0.35, 15_440_000), (300_000_000, 0.38, 19_940_000), (500_000_000, 0.40, 25_940_000),
                (1_000_000_000, 0.42, 35_940_000), (float("inf"), 0.45, 65_940_000)]
    for up, rate, prog in brackets:
        if base <= up:
            return round(max(0, base * rate - prog))
    return 0

def freelance_py(income, basic=64.1, excess=49.7, dependents=0, pay_year=2026, special=False):
    expense = round(income * basic / 100) if income <= 40_000_000 else round(40_000_000 * basic / 100 + (income - 40_000_000) * excess / 100)
    amount = max(0, income - expense)
    base = max(0, amount - 1_500_000 * (1 + dependents))
    tax = income_tax_py(base)
    national = max(0, tax - min(tax, 70_000))
    local = round(national * 0.10)
    total = national + local
    # 원천징수세율: 2026년 3.3% / 2027년 1월 1일 이후 지급분 2.2% (의료·보험모집 등 유지 3.3%)
    if pay_year >= 2027 and not special:
        wh_i, wh_l = 0.02, 0.002
    else:
        wh_i, wh_l = 0.03, 0.003
    prepaid = round(income * wh_i) + round(income * wh_l)
    return expense, total, prepaid - total

for income in [10_000_000, 20_000_000, 30_000_000, 40_000_000, 50_000_000, 60_000_000]:
    for pay_year, tag in [(2026, "2026년 3.3%"), (2027, "2027년 2.2%")]:
        exp, total, settle = freelance_py(income, pay_year=pay_year)
        s = js(f"FC.freelanceTax({{income:{income},industry:'programmer',payYear:{pay_year}}})")
        checks.append((f"프리랜서 {income/10000:.0f}만 {tag} 필요경비", s["expense"], exp, 0))
        checks.append((f"프리랜서 {income/10000:.0f}만 {tag} 결정세액", s["totalTax"], total, 0))
        checks.append((f"프리랜서 {income/10000:.0f}만 {tag} 정산(환급−)", s["refund"] - s["additional"], settle, 0))
        checks.append((f"프리랜서 {income/10000:.0f}만 {tag} 세율", s["withholdingRatePct"], 3.3 if pay_year == 2026 else 2.2, 0.001))

exp, total, settle = freelance_py(30_000_000, dependents=2, pay_year=2026)
s = js("FC.freelanceTax({income:30000000,industry:'programmer',dependents:2,payYear:2026})")
checks.append(("프리랜서 3천·부양 2명·2026년 환급", s["refund"], settle, 0))
exp, total, settle = freelance_py(30_000_000, dependents=2, pay_year=2027)
s = js("FC.freelanceTax({income:30000000,industry:'programmer',dependents:2,payYear:2027})")
checks.append(("프리랜서 3천·부양 2명·2027년 환급", s["refund"], settle, 0))
exp, total, settle = freelance_py(30_000_000, pay_year=2027, special=True)
s = js("FC.freelanceTax({income:30000000,industry:'programmer',payYear:2027,specialWithholding:true})")
checks.append(("프리랜서 3천·2027년 3.3% 유지 정산", s["refund"] - s["additional"], settle, 0))
checks.append(("프리랜서 3천·2027년 3.3% 유지 기납부", s["prepaidTotal"], 990000, 0))

# 17) 해외직구 관세·부가세 (파이썬 독립 재계산)
import math

DUTY_CAT = {
    "apparel": (0.13, 0.18), "goods8": (0.08, 0.15), "beauty": (0.08, 0.15),
    "health": (0.08, 0.15), "computer": (0.08, 0.15), "zero": (0.0, 0.10),
}

def duty_round(x):
    return int(math.floor(x + 0.5))

def duty_py(price, currency, shipping, insurance, method, origin, category, rate):
    basic, simple = DUTY_CAT[category]
    to_usd = (1 / rate) if currency == "KRW" else 1
    goods_usd = price * to_usd
    ship_usd = shipping * to_usd
    ins_usd = insurance * to_usd
    limit = 200 if (method == "express" and origin == "us") else 150
    if goods_usd <= limit:
        return dict(exempt=True, taxable=0, duty=0, vat=0, total=0, collected=0, rate=None)
    taxable = duty_round((goods_usd + ship_usd + ins_usd) * rate)
    general = (method == "express" and goods_usd > 2000) or (method == "postal" and goods_usd > 1000)
    if general or method == "express":
        duty = duty_round(taxable * basic)
        vat = duty_round((taxable + duty) * 0.10)
        total = duty + vat
        rate_used = basic
    elif basic == 0:
        duty = 0
        vat = duty_round(taxable * 0.10)
        total = vat
        rate_used = 0.10
    else:
        duty = duty_round(taxable * simple)
        vat = 0
        total = duty
        rate_used = simple
    collected = 0 if (0 < total < 10000) else total
    return dict(exempt=False, taxable=taxable, duty=duty, vat=vat, total=total, collected=collected, rate=rate_used)


duty_cases = [
    (150, "USD", 30, 5, "express", "general", "apparel", 1350),
    (150.01, "USD", 30, 0, "express", "general", "apparel", 1350),
    (200, "USD", 20, 0, "express", "us", "apparel", 1350),
    (180, "USD", 20, 0, "express", "us", "apparel", 1350),
    (180, "USD", 20, 0, "express", "general", "apparel", 1350),
    (180, "USD", 20, 0, "postal", "us", "apparel", 1350),
    (180, "USD", 20, 0, "postal", "general", "apparel", 1350),
    (180, "USD", 20, 0, "postal", "general", "beauty", 1350),
    (180, "USD", 20, 0, "postal", "general", "zero", 1350),
    (200, "USD", 10, 0, "express", "general", "zero", 1350),
    (151, "USD", 0, 0, "express", "general", "apparel", 500),
    (151, "USD", 0, 0, "postal", "general", "zero", 500),
    (250000, "KRW", 30000, 0, "express", "general", "apparel", 1350),
    (1500, "USD", 0, 0, "postal", "general", "apparel", 1350),
    (2500, "USD", 0, 0, "express", "general", "apparel", 1350),
    (60, "USD", 5, 0, "postal", "general", "goods8", 1400),
    (350, "USD", 25, 5, "express", "general", "computer", 1380),
]
for price, cur, ship, ins, method, origin, cat, rate in duty_cases:
    exp = duty_py(price, cur, ship, ins, method, origin, cat, rate)
    s = js("FC.dutyCalc({price:%s,currency:'%s',shipping:%s,insurance:%s,method:'%s',origin:'%s',category:'%s',exchangeRate:%s})" %
           (price, cur, ship, ins, method, origin, cat, rate))
    tag = f"{cur} {price}·{method}·{origin}·{cat}·{rate}"
    checks.append((f"직구 면세 여부 ({tag})", 1 if s["exempt"] else 0, 1 if exp["exempt"] else 0, 0))
    checks.append((f"직구 과세가격 ({tag})", s["taxableValueKrw"], exp["taxable"], 0))
    checks.append((f"직구 관세 ({tag})", s["duty"], exp["duty"], 0))
    checks.append((f"직구 부가세 ({tag})", s["vat"], exp["vat"], 0))
    checks.append((f"직구 총액 ({tag})", s["total"], exp["total"], 0))
    checks.append((f"직구 징수액 ({tag})", s["collected"], exp["collected"], 0))

# 16) 증여세 (파이썬 독립 재계산)
def gift_py(amount, limit, marriage=False, skip=0.0, prior=0):
    combined = prior + amount
    ded = min(combined, limit)
    if marriage and combined > limit:
        ded += min(100_000_000, combined - limit)
    taxable = max(0, combined - ded)
    gb = [(100_000_000, 0.10, 0), (500_000_000, 0.20, 10_000_000), (1_000_000_000, 0.30, 60_000_000),
          (3_000_000_000, 0.40, 160_000_000), (float("inf"), 0.50, 460_000_000)]
    tax = 0
    for up, rate, prog in gb:
        if taxable <= up:
            tax = round(max(0, taxable * rate - prog))
            break
    if taxable < 500_000:
        tax = 0
    tb = int(round(tax * (1 + skip)))
    return tb - round(tb * 0.03)

for amt, lim, mar, skip, prior, label in [
    (300_000_000, 50_000_000, False, 0.0, 0, "성인 자녀 3억"),
    (300_000_000, 50_000_000, False, 0.30, 0, "손주 3억 30% 할증"),
    (100_000_000, 50_000_000, True, 0.0, 0, "혼인 자녀 1억"),
    (700_000_000, 600_000_000, False, 0.0, 0, "배우자 7억"),
]:
    js_rel = "childAdult" if lim == 50_000_000 else "spouse"
    js_skip = "true" if skip else "false"
    js_mar = "true" if mar else "false"
    s = js(f"FC.giftTax({{relation:'{js_rel}',giftAmount:{amt},marriageChild:{js_mar},generationSkip:{js_skip}}})")
    checks.append((f"증여세 {label}", s["finalTax"], gift_py(amt, lim, mar, skip, prior), 0))

# 18) 주휴수당 · 2026 최저임금 (파이썬 독립 재계산)
def jround(x):
    return int(math.floor(x + 0.5))


MIN_WAGE = {2026: (10320, 2156880), 2027: (10700, 2236300)}


def weekly_pay_py(hourly, days, hours, perfect=True, year=2026):
    mw_hour, mw_month = MIN_WAGE[year]
    weekly = days * hours
    eligible = perfect and weekly >= 15
    hol = min(8.0, weekly / 40 * 8) if eligible else 0.0
    hol_pay = jround(hol * hourly) if eligible else 0
    weekly_total = jround(weekly * hourly) + hol_pay
    monthly = jround((weekly + hol) * hourly * 365 / 12 / 7 / 10) * 10
    monthly209 = jround(hourly * 209)
    return {
        "eligible": eligible, "holidayHours": hol, "holidayPayWeekly": hol_pay,
        "weeklyTotal": weekly_total, "monthlyEstimate": monthly, "monthly209": monthly209,
        "meets": hourly >= mw_hour, "hourShort": max(0, mw_hour - hourly),
        "monthShort": max(0, mw_month - monthly209),
    }


WEEKLY_CASES = [
    (2026, 10320, 5, 8, True), (2026, 10320, 4, 6, True), (2026, 10320, 3, 5, True),
    (2026, 10320, 2, 5, True), (2026, 10320, 6, 8, True), (2026, 9000, 5, 8, True),
    (2026, 12000, 3, 4, True), (2026, 10320, 5, 8, False), (2026, 15000, 7, 7, True),
    (2027, 10700, 5, 8, True), (2027, 10700, 4, 6, True), (2027, 10700, 3, 5, True),
    (2027, 10700, 2, 5, True), (2027, 10700, 6, 8, True), (2027, 9000, 5, 8, True),
    (2027, 10700, 5, 8, False),
]
for year, hourly, days, hours, perfect in WEEKLY_CASES:
    exp = weekly_pay_py(hourly, days, hours, perfect, year)
    s = js("FC.weeklyHolidayPay({hourlyWage:%d,daysPerWeek:%d,hoursPerDay:%s,perfectAttendance:%s,year:%d})" %
           (hourly, days, hours, "true" if perfect else "false", year))
    tag = f"{year} 시급{hourly}·{days}일×{hours}h·개근{'Y' if perfect else 'N'}"
    checks.append((f"주휴 여부 ({tag})", 1 if s["eligible"] else 0, 1 if exp["eligible"] else 0, 0))
    checks.append((f"주휴 시간 ({tag})", s["holidayHours"], exp["holidayHours"], 0.000001))
    checks.append((f"주휴수당 주 ({tag})", s["holidayPayWeekly"], exp["holidayPayWeekly"], 0.5))
    checks.append((f"주급 합계 ({tag})", s["weeklyTotal"], exp["weeklyTotal"], 0))
    checks.append((f"월급 예상 ({tag})", s["monthlyEstimate"], exp["monthlyEstimate"], 0))
    checks.append((f"209시간 월급 ({tag})", s["monthly209"], exp["monthly209"], 0))
    checks.append((f"최저임금 충족 ({tag})", 1 if s["meetsMinimum"] else 0, 1 if exp["meets"] else 0, 0))
    checks.append((f"최저임금 시간당 부족 ({tag})", s["hourlyShortfall"], exp["hourShort"], 0))
    checks.append((f"최저임금 월 부족 ({tag})", s["monthlyShortfall"], exp["monthShort"], 0))

# 19) 연차 유급휴가 · 연차수당 (파이썬 독립 재계산)
import calendar
import datetime


def add_months_py(d, months):
    y = d.year + (d.month - 1 + months) // 12
    m = (d.month - 1 + months) % 12 + 1
    return datetime.date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def annual_leave_py(hire, ref, monthly=None, hourly=None, daily_hours=8):
    h = datetime.date.fromisoformat(hire)
    r = datetime.date.fromisoformat(ref)
    total_months = 0
    while total_months < 1200 and add_months_py(h, total_months + 1) <= r:
        total_months += 1
    years = total_months // 12
    if years < 1:
        accrued = min(11, total_months)
    else:
        accrued = min(25, 15 + (years - 1) // 2)
    if monthly is not None:
        hw, dh = monthly / 209, 8
    else:
        hw, dh = hourly, daily_hours
    return total_months, accrued, jround(hw * dh), jround(hw * dh * accrued)


for hire, ref, monthly, hourly, dh in [
    ("2023-01-01", "2026-12-31", 3_000_000, None, 8),
    ("2026-03-15", "2026-12-31", None, 12_000, 8),
    ("2015-03-02", "2026-12-31", 3_000_000, None, 8),
    ("2026-01-31", "2026-02-28", None, 10_000, 8),
    ("2000-01-01", "2026-12-31", 3_000_000, None, 8),
    ("2022-06-10", "2026-12-31", None, 15_000, 7),
]:
    tm, acc, daily, allow = annual_leave_py(hire, ref, monthly, hourly, dh)
    if monthly is not None:
        call = "FC.annualLeave({hireDate:'%s',refDate:'%s',wageType:'monthly',monthlyWage:%d})" % (hire, ref, monthly)
    else:
        call = "FC.annualLeave({hireDate:'%s',refDate:'%s',wageType:'hourly',hourlyWage:%d,dailyHours:%s})" % (hire, ref, hourly, dh)
    s = js(call)
    tag = f"{hire}→{ref}"
    checks.append((f"연차 경과 개월 ({tag})", s["totalServiceMonths"], tm, 0))
    checks.append((f"연차 발생 일수 ({tag})", s["accruedDays"], acc, 0))
    checks.append((f"연차 1일 통상임금 ({tag})", s["dailyWage"], daily, 0))
    checks.append((f"연차수당 전액 ({tag})", s["allowance"], allow, 0))

# 20) 글자수 세기 (파이썬 독립 재계산)
def char_count_py(text):
    no_sp = sum(1 for c in text if not (c.isspace()))
    words = len(text.split()) if text.strip() else 0
    lines = 0 if text == "" else len(text.splitlines()) if not text.endswith("\n") else len(text.splitlines()) + 1
    lines = 0 if text == "" else text.count("\n") + 1
    sentences = 0
    if text.strip():
        parts = re.split(r"[.!?。！？…]+", text)
        sentences = sum(1 for p in parts if p.replace(" ", "").replace("\n", "").replace("\r", "").replace("\t", "") != "")
        if sentences == 0:
            sentences = 1
    return {
        "charsWithSpace": len(text), "charsNoSpace": no_sp,
        "utf8Bytes": len(text.encode("utf-8")),
        "eucKrBytes": sum(1 if ord(c) <= 0x7F else 2 for c in text),
        "words": words, "lines": lines, "sentences": sentences,
        "readingSeconds": math.ceil(no_sp / 500 * 60) if no_sp else 0,
    }


import re

for text in [
    "안녕하세요. Hello world!\n둘째 줄 😀",
    "한글\n\nABC 123? 네.",
    "",
    "   \n  ",
    "가나다라마바사 아자차카 타파하... 끝!",
    "자기소개서 지원 동기: 보안 관제 경력 5년. SOP 개선 30%.",
]:
    exp = char_count_py(text)
    s = js("FC.charCount(%s)" % json.dumps(text, ensure_ascii=False))
    tag = repr(text[:14])
    for key, label in [("charsWithSpace", "공백 포함"), ("charsNoSpace", "공백 제외"), ("utf8Bytes", "UTF-8"),
                       ("eucKrBytes", "EUC-KR"), ("words", "단어"), ("lines", "줄"),
                       ("sentences", "문장"), ("readingSeconds", "읽기초")]:
        checks.append((f"글자수 {label} ({tag})", s[key], exp[key], 0))

# 21) 월세 세액공제 (2026년 귀속, 조세특례제한법 §95의2 — 파이썬 독립 재계산)
def rent_py(salary, monthly, months=12):
    annual = monthly * months
    if salary <= 0 or salary > 80_000_000:
        return {"eligible": False, "credit": 0, "capped": min(annual, 10_000_000)}
    rate = 0.17 if salary <= 55_000_000 else 0.15
    capped = min(annual, 10_000_000)
    return {"eligible": True, "credit": int(capped * rate), "capped": capped}


for salary, monthly, months in [
    (50_000_000, 700_000, 12), (60_000_000, 900_000, 12), (55_000_000, 500_000, 12),
    (55_000_001, 500_000, 12), (80_000_000, 1_000_000, 12), (80_000_001, 500_000, 12),
    (30_000_000, 400_000, 6), (40_000_000, 600_000, 0),
]:
    exp = rent_py(salary, monthly, months)
    s = js("FC.rentDeduction({totalSalary:%d,monthlyRent:%d,months:%d})" % (salary, monthly, months))
    tag = f"{salary/10000:.0f}만·월{monthly/10000:.0f}만×{months}"
    checks.append((f"월세공제 대상 ({tag})", 1 if s["eligible"] else 0, 1 if exp["eligible"] else 0, 0))
    checks.append((f"월세공제 대상월세 ({tag})", s["cappedRent"], exp["capped"], 0))
    checks.append((f"월세 세액공제 ({tag})", s["credit"], exp["credit"], 0))

# 22) 연장·야간·휴일근로 가산수당 (근로기준법 §56 — 파이썬 독립 재계산)
def overtime_py(hourly, ot, night, h8, hover, five=True):
    if five:
        return {
            "overtime": jround(ot * hourly * 1.5), "night": jround(night * hourly * 0.5),
            "holiday8": jround(h8 * hourly * 1.5), "holidayOver": jround(hover * hourly * 2.0),
            "total": jround(ot * hourly * 1.5) + jround(night * hourly * 0.5) + jround(h8 * hourly * 1.5) + jround(hover * hourly * 2.0),
        }
    return {
        "overtime": jround(ot * hourly), "night": 0,
        "holiday8": jround(h8 * hourly), "holidayOver": jround(hover * hourly),
        "total": jround((ot + h8 + hover) * hourly),
    }


for hourly, ot, night, h8, hover, five in [
    (12000, 10, 4, 8, 2, True), (10320, 8, 0, 0, 0, True), (10700, 0, 0, 8, 0, True),
    (10000, 0, 0, 0, 3, True), (12000, 10, 4, 8, 2, False), (9000, 2, 2, 4, 0, True),
]:
    exp = overtime_py(hourly, ot, night, h8, hover, five)
    s = js("FC.overtimePay({wageMode:'hourly',hourlyWage:%d,overtimeHours:%s,nightHours:%s,holidayHours8:%s,holidayHoursOver:%s,fiveOrMore:%s})" %
           (hourly, ot, night, h8, hover, "true" if five else "false"))
    tag = f"시급{hourly}·{ot}/{night}/{h8}/{hover}·{'5인↑' if five else '5인↓'}"
    checks.append((f"가산 연장 ({tag})", s["amounts"]["overtime"], exp["overtime"], 0))
    checks.append((f"가산 야간 ({tag})", s["amounts"]["night"], exp["night"], 0))
    checks.append((f"가산 휴일8h ({tag})", s["amounts"]["holiday8"], exp["holiday8"], 0))
    checks.append((f"가산 휴일초과 ({tag})", s["amounts"]["holidayOver"], exp["holidayOver"], 0))
    checks.append((f"가산 총액 ({tag})", s["totalPay"], exp["total"], 0))

# 23) 연봉 실수령액 2027년 4대보험 (파이썬 독립 재계산)
def salary2027_py(annual, nontax=0):
    monthly = annual / 12
    taxable = max(0, monthly - nontax)
    base = min(6_590_000, max(410_000, int(taxable // 1000) * 1000))
    pension = int(base * 0.05 // 10) * 10
    health = max(20_160 // 2, int(taxable * 0.03595 // 10) * 10)
    ltc = int(health * 0.1390)
    employment = int(taxable * 0.01 // 10) * 10
    return {"pension": pension, "health": health, "ltc": ltc, "employment": employment}


for annual, nontax in [(30_000_000, 200_000), (50_000_000, 0), (120_000_000, 200_000), (36_000_000, 0)]:
    exp = salary2027_py(annual, nontax)
    s = js("FC.salaryNet({annualSalary:%d,nontaxableMonthly:%d,dependents:0,year:2027})" % (annual, nontax))
    tag = f"연봉{annual/10000:.0f}만"
    checks.append((f"실수령 국민연금 ({tag})", s["pension"], exp["pension"], 0))
    checks.append((f"실수령 건강보험 ({tag})", s["health"], exp["health"], 0))
    checks.append((f"실수령 장기요양 ({tag})", s["ltc"], exp["ltc"], 0))
    checks.append((f"실수령 고용보험 ({tag})", s["employment"], exp["employment"], 0))

# 24) 주택청약 가점 (파이썬 독립 재계산)
def subscription_py(no_house, dependents, account, spouse=0.0, under30=False):
    if under30:
        nh = 0
    elif no_house < 1:
        nh = 2
    else:
        nh = min(32, 2 + 2 * int(no_house))
    dep = min(35, 5 + 5 * dependents)
    def acc(y):
        if y < 0.5:
            return 1
        if y < 1:
            return 2
        return min(17, 2 + int(y))
    own = acc(account)
    bonus = min(3, acc(spouse * 0.5)) if spouse > 0 else 0
    return nh, dep, own, bonus, min(17, own + bonus), nh + dep + min(17, own + bonus)

for nh, dep, acc, sp, u30 in [(8, 2, 10, 0, False), (3, 0, 0.4, 0, True), (15, 6, 14, 10, False), (0.8, 1, 0.6, 3, False), (4.9, 4, 2.2, 0, False)]:
    exp = subscription_py(nh, dep, acc, sp, u30)
    s = js("FC.subscriptionScore({noHouseYears:%s,dependents:%d,accountYears:%s,spouseAccountYears:%s,under30Single:%s})" %
           (nh, dep, acc, sp, "true" if u30 else "false"))
    tag = f"{nh}년·{dep}명·{acc}년·배우자{sp}·30미만{'Y' if u30 else 'N'}"
    checks.append((f"청약 무주택 ({tag})", s["noHouseScore"], exp[0], 0))
    checks.append((f"청약 부양가족 ({tag})", s["dependentScore"], exp[1], 0))
    checks.append((f"청약 통장 ({tag})", s["accountScore"], exp[5] - exp[0] - exp[1], 0))
    checks.append((f"청약 총점 ({tag})", s["totalScore"], exp[5], 0))

# 25) 전기요금 누진세 (파이썬 독립 재계산)
def elec_py(usage, voltage="low", season="other"):
    base = {"low": [910, 1600, 7300], "high": [730, 1260, 6060]}[voltage]
    rate = {"low": [120.0, 214.6, 307.3], "high": [105.0, 174.0, 242.3]}[voltage]
    sup = {"low": 736.2, "high": 601.3}[voltage]
    lim = [300, 450] if season == "summer" else [200, 400]
    u1 = min(usage, lim[0])
    u2 = min(max(usage - lim[0], 0), lim[1] - lim[0])
    sup_season = season in ("summer", "winter")
    if sup_season:
        u3 = min(max(usage - lim[1], 0), max(0, 1000 - lim[1]))
        us = max(usage - 1000, 0)
    else:
        u3 = max(usage - lim[1], 0)
        us = 0
    tier = 0 if usage <= lim[0] else (1 if usage <= lim[1] else 2)
    raw = u1 * rate[0] + u2 * rate[1] + u3 * rate[2] + us * sup
    usage_charge = int(math.floor(raw))
    climate = int(math.floor(usage * 9.0))
    fuel = int(math.floor(usage * 5.0))
    subtotal = base[tier] + usage_charge + climate + fuel
    vat = int(math.floor(subtotal * 0.10 + 0.5))
    fund = int(math.floor((subtotal * 0.027) / 10)) * 10
    bill = int(math.floor((subtotal + vat + fund) / 10)) * 10
    return dict(tier=tier, base=base[tier], usage=usage_charge, climate=climate, fuel=fuel, subtotal=subtotal, vat=vat, fund=fund, bill=bill, us=us)

for usage, volt, season in [(350, "low", "other"), (350, "low", "summer"), (400, "low", "other"), (401, "low", "other"),
                            (350, "high", "other"), (1200, "low", "winter"), (1200, "low", "summer"), (1000, "low", "winter"),
                            (200, "low", "summer"), (300, "low", "summer"), (450, "high", "summer"), (1200, "low", "other")]:
    exp = elec_py(usage, volt, season)
    s = js("FC.electricityBill({usage:%d,voltage:'%s',season:'%s'})" % (usage, volt, season))
    tag = f"{usage}kWh·{volt}·{season}"
    checks.append((f"전기요금 기본요금 ({tag})", s["baseFee"], exp["base"], 0))
    checks.append((f"전기요금 전력량요금 ({tag})", s["usageCharge"], exp["usage"], 0))
    checks.append((f"전기요금 기후환경 ({tag})", s["climateCharge"], exp["climate"], 0))
    checks.append((f"전기요금 연료비 ({tag})", s["fuelCharge"], exp["fuel"], 0))
    checks.append((f"전기요금계 ({tag})", s["subtotal"], exp["subtotal"], 0))
    checks.append((f"전기요금 부가세 ({tag})", s["vat"], exp["vat"], 0))
    checks.append((f"전기요금 전력기금 ({tag})", s["fund"], exp["fund"], 0))
    checks.append((f"전기요금 청구액 ({tag})", s["bill"], exp["bill"], 0))

# 26) ISA 절세 (파이썬 독립 재계산)
def rhu(x):
    return int(math.floor(x + 0.5))

def isa_py(principal, rate, years, limit):
    profit = rhu(principal * ((1 + rate / 100) ** years - 1))
    general_tax = rhu(profit * 0.154) if profit > 0 else 0
    isa_tax = rhu(max(0, profit - limit) * 0.099) if profit > 0 else 0
    return profit, general_tax, isa_tax, general_tax - isa_tax

for principal, rate, years, atype, limit in [
    (30_000_000, 4, 3, "general", 2_000_000), (30_000_000, 4, 3, "lowIncome", 4_000_000),
    (10_000_000, 3.5, 5, "general", 2_000_000), (50_000_000, 5, 3, "lowIncome", 4_000_000),
    (20_000_000, 2.0, 3, "general", 2_000_000),
]:
    profit, gtax, itax, saving = isa_py(principal, rate, years, limit)
    s = js("FC.isaTaxCompare({accountType:'%s',principal:%d,annualRate:%s,years:%d})" % (atype, principal, rate, years))
    tag = f"{principal/10000:.0f}만·{rate}%·{years}년·{atype}"
    checks.append((f"ISA 순이익 ({tag})", s["profit"], profit, 0))
    checks.append((f"ISA 일반계좌 세금 ({tag})", s["generalAccountTax"], gtax, 0))
    checks.append((f"ISA 세금 ({tag})", s["chosen"]["tax"], itax, 0))
    checks.append((f"ISA 절세액 ({tag})", s["saving"], saving, 0))

# 27) 퇴직금 vs IRP 연금 (파이썬 독립 재계산)
def severance_tax_py(pay, years):
    y = max(1, int(years))
    if y <= 5:
        ded = 1_000_000 * y
    elif y <= 10:
        ded = 5_000_000 + 2_000_000 * (y - 5)
    elif y <= 20:
        ded = 15_000_000 + 2_500_000 * (y - 10)
    else:
        ded = 40_000_000 + 3_000_000 * (y - 20)
    income = max(0, pay - ded)
    conv = income / y * 12
    if conv <= 8_000_000:
        cded = conv
    elif conv <= 70_000_000:
        cded = 8_000_000 + (conv - 8_000_000) * 0.4
    elif conv <= 120_000_000:
        cded = 32_000_000 + (conv - 70_000_000) * 0.2
    else:
        cded = 42_000_000 + (conv - 120_000_000) * 0.1
    base = max(0, conv - cded)
    tax = rhu(income_tax_py(base) * y / 12)
    local = rhu(tax * 0.10)
    return tax, local, tax + local

def irp_py(gross, years, n, ret, age):
    t, l, total = severance_tax_py(gross, years)
    ratio = 0.70 if n <= 10 else (0.60 if n <= 20 else 0.50)
    dt = rhu(t * ratio)
    dl = rhu(dt * 0.10)
    r = ret / 100
    annual = gross / n if r == 0 else gross * r / (1 - (1 + r) ** (-n))
    tp = rhu(annual * n)
    earn = max(0, tp - gross)
    pr = 0.05 if age < 70 else (0.04 if age < 80 else 0.03)
    et = rhu(earn * pr)
    return total, dt + dl, dt + dl + et, earn, et, tp, tp - (dt + dl + et)

for gross, years, n, ret, age in [
    (30_000_000, 10, 10, 3.5, 60), (30_000_000, 10, 15, 0, 60), (30_000_000, 10, 21, 0, 75),
    (50_000_000, 20, 12, 4.0, 65), (15_000_000, 3, 5, 5.0, 80),
]:
    lt, dtot, itot, earn, et, tp, net = irp_py(gross, years, n, ret, age)
    s = js("FC.severanceIrpCompare({severancePay:%d,serviceYears:%s,pensionYears:%d,annualReturn:%s,startAge:%d})" % (gross, years, n, ret, age))
    tag = f"{gross/10000:.0f}만·{years}년·{n}년수령·{ret}%·{age}세"
    checks.append((f"퇴직금 일시금 세금 ({tag})", s["lumpSumTax"], lt, 0))
    checks.append((f"IRP 퇴직소득세 감면 후 ({tag})", s["deferredTotal"], dtot, 0))
    checks.append((f"IRP 운용수익 ({tag})", s["earnings"], earn, 3))
    checks.append((f"IRP 운용수익세 ({tag})", s["earningsTax"], et, 2))
    checks.append((f"IRP 총세금 ({tag})", s["irpTaxTotal"], itot, 3))
    checks.append((f"IRP 세후 수령 ({tag})", s["irpNet"], net, 3))

# 28) 자동차 할부·리스·장기렌트 (파이썬 독립 재계산)
def car_fin_py(price, ctype, cc, months, down, irate, lease_m, rent_m, resid_rate, lease_end, ins, maint, fuel):
    ct = {"sedan": (0.07, 0, False), "compact": (0.04, 750_000, False), "ev": (0.07, 900_000, True),
          "hydrogen": (0.07, 1_400_000, True), "van": (0.05, 0, False)}[ctype]
    rate, exemption, flat = ct
    acq_base = price / 1.1
    gross_tax = int(math.floor(acq_base * rate / 10)) * 10
    acq = max(0, gross_tax - min(gross_tax, exemption))
    def cartax(age):
        if flat:
            d = 100_000
        else:
            per = 80 if cc <= 1000 else (140 if cc <= 1600 else 200)
            n = min(max(age, 2), 12)
            disc = min(0.5, (n - 2) * 0.05) if n >= 3 else 0
            d = cc * per * (1 - disc)
        return int(math.floor(d + d * 0.3 + 0.5))
    yt = months / 12
    full = int(math.floor(yt))
    car_tax_sum = sum(cartax(y) for y in range(1, full + 1))
    frac = yt - full
    if frac > 0:
        car_tax_sum += int(math.floor(cartax(full + 1) * frac + 0.5))
    principal = max(0, price - down)
    rm = irate / 100 / 12
    inst_m = 0 if principal <= 0 else (principal / months if rm == 0 else principal * rm / (1 - (1 + rm) ** (-months)))
    inst_m = rhu(inst_m)
    residual = rhu(price * resid_rate / 100)
    run = ins * yt + car_tax_sum + maint * yt + fuel * yt
    inst_tco = down + acq + inst_m * months + run - residual
    buy_tax = 0
    if lease_end == "buy":
        bb = residual / 1.1
        bg = int(math.floor(bb * rate / 10)) * 10
        buy_tax = max(0, bg - min(bg, exemption))
    lease_tco = lease_m * months + run + buy_tax
    rent_tco = rent_m * months + fuel * yt
    return dict(acq=acq, car_tax=car_tax_sum, inst_m=inst_m, residual=residual, inst_tco=int(inst_tco),
                lease_tco=int(lease_tco), rent_tco=int(rent_tco), buy_tax=buy_tax)

CAR_CASES = [
    (40_000_000, "sedan", 1998, 48, 8_000_000, 5.5, 580_000, 650_000, 45, "return", 1_100_000, 600_000, 1_800_000),
    (40_000_000, "ev", 0, 36, 0, 5.5, 500_000, 600_000, 45, "buy", 1_000_000, 500_000, 1_000_000),
    (30_000_000, "compact", 998, 60, 3_000_000, 4.9, 380_000, 450_000, 40, "return", 900_000, 400_000, 1_200_000),
    (35_000_000, "sedan", 1598, 48, 5_000_000, 6.0, 520_000, 560_000, 50, "buy", 1_200_000, 700_000, 1_500_000),
    (60_000_000, "hydrogen", 0, 60, 10_000_000, 5.0, 900_000, 990_000, 40, "return", 1_500_000, 800_000, 2_000_000),
]
for case in CAR_CASES:
    exp = car_fin_py(*case)
    s = js("FC.carFinanceCompare({price:%d,carType:'%s',cc:%d,months:%d,downPayment:%d,installmentRate:%s,leaseMonthly:%d,rentMonthly:%d,residualRate:%d,leaseEnd:'%s',insuranceAnnual:%d,maintenanceAnnual:%d,fuelAnnual:%d})" %
           (case[0], case[1], case[2], case[3], case[4], case[5], case[6], case[7], case[8], case[9], case[10], case[11], case[12]))
    tag = f"{case[0]/10000:.0f}만·{case[1]}·{case[3]}개월·{case[9]}"
    checks.append((f"자동차 취득세 ({tag})", s["acquisitionTax"], exp["acq"], 0))
    checks.append((f"자동차세 합계 ({tag})", s["carTaxSum"], exp["car_tax"], 0))
    checks.append((f"할부 월납입 ({tag})", s["instMonthly"], exp["inst_m"], 0))
    checks.append((f"만기 잔존가치 ({tag})", s["residualValue"], exp["residual"], 0))
    checks.append((f"할부 TCO ({tag})", s["instTco"], exp["inst_tco"], 2))
    checks.append((f"리스 TCO ({tag})", s["leaseTco"], exp["lease_tco"], 2))
    checks.append((f"장기렌트 TCO ({tag})", s["rentTco"], exp["rent_tco"], 2))
    checks.append((f"리스 인수 취득세 ({tag})", s["leaseAcqTaxOnBuy"], exp["buy_tax"], 0))

# 29) 만나이·날짜 차이·영업일 (파이썬 독립 재계산)
import datetime as _dt

def man_age_py(birth, base):
    b = _dt.date.fromisoformat(birth); t = _dt.date.fromisoformat(base)
    y = t.year - b.year; m = t.month - b.month; d = t.day - b.day
    if d < 0:
        m -= 1
        pm = t.month - 1 or 12
        py = t.year if t.month > 1 else t.year - 1
        d += (_dt.date(py + (1 if pm == 12 else 0), (pm % 12) + 1, 1) - _dt.timedelta(days=1)).day
    if m < 0:
        y -= 1; m += 12
    return y, m, d

for birth, base in [("1990-01-01", "2027-01-02"), ("1990-01-01", "2027-01-01"), ("2000-01-01", "2027-01-02"), ("1990-12-31", "2027-01-01")]:
    exp = man_age_py(birth, base)
    r = js(f"FC.manAge('{birth}','{base}')")
    checks.append((f"만나이 {birth}@{base}", r["years"], exp[0], 0))
    checks.append((f"만나이 월 {birth}@{base}", r["months"], exp[1], 0))
    checks.append((f"만나이 일 {birth}@{base}", r["days"], exp[2], 0))

for a, b in [("2027-01-01", "2027-03-01"), ("2026-12-31", "2027-01-02"), ("2024-02-28", "2024-03-01")]:
    exp_days = (_dt.date.fromisoformat(b) - _dt.date.fromisoformat(a)).days
    checks.append((f"날짜 차이 {a}~{b}", js(f"FC.dateDiff('{a}','{b}')")["days"], exp_days, 0))
    checks.append((f"D-day {b}@{a}", js(f"FC.dday('{b}','{a}')")["days"], exp_days, 0))

def add_biz_py(start, n):
    cur = _dt.date.fromisoformat(start); step = 1 if n >= 0 else -1; left = abs(n)
    while left > 0:
        cur += _dt.timedelta(days=step)
        if cur.weekday() < 5:
            left -= 1
    return cur.isoformat()

for start, n in [("2027-01-02", 5), ("2027-01-04", 1), ("2027-01-04", -1), ("2027-12-30", 3)]:
    checks.append((f"영업일 {start}+{n}", js(f"FC.addBusinessDays('{start}',{n})")["date"] == add_biz_py(start, n), True, 0))

b_biz = js("FC.businessDaysBetween('2027-01-01','2027-01-31')")["absDays"]
exp_biz = sum(1 for i in range(1, 31) if (_dt.date(2027, 1, 1) + _dt.timedelta(days=i)).weekday() < 5)
checks.append(("영업일 사이 2027-01", b_biz, exp_biz, 0))

# 30) 퍼센트·부가세 (파이썬 독립 재계산)
checks.append(("퍼센트 100000의 15%", js("FC.percentOf(100000,15)"), 100000 * 15 / 100, 0))
checks.append(("증감률 100000→120000", js("FC.percentChange(100000,120000)"), 20.0, 1e-9))
checks.append(("증감률 120000→100000", js("FC.percentChange(120000,100000)"), (100000 - 120000) / 120000 * 100, 1e-9))
checks.append(("할인가 50000 20%", js("FC.discountPrice(50000,20)"), 40000.0, 0))
checks.append(("중복 할인 50000 20%+10%", js("FC.stackedDiscount(50000,[20,10])"), 50000 * 0.8 * 0.9, 1e-9))
checks.append(("비율 30000/200000", js("FC.ratioPct(30000,200000)"), 15.0, 1e-9))
checks.append(("전체 역산 30000=15%", js("FC.valueFromPct(30000,15)"), 200000.0, 1e-9))
for mode, amt in [("exclusive", 1000000), ("exclusive", 333333), ("inclusive", 1100000), ("inclusive", 10000), ("inclusive", 1234500)]:
    r = js(f"FC.vatCalc({{mode:'{mode}',amount:{amt}}})")
    if mode == "exclusive":
        exp_supply = amt; exp_vat = round(amt * 0.1); exp_total = exp_supply + exp_vat
    else:
        exp_total = amt; exp_supply = round(amt / 1.1); exp_vat = exp_total - exp_supply
    checks.append((f"부가세 {mode} {amt} 공급가액", r["supply"], exp_supply, 0))
    checks.append((f"부가세 {mode} {amt} 세액", r["vat"], exp_vat, 0))
    checks.append((f"부가세 {mode} {amt} 합계", r["total"], exp_total, 0))

# 31) 단위 변환 (파이썬 독립 재계산)
checks.append(("25평→㎡", js("FC.unitConvert('area',25,'pyeong','m2')"), 25 * 400 / 121, 1e-9))
checks.append(("84㎡→평", js("FC.unitConvert('area',84,'m2','pyeong')"), 84 * 121 / 400, 1e-9))
checks.append(("1in→cm", js("FC.unitConvert('length',1,'in','cm')"), 2.54, 1e-12))
checks.append(("1mile→km", js("FC.unitConvert('length',1,'mile','km')"), 1.609344, 1e-12))
checks.append(("1lb→kg", js("FC.unitConvert('weight',1,'lb','kg')"), 0.45359237, 1e-12))
checks.append(("100℃→℉", js("FC.unitConvert('temp',100,'C','F')"), 212.0, 1e-9))
checks.append(("32℉→℃", js("FC.unitConvert('temp',32,'F','C')"), 0.0, 1e-9))
checks.append(("1m³→ft³", js("FC.unitConvert('volume',1,'m3','ft3')"), 1 / 0.028316846592, 1e-9))
cbm = js("FC.cbmCalc(50,40,30,'cm')")
checks.append(("CBM 50·40·30cm", cbm["m3"], 0.06, 1e-12))
checks.append(("CBM 리터", cbm["liters"], 60.0, 1e-9))

# 32) BMI·BMR·TDEE (파이썬 독립 재계산)
for h, w, age, male, factor in [(170, 70, 30, True, 1.375), (165, 60, 28, False, 1.55), (180, 95, 45, True, 1.2)]:
    r = js(f"FC.bmiCalc({{heightCm:{h},weightKg:{w},age:{age},gender:'{'male' if male else 'female'}',activityLevel:'x'}})")
    exp_bmi = round(w / (h / 100) ** 2, 1)
    exp_bmr = round(10 * w + 6.25 * h - 5 * age + (5 if male else -161))
    checks.append((f"BMI {h}·{w}", r["bmi"], exp_bmi, 0))
    checks.append((f"BMR {h}·{w}·{age}·{'남' if male else '여'}", r["bmr"], exp_bmr, 0))

# 33) GPA (파이썬 독립 재계산)
MAP45 = {"A+": 4.5, "A": 4.0, "B+": 3.5, "B": 3.0, "C+": 2.5, "C": 2.0, "D+": 1.5, "D": 1.0, "F": 0}
rows = [(3, "A+"), (3, "A"), (3, "B+"), (2, "B")]
exp_gpa = sum(c * MAP45[g] for c, g in rows) / sum(c for c, _ in rows)
r = js("FC.gpaCalc({scale:'4.5',mode:'grade',rows:[{credits:3,grade:'A+'},{credits:3,grade:'A'},{credits:3,grade:'B+'},{credits:2,grade:'B'}]})")
checks.append(("GPA 가중 4.5", r["weighted"], round(exp_gpa, 2), 0))
checks.append(("GPA 4.3 환산", r["gpa43"], round(exp_gpa / 4.5 * 4.3, 2), 0))
checks.append(("GPA 100점 환산", r["score100"], round(exp_gpa / 4.5 * 100, 1), 0))
r2 = js("FC.gpaCalc({scale:'4.3',mode:'score',rows:[{credit:3,score:92},{credit:2,score:85}]})")
exp2 = (3 * 92 + 2 * 85) / 5 / 100 * 4.3
checks.append(("GPA 4.3 점수입력", r2["weighted"], round(exp2, 2), 0))

# 34) 급여명세서 4대보험 (파이썬 독립 재계산, 2027년·2026년)
def payslip_ins_py(gross, nontax, year=2027):
    taxable = max(0, gross - nontax)
    if year == 2027:
        emp_rate = 0.010; ltc_ratio = 0.1390
    else:
        emp_rate = 0.009; ltc_ratio = 0.009448 / 0.0719
    pen_rate = 0.05 if year == 2027 else 0.0475
    base = int(taxable // 1000 * 1000)
    base = min(max(base, 410000), 6590000)
    pension = int(base * pen_rate // 10) * 10
    health = int(taxable * 0.03595 // 10) * 10
    if taxable * 0.0719 < 20160:
        health = 20160 // 2
    ltc = int(health * ltc_ratio)
    emp = int(taxable * emp_rate // 10) * 10
    return pension, health, ltc, emp

for gross, nontax, year in [(3500000, 200000, 2027), (3000000, 200000, 2027), (2800000, 0, 2026), (8000000, 200000, 2027)]:
    r = js(f"FC.payslipCheck({{year:{year},payMode:'monthly',monthlyGross:{gross},nontaxableMonthly:{nontax},dependents:1}})")
    pen, hea, ltc, emp = payslip_ins_py(gross, nontax, year)
    checks.append((f"급여명세서 국민연금 {gross}/{year}", r["expected"]["pension"], pen, 0))
    checks.append((f"급여명세서 건강보험 {gross}/{year}", r["expected"]["health"], hea, 0))
    checks.append((f"급여명세서 장기요양 {gross}/{year}", r["expected"]["ltc"], ltc, 1))
    checks.append((f"급여명세서 고용보험 {gross}/{year}", r["expected"]["employment"], emp, 0))
    sal = js(f"FC.salaryNet({{year:{year},annualSalary:{gross * 12},nontaxableMonthly:{nontax},dependents:1}})")
    checks.append((f"급여명세서 소득세=연봉계산기 {gross}/{year}", r["expected"]["incomeTax"], sal["incomeTax"], 0))
    checks.append((f"급여명세서 실수령=연봉계산기 {gross}/{year}", r["expected"]["netPay"], sal["netMonthly"], 0))

hr = js("FC.payslipCheck({year:2027,payMode:'hourly',hourlyWage:10700,monthlyHours:209,overtimeHours:10,nightHours:4,nontaxableMonthly:0})")
exp_hol = round(10700 * 8); exp_ot = round(10700 * 10 * 1.5); exp_nt = round(10700 * 4 * 0.5)
checks.append(("주휴수당 10,700×8h", hr["expected"]["holidayPay"], exp_hol, 0))
checks.append(("연장수당 10,700×10h×1.5", hr["expected"]["overtimePay"], exp_ot, 0))
checks.append(("야간수당 10,700×4h×0.5", hr["expected"]["nightPay"], exp_nt, 0))
checks.append(("시급 모드 총액", hr["expected"]["gross"], 10700 * 209 + exp_hol + exp_ot + exp_nt, 0))

# 35) 2026년 귀속 연말정산 4종 (파이썬 독립 재계산)
import math


def r0(x):
    return int(math.floor(x + 0.5))


def earned_ded_py(s):
    if s <= 5000000:
        d = s * 0.7
    elif s <= 15000000:
        d = 3500000 + (s - 5000000) * 0.4
    elif s <= 45000000:
        d = 7500000 + (s - 15000000) * 0.15
    elif s <= 100000000:
        d = 12000000 + (s - 45000000) * 0.05
    else:
        d = 14750000 + (s - 100000000) * 0.02
    return min(d, 20000000, s)


def inc_tax_py(base):
    brackets = [(14000000, 0.06, 0), (50000000, 0.15, 1260000), (88000000, 0.24, 5760000),
                (150000000, 0.35, 15440000), (300000000, 0.38, 19940000), (500000000, 0.40, 25940000),
                (1000000000, 0.42, 35940000), (10 ** 15, 0.45, 65940000)]
    base = max(0, base)
    for up, rate, prog in brackets:
        if base <= up:
            return base * rate - prog
    return 0


def earned_credit_py(tax, salary):
    tax = max(0, tax)
    credit = tax * 0.55 if tax <= 1300000 else 715000 + (tax - 1300000) * 0.3
    if salary <= 33000000:
        limit = 740000
    elif salary <= 70000000:
        limit = max(660000, 740000 - (salary - 33000000) * 0.008)
    elif salary <= 120000000:
        limit = max(500000, 660000 - (salary - 70000000) * 0.5)
    else:
        limit = max(200000, 500000 - (salary - 120000000) * 0.5)
    return r0(min(credit, limit))


def child_credit_py(n, birth=0):
    if n == 1:
        c = 250000
    elif n == 2:
        c = 550000
    elif n >= 3:
        c = 550000 + (n - 2) * 400000
    else:
        c = 0
    c += {0: 0, 1: 300000, 2: 500000, 3: 700000}.get(birth, 700000 if birth > 3 else 0)
    return c


def ins2026_py(salary):
    m = salary / 12
    if m <= 0:
        return 0, 0, 0
    base = min(max(math.floor(m / 1000) * 1000, 410000), 6590000)
    pension = math.floor(base * 0.0475 / 10) * 10 * 12
    health = math.floor(m * 0.03595 / 10) * 10
    if m * 0.0719 < 20160:
        health = 10080
    ltc = math.floor(health * (0.009448 / 0.0719))
    emp = math.floor(m * 0.009 / 10) * 10 * 12
    return pension, (health + ltc) * 12, emp


def medical_py(salary, general=0, special=0, premature=0, infertility=0, reimb=0):
    th = salary * 0.03
    g = max(0, general - reimb)
    reimb2 = max(0, reimb - general)
    s = max(0, special - reimb2)
    reimb3 = max(0, reimb2 - special)
    p = max(0, premature - reimb3)
    reimb4 = max(0, reimb3 - premature)
    i = max(0, infertility - reimb4)
    need = th
    cut = min(g, need); g -= cut; need -= cut
    cut = min(s, need); s -= cut; need -= cut
    cut = min(p, need); p -= cut; need -= cut
    cut = min(i, need); i -= cut; need -= cut
    g = min(g, 7000000)
    credit = math.floor(g * 0.15 + s * 0.15 + p * 0.20 + i * 0.30)
    return credit, credit + math.floor(credit * 0.10), g + s + p + i


def pension_py(salary, savings, irp, isa=0):
    base = min(min(savings, 6000000) + irp, 9000000)
    add = min(isa, min(math.floor(isa * 0.10), 3000000))
    eligible = base + add
    rate = 0.15 if salary <= 55000000 else 0.12
    credit = math.floor(eligible * rate)
    return credit, credit + math.floor(credit * 0.10), eligible


def donation_py(salary, hometown=0, disaster=False, special=0, general=0):
    earned = max(0, salary - earned_ded_py(salary)) if salary > 0 else 0
    hcap = min(20000000, earned) if salary > 0 else 20000000
    h = min(hometown, hcap)
    first = math.floor(min(h, 100000) * 100 / 110)
    second = r0(min(max(h - 100000, 0), 100000) * 0.40)
    third = r0(max(h - 200000, 0) * (0.30 if disaster else 0.15))
    hc = first + second + third
    sp = min(special, max(earned - h, 0)) if salary > 0 else special
    glimit = max(earned - h - sp, 0) * 0.30 if salary > 0 else general
    ge = min(general, glimit)
    gbase = sp + ge
    gc = math.floor(min(gbase, 10000000) * 0.15) + math.floor(max(gbase - 10000000, 0) * 0.30)
    total = hc + gc
    return total, total + math.floor(total * 0.10)


def rent_py2(salary, annual_rent):
    if salary <= 0 or salary > 80000000 or annual_rent <= 0:
        return 0
    rate = 0.17 if salary <= 55000000 else 0.15
    return math.floor(min(annual_rent, 10000000) * rate)


def refund_py(salary, dependents=1, child=0, birth=0, prepaid=0, card=0, rent_annual=0, pension_paid=0,
              medical=0, medical_type="general", hometown=0, disaster=False, special_don=0, general_don=0,
              pin=None, hin=None, ein=None):
    earned_ded = earned_ded_py(salary)
    earned = max(0, salary - earned_ded)
    if pin is None and hin is None and ein is None:
        pin, hin, ein = ins2026_py(salary)
    basic = 1500000 * (dependents if salary > 0 else 0)
    ins = pin + hin + ein
    applied = min(basic + ins + card, earned)
    tb = max(0, earned - applied)
    ct = r0(inc_tax_py(tb))
    ec = earned_credit_py(ct, salary)
    cc = child_credit_py(child, birth)
    if medical_type == "general":
        mc = medical_py(salary, general=medical)[0]
    elif medical_type == "special":
        mc = medical_py(salary, special=medical)[0]
    else:
        mc = medical_py(salary, infertility=medical)[0]
    rc = rent_py2(salary, rent_annual)
    pc = pension_py(salary, pension_paid, 0, 0)[0] if pension_paid > 0 else 0
    dc = donation_py(salary, hometown, disaster, special_don, general_don)[0]
    hc = donation_py(salary, hometown, disaster, 0, 0)[0] if hometown > 0 else 0
    gen_dc = dc - hc
    std_elig = salary > 0 and (hin + ein) == 0 and (mc + gen_dc) == 0 and rc == 0
    stdc = 130000 if std_elig else 0
    credits = ec + cc + mc + gen_dc + stdc + rc + pc + hc
    applied_c = min(credits, ct)
    det = max(0, ct - applied_c)
    return tb, ct, det, applied_c, credits - applied_c


for sal, ps, irp, isa in [(50000000, 6000000, 3000000, 0), (60000000, 6000000, 3000000, 30000000),
                          (40000000, 10000000, 0, 0), (60000000, 6000000, 3000000, 20000000)]:
    r = js(f"FC.pensionTax({{totalSalary:{sal},pensionSavings:{ps},irp:{irp},isaConversion:{isa}}})")
    cr, tot, elig = pension_py(sal, ps, irp, isa)
    checks.append((f"연금계좌 공제대상 {sal}/{ps}/{irp}/{isa}", r["eligible"], elig, 0))
    checks.append((f"연금계좌 소득세 공제 {sal}/{ps}/{irp}/{isa}", r["credit"], cr, 0))
    checks.append((f"연금계좌 지방세 포함 절세 {sal}/{ps}/{irp}/{isa}", r["totalSaving"], tot, 0))

for sal, g, s, p, i, reimb in [(40000000, 1500000, 2500000, 0, 0, 0), (50000000, 1000000, 2000000, 0, 0, 0),
                               (60000000, 0, 1000000, 0, 5000000, 0), (50000000, 10000000, 0, 0, 0, 0),
                               (30000000, 0, 500000, 2000000, 4000000, 0), (50000000, 3000000, 0, 0, 0, 500000),
                               (40000000, 2000000, 3000000, 1000000, 1000000, 2500000)]:
    r = js(f"FC.medicalDeduction({{totalSalary:{sal},general:{g},special:{s},premature:{p},infertility:{i},reimbursement:{reimb}}})")
    cr, tot, elig = medical_py(sal, g, s, p, i, reimb)
    checks.append((f"의료비 공제대상 {sal}/{g}/{s}/{p}/{i}/{reimb}", r["totalEligible"], elig, 0))
    checks.append((f"의료비 세액공제 {sal}/{g}/{s}/{p}/{i}/{reimb}", r["credit"], cr, 0))
    checks.append((f"의료비 지방세 포함 {sal}/{g}/{s}/{p}/{i}/{reimb}", r["totalSaving"], tot, 0))

for sal, h, dis, sp, ge in [(50000000, 100000, False, 0, 0), (50000000, 200000, False, 0, 0), (50000000, 1000000, False, 0, 0),
                            (50000000, 1000000, True, 0, 0), (50000000, 20000000, False, 0, 0),
                            (50000000, 0, False, 5000000, 5000000), (30000000, 0, False, 3000000, 8000000),
                            (100000000, 0, False, 5000000, 15000000), (50000000, 300000, False, 1000000, 2000000)]:
    r = js(f"FC.donationTax({{totalSalary:{sal},hometown:{h},disaster:{'true' if dis else 'false'},specialDonation:{sp},generalDonation:{ge}}})")
    cr, tot = donation_py(sal, h, dis, sp, ge)
    checks.append((f"기부금 세액공제 {sal}/{h}/{dis}/{sp}/{ge}", r["credit"], cr, 0))
    checks.append((f"기부금 지방세 포함 {sal}/{h}/{dis}/{sp}/{ge}", r["totalSaving"], tot, 0))

refund_cases = [
    dict(salary=50000000, dependents=1, child=0, birth=0, prepaid=3000000, card=3000000),
    dict(salary=50000000, dependents=2, child=2, birth=2, prepaid=2000000),
    dict(salary=20000000, dependents=1, prepaid=100000, pin=1000000, hin=0, ein=0),
    dict(salary=30000000, dependents=1, prepaid=50000, rent_annual=6000000, pension_paid=3000000,
         hometown=200000, special_don=1000000, general_don=1000000),
    dict(salary=70000000, dependents=1, prepaid=1000000, card=3000000),
]
for c in refund_cases:
    inp = {"totalSalary": c["salary"], "dependents": c.get("dependents", 1), "childCount": c.get("child", 0),
           "birthOrder": c.get("birth", 0), "prepaidMode": "direct", "prepaid": c.get("prepaid", 0),
           "cardDeduction": c.get("card", 0), "monthlyRent": c.get("rent_annual", 0),
           "pensionPaid": c.get("pension_paid", 0), "medicalAmount": c.get("medical", 0),
           "hometown": c.get("hometown", 0), "specialDonation": c.get("special_don", 0),
           "generalDonation": c.get("general_don", 0)}
    if "pin" in c:
        inp.update({"pensionInsurance": c["pin"], "healthInsurance": c["hin"], "employmentInsurance": c["ein"]})
    r = js("FC.yearendRefund(" + json.dumps(inp) + ")")
    tb, ct, det, appc, unused = refund_py(**c)
    label = f"연말정산 {c['salary']}/{c.get('dependents', 1)}/{c.get('child', 0)}/{c.get('prepaid', 0)}"
    checks.append((label + " 과세표준", r["taxBase"], tb, 0))
    checks.append((label + " 산출세액", r["calculatedTax"], ct, 0))
    checks.append((label + " 세액공제 반영", r["creditApplied"], appc, 0))
    checks.append((label + " 미반영 공제", r["creditUnused"], unused, 0))
    checks.append((label + " 결정세액", r["determinedTax"], det, 0))

fails = 0
for name, actual, expected, tol in checks:
    diff = abs(actual - expected)
    mark = "OK " if diff <= tol else "FAIL"
    if diff > tol:
        fails += 1
    print(f"  {mark} {name}: JS {actual:,.2f} / 파이썬 {expected:,.2f} (차 {diff:,.2f})")
print(f"\n교차 검증 {len(checks) - fails}건 일치 / {len(checks)}건")
raise SystemExit(1 if fails else 0)
