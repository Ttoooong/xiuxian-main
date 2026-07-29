#!/usr/bin/env python3
"""修真养生录 — splash 演示视频生成器。3 个高光时刻。"""
import os, sys, json, subprocess

SCRIPT = r"C:\Users\ATWER\.claude\skills\minimax-media\scripts\generate_video.py"
API_KEY = os.environ.get("MINIMAX_API_KEY", "")
OUT_DIR = r"E:\myself\xiuxian-main\app\assets\videos\splash"

VIDEOS = [
    {
        "name": "breakthrough",
        "prompt": "修真境界突破动画：修者盘坐云端，真气从丹田爆发，金色光柱冲天而起，周围出现旋转的符文光环，紫色电弧在云层中炸裂，背景从灰暗瞬间转为金光灿烂。镜头从远景缓慢推进到人物面部特写，气势恢宏。",
        "duration": 6,
        "resolution": "1080P",
    },
    {
        "name": "pill_consume",
        "prompt": "丹药服用动画：手中悬浮一颗散发金光的丹药，缓缓飞向修者口中，丹药入口瞬间，光芒从喉咙扩散到全身经脉，金色纹路在皮肤下流动，周围灵气粒子加速旋转聚集，最后从头顶冲出形成光柱。镜头环绕人物 360 度慢速旋转。",
        "duration": 6,
        "resolution": "1080P",
    },
    {
        "name": "pet_evolve",
        "prompt": "灵宠幻化动画：一只小狐狸站在月光下，被七彩光晕包裹，光晕中心狐狸身形逐渐拉长，尾巴从一条分裂为九条，体型增大，毛色从白渐变为金色，最终九尾灵狐仰天长啸。镜头从狐狸脚下缓慢上升。",
        "duration": 6,
        "resolution": "1080P",
    },
]


def gen_video(req):
    payload = json.dumps(req, ensure_ascii=False)
    proc = subprocess.run(
        ["python", SCRIPT, payload],
        env={**os.environ, "MINIMAX_API_KEY": API_KEY},
        capture_output=True, text=True, timeout=1800,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"API failed: {proc.stderr.strip() or proc.stdout.strip()}")
    return json.loads(proc.stdout.strip().splitlines()[-1])


if __name__ == "__main__":
    if not API_KEY:
        print("Set MINIMAX_API_KEY", file=sys.stderr); sys.exit(1)
    os.makedirs(OUT_DIR, exist_ok=True)
    for v in VIDEOS:
        out = os.path.join(OUT_DIR, v["name"] + ".mp4")
        if os.path.exists(out) and os.path.getsize(out) > 100000:
            print(f"SKIP {v['name']} (exists)"); continue
        req = {"mode": "text", "output": out, "duration": v["duration"], "resolution": v["resolution"], "prompt": v["prompt"]}
        print(f"-> generating {v['name']} ...", flush=True)
        try:
            res = gen_video(req)
            print(f"OK {v['name']}: {res}")
        except Exception as e:
            print(f"FAIL {v['name']}: {e}")