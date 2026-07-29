#!/usr/bin/env python3
"""Audit remaining suspicious i18n string patterns."""
import os
import re

checks = {
    "single_quoted_interpolation": re.compile(r"'[^']*\$\{t\('") ,
    "literal_t_inside_string": re.compile(r"(['\"])(?:(?!\1).)*t\(['\"][a-z][a-z0-9_.]+['\"]\)(?:(?!\1).)*\1"),
    "botched_concat": re.compile(r"\+\s*t\(['\"][a-z][a-z0-9_.]+['\"]\)"),
    "double_wrapped": re.compile(r"\$\{\$\{t\("),
}

for name, pattern in checks.items():
    issues = []
    for root, _dirs, files in os.walk("lib"):
        if "_backup" in root:
            continue
        for filename in files:
            if not filename.endswith(".dart"):
                continue
            path = os.path.join(root, filename)
            with open(path, encoding="utf-8") as f:
                for line_no, line in enumerate(f, 1):
                    if pattern.search(line):
                        issues.append((path, line_no, line.rstrip()))
                        break
    print(f"{name}: {len(issues)} files")
    for path, line_no, line in issues[:20]:
        print(f"  {path}:{line_no}: {line[:180]}")
    print()
