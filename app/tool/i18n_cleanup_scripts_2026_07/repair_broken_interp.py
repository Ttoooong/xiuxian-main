"""Repair Dart files with broken string literals containing ${t(...)} interpolation.

Uses a proper parser that tracks ${} interpolation contexts where nested
single quotes are valid.

Broken patterns to repair:
- '${${t('KEY')}}text'        (double wrap)
- '${t('KEY')}text'           (single wrap, breaks because inner quote)
- 'text t(\\'KEY\\')text'    (literal t() in Chinese-context string)

We work file-by-file, scanning for string literals with interpolation awareness.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

T_CALL_RE = re.compile(r"""t\(\s*(['"])([A-Za-z0-9_.]+)\1\s*\)""")


def find_broken_strings(content: str):
    """Yield (start, end, inner_str) for each broken single-quoted string.

    A broken string is one where:
    - It contains '${' (interpolation) AND contains a t('KEY') pattern that
      is unescaped because we're inside the interpolation
    - It has nested ${${...}} which is illegal Dart
    """
    i = 0
    n = len(content)
    while i < n:
        # Skip non-quote chars
        if content[i] != "'":
            i += 1
            continue

        # Start of single-quoted string
        if i + 1 < n and content[i:i+2] == "'\\":
            i += 1
            continue

        # Parse string with interpolation awareness
        quote = content[i]
        j = i + 1
        in_interp = 0
        while j < n:
            ch = content[j]

            if ch == '\\' and j + 1 < n:
                j += 2
                continue

            if in_interp > 0:
                # Inside ${...} — single quotes are valid here, only `}`
                # ends the interpolation
                if ch == '$' and j + 1 < n and content[j+1] == '{':
                    in_interp += 1
                    j += 2
                    continue
                if ch == '}':
                    in_interp -= 1
                    j += 1
                    continue
                # Everything else (including single/double quotes) is just text
                j += 1
                continue

            # Outside interpolation
            if ch == '$' and j + 1 < n and content[j+1] == '{':
                in_interp += 1
                j += 2
                continue
            if ch == "'":
                # End of string
                break
            if ch == '"':
                # Double quote inside single-quoted string is normal text
                j += 1
                continue
            j += 1

        # End at j
        inner = content[i+1:j]
        yield (i, j + 1, inner)
        i = j + 1


def has_t_call(s: str) -> bool:
    return bool(T_CALL_RE.search(s))


def split_into_parts(s: str) -> list:
    """Split string content into text and t() call parts."""
    parts = []
    pos = 0
    for m in T_CALL_RE.finditer(s):
        if m.start() > pos:
            text = s[pos:m.start()]
            # Strip surrounding ${ } if the text is the entire ${...} wrapper
            # such that we get just the inner expression
            text = re.sub(r"^\$\{", "", text)
            # Strip trailing } corresponding to opening ${ — but we removed
            # that. Move on.
            parts.append(('text', text))
        parts.append(('call', m.group(2)))
        pos = m.end()
    if pos < len(s):
        text = s[pos:]
        text = re.sub(r"^\$\{", "", text)
        parts.append(('text', text))
    return parts


def post_process_text(s: str) -> str:
    """Strip leftover ${ and } from a text part (where we removed one)."""
    # Trim a leading `${` and a trailing `}` if both present
    if s.startswith('${'):
        s = s[2:]
    if s.endswith('}') and '${' not in s:
        s = s[:-1]
    return s


def escape_for_dart(s: str, quote: str = "'") -> str:
    result = []
    for ch in s:
        if ch == '\\':
            result.append('\\\\')
        elif ch == quote:
            result.append('\\' + quote)
        elif ch == '$':
            result.append('\\$')
        else:
            result.append(ch)
    return ''.join(result)


def build_concat(parts: list) -> str:
    parts = [(k, post_process_text(v)) for k, v in parts]
    non_empty = [(k, v) for k, v in parts if k != 'text' or v != '']
    if not non_empty:
        return "''"
    if len(non_empty) == 1:
        kind, val = non_empty[0]
        if kind == 'text':
            return f"'{escape_for_dart(val)}'"
        return f"t('{val}')"
    fragments = []
    for kind, val in non_empty:
        if kind == 'text':
            fragments.append(f"'{escape_for_dart(val)}'")
        else:
            fragments.append(f"t('{val}')")
    return '(' + ' + '.join(fragments) + ')'


def repair_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # Find all broken strings
    broken_ranges = []
    for start, end, inner in find_broken_strings(content):
        if has_t_call(inner):
            broken_ranges.append((start, end, inner))

    if not broken_ranges:
        return 0

    # Replace in reverse to preserve indices
    new_content = content
    n_fixed = 0
    for start, end, inner in reversed(broken_ranges):
        parts = split_into_parts(inner)
        replacement = build_concat(parts)
        new_content = new_content[:start] + replacement + new_content[end:]
        n_fixed += 1

    if new_content != content:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_content)
    return n_fixed


def find_files():
    result = []
    for d, _, fs in os.walk(ROOT):
        if 'l10n' in d:
            continue
        for f in fs:
            if f.endswith('.dart'):
                result.append(os.path.join(d, f))
    return result


def main():
    total = 0
    for path in find_files():
        n = repair_file(path)
        if n > 0:
            rel = os.path.relpath(path, ROOT).replace('\\', '/')
            print(f"{n:4d}  {rel}")
            total += n
    print(f"\nTotal: {total} strings repaired")


if __name__ == '__main__':
    main()
