"""Quick test of fix_inline_t.py"""
import sys
from pathlib import Path

sys.path.insert(0, "tool")
from fix_inline_t import fix_line, collect_keys

key_set = collect_keys(Path("lib/l10n").resolve())

test_cases = [
    "Text('t(\\'health.steps\\')')",
    "Text('aaat(\\'health.exercise\\')bbb')",
    'Text("t(\'home.sync\')")',
    "Text(t('home.sync'))",
    "const Text('t(\\'home.tab_practice\\')')",
    "// 注释里有 t('home.sync')",
    "Text('t(\\'unknown.key\\')')",
    'Text("aaat(\'common.loading\')bbb")',
]

for line in test_cases:
    missing = set()
    fixed = fix_line(line, key_set, missing)
    print("IN : " + line)
    print("OUT: " + fixed)
    print("MISS: " + str(missing))
    print("---")