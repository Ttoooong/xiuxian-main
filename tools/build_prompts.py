#!/usr/bin/env python3
"""
build_prompts.py — 为单个实体生成 20 张互异的 prompt JSON（基于 8 维变体矩阵 + Latin square）

用法：
  python build_prompts.py <category> <entity_id> <chinese_name> <rarity> <element> <palette> <item_type>

例：
  python build_prompts.py pills juqi_dan "Juqi Dan" common qi gold pill
"""
import sys
import os
import json

# 8 维变体池（每维 10 值）
D1_PALETTE = ["gold", "silver", "jade", "amethyst", "sapphire",
              "ruby", "emerald", "obsidian", "ivory", "multicolor"]
D2_ANGLE = ["frontal", "three-quarter", "side", "low-angle", "isometric",
            "eye-level", "bird-eye", "worm-eye", "dynamic-tilt", "macro"]
D3_LIGHT = ["dawn", "noon", "sunset", "night", "candlelight",
            "ethereal-glow", "backlit", "rim-light", "volumetric", "neon"]
D4_STYLE = ["ink-wash", "gold-rim", "cel-shaded", "watercolor", "photorealistic",
            "line-art", "shan-shui", "neon-cyber", "flat-icon", "guofeng"]
D5_DECOR = ["runes", "stars", "flames", "lotus", "clouds",
            "dragon", "phoenix", "koi", "mountains", "swords"]
D6_COMPO = ["centered", "asymmetric", "layered", "circular", "dynamic",
            "static", "rule-of-thirds", "radial", "triangular", "grid"]
D7_BG = ["void", "mountains", "clouds", "cosmos", "sea",
         "misty-forest", "jade-pavilion", "palace", "waterfall", "starfield"]
D8_AURA = ["golden-glow", "frost", "lightning", "particle-aura", "soft-halo",
           "hard-rim", "divine-rays", "breathing-pulse", "chromatic-aberration", "none"]


