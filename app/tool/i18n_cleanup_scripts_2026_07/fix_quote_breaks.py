"""Fix broken single-quoted Dart strings containing literal `\${t('KEY')}` text.

Problem: `'text \${t('KEY')} text'` breaks because inner single quotes
close the outer string.

Fix: Convert to double-quoted string and use real interpolation:
`"text ${t('KEY')} text"`
"""
import os
import re

ROOT = r'f:\myself\xiuxian-main\app\lib'

# Match `\${t('KEY')}` pattern inside a single-quoted string
# In the file: \${t('health.exercise')}
# Python raw regex: \\ to match \ then \$ to match $ (but $ is special in regex)
# Actually in raw string: \\\\ matches \\, \\$ matches $, etc.
# But simpler: the file has \${t('KEY')} - that's backslash, dollar, brace, t, paren, single-quote, key, single-quote, paren, brace
# In the file bytes: \\x24\\x7b\\x74\\x28\\x27KEY\\x27\\x29\\x7d
# Python r"\\\$\{t\('([A-Za-z0-9_.]+)'\)\}"
# Let me build it step by step:
ESCAPED_T_INTERP = re.compile(r"\\" + re.escape(r"${t('") + r"([A-Za-z0-9_.]+)" + re.escape(r"')}"))


def string_can_use_double_quotes(s: str) -> bool:
    """Check if string content can be wrapped in double quotes without issues."""
    # Must not contain unescaped double quotes
    i = 0
    while i < len(s):
        if s[i] == '\\' and i + 1 < len(s):
            i += 2
            continue
        if s[i] == '"':
            return False
        i += 1
    return True


def fix_single_quoted_string(content: str) -> str:
    """Process a single-quoted string literal body and return the fixed version.

    Returns (new_body, new_quote_char) where new_quote_char is '"' if converted.
    """
    if not ESCAPED_T_INTERP.search(content):
        return content, "'"

    # Convert to double-quoted string content
    new_body = content

    # Step 1: Remove backslash before ${t( to make real interpolation
    new_body = re.sub(r"\\\$\{t\(\\?'?([A-Za-z0-9_.]+)\\?\)", r"${t('\1')}", new_body)

    # Step 2: Handle any remaining \$ that need to stay as \$
    # (Only remove \ before ${t(, leave other \$ alone)

    # Check if the result can go inside double quotes
    if string_can_use_double_quotes(new_body):
        return new_body, '"'

    # If double quotes won't work, escape inner single quotes instead
    # Escape any unescaped ' in the body
    result = []
    i = 0
    while i < len(new_body):
        if new_body[i] == '\\' and i + 1 < len(new_body):
            result.append(new_body[i:i+2])
            i += 2
            continue
        if new_body[i] == "'":
            result.append("\\'")
            i += 1
            continue
        result.append(new_body[i])
        i += 1
    return ''.join(result), "'"


def has_problematic_string(content: str) -> bool:
    """Check if file has any problematic string literals."""
    return bool(re.search(r"'[^']*\\\$\{t\([^)]+\)[^']*'", content))


def process_file(path: str) -> int:
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    if 'l10n/translations.dart' not in content:
        return 0
    if not has_problematic_string(content):
        return 0

    n_fixed = 0

    # Match single-quoted string literals
    # We need to handle strings that span only one line (for simplicity)
    lines = content.split('\n')
    new_lines = []
    for line in lines:
        # Find single-quoted strings on this line
        # Simple approach: find all '...' patterns and check each
        # Use a non-greedy match
        STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")

        def repl(m):
            nonlocal n_fixed
            body = m.group(1)
            if not ESCAPED_T_INTERP.search(body):
                return m.group(0)
            new_body, quote = fix_single_quoted_string(body)
            if quote == '"':
                n_fixed += 1
                return f'"{new_body}"'
            elif new_body != body:
                n_fixed += 1
                return f"'{new_body}'"
            return m.group(0)

        new_line = STRING_RE.sub(repl, line)
        new_lines.append(new_line)

    new_content = '\n'.join(new_lines)
    if new_content == content:
        return 0

    # Remove `const` before widgets using t()
    new_content = re.sub(
        r"\bconst\s+(Text|SnackBar|BottomNavigationBarItem|Tab|ListTile)\(",
        r"\1(",
        new_content,
    )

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
