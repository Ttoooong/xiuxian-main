"""Cleanup pass for stray `}` before `${...}` interpolation.

Pattern produced by the previous fixer:
    (t('A') + '} (\${var})')

Should become:
    '${t('A')} (${var})'

Detection: a string literal of form `'prefix} (\${var})'` where prefix
ends in t(\\'K\\'). Convert to `'${t(\\'K\\')} (\${var})'`. But that's
complex — easier approach: detect the EXACT failing pattern and rewrite.

Even simpler: for any string literal `'} (\${...})'` (or similar), strip
the leading `} ` so Dart sees `${var}` as the interpolation it actually is.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match single-quoted string containing `} (\${...})` or similar patterns
# where my previous fixer left a stray `}` before interpolated variables
# (The `${...}` inside the string means the original was interpolation,
# but the `}` was left over from removing `${...}`.)

# Specific patterns we want to fix in the OUTPUT code:
# Pattern A: `...} (\${xxx})...`  (stray } before (...))
# Pattern B: `...\${\${t(\\'...\\')}}...`  (broken double-wrap — already fixed)
# Pattern C: `\\${t('...')}...`  (a straggered \$

# We'll just convert file lines that contain `} (\${` pattern
LINE_PATTERNS = [
    # `t('foo') + '} (\${var})'` → should use proper structure
    # Replace `} (\${var})'` (inside a string) with ` (\${var})'`
    # But the cleaner fix: replace whole concat expression
]


def fix_concat_expression(line: str) -> str:
    """Fix single-line concat expressions with stray braces."""
    # Pattern: `(t('A') + '} (\${var})')` or `(t('A') + ' suffix (\${var})')`
    # Goal: convert to `'${t('A')} suffix (${var})'`

    # Match: `(t('K') + 'TEXT (\${VAR}) ... [more concat optionally])`
    # We'll be pragmatic: handle `(t('X') + ' stranded } (\${var}) ...')`

    # Detect the whole `(t('X') + '...')` expression
    # Use a careful regex that captures `} (\${var})` style content

    # Simpler approach: if line has `t('A') + '} (\${var})'` then rewrite
    # to just `'\${t('A')} (\${var})'`
    pattern = re.compile(
        r"\(t\((['\"])([^'\"]+)\1\) \+ '\} \(\\\$\{([^}]+)\)\)'\)"
    )
    return pattern.sub(
        r"'${t(\1\2\1)} (\$\3)'",
        line,
    )


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    n_fixed = 0
    new_lines = []
    for line in lines:
        new_line = fix_concat_expression(line)
        if new_line != line:
            n_fixed += 1
            new_lines.append(new_line)
        else:
            new_lines.append(line)
    if n_fixed > 0:
        with open(path, 'w', encoding='utf-8') as f:
            f.writelines(new_lines)
    return n_fixed


def main():
    total = 0
    for d, _, fs in os.walk(ROOT):
        if 'l10n' in d:
            continue
        for f in fs:
            if not f.endswith('.dart'):
                continue
            full = os.path.join(d, f)
            n = process_file(full)
            if n > 0:
                rel = os.path.relpath(full, ROOT).replace('\\', '/')
                print(f"  {rel}: {n}")
                total += n
    print(f"\nTotal: {total}")


if __name__ == '__main__':
    main()
