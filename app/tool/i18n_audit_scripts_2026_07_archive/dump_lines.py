#!/usr/bin/env python3
"""Dump exact line bytes for the 5 broken lines in home_page.dart."""

from pathlib import Path

p = Path("lib/features/home/presentation/pages/home_page.dart")
text = p.read_text(encoding="utf-8")
lines = text.splitlines(keepends=True)
for ln in (46, 54, 67, 653, 1156):
    if ln - 1 < len(lines):
        line = lines[ln - 1]
        print(f"--- line {ln} (len={len(line)}) ---")
        print(repr(line))
