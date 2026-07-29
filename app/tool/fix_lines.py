#!/usr/bin/env python3
"""针对特定行号单点修复：把单引号字符串改为双引号以兼容内嵌 ${t('xxx')}。"""

from pathlib import Path

FIXES = {
    "lib/features/home/presentation/pages/home_page.dart": [
        (46, "'今日${t('", "今天${t('"),  # placeholder, we will rebuild line
    ],
}

# 我们直接重写相关 5 行（46/54/67/653/1156）整行。
# 为避免转义问题，用 bytes 替换。

REPLACEMENTS = {
    "lib/features/home/presentation/pages/home_page.dart": {
        46: (
            '            content: Text("今日${t(\'health.exercise\')}数据已自动${t(\'home.sync\')}（${result.steps}步，+${result.earnedQi}${t(\'common.qi\')}）"),\n'
        ),
        54: (
            '            content: Text("未授权健康数据权限，请在${t(\'settings.title\')}中开启"),\n'
        ),
        67: (
            '            content: Text("健康数据${t(\'home.sync\')}失败：${result.error}"),\n'
        ),
        653: None,  # to discover via read
        1156: None,
    },
}


def fix_file(path: str, replacements: dict):
    p = Path(path)
    text = p.read_text(encoding="utf-8")
    lines = text.splitlines(keepends=True)
    changed = False
    for lineno, new_content in replacements.items():
        idx = lineno - 1
        if idx >= len(lines) or new_content is None:
            continue
        if lines[idx].strip() == new_content.strip():
            continue
        lines[idx] = new_content
        changed = True
        print(f"  line {lineno}: replaced")
    if changed:
        p.write_text("".join(lines), encoding="utf-8")


if __name__ == "__main__":
    for path, reps in REPLACEMENTS.items():
        print(f"[*] {path}")
        fix_file(path, reps)
