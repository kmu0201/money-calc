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

fails = 0
for name, actual, expected, tol in checks:
    diff = abs(actual - expected)
    mark = "OK " if diff <= tol else "FAIL"
    if diff > tol:
        fails += 1
    print(f"  {mark} {name}: JS {actual:,.2f} / 파이썬 {expected:,.2f} (차 {diff:,.2f})")
print(f"\n교차 검증 {len(checks) - fails}건 일치 / {len(checks)}건")
raise SystemExit(1 if fails else 0)
