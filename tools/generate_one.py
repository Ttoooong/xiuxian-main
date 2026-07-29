#!/usr/bin/env python3
"""
generate_one.py — 单图生成 helper（避免后台跑）
用法：python generate_one.py <prompt.json> <output_path>
"""
import sys
import os
import json
import requests
import base64

API_URL = "https://api.minimaxi.com/v1/image_generation"


def get_api_key() -> str:
    k = os.environ.get("MINIMAX_API_KEY")
    if not k:
        sys.exit("Error: MINIMAX_API_KEY not set. Run: export MINIMAX_API_KEY=\"$ANTHROPIC_AUTH_TOKEN\"")
    return k


def generate(req: dict, output_path: str) -> str:
    prompt = req["prompt"]
    aspect_ratio = req.get("aspect_ratio", "1:1")
    model = req.get("model", "image-01")
    response_format = req.get("response_format", "base64")

    headers = {"Authorization": f"Bearer {get_api_key()}"}
    payload = {
        "model": model,
        "prompt": prompt,
        "aspect_ratio": aspect_ratio,
        "response_format": response_format,
    }

    print(f"[{os.path.basename(output_path)}] generating... ", end="", flush=True)
    r = requests.post(API_URL, headers=headers, json=payload, timeout=120)
    r.raise_for_status()
    body = r.json()
    data = body.get("data") or {}
    failed = body.get("metadata", {}).get("failed_count", "0")

    if failed != "0":
        print(f"[WARN] failed_count={failed}")

    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    if response_format == "base64":
        b64_list = data.get("image_base64") or []
        if not b64_list:
            sys.exit(f"Error: no base64 in response. Body: {r.text[:500]}")
        with open(output_path, "wb") as f:
            f.write(base64.b64decode(b64_list[0]))
    else:
        urls = data.get("image_urls") or []
        if not urls:
            # 兜底：有时 key 是 image_url 单数
            single = data.get("image_url")
            if single:
                urls = [single]
        if not urls:
            print(f"DEBUG body: {r.text[:1000]}")
            sys.exit(f"Error: no URL in response.")
        url = urls[0]
        print(f"[URL] {url[:80]}...")
        img_resp = requests.get(url, timeout=60)
        img_resp.raise_for_status()
        print(f"[img] {img_resp.status_code} {img_resp.headers.get('Content-Type')} {len(img_resp.content)}b")
        with open(output_path, "wb") as f:
            f.write(img_resp.content)

    size = os.path.getsize(output_path)
    print(f"[OK] {size} bytes")
    return output_path


def main():
    if len(sys.argv) < 3:
        sys.exit("Usage: generate_one.py <prompt.json> <output_path>")
    prompt_file = sys.argv[1]
    output_path = sys.argv[2]

    with open(prompt_file, "r", encoding="utf-8") as f:
        req = json.load(f)

    generate(req, output_path)


if __name__ == "__main__":
    main()