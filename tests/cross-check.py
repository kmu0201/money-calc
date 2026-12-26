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
s = js("FC.unemployment({age:58,insuredMonths:150,monthlyWage:4100000})")
checks.append(("구직급여 총액", s["total"], 68_100 * 270, 1))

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

gross, tax = car_tax_acq(40_000_000, 0, 0.07, 1_400_000)
s = js("FC.carCost({carType:'ev',price:40000000})")
checks.append(("전기차 취득세(7%−140만)", s["acquisitionTax"], tax, 0))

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

fails = 0
for name, actual, expected, tol in checks:
    diff = abs(actual - expected)
    mark = "OK " if diff <= tol else "FAIL"
    if diff > tol:
        fails += 1
    print(f"  {mark} {name}: JS {actual:,.2f} / 파이썬 {expected:,.2f} (차 {diff:,.2f})")
print(f"\n교차 검증 {len(checks) - fails}건 일치 / {len(checks)}건")
raise SystemExit(1 if fails else 0)