# 20 张图 = 8 维各选 20 个值，确保每行不全相同
# Latin square 设计：每个维度循环 10 个值 2 次，但起点不同
def build_prompts(item_name, rarity, element, item_type, prompt_template):
    """返回 20 个 (filename_tag, prompt)
    Latin-square 设计：i // 2 让 d2 慢周期（20 周期内不重复同 i 对），
    其他维度用 (i + offset) % 10 错开，避免重复组合。
    """
    prompts = []
    for i in range(20):
        # d1 主调色（i % 10）：相邻不同
        d1 = D1_PALETTE[i % 10]
        # d2 视角（i // 2）：20 个 i 走 10 个值，每值 2 次
        d2 = D2_ANGLE[i // 2]
        # d3-d8 错开偏移（与 i 不同步）
        d3 = D3_LIGHT[(i * 3 + 1) % 10]
        d4 = D4_STYLE[(i * 5 + 2) % 10]
        d5 = D5_DECOR[(i * 7 + 3) % 10]
        d6 = D6_COMPO[(i * 2 + 4) % 10]
        d7 = D7_BG[(i * 4 + 6) % 10]
        d8 = D8_AURA[(i * 6 + 8) % 10]

        # 填模板
        prompt = prompt_template.format(
            ITEM=item_name,
            RARITY=rarity,
            ELEMENT=element,
            TYPE=item_type,
            D1=d1,
            D2=d2,
            D3=d3,
            D4=d4,
            D5=d5,
            D6=d6,
            D7=d7,
            D8=d8,
        )

        # 文件名标签
        tag = f"{d1}_{d2}_{d4}".replace("-", "_")[:35]
        filename_tag = tag

        prompts.append((filename_tag, prompt))
    return prompts


# 不同 item_type 的 prompt 模板
TEMPLATES = {
    "pill": (
        "a single {ITEM} ({RARITY} xianxia cultivation pill, {ELEMENT}-attribute), "
        "{D4} style, {D1} color palette, "
        "{D2} angle view, {D3} lighting, "
        "{D6} composition on {D7} background, "
        "adorned with {D5} motifs, "
        "{D8} aura around it, "
        "centered floating in frame, intricate detail, no text, square format"
    ),
    "artifact": (
        "a single {ITEM} ({RARITY} xianxia {TYPE}, {ELEMENT}-attribute), "
        "{D4} style, {D1} metallic sheen, "
        "{D2} angle view, {D3} lighting, "
        "{D6} composition on {D7} background, "
        "embellished with {D5} engravings, "
        "{D8} aura emanating, "
        "isolated subject, no text, square format"
    ),
    "herb": (
        "a single sprig of {ITEM} ({RARITY} xianxia spirit herb, {ELEMENT}-attribute), "
        "{D4} style, {D1} foliage tones, "
        "{D2} angle view, growing from {D7} soil, "
        "{D6} composition, "
        "{D5} patterns on leaves, "
        "{D8} particles floating around, "
        "no text, square format"
    ),
    "pet": (
        "a single {ITEM} ({RARITY} xianxia spirit beast, {TYPE}, {ELEMENT}-attribute), "
        "{D4} style, {D1} fur/scales, "
        "{D2} angle view, eyes glowing with {ELEMENT} energy, "
        "{D6} composition on {D7} background, "
        "{D5} ornaments on body, "
        "{D8} aura surrounding creature, "
        "no text, square format"
    ),
    "skill": (
        "a xianxia cultivation technique scroll/icon representing {ITEM} ({RARITY} {ELEMENT}), "
        "{D4} style, {D1} glowing meridians, "
        "{D2} angle view, energy flowing through {ELEMENT} channels, "
        "{D6} composition on {D7} background, "
        "{D5} talisman seals floating around, "
        "{D8} radiating from center, "
        "no text, square format"
    ),
    "achievement": (
        "a {ITEM} achievement medal/badge ({RARITY} xianxia style, {ELEMENT} theme), "
        "{D4} style, {D1} medal finish, "
        "{D2} angle view, central emblem of {ELEMENT}, "
        "{D6} composition on {D7} background, "
        "{D5} ribbon laurels around, "
        "{D8} glowing edges, "
        "no text, square format"
    ),
    "realm": (
        "a {ITEM} realm cultivation emblem (xianxia style, {ELEMENT} realm), "
        "{D4} style, {D1} glowing concentric rings, "
        "{D2} angle view, multiple rings around central {ELEMENT} core, "
        "{D6} composition on {D7} background, "
        "{D5} runes between rings, "
        "{D8} radiating outward, "
        "no text, square format"
    ),
}


def main():
    if len(sys.argv) < 8:
        sys.exit("Usage: build_prompts.py <category> <entity_id> <name> <rarity> <element> <palette> <item_type>")

    category = sys.argv[1]
    entity_id = sys.argv[2]
    item_name = sys.argv[3]
    rarity = sys.argv[4]
    element = sys.argv[5]
    # palette = sys.argv[6]  # not used, D1 varies
    item_type = sys.argv[7]

    template = TEMPLATES.get(item_type)
    if not template:
        sys.exit(f"Unknown item_type: {item_type}")

    prompts = build_prompts(item_name, rarity, element, item_type, template)

    out_dir = f"e:/myself/xiuxian-main/app/assets/images/_prompts/{category}/{entity_id}"
    os.makedirs(out_dir, exist_ok=True)

    for i, (tag, prompt) in enumerate(prompts, 1):
        # prompt 存档为 .txt（人类可读）
        txt_path = f"{out_dir}/{i:02d}_{tag}.txt"
        with open(txt_path, "w", encoding="utf-8") as f:
            f.write(prompt)

        # API 调用 JSON
        json_path = f"{out_dir}/{i:02d}_{tag}.json"
        api_req = {
            "prompt": prompt,
            "aspect_ratio": "1:1",
            "response_format": "url",
        }
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(api_req, f, ensure_ascii=False, indent=2)

    print(f"[OK] {entity_id}: 20 prompts written to {out_dir}")
    print(f"      first: {prompts[0][0]}.json")
    print(f"      last:  {prompts[-1][0]}.json")


if __name__ == "__main__":
    main()