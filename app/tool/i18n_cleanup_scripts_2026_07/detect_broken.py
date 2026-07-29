"""Detect broken inline-t strings: Chinese + t(...) inside a single-quoted literal."""
import os
import re
import sys

ROOT = 'lib'

# Match single-quoted Dart string literal
STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")

count_per_file = {}
total = 0
for d, _, fs in os.walk(ROOT):
    if 'l10n' in d:
        continue
    for f in fs:
        if not f.endswith('.dart'):
            continue
        full = os.path.join(d, f)
        with open(full, 'r', encoding='utf-8') as fp:
            content = fp.read()
        if "t('" not in content and 't("' not in content:
            continue
        file_count = 0
        for m in STRING_RE.finditer(content):
            s = m.group(1)
            # Detect any of:
            # - has Chinese AND t(\'KEY\') (escaped embedded)
            # - has ${...} AND t(\'KEY\') (literal t() in interpolating string)
            # - has t(\'KEY\') alone (whole string IS literal t-call text)
            has_cn = bool(re.search(r'[一-鿿]', s))
            has_t_esc = bool(re.search(r"""t\(\\?['"]""", s))
            has_interp_then_t_esc = bool(
                re.search(r"""\$\{[^}]+\}[^{]*t\(\\?['"]""", s)
            )
            is_pure_t_literal = bool(re.fullmatch(r"""\s*t\(\\?['"][^\\'"]+\\?['"]\)\s*""", s))
            if (has_cn and has_t_esc) or has_interp_then_t_esc or is_pure_t_literal:
                file_count += 1
                if file_count <= 3:
                    rel = full.replace('\\', '/')
                    print(f'  {rel}: {s[:80]!r}')
        if file_count > 0:
            rel = full.replace('\\', '/')
            print(f'{file_count:4d}  {rel}')
            total += file_count

print(f'\nTotal broken: {total}')
