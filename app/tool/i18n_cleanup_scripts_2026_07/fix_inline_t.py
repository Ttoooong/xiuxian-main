"""Auto-fix broken inline t() call patterns in Dart files.

Repairs strings containing literal `t(\\'KEY\\')` text.

Strategy: Split the original string at each t(\\'KEY\\') marker,
and replace the entire quoted string with a string-concatenation expression:
    'prefix' + t('KEY') + 'middle' + t('KEY2') + 'suffix'

This avoids quote-nesting issues and works in all contexts.
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match `t(\\'KEY\\')` (with escaped backslash + escaped quote)
# The source has `\` and `'` literally (two characters: backslash, quote)
# So we want: t followed by ( then \\? then ['"] then KEY then \\? then ['"] then )
EMBEDDED_T_RE = re.compile(r"""t\(\\?(['"])([A-Za-z0-9_.]+)\\?\1\)""")


def split_at_t_calls(s: str) -> list:
    """Split string into alternating text and t() call parts.

    Returns list like [('text', '前缀'), ('call', 'common.copper'), ('text', '后缀')]
    """
    result = []
    pos = 0
    for m in EMBEDDED_T_RE.finditer(s):
        if m.start() > pos:
            result.append(('text', s[pos:m.start()]))
        result.append(('call', m.group(2)))
        pos = m.end()
    if pos < len(s):
        result.append(('text', s[pos:]))
    return result


def has_any_unescaped_quote(s: str, quote: str = "'") -> bool:
    """Check if string contains unescaped quotes (would break re-quoting)."""
    i = 0
    while i < len(s):
        if s[i] == '\\' and i + 1 < len(s):
            i += 2
            continue
        if s[i] == quote:
            return True
        i += 1
    return False


def escape_for_dart(s: str, quote: str = "'") -> str:
    """Escape string for embedding in a Dart literal using the given quote."""
    result = []
    for ch in s:
        if ch == '\\':
            result.append('\\\\')
        elif ch == quote:
            result.append(f'\\{quote}')
        elif ch == '$':
            result.append('\\$')
        else:
            result.append(ch)
    return ''.join(result)


def build_replacement(parts: list) -> str:
    """Build a Dart expression from split parts.

    Returns one of:
    - Bare text: '<escaped string>'
    - Bare call: t('KEY')
    - Concatenated: 'prefix' + t('K') + 'middle'
    """
    if not parts:
        return "''"

    # Filter out empty text parts
    non_empty = [(k, v) for k, v in parts if k != 'text' or v != '']

    # Pure text or pure call?
    if len(non_empty) == 1:
        kind, val = non_empty[0]
        if kind == 'text':
            return f"'{escape_for_dart(val)}'"
        else:
            return f"t('{val}')"

    # Mixed: need concatenation with +
    fragments = []
    for kind, val in non_empty:
        if kind == 'text':
            fragments.append(f"'{escape_for_dart(val)}'")
        else:
            fragments.append(f"t('{val}')")
    return '(' + ' + '.join(fragments) + ')'


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    if 'l10n/translations.dart' not in content:
        return 0
    if not EMBEDDED_T_RE.search(content):
        return 0

    STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")

    n_fixed = 0

    def repl(m):
        nonlocal n_fixed
        s = m.group(1)
        if not EMBEDDED_T_RE.search(s):
            return m.group(0)
        parts = split_at_t_calls(s)
        # Build replacement fragment (no surrounding quotes)
        replacement = build_replacement(parts)
        n_fixed += 1
        return replacement

    new_content = STRING_RE.sub(repl, content)
    if new_content == content:
        return 0

    # Remove `const` from any Text/SnackBar that ends up containing t()
    new_content = re.sub(
        r"\bconst\s+(Text|SnackBar)\(",
        r"\1(",
        new_content,
    )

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
    files_fixed = 0
    for path in find_files():
        n = process_file(path)
        if n > 0:
            rel = os.path.relpath(path, ROOT).replace('\\', '/')
            print(f"{n:4d}  {rel}")
            total += n
            files_fixed += 1
    print(f"\nTotal: {total} strings fixed in {files_fixed} files")


if __name__ == '__main__':
    main()
