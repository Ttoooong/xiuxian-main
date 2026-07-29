#!/usr/bin/env python3
"""
check_uniqueness.py — 校验所有 prompt 在 8 个维度上的独特性（不靠 Jaccard）

策略：
- 提取每个 prompt 的 8 维（D1-D8）值
- 两两比对：要求至少 2 个维度不同（确保视觉有差异）
- 全局唯一率报告
"""
import sys
import os
import re
from pathlib import Path


D1_LIST = ["gold", "silver", "jade", "amethyst", "sapphire",
           "ruby", "emerald", "obsidian", "ivory", "multicolor"]
D2_LIST = ["frontal", "three-quarter", "side", "low-angle", "isometric",
           "eye-level", "bird-eye", "worm-eye", "dynamic-tilt", "macro"]
D3_LIST = ["dawn", "noon", "sunset", "night", "candlelight",
           "ethereal-glow", "backlit", "rim-light", "volumetric", "neon"]
D4_LIST = ["ink-wash", "gold-rim", "cel-shaded", "watercolor", "photorealistic",
           "line-art", "shan-shui", "neon-cyber", "flat-icon", "guofeng"]
D5_LIST = ["runes", "stars", "flames", "lotus", "clouds",
           "dragon", "phoenix", "koi", "mountains", "swords"]
D6_LIST = ["centered", "asymmetric", "layered", "circular", "dynamic",
           "static", "rule-of-thirds", "radial", "triangular", "grid"]
D7_LIST = ["void", "mountains", "clouds", "cosmos", "sea",
           "misty-forest", "jade-pavilion", "palace", "waterfall", "starfield"]
D8_LIST = ["golden-glow", "frost", "lightning", "particle-aura", "soft-halo",
           "hard-rim", "divine-rays", "breathing-pulse", "chromatic-aberration", "none"]


def extract_dims(text):
    """从 prompt 文本中提取 8 维值"""
    def find_first(lst):
        for v in lst:
            if v in text:
                return v
        return None

    return (
        find_first(D1_LIST),  # D1
        find_first(D2_LIST),  # D2
        find_first(D3_LIST),  # D3
        find_first(D4_LIST),  # D4
        find_first(D5_LIST),  # D5
        find_first(D6_LIST),  # D6
        find_first(D7_LIST),  # D7
        find_first(D8_LIST),  # D8
    )


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: check_uniqueness.py <prompts_root>")

    root = Path(sys.argv[1])
    if not root.exists():
        sys.exit(f"Dir not found: {root}")

    prompts = {}
    for txt in sorted(root.rglob("*.txt")):
        with open(txt, "r", encoding="utf-8") as f:
            prompts[str(txt.relative_to(root))] = f.read().strip()

    n = len(prompts)
    if n < 2:
        print(f"Only {n} prompts, skip")
        return

    print(f"Checking {n} prompts...")

    keys = sorted(prompts.keys())
    dims_map = {k: extract_dims(prompts[k]) for k in keys}

    # 唯一性统计
    unique_combos = len(set(dims_map.values()))
    print(f"Unique 8-dim combos: {unique_combos} / {n}")

    # 检查每对：8 维中至少 2 个不同
    min_diff = 8
    worst_pair = None
    bad_pairs = []
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            a = dims_map[keys[i]]
            b = dims_map[keys[j]]
            diff = sum(1 for k in range(8) if a[k] != b[k])
            if diff < min_diff:
                min_diff = diff
                worst_pair = (keys[i], keys[j])
            if diff < 2:
                bad_pairs.append((keys[i], keys[j], diff))

    print(f"Min dimension diff: {min_diff} / 8")
    if worst_pair and min_diff < 8:
        print(f"  Worst pair: {worst_pair[0]} vs {worst_pair[1]}")
    print(f"Pairs with < 2 dim diff: {len(bad_pairs)}")

    if min_diff < 2:
        sys.exit(1)


if __name__ == "__main__":
    main()