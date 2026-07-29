#!/usr/bin/env python3
"""
build_manifest.py — 扫描 app/assets/images/，生成 MANIFEST.json
"""
import sys
import os
import json
from pathlib import Path
from datetime import datetime


def main():
    root = Path("e:/myself/xiuxian-main/app/assets/images")
    if not root.exists():
        sys.exit(f"Dir not found: {root}")

    categories = ["pills", "artifacts", "herbs", "pets", "skills",
                  "achievements", "realms", "backgrounds"]

    manifest = {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "plan": "Plan 4 v2.0 — T6 AI 视觉资源",
        "model": "minimax-media image-01",
        "aspect_ratio": "1:1",
        "total_bytes": 0,
        "total_images": 0,
        "categories": {},
    }

    for cat in categories:
        cat_dir = root / cat
        if not cat_dir.exists():
            manifest["categories"][cat] = {"entities": 0, "images": 0, "bytes": 0}
            continue
        entities = {}
        for entity_dir in sorted(cat_dir.iterdir()):
            if not entity_dir.is_dir():
                continue
            images = sorted(entity_dir.glob("*.jpeg")) + sorted(entity_dir.glob("*.png"))
            img_count = len(images)
            img_bytes = sum(f.stat().st_size for f in images)
            entities[entity_dir.name] = {
                "image_count": img_count,
                "bytes": img_bytes,
                "images": [f.name for f in images],
            }
            manifest["total_bytes"] += img_bytes
            manifest["total_images"] += img_count
        manifest["categories"][cat] = {
            "entities": len(entities),
            "images": sum(e["image_count"] for e in entities.values()),
            "bytes": sum(e["bytes"] for e in entities.values()),
            "details": entities,
        }

    # 写入
    out_path = root / "MANIFEST.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # 输出汇总
    print(f"[OK] MANIFEST.json: {out_path}")
    print(f"    Total images: {manifest['total_images']}")
    print(f"    Total size: {manifest['total_bytes']/1024/1024:.2f} MB")
    print()
    for cat, info in manifest["categories"].items():
        print(f"    {cat:<14s}: {info['images']:>4} images, {info['bytes']/1024/1024:>5.2f} MB, {info['entities']:>2} entities")


if __name__ == "__main__":
    main()