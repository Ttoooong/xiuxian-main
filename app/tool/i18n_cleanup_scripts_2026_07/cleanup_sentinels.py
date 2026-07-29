"""Cleanup leftover <<STRING:...>> sentinels from the auto-fixer.

These appear in two forms:
1. `<<STRING:t('KEY')>>` (bare t() call wrapped in sentinel)
   → `t('KEY')`
2. `<<STRING:t('A') t('B')>>` (multiple adjacent t() calls)
   → `(t('A') + t('B'))` (concatenation)
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

SENTINEL_RE = re.compile(r'<<STRING:(.*?)>>', re.DOTALL)


def has_sentinel(content: str) -> bool:
    return '<<STRING:' in content


def fix_sentinels(content: str) -> str:
    """Process content, replacing sentinels with proper code."""
    # Find each sentinel's content
    result = []
    pos = 0
    for m in SENTINEL_RE.finditer(content):
        result.append(content[pos:m.start()])
        inner = m.group(1).strip()
        # Multiple t() calls separated by space → concat
        # Pattern: t('A') t('B') t('C')
        if re.fullmatch(r"(t\([^)]+\)\s*)+", inner):
            calls = re.findall(r"t\([^)]+\)", inner)
            if len(calls) == 1:
                result.append(calls[0])
            else:
                result.append('(' + ' + '.join(calls) + ')')
        else:
            # Mixed text and t() calls → interpolation
            # Replace each `t('KEY')` with `${t('KEY')}`
            interpolation = re.sub(r"t\((['\"])([^'\"]+)\1\)", r"${\" + 't(\\1\\2\\1)' + \"}", inner)
            # Simpler: just wrap each t() call
            parts = []
            idx = 0
            for tm in re.finditer(r"t\((['\"])([^'\"]+)\1\)", inner):
                parts.append(inner[idx:tm.start()])
                parts.append('${t(' + tm.group(1) + tm.group(2) + tm.group(1) + ')}')
                idx = tm.end()
            parts.append(inner[idx:])
            joined = ''.join(parts)
            result.append("'" + joined + "'")  # Wrap as Dart string
        pos = m.end()
    result.append(content[pos:])
    return ''.join(result)


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    if not has_sentinel(content):
        return 0
    new_content = fix_sentinels(content)
    if new_content == content:
        return 0
    with open(path, 'w', encoding='utf-8') as f:
        f.write(new_content)
    return new_content.count('<<STRING:') if '<<STRING:' in content else content.count('<<STRING:') + 1


def main():
    total = 0
    for d, _, fs in os.walk(ROOT):
        for f in fs:
            if not f.endswith('.dart'):
                continue
            full = os.path.join(d, f)
            n = process_file(full)
            if n > 0:
                rel = os.path.relpath(full, ROOT).replace('\\', '/')
                print(f"  {rel} ({n} sentinels cleaned)")
                total += n
    print(f"\nTotal sentinels cleaned: {total}")


if __name__ == '__main__':
    main()
