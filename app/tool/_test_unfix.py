"""Debug unfix regex"""
import re

BROKEN_CONCAT_RE = re.compile(
    r"\('((?:[^'\\]|\\.)*)'"
    r"(?:\s*\+\s*t\(\\?(['\"])([a-z][a-z0-9_.]{2,50})\\?\3\)\s*\+\s*'((?:[^'\\]|\\.)*)')+"
    r"\)"
)
print(f"Pattern: {BROKEN_CONCAT_RE.pattern!r}")
print()

tests = [
    "('today' + t('home.sync') + ' success')",
    "('today' + t('home.sync') + ' success ' + t('common.qi') + ' end')",
]
for t in tests:
    m = BROKEN_CONCAT_RE.search(t)
    print(f"{t!r}: {m}")
    if m:
        print(f"  groups: {m.groups()}")