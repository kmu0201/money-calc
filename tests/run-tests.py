#!/usr/bin/env python3
"""Node.js 없이 QuickJS로 계산 코어·단위 테스트를 실행하는 검증 스크립트."""
import json
import pathlib
import sys

import quickjs

ROOT = pathlib.Path(__file__).resolve().parents[1]
core = (ROOT / "assets" / "calc-core.js").read_text(encoding="utf-8")
tests = (ROOT / "tests" / "calc-tests.js").read_text(encoding="utf-8")

ctx = quickjs.Context()
ctx.eval(core)
ctx.eval(tests)
raw = ctx.eval("JSON.stringify(__runCalcTests(FC))")
result = json.loads(raw)

print(f"통과 {result['passed']}건 / 전체 {result['total']}건 (실패 {result['failed']}건)")
for failure in result["failures"]:
    print("  ✗", failure)

sys.exit(1 if result["failed"] else 0)
