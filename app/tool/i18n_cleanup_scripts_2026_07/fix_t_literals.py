"""Fix Dart string literals containing literal `t('KEY')` text.

Replaces `'<prefix>t(\'KEY\')<suffix>'` with `'<prefix>${t(\'KEY\')}<suffix>'`
in Dart string literals, making proper interpolation instead of broken text.

Only targets single-quoted strings that contain unescaped t(\\' call patterns.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match t(\\'KEY\\') with escaped inner quotes
# In the source file: t(\'KEY\')
# Python regex: t\(\\'([A-Za-z0-9_.]+)\\'\)
T_CALL_LITERAL = re.compile(r"""t\(\\'([A-Za-z0-9_.]+)\\\)""")


def fix_string_literal(s: str) -> tuple[str, bool]:
    """Fix a string literal body: replace `t('KEY')` with `${t('KEY')}`."""
    if not T_CALL_LITERAL.search(s):
        return s, False

    new_s = T_CALL_LITERAL.sub(r"${t('\1')}", s)
    return new_s, True


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    if 'l10n/translations.dart' not in content:
        return 0
    if T_CALL_LITERAL.search(content) is None:
        return 0

    # Find single-quoted string literals
    STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")

    n_fixed = 0

    def repl(m):
        nonlocal n_fixed
        body = m.group(1)
        new_body, changed = fix_string_literal(body)
        if not changed:
            return m.group(0)
        n_fixed += 1
        return f"'{new_body}'"

    new_content = STRING_RE.sub(repl, content)
    if new_content == content:
        return 0

    # Remove `const` keyword before any widget that uses t() calls
    # Simple heuristic: replace `const Text(` with `Text(` etc. when t() is inside
    CONST_PATTERN = re.compile(r'\bconst\s+(Text|SnackBar|BottomNavigationBarItem|Tab)\(')
    for m in CONST_PATTERN.finditer(new_content):
        # Check if there's a t( call inside the balanced parens
        paren_start = m.end() - 1  # points to (
        depth = 0
        i = paren_start
        while i < len(new_content):
            if new_content[i] == '(':
                depth += 1
            elif new_content[i] == ')':
                depth -= 1
                if depth == 0:
                    break
            elif new_content[i] == "'":
                i += 1
                while i < len(new_content):
                    if new_content[i] == '\\':
                        i += 2
                        continue
                    if new_content[i] == "'":
                        break
                    i += 1
            i += 1
        inner = new_content[paren_start:i+1]
        if 't(' in inner or '${t(' in inner:
            new_content = new_content[:m.start()] + new_content[m.end():]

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
    print(f"\nTotal: {total}")


if __name__ == '__main__':
    main()
