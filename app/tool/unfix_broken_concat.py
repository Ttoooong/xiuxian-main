#!/usr/bin/env python3
"""
反向修复：把 botched `('TEXT' + t('key') + 'TEXT' + ...)` 字符串拼接
折叠回 `'TEXT${t('key')}TEXT${t('key')}TEXT'` 形式。

使用字符级状态机扫描：
- 遇到 `('` 进入 string_concat 模式
- 在 string_concat 模式下，识别 'literal' 段和 t('key') 段
- 遇到 `')` 结束模式，折叠所有段为单字符串
"""

import re
from pathlib import Path


KEY_RE = re.compile(r"^[a-z][a-z0-9_.]{2,50}$")
CALL_RE = re.compile(r"^t\(\\?(['\"])([a-z][a-z0-9_.]{2,50})\\?\1\)$")


def read_string_literal(text: str, pos: int) -> tuple[str | None, int]:
    """从 pos 位置读取一个 Dart 字符串字面量（处理转义）。返回 (inner, end_pos_after_close_quote)。
    text[pos] 必须是开引号。
    """
    if pos >= len(text):
        return None, pos
    quote = text[pos]
    if quote not in ("'", '"'):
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
        if c == quote:
            return "".join(chars), end + 1
        chars.append(c)
        end += 1
    return None, pos  # 未闭合


def read_call_expression(text: str, pos: int) -> tuple[str | None, int]:
    """从 pos 位置读取一个 t('key') 表达式。text[pos:pos+2] 必须是 't('。返回 (call_str, end_pos)。"""
    if not text[pos:].startswith("t("):
        return None, pos
    depth = 1
    end = pos + 2
    while end < len(text) and depth > 0:
        c = text[end]
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return text[pos:end + 1], end + 1
        end += 1
    return None, pos  # 未闭合


def is_string_concat_at(text: str, pos: int) -> bool:
    """检查 text[pos:pos+2] 是否是 `('`（开始字符串拼接模式）。"""
    return pos + 1 < len(text) and text[pos] == "(" and text[pos + 1] == "'"


def try_collapse_concat(text: str, start: int) -> tuple[str | None, int]:
    """尝试从 start 位置（必须是 `('`）折叠一个字符串拼接。
    返回 (collapsed, end_pos_after_closing_paren) 或 (None, start) 如果不匹配。
    """
    if not is_string_concat_at(text, start):
        return None, start

    # 读第一个 'literal'
    lit1, after_first_lit = read_string_literal(text, start + 1)
    if lit1 is None:
        return None, start
    pos = after_first_lit

    segments: list[tuple[str, str]] = [("lit", lit1)]
    has_call = False

    # 循环读取 ' + t('key') + 'literal' 直到 ')'
    while pos < len(text):
        # 跳过空白
        while pos < len(text) and text[pos] in " \t":
            pos += 1
        if pos >= len(text):
            return None, start
        if text[pos] == ")":
            pos += 1
            if not has_call:
                return None, start
            # 折叠：lit 段已含 ${} 占位（来自 botched 脚本：'TEXT${'），
            # call 段需要嵌入到 ${...} 中；如果 lit 段已以 ${ 结尾，去掉 wrapping 的 ${ 前缀
            out: list[str] = []
            for i, (kind, val) in enumerate(segments):
                if kind == "lit":
                    out.append(val)
                else:  # call
                    # 检查前一个 lit 是否以 ${ 结尾
                    prev_lit = segments[i - 1][1] if i > 0 and segments[i - 1][0] == "lit" else ""
                    if prev_lit.endswith("${"):
                        # 已经在 ${ 内了，不要再加 ${}
                        out.append(val)
                    else:
                        out.append("${" + val + "}")
            return "'" + "".join(out) + "'", pos
        if text[pos] != "+":
            return None, start
        pos += 1
        # 跳过空白
        while pos < len(text) and text[pos] in " \t":
            pos += 1
        # 期望 t('key')
        if not text[pos:].startswith("t("):
            return None, start
        call, after_call = read_call_expression(text, pos)
        if call is None:
            return None, start
        if not CALL_RE.match(call):
            return None, start
        pos = after_call
        # 跳过空白
        while pos < len(text) and text[pos] in " \t":
            pos += 1
        # 期望 + 'literal'
        if pos >= len(text) or text[pos] != "+":
            return None, start
        pos += 1
        while pos < len(text) and text[pos] in " \t":
            pos += 1
        lit, after_lit = read_string_literal(text, pos)
        if lit is None:
            return None, start
        segments.append(("call", call))
        segments.append(("lit", lit))
        has_call = True
        pos = after_lit

    return None, start


def fix_line(line: str) -> str:
    """把 line 中所有 botched 字符串拼接折叠回单字符串。"""
    result: list[str] = []
    pos = 0
    n = len(line)
    while pos < n:
        c = line[pos]
        # 跳过行注释
        if c == "/" and pos + 1 < n and line[pos + 1] == "/":
            result.append(line[pos:])
            break
        # 跳过字符串字面量
        if c in ("'", '"'):
            lit, end = read_string_literal(line, pos)
            if lit is not None:
                result.append(line[pos:end])
                pos = end
                continue
        # 尝试折叠字符串拼接
        if is_string_concat_at(line, pos):
            collapsed, end = try_collapse_concat(line, pos)
            if collapsed is not None:
                result.append(collapsed)
                pos = end
                continue
        result.append(c)
        pos += 1
    out = "".join(result)

    # 后处理：清理 ${${t('xxx')}} -> ${t('xxx')} (上一步冗余 wrapper)
    out = re.sub(r"\$\{\$\{t\((['\"])([a-z][a-z0-9_.]{2,50})\1\)\}\}", r"${t(\1\2\1)}", out)
    return out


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
            changed = sum(
                1
                for a, b in zip(original.splitlines(), new.splitlines())
                if a != b
            )
            total_files += 1
            total_lines += changed
            print(f"[+] {f}: {changed} 行")
            if not args.dry_run:
                f.write_text(new, encoding="utf-8")

    print()
    print(f"[*] 共修改 {total_files} 个文件，{total_lines} 行")


if __name__ == "__main__":
    main()