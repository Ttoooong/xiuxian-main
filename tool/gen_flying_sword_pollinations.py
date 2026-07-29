#!/usr/bin/env python3
"""
通过 Pollinations.ai 免费 API 生成飞剑 PNG。
无 key、无注册，直接 GET 一个 URL 就返回图片二进制。

如果想换模型：加 ?model=flux 或 ?model=turbo
参考: https://pollinations.ai/
"""
import os
import sys
import urllib.parse
import urllib.request

OUT_DIR = os.path.normpath(
    os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "..", "app", "assets", "ui", "flying_sword",
    )
)

PROMPT = (
    "a single elegant flying sword (xianxia Chinese fantasy), hovering mid-air at "
    "diagonal angle, glowing purple #7C4DFF and gold #FFB74D blade, surrounded by 3 "
    "smaller orbiting swords, motion trail of light streaming behind it, transparent "
    "background, flat illustration style with soft glow, vector-like clean lines, "
    "no background scenery, centered composition, high detail, 2D game asset"
)


def gen(prompt: str, filename: str, width: int = 1024, height: int = 1024, seed: int = 42) -> str:
    params = {
        "width": width,
        "height": height,
        "seed": seed,
        "nologo": "true",
        "model": "flux",  # 可换 "turbo"
    }
    url = "https://image.pollinations.ai/prompt/" + urllib.parse.quote(prompt)
    url += "?" + urllib.parse.urlencode(params)

    out_path = os.path.join(OUT_DIR, filename)
    sys.stderr.write(f"→ GET {url[:80]}…\n")
    sys.stderr.write(f"→ 输出 {out_path}\n")

    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = resp.read()

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(data)

    return out_path


if __name__ == "__main__":
    # 两张候选，挑一张喜欢的
    p1 = gen(PROMPT, "flying_sword.png", width=1024, height=1024, seed=42)
    sys.stderr.write(f"✅ {p1} ({os.path.getsize(p1)} bytes)\n")