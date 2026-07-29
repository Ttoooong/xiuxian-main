"""Debug broken strings in achievement_page.dart specifically."""
import re

STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")
path = 'lib/features/achievement/presentation/pages/achievement_page.dart'

with open(path, 'r', encoding='utf-8') as fp:
    content = fp.read()

print(f"Total t(' occurrences: {content.count(chr(39) + 't(')}")
matches = list(STRING_RE.finditer(content))
print(f'Found {len(matches)} string literals')
print('\nAll string literals:')
for i, m in enumerate(matches):
    s = m.group(1)
    print(f'  [{i}] {s!r}')
print()
broken = 0
for m in matches:
    s = m.group(1)
    has_cn = bool(re.search(r'[一-鿿]', s))
    has_t = bool(re.search(r"t\(['\"]", s))
    if has_cn and has_t:
        broken += 1
        print(f'  BROKEN: {s!r}')
print(f'Broken count: {broken}')
