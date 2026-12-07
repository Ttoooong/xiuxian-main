#!/usr/bin/env python3
"""
生成客户端缩略图资源 + 资产清单。

原图 624 张共 ~247MB，超出 Google Play 单包 100MB 限制。
本脚本为每个实体生成 256x256 WebP 缩略图（每实体取前 8 个变体），
写入 app/assets/images/thumbs/<category>/<entity>/<NN>.webp，
并输出 app/assets/images/asset_manifest.json 供客户端按 id 查路径。

用法：
  python3 scripts/build_asset_thumbs.py [--variant-count 8] [--size 256]
"""

import argparse
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_ROOT = os.path.join(REPO_ROOT, "app")
IMAGES_DIR = os.path.join(APP_ROOT, "assets", "images")
THUMBS_DIR = os.path.join(IMAGES_DIR, "thumbs")
MANIFEST_PATH = os.path.join(IMAGES_DIR, "asset_manifest.json")

CATEGORIES = ["skills", "pills", "artifacts", "herbs", "pets"]
SOURCE_EXT = ".jpeg"


def entity_dirs(category: str):
    base = os.path.join(IMAGES_DIR, category)
    if not os.path.isdir(base):
        return []
    return sorted(
        d for d in os.listdir(base)
        if os.path.isdir(os.path.join(base, d))
    )


def build_one(args):
    category, entity, size, variant_count = args
    src_dir = os.path.join(IMAGES_DIR, category, entity)
    files = sorted(f for f in os.listdir(src_dir) if f.endswith(SOURCE_EXT))[:variant_count]
    dst_dir = os.path.join(THUMBS_DIR, category, entity)
    os.makedirs(dst_dir, exist_ok=True)

    entries = []
    for f in files:
        src = os.path.join(src_dir, f)
        dst = os.path.join(dst_dir, os.path.splitext(f)[0] + ".webp")
        try:
            with Image.open(src) as im:
                im = im.convert("RGB")
                im.thumbnail((size, size), Image.LANCZOS)
                # 居中裁切到正方形，避免留白
                w, h = im.size
                if w != h:
                    side = min(w, h)
                    left = (w - side) // 2
                    top = (h - side) // 2
                    im = im.crop((left, top, left + side, top + side))
                im = im.resize((size, size), Image.LANCZOS)
                im.save(dst, "WEBP", quality=82, method=4)
            entries.append({
                "variant": os.path.splitext(f)[0],
                "thumb": os.path.relpath(dst, APP_ROOT).replace(os.sep, "/"),
                "source": os.path.relpath(src, APP_ROOT).replace(os.sep, "/"),
            })
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] {category}/{entity}/{f}: {exc}", file=sys.stderr)

    return {
        "category": category,
        "entity": entity,
        "thumbs": entries,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--variant-count", type=int, default=8)
    parser.add_argument("--size", type=int, default=256)
    parser.add_argument("--workers", type=int, default=8)
    args = parser.parse_args()

    jobs = []
    for category in CATEGORIES:
        for entity in entity_dirs(category):
            jobs.append((category, entity, args.size, args.variant_count))

    if not jobs:
        print("no source entities found", file=sys.stderr)
        return 1

    manifest = {"size": args.size, "categories": {}}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for result in pool.map(build_one, jobs):
            manifest["categories"].setdefault(result["category"], {})[result["entity"]] = result["thumbs"]

    with open(MANIFEST_PATH, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)

    total = sum(len(v) for cat in manifest["categories"].values() for v in cat.values())
    print(f"generated {total} thumbs for {len(jobs)} entities -> {THUMBS_DIR}")
    print(f"manifest -> {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
