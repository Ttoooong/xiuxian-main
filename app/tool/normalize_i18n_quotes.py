#!/usr/bin/env python3
"""
把包含 ${t('key')} 插值的单引号 Dart 字符串改成双引号字符串，避免内部 t('key') 的单引号破坏语法。

示例：
  '今日${t('health.exercise')}数据' -> "今日${t('health.exercise')}数据"
"""

from pathlib import Path


def read_single_quoted(text: str, pos: int) -> tuple[str | None, int]:
    if pos >= len(text) or text[pos] != "'":
        return None, pos
    end = pos + 1
    chars = []
    while end < len(text):
        c = text[end]
        if c == "\\" and end + 1 < len(text):
            chars.append(c)
            chars.append(text[end + 1])
            end += 2
            continue
        # 关键：如果遇到 ${t('key')} 里的内部 '，不要当结束
        if c == "'":
            # 如果前面一小段像 t(' 或后面像 ')，这是内部引号
            before = text[max(0, end - 3):end]
            after = text[end + 1:end + 3]
            if before.endswith("t(") or after.startswith(")"):
                chars.append(c)
                end += 1
                continue
            return "".join(chars), end + 1
        chars.append(c)
        end += 1
    return None, pos


def escape_for_double(inner: str) -> str:
    return inner.replace('"', r'\"')


def fix_line(line: str) -> str:
    result = []
    pos = 0
    n = len(line)
    while pos < n:
        c = line[pos]
        if c == "/" and pos + 1 < n and line[pos + 1] == "/":
            result.append(line[pos:])
            break
        if c == "'":
            inner, end = read_single_quoted(line, pos)
            if inner is not None:
                if "${t('" in inner or '${tf(' in inner:
                    result.append('"')
                    result.append(escape_for_double(inner))
                    result.append('"')
                else:
                    result.append(line[pos:end])
                pos = end
                continue
        result.append(c)
        pos += 1
    return "".join(result)


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    targets = []
    for p in args.paths:
        pp = Path(p).resolve()
        if pp.is_dir():
            targets.extend(pp.rglob("*.dart"))
        else:
            targets.append(pp)
    targets = [t for t in targets if "_backup" not in t.parts and "tool/" not in str(t)]

    total_files = 0
    total_lines = 0
    for f in targets:
        original = f.read_text(encoding="utf-8")
        new_lines = [fix_line(line) for line in original.splitlines(keepends=True)]
        new = "".join(new_lines)
        if new != original:
            changed = sum(1 for a, b in zip(original.splitlines(), new.splitlines()) if a != b)
            total_files += 1
            total_lines += changed
            print(f"[+] {f}: {changed} 行")
            if not args.dry_run:
                f.write_text(new, encoding="utf-8")
    print(f"[*] 共修改 {total_files} 个文件，{total_lines} 行")


if __name__ == "__main__":
    main()
