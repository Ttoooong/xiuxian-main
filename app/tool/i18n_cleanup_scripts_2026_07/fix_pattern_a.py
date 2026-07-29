"""Fix Dart single-quoted strings containing literal `\${t('KEY')}` text.

The problem: Outer single-quote closes prematurely when inner t('KEY')
contains unescaped single quotes.

Solution: Convert outer quotes to double quotes, and remove the `\` before
`${` so it becomes proper interpolation.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match: \${t('KEY')} literally
# In raw bytes: backslash, dollar, brace, t, paren, single-quote, KEY, single-quote, paren, brace
BROKEN_PATTERN = re.compile(
    r"\\" + r"\$" + r"\{" + r"t" + r"\(" + r"'" + r"([A-Za-z0-9_.]+)" + r"'" + r"\)" + r"\}"
)


def find_broken_single_strings(content: str):
    """Find single-quoted strings containing the broken pattern."""
    i = 0
    n = len(content)
    results = []
    while i < n:
        ch = content[i]
        if ch == '/' and i + 1 < n and content[i + 1] == '/':
            while i < n and content[i] != '\n':
                i += 1
            continue
        if ch == '/' and i + 1 < n and content[i + 1] == '*':
            i += 2
            while i + 1 < n and not (content[i] == '*' and content[i + 1] == '/'):
                i += 1
            i += 2
            continue
        if ch == "'":
            start = i
            j = i + 1
            while j < n:
                if content[j] == '\\' and j + 1 < n:
                    j += 2
                    continue
                if content[j] == "'":
                    break
                j += 1
            if j < n:
                body = content[start + 1:j]
                if BROKEN_PATTERN.search(body):
                    results.append((start, j + 1, body))
                i = j + 1
            else:
                i = j
        else:
            i += 1
    return results


def fix_broken_body(body: str) -> str:
    """Remove `\` before `${t('KEY')}` to make real interpolation."""
    return BROKEN_PATTERN.sub(r"${t('\1')}", body)


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    broken = find_broken_single_strings(content)
    if not broken:
        return 0

    new_content = content
    n_fixed = 0
    for start, end, body in reversed(broken):
        new_body = fix_broken_body(body)
        # Check if body can be wrapped in double quotes
        can_use_double = True
        idx = 0
        while idx < len(new_body):
            if new_body[idx] == '\\' and idx + 1 < len(new_body):
                idx += 2
                continue
            if new_body[idx] == '"':
                can_use_double = False
                break
            idx += 1

        if can_use_double:
            replacement = '"' + new_body + '"'
        else:
            escaped_body = new_body.replace("\\", "\\\\").replace("'", "\\'")
            replacement = "'" + escaped_body + "'"

        new_content = new_content[:start] + replacement + new_content[end:]
        n_fixed += 1

    if new_content != content:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_content)
    return n_fixed


def main():
    files = []
    for d, _, fs in os.walk(ROOT):
        if 'l10n' in d:
            continue
        for f in fs:
            if f.endswith('.dart'):
                files.append(os.path.join(d, f))

    total = 0
    for path in files:
        n = process_file(path)
        if n > 0:
            rel = os.path.relpath(path, ROOT).replace('\\', '/')
            print(f"{n:4d}  {rel}")
            total += n
    print(f"\nTotal fixed: {total}")


if __name__ == '__main__':
    main()
