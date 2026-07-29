"""Debug regex 15 - \\? before backref"""
import re

cases = [
    "t('key')",
    "t(\\'key\\')",
    "t('key\\')",
    "t(\\'key')",
]

# Put \\? BEFORE the backref
pat = re.compile(
    r"^t\(\\?(['\"])([a-z]+)\\?\1\)$"
)
print("Pattern: ^t\\(\\?(['\\\"])([a-z]+)\\?\\1\\)$")
for c in cases:
    print(f"  {c!r}: {pat.match(c)}")