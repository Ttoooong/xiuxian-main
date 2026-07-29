#!/usr/bin/env python3
"""
修复字面 t('xxx') 字符串乱码问题。

把 Dart 字符串字面量内部的 t('xxx') 子串转换为 ${t('xxx')}。
支持的场景：
  - 单引号字符串内：'prefix t('foo') suffix' -> 'prefix ${t('foo')} suffix'
  - 双引号字符串内："prefix t('foo') suffix" -> "prefix ${t('foo')} suffix"
  - 整个字符串字面量就是 t('xxx')：Text('t(\'foo\')') -> Text(t('foo'))

不会修改：
  - 已经是正确函数调用的 t('xxx')
  - 注释或行尾字符串以外的内容
"""

import argparse
import re
import sys
from pathlib import Path


KEY_RE = re.compile(r"^[a-z][a-z0-9_.]{2,50}$")
# 匹配字符串字面量内的 t('xxx') 或 t("xxx") 片段（允许 \' \" 转义）
# 注意：\\? 必须在 \1 之前，匹配关闭引号前的可选反斜杠
INLINE_T_RE = re.compile(
    r"t\(\\?(['\"])([a-z][a-z0-9_.]{2,50})\\?\1\)"
)
# 匹配整个字符串字面量内容就是 t('xxx')
WHOLE_T_RE = re.compile(
    r"^\s*t\(\\?(['\"])([a-z][a-z0-9_.]{2,50})\\?\1\)\s*$"
)


def is_known_key(key: str, key_set: set) -> bool:
    if not KEY_RE.match(key):
        return False
    return key in key_set


def fix_string_content(content: str, key_set: set, missing: set) -> tuple[str, bool]:
    """对字符串字面量内容做修复。

    返回 (new_content, whole_replaced)
    - new_content: 修复后的字符串内容
    - whole_replaced: True 表示原内容是整段 t('xxx')，应当去掉外层引号
    """
    # 情形1：整段是 t('xxx') -> 整段替换为函数调用表达式
    m = WHOLE_T_RE.match(content)
    if m and m.end() == len(content):
        quote, key = m.group(1), m.group(2)
        if is_known_key(key, key_set):
            return f"t({quote}{key}{quote})", True
        missing.add(key)
        return content, False

    # 情形2：把内部 t('xxx') 替换为 ${t('xxx')}
    def replace_one(match):
        quote, key = match.group(1), match.group(2)
        if not is_known_key(key, key_set):
            missing.add(key)
            return match.group(0)
        return "${{t({q}{k}{q})}}".format(q=quote, k=key)

    return INLINE_T_RE.sub(replace_one, content), False


def fix_line(line: str, key_set: set, missing: set) -> str:
    """对单行代码做替换。"""
    result = []
    pos = 0
    n = len(line)

    while pos < n:
        ch = line[pos]
        # 跳过行注释
        if ch == "/" and pos + 1 < n and line[pos + 1] == "/":
            result.append(line[pos:])
            break

        if ch in ("'", '"'):
            quote = ch
            # 找到匹配的结束引号（处理转义）
            end = pos + 1
            while end < n:
                c = line[end]
                if c == "\\" and end + 1 < n:
                    end += 2
                    continue
                if c == quote:
                    break
                end += 1
            if end >= n:
                # 未闭合，原样追加
                result.append(line[pos:])
                break

            inner = line[pos + 1 : end]
            fixed, whole = fix_string_content(inner, key_set, missing)
            if whole:
                # 整段是函数调用，去掉外层引号
                result.append(fixed)
            else:
                result.append(quote)
                result.append(fixed)
                result.append(quote)
            pos = end + 1
        else:
            result.append(ch)
            pos += 1

    return "".join(result)


def collect_keys(l10n_dir: Path) -> set:
    keys = set()
    for fn in ("strings_zh.dart", "strings_en.dart"):
        p = l10n_dir / fn
        if not p.exists():
            continue
        keys.update(re.findall(r"'([a-z][a-z0-9_.]{2,50})'\s*:", p.read_text(encoding="utf-8")))
    return keys


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("paths", nargs="+", help="要修复的文件或目录")
    ap.add_argument("--l10n-dir", default="lib/l10n", help="strings_*.dart 所在目录")
    ap.add_argument("--dry-run", action="store_true", help="只打印改动，不写回文件")
    args = ap.parse_args()

    l10n_dir = Path(args.l10n_dir).resolve()
    key_set = collect_keys(l10n_dir)
    print(f"[*] 已加载 {len(key_set)} 个 i18n key")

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
    all_missing = set()

    for f in targets:
        original = f.read_text(encoding="utf-8")
        missing = set()
        new_lines = [
            fix_line(line, key_set, missing) for line in original.splitlines(keepends=True)
        ]
        new = "".join(new_lines)
        all_missing.update(missing)

        if new != original:
            changed = sum(
                1
                for a, b in zip(original.splitlines(), new.splitlines())
                if a != b
            )
            total_files += 1
            total_lines += changed
            msg = f"[+] {f}: {changed} 行"
            if missing:
                msg += f" 缺失 key: {sorted(missing)}"
            print(msg)
            if not args.dry_run:
                f.write_text(new, encoding="utf-8")

    print()
    print(f"[*] 共修改 {total_files} 个文件，{total_lines} 行")
    if all_missing:
        log = l10n_dir / "missing_keys.log"
        log.write_text("\n".join(sorted(all_missing)) + "\n", encoding="utf-8")
        print(f"[!] {len(all_missing)} 个未知 key，已写入 {log}")


if __name__ == "__main__":
    main()