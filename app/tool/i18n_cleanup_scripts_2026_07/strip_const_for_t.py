"""Remove `const` keyword before widgets/widgets constructors that contain t() calls.

Scans for `const XYZ(` patterns and checks if the surrounding balanced
expression contains a t(...) call. If so, removes `const`.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match a `const` keyword followed by an identifier + `(` or `[`
CONST_PATTERN = re.compile(r'\bconst\s+(\[[^\n]*|[A-Z][A-Za-z0-9_]*\s*\()')


def find_balanced_end(content: str, start: int) -> int:
    """Find end position of balanced parens starting at start.

    start points at the `(`. Returns index after the matching `)`.
    """
    depth = 0
    i = start
    while i < len(content):
        ch = content[i]
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0:
                return i + 1
        elif ch == "'":
            # Skip string literal
            i += 1
            while i < len(content):
                if content[i] == '\\':
                    i += 2
                    continue
                if content[i] == "'":
                    break
                i += 1
        elif ch == '"':
            i += 1
            while i < len(content):
                if content[i] == '\\':
                    i += 2
                    continue
                if content[i] == '"':
                    break
                i += 1
        elif ch == '$' and i + 1 < len(content) and content[i+1] == '{':
            # Skip interpolation
            i += 2
            depth_count = 1
            while i < len(content):
                if content[i] == '{':
                    depth_count += 1
                elif content[i] == '}':
                    depth_count -= 1
                    if depth_count == 0:
                        i += 1
                        break
                i += 1
            continue
        i += 1
    return i


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    if 'l10n/translations.dart' not in content:
        return 0

    n_fixed = 0
    new_content = content
    # Process in reverse to keep indices stable
    matches = []
    for m in CONST_PATTERN.finditer(content):
        body_start = m.end()
        body_text = m.group(1)
        # Determine what comes after `const`
        if body_text.startswith('['):
            # `const [...list...]` — find the matching ]
            depth = 0
            i = body_start
            while i < len(content):
                ch = content[i]
                if ch == '[':
                    depth += 1
                elif ch == ']':
                    depth -= 1
                    if depth == 0:
                        body_end = i + 1
                        break
                i += 1
            else:
                continue
            inner = content[body_start:body_end]
        else:
            paren_start = m.end() - 1
            if paren_start >= len(content) or content[paren_start] != '(':
                continue
            body_end = find_balanced_end(content, paren_start)
            if body_end > len(content):
                continue
            inner = content[paren_start:body_end]
        if 't(' in inner:
            matches.append((m.start(), m.start() + len('const')))

    # Apply in reverse
    for const_start, const_end in reversed(matches):
        new_content = new_content[:const_start] + new_content[const_end:]
        n_fixed += 1

    if new_content != content:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_content)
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
    print(f"\nTotal const removed: {total}")


if __name__ == '__main__':
    main()
