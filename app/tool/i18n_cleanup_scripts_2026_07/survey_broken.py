"""Survey scope of broken strings across project."""
import os
import re

ROOT = 'lib'

# Count specific patterns:
# Pattern A: single-quoted string containing \${t( literal
# Pattern B: single-quoted string containing t(\'KEY\') literal
PATTERN_A = re.compile(r"\\\$\{t\(")  # \${t(
PATTERN_B = re.compile(r"t\('")  # simple t(' anywhere

count_a = 0
count_b = 0
files_a = 0
files_b = 0

for d, _, fs in os.walk(ROOT):
    if 'l10n' in d:
        continue
    for f in fs:
        if not f.endswith('.dart'):
            continue
        full = os.path.join(d, f)
        with open(full, 'r', encoding='utf-8') as fp:
            content = fp.read()
        ca = len(PATTERN_A.findall(content))
        cb = len(PATTERN_B.findall(content))
        if ca > 0:
            count_a += ca
            files_a += 1
            rel = full.replace('\\', '/')
            print(f'  A:{ca:3d}  {rel}')
        if cb > 0:
            count_b += cb
            files_b += 1
            rel = full.replace('\\', '/')
            print(f'  B:{cb:3d}  {rel}')

print(f'\nPattern A (\\${{t( ): {count_a} in {files_a} files')
print(f'Pattern B (t(\'): {count_b} in {files_b} files')
