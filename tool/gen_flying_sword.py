#!/usr/bin/env python3
"""
调 MiniMax /anthropic 端点，让 MiniMax-M3 输出飞剑的 SVG，并存到 app/assets/ui/flying_sword/。

注意：
  1. API key 必须从环境变量 MINIMAX_API_KEY 读取，不要硬编码（避免泄露）。
  2. /anthropic 端点是 Anthropic Messages API 兼容层，本身没有图片生成；
     本脚本假设 MiniMax-M3 在此端点上能输出代码 / SVG 文本。
"""
import os
import sys
import re
import json
import urllib.request
import urllib.error

API_BASE = os.environ.get("MINIMAX_BASE_URL", "https://api.minimaxi.com/anthropic")
MODEL = os.environ.get("MINIMAX_MODEL", "MiniMax-M3")

OUT_DIR = os.path.normpath(
    os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "..", "app", "assets", "ui", "flying_sword",
    )
)
OUT_FILE = os.path.join(OUT_DIR, "flying_sword.svg")

PROMPT = """\
请输出一段 SVG 代码，绘制一柄"修真飞剑"（xianxia / 仙侠风格），用于 Flutter App 的 UI 资源。

硬性要求：
1. 必须是完整的、独立的 <svg>...</svg> 文档，可直接保存为 .svg 文件。
2. viewBox 建议 "0 0 256 256"，剑身沿对角线（左下到右上）斜置，呈现"飞行中"的动势。
3. 配色与修真养生录 App 主题一致：
   - 剑身主色：#6B4EE6（境界紫）或 #FFB74D（真气金），二者择一为主色
   - 光晕：#7C4DFF（紫色高光）
   - 拖尾：径向渐变从 #FFB74D 透明到完全透明
4. 必须包含的元素：
   - 剑身（细长三角，两侧有刃口高光）
   - 剑格（横向矩形 + 装饰花纹）
   - 剑柄（缠绳纹理或鳞片纹理）
   - 剑首（圆环或宝石点缀）
   - 周围 3-4 把更小的剑围绕主剑旋转（或对称分布），暗示"万剑诀"
   - 飞剑拖尾（半透明渐变光带，朝向行进方向反方向延伸）
5. 风格：扁平 + 轻微发光描边；不要写实摄影，不要 emoji；线条流畅。
6. 背景必须透明（不要 <rect> 背景填充）。
7. 只输出 SVG 代码本身，不要任何解释文字。\
"""


def call_api(api_key: str) -> str:
    body = {
        "model": MODEL,
        "max_tokens": 4096,
        "messages": [{"role": "user", "content": PROMPT}],
    }
    req = urllib.request.Request(
        f"{API_BASE}/v1/messages",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            return resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        sys.stderr.write(f"HTTP {e.code}\n{e.read().decode('utf-8', errors='replace')}\n")
        raise


def extract_svg(text: str) -> str:
    fenced = re.search(r"```(?:svg|xml|html)?\s*\n?(<svg[\s\S]*?</svg>)\s*```", text)
    if fenced:
        return fenced.group(1).strip()
    bare = re.search(r"<svg[\s\S]*?</svg>", text)
    if bare:
        return bare.group(0).strip()
    return ""


def main() -> int:
    api_key = os.environ.get("MINIMAX_API_KEY")
    if not api_key:
        sys.stderr.write("❌ 环境变量 MINIMAX_API_KEY 未设置。\n")
        sys.stderr.write("   PowerShell:  $env:MINIMAX_API_KEY=\"sk-cp-...\"\n")
        sys.stderr.write("   bash:        export MINIMAX_API_KEY=sk-cp-...\n")
        return 1

    sys.stderr.write(f"→ POST {API_BASE}/v1/messages  model={MODEL}\n")
    try:
        raw = call_api(api_key)
    except Exception as e:
        sys.stderr.write(f"❌ 调用失败: {e}\n")
        return 2

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        sys.stderr.write(f"❌ 响应不是 JSON:\n{raw[:500]}\n")
        return 3

    text_parts = []
    for block in data.get("content", []):
        if isinstance(block, dict) and block.get("type") == "text":
            text_parts.append(block.get("text", ""))
    text = "\n".join(text_parts)

    svg = extract_svg(text)
    if not svg:
        sys.stderr.write(f"❌ 响应里没有 SVG，原始文本:\n{text[:1000]}\n")
        return 4

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write(svg)

    sys.stderr.write(f"✅ 已写入 {OUT_FILE} ({len(svg)} bytes)\n")
    print(OUT_FILE)
    return 0


if __name__ == "__main__":
    sys.exit(main())