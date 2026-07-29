#!/usr/bin/env python3
"""
修真养生录 — 资产生成器。
遍历 ITEMS 字典，对每件物品调用 minimax-media 生成专属图片。
所有 prompt 互不相同（不同配色 / 不同构图 / 不同氛围 / 不同内部纹理）。
"""
import os
import sys
import json
import time
import subprocess
import urllib.parse
import urllib.request

ASSETS_ROOT = r"E:\myself\xiuxian-main\app\assets"
SCRIPT = r"C:\Users\ATWER\.claude\skills\minimax-media\scripts\generate_image.py"
API_KEY = os.environ.get("MINIMAX_API_KEY", "")


# 项目主题色（取自 app_theme.dart）
PALETTE = {
    "purple": "#6B4EE6",
    "deep_purple": "#7C4DFF",
    "gold": "#FFB74D",
    "cyan": "#00BCD4",
    "green": "#4CAF50",
    "red": "#E53935",
    "indigo": "#3F51B5",
    "amber": "#FFC107",
    "teal": "#009688",
    "pink": "#EC407A",
    "violet": "#9C27B0",
    "lime": "#CDDC39",
    "orange": "#FF9800",
    "blue": "#2196F3",
    "rose": "#F06292",
    "silver": "#B0BEC5",
    "jade": "#26A69A",
    "bronze": "#A1887F",
    "crimson": "#D32F2F",
    "ivory": "#FFF8E1",
    "rainbow": "#FF6F61",  # 五彩用珊瑚色兜底，prompt 里再补"多彩"修饰
    "default": "#9E9E9E",
}

# 通用背景与风格后缀（确保所有 prompt 共享修真仙侠基底，差异点在主体描述里）
STYLE_SUFFIX = (
    "修真仙侠风格游戏UI图标，2D矢量感，线条干净，背景透明，"
    "高细节，居中构图，正方形，无文字无人物，无场景装饰。"
)


# ============== 丹药 PILLS ==============
PILLS = [
    # 已有 5 件 + 新增 15 件，共 20 件
    ("juqi_dan",    "聚气丹",  "qi_double",         "common",  "gold金",         "双螺旋真气气流"),
    ("jingli_dan",  "精力丹",  "exercise_bonus",    "common",  "green绿",         "上升斜线真气粒子"),
    ("anshen_dan",  "安神丹",  "sleep_bonus",       "common",  "indigo靛蓝",     "弯月配星辰点缀"),
    ("pojing_dan",  "破境丹",  "breakthrough_ease", "rare",    "deep_purple紫",  "同心圆叠加裂纹"),
    ("huxin_dan",   "护心丹",  "tribulation_reduce","rare",    "red红",          "锯齿闪电护盾纹"),

    ("qingxin_dan", "清心丹",  "calm_mind",         "common",  "cyan青",         "水波涟漪加莲纹"),
    ("jiuhua_dan",  "九华丹",  "panacea",           "epic",    "amber琥珀",       "九瓣莲花层层包裹"),
    ("xuangu_dan",  "玄骨丹",  "bone_strengthen",   "rare",    "silver银",        "骨质纹路骨架符文"),
    ("mingmu_dan",  "明目丹",  "vision_boost",      "rare",    "violet紫罗兰",   "瞳孔光芒加星光"),
    ("yixin_dan",   "益心丹",  "heart_boost",       "common",  "rose玫红",        "心形真气脉冲"),
    ("tianmai_dan", "天脉丹",  "meridian_open",     "epic",    "lime青柠",        "经脉网状走向"),
    ("yunqi_dan",   "运气丹",  "luck_boost",        "rare",    "pink粉",          "运气符箓环绕"),
    ("yangshen_dan","养神丹",  "spirit_nurture",    "common",  "jade玉",          "神识光点漂浮"),
    ("wuji_dan",    "无极丹",  "ultimate_qi",       "legendary","bronze古铜",     "阴阳鱼旋转互抱"),
    ("changsheng_dan","长生丹","longevity",        "legendary","ivory象牙",       "长生符文篆刻"),
    ("tianxiang_dan","天香丹", "fragrant_qi",       "epic",    "pink浅粉",        "花瓣飘落环绕"),
    ("huangji_dan", "黄极丹",  "earth_extreme",     "epic",    "amber深黄",       "山岳层叠纹"),
    ("xuanming_dan","玄冥丹",  "mystic_dark",       "rare",    "indigo深靛",     "幽冥寒气缠绕"),
    ("bailing_dan", "百灵丹",  "all_spirit",        "epic",    "teal翠",          "百鸟围绕飞旋"),
    ("jiuzhuan_dan","九转丹",  "nine_turn",         "legendary","crimson朱红",   "九道光环依次转动"),
]


# ============== 法器 ARTIFACTS ==============
ARTIFACTS = [
    # 已有 6 件 + 新增 14 件，共 20 件
    ("qingfeng_jian","青锋剑",  "weapon",    "common",   "cyan青",          "修长三尺青锋"),
    ("biyu_zhuo",   "碧玉镯",  "accessory", "common",   "jade翡翠",        "圆环玉镯温润"),
    ("lihuo_shan",  "离火扇",  "weapon",    "rare",     "red朱红",         "折扇扇面离火纹"),
    ("xuanbing_jia","玄冰甲",  "armor",     "rare",     "cyan冰蓝",        "冰晶鳞甲覆盖"),
    ("kunxian_sheng","捆仙绳","rope",      "epic",     "gold金",          "仙绳盘绕带符文"),
    ("taiji_tu",    "太极图",  "talisman",  "legendary","bronze古铜",      "阴阳鱼旋转互抱"),

    ("zixia_jian",  "紫霞剑",  "weapon",    "epic",     "violet紫霞",     "剑身紫霞流光"),
    ("xuanyuan_jian","轩辕剑","weapon",    "legendary","gold金",          "王者之剑日月纹"),
    ("huanming_zhen","幻魔针","weapon",    "epic",     "silver银",        "细针如发光芒"),
    ("tianshen_zhui","天神锤","weapon",    "epic",     "amber琥珀",       "重锤雷纹缠绕"),
    ("baize_pidian","百泽笔","weapon",    "rare",     "ivory象牙",        "毛笔尖配墨韵"),
    ("lingshan_feng","灵山锋","weapon",    "legendary","green翠",        "山型巨刃巍峨"),
    ("xiuluo_dao",  "修罗刀",  "weapon",    "epic",     "crimson血红",     "血槽修罗凶厉"),
    ("wuyou_huan",  "无忧环",  "accessory", "rare",     "jade碧",          "手环灵动光晕"),
    ("jiuxiao_lian","九霄链","accessory", "legendary","purple深紫",      "九节链锁流光"),
    ("qiankun_zhang","乾坤杖","weapon",   "legendary","bronze古铜",     "龙头杖身威压"),
    ("mingyue_luopan","明月罗盘","talisman","rare",  "silver银",        "罗盘指针指向月"),
    ("xuankong_yu","虚空镜","talisman",   "epic",     "violet紫",        "镜中映虚空"),
    ("hunyuan_yin","混元印","weapon",    "legendary","gold金",          "方印篆刻混元"),
    ("bahuang_fu",  "八荒符",  "talisman",  "epic",     "indigo靛蓝",     "符纸八方位"),
]


# ============== 灵草 HERBS ==============
HERBS = [
    # 已有 8 件 + 新增 12 件，共 20 件
    ("lingcao",     "灵草",    "material", "common",   "green翠绿",       "三叶嫩草"),
    ("renshen",     "人参",    "material", "common",   "amber琥珀",       "人形参根"),
    ("lingzhi",     "灵芝",    "material", "rare",     "red赤",          "如意灵芝伞"),
    ("zhuguo",      "朱果",    "spirit",   "rare",     "crimson朱红",     "圆润红果带光"),
    ("binglian",    "冰莲",    "spirit",   "rare",     "cyan冰蓝",        "冰晶莲花"),
    ("jiuye_lian",  "九叶莲",  "material", "epic",     "purple紫",        "九瓣层叠莲"),
    ("leiji_mu",    "雷击木",  "wood",     "epic",     "indigo靛",        "焦木雷纹"),
    ("wannian_yusui","万年玉髓","mineral", "legendary","jade碧",          "通透玉髓"),

    ("xuemiao",     "雪苗",    "material", "common",   "ivory雪白",       "雪地嫩苗"),
    ("huoyang_cao", "火阳草",  "spirit",   "rare",     "red火红",         "火焰叶尖"),
    ("tianqi",      "田七",    "material", "common",   "green青绿",       "三叉叶状"),
    ("gouqi",       "枸杞",    "material", "common",   "crimson朱红",     "红果成串"),
    ("longxue_cao", "龙血草",  "spirit",   "epic",     "crimson血红",     "血色叶片"),
    ("qinglinghua", "青灵花",  "spirit",   "rare",     "cyan青",          "青色五瓣花"),
    ("moyao",       "墨药",    "material", "rare",     "silver银灰",     "墨色块茎"),
    ("xuantie_mu",  "玄铁木",  "wood",     "epic",     "bronze古铜",     "铁木纹理"),
    ("jiutian_hua", "九天花",  "spirit",   "legendary","violet紫",        "九层花瓣紫雾"),
    ("taishang_jing","太上精","mineral", "legendary","amber金",          "金精石纹"),
    ("tiancan_shu", "天蚕薯",  "material", "rare",     "ivory乳白",       "蚕状根茎"),
    ("wudu_zi",     "五毒子",  "spirit",   "epic",     "purple深紫",     "暗紫毒果"),
]


# ============== 灵宠 PETS ==============
PETS = [
    # 已有 6 件 + 新增 14 件，共 20 件
    ("lingtu",      "灵兔",    "beast", "common",   "ivory白",          "竖耳玉兔"),
    ("qingniao",    "青鸟",    "bird",  "common",   "cyan青",          "羽翼青蓝"),
    ("linghu",      "灵狐",    "beast", "rare",     "orange橙",         "九尾狐媚"),
    ("baihe",       "白鹤",    "bird",  "rare",     "ivory雪白",        "仙鹤展翅"),
    ("jiuwei_linghu","九尾灵狐","beast","epic",    "gold金",          "九尾金辉"),
    ("qinglong",    "青龙",    "beast", "legendary","jade青",          "东方神龙威严"),

    ("xiao_huoji",  "小火鸡",  "bird",  "common",   "red火红",          "火苗雏鸟"),
    ("yue_ye_lu",   "月夜鹿",  "beast", "rare",     "silver银月",       "月角银辉"),
    ("jinshen_hou", "金身猴",  "beast", "epic",     "gold金",          "金毛灵猴"),
    ("bingling_zhi","冰灵雉",  "bird",  "rare",     "cyan冰蓝",        "冰晶羽毛"),
    ("huoyun_long", "火云龙",  "beast", "epic",     "crimson朱红",     "火鳞幼龙"),
    ("mo_xie",      "墨蟹",    "beast", "common",   "indigo墨",        "墨色甲壳"),
    ("zhu_diao",    "朱雕",    "bird",  "rare",     "crimson朱",        "朱羽猛禽"),
    ("bai_yuan",    "白猿",    "beast", "epic",     "ivory白",          "长臂白猿"),
    ("wuyi_niao",   "五彩鸟",  "bird",  "rare",     "rainbow五彩",      "羽色斑斓"),
    ("tianma",      "天马",    "beast", "legendary","gold金",          "翼马踏云"),
    ("xuanniao",    "玄鸟",    "bird",  "epic",     "violet玄紫",       "玄羽幽光"),
    ("yu_hu",       "玉壶",    "beast", "rare",     "jade碧绿",         "壶形小兽"),
    ("shijiu_hu",   "狮吼虎",  "beast", "epic",     "amber金",          "虎纹威猛"),
    ("taiyang_jizhe","太阳鸡","bird", "legendary","amber金阳",        "三足金乌雏"),
]


# ============== 技能 SKILLS ==============
SKILLS = [
    # 已有 8 件 + 新增 12 件，共 20 件
    ("tuna_gong",   "吐纳功",  "qi_bonus",   "steps",     0.1, "gold金",          "吐纳呼吸纹"),
    ("yufeng_jue",  "御风诀",  "qi_bonus",   "running",   0.2, "cyan风青",        "风卷纹"),
    ("tiebu_shan",  "铁布衫",  "qi_bonus",   "exercise",  0.3, "bronze古铜",      "铁布铠甲纹"),
    ("jiuyang_shengong","九阳神功","qi_bonus","all",     0.25,"crimson朱红",      "九日当空"),
    ("lingbo_weibu","凌波微步","limit_bonus","steps",    0.2, "indigo靛",        "凌波水步纹"),
    ("xiaozhoutian","小周天",  "qi_bonus",   "sleep",     0.5, "purple紫",        "小周天循环"),
    ("dazhoutian",  "大周天",  "qi_bonus",   "all",       0.15,"violet深紫",     "大周天扩展"),
    ("guixi_gong",  "龟息功",  "special",    "seclusion", 0.5, "jade碧绿",        "龟壳息眠纹"),

    ("jianqi_jue",  "剑气诀",  "attack",     "qi",        0.3, "silver剑气银",   "三道剑气放射"),
    ("wujian_jue",  "万剑诀",  "attack",     "qi",        0.5, "cyan万剑青",     "万剑齐发密纹"),
    ("pojun_zhan",  "破军斩",  "attack",     "qi",        0.4, "crimson血红",   "破军势大力沉"),
    ("liekong_zhan","裂空斩",  "attack",     "qi",        0.45,"violet裂紫",     "空间撕裂纹"),
    ("jinzhong_zhao","金钟罩","defense",    "block",     0.3, "gold金钟",        "金钟罩护纹"),
    ("xuanwu_dun",  "玄武盾",  "defense",    "block",     0.35,"indigo玄盾",     "龟蛇缠绕纹"),
    ("ningshen_shu","凝神术",  "support",    "focus",     0.2, "jade凝神绿",     "神识聚拢纹"),
    ("juling_jue",  "聚灵诀",  "support",    "gather",    0.25,"cyan聚灵青",    "灵气汇聚纹"),
    ("tianming_shu","天明术",  "support",    "reveal",    0.3, "ivory天明白",     "光明洞察纹"),
    ("yunzhou_jue", "御舟诀",  "speed",      "movement",  0.3, "blue舟蓝",        "御舟行水纹"),
    ("shunying_bu", "瞬影步",  "speed",      "dash",      0.4, "indigo瞬影靛",    "瞬移残影纹"),
    ("jiuxiao_shenfa","九霄身法","speed",   "flying",    0.5, "violet九霄紫",   "九霄云步纹"),
]


# ============== 境界 REALMS ==============
REALMS = [
    ("lianqi",   "练气",   1, "ivory白",       "单环小点"),
    ("zhuji",    "筑基",   2, "silver银",      "双环交错"),
    ("jindan",   "金丹",   3, "gold金",        "三环金辉"),
    ("yuanying", "元婴",   4, "violet紫",      "五环元婴"),
    ("huashen",  "化神",   5, "deep_purple深紫","七环神纹"),
    ("lianxu",   "炼虚",   6, "indigo靛蓝",    "光环加虚影"),
    ("heti",     "合体",   7, "cyan合体青",     "双环合一"),
    ("dacheng",  "大乘",   8, "amber大乘金",   "满环终极"),
]


# ============ 调度 ============

def _clean_color_key(k: str) -> str:
    """color_key 形如 'gold金'，去掉中文注解部分。"""
    out = []
    for ch in k:
        if ord(ch) < 128:  # ASCII
            out.append(ch)
    return "".join(out).strip("_") or k


def gen_image(prompt: str, out_dir: str, filename_prefix: str, max_retries: int = 3) -> str:
    os.makedirs(out_dir, exist_ok=True)
    payload = json.dumps({
        "prompt": prompt,
        "aspect_ratio": "1:1",
        "output_dir": out_dir,
        "filename_prefix": filename_prefix,
    })
    last_err = None
    for attempt in range(1, max_retries + 1):
        try:
            proc = subprocess.run(
                ["python", SCRIPT, payload],
                env={**os.environ, "MINIMAX_API_KEY": API_KEY},
                capture_output=True, text=True, timeout=180,
            )
            if proc.returncode == 0:
                data = json.loads(proc.stdout)
                if data.get("files"):
                    return data["files"][0]
            last_err = proc.stderr.strip() or proc.stdout.strip()
        except Exception as e:
            last_err = str(e)
        if attempt < max_retries:
            wait = 5 * attempt  # 5s, 10s
            print(f"(retry {attempt}/{max_retries-1} in {wait}s) ", end="", flush=True)
            time.sleep(wait)
    raise RuntimeError(f"API failed after {max_retries} attempts: {last_err}")


def _color_for(color_key):
    key = _clean_color_key(color_key)
    return PALETTE.get(key, PALETTE["default"])


def build_pill_prompt(name_zh, color_key, inner_pattern):
    color = _color_for(color_key)
    return f"修真仙侠丹药图标「{name_zh}」：通透球形丹药居中悬浮，主色{color}，内部纹路{inner_pattern}，外圈柔和光晕。{STYLE_SUFFIX}"


def build_artifact_prompt(name_zh, color_key, shape_desc):
    color = _color_for(color_key)
    return f"修真仙侠法器图标「{name_zh}」：{shape_desc}居中悬浮，主色{color}，细节符文篆刻。{STYLE_SUFFIX}"


def build_herb_prompt(name_zh, color_key, plant_desc):
    color = _color_for(color_key)
    return f"修真仙侠灵草图标「{name_zh}」：{plant_desc}居中带根带叶，主色{color}，周围灵气光点。{STYLE_SUFFIX}"


def build_pet_prompt(name_zh, color_key, creature_desc):
    color = _color_for(color_key)
    extra = "，多彩配色" if _clean_color_key(color_key) == "rainbow" else ""
    return f"修真仙侠灵宠图标「{name_zh}」：可爱灵气{creature_desc}居中，主色{color}{extra}，眼神有灵。{STYLE_SUFFIX}"


def build_skill_prompt(name_zh, color_key, rune_desc):
    color = _color_for(color_key)
    return f"修真仙侠技能符文图标「{name_zh}」：方形或圆形符箓居中，主色{color}，内部{rune_desc}篆刻发光。{STYLE_SUFFIX}"


def build_realm_prompt(name_zh, level, color_key, ring_desc):
    color = _color_for(color_key)
    return f"修真仙侠境界徽章「第{level}境·{name_zh}」：{ring_desc}居中组成徽章，主色{color}，威严感。{STYLE_SUFFIX}"


def run_category(name_cn: str, items: list, builder, category: str, fields: dict):
    """
    fields: 把 tuple 字段映射到 builder 参数名
      例如 {"name_zh": 1, "color_key": 4, "inner_pattern": 5}
    """
    print(f"\n===== {name_cn} ({len(items)} items) =====", flush=True)
    out_root = os.path.join(ASSETS_ROOT, category)
    success, fail = 0, 0
    for i, tup in enumerate(items, 1):
        slug = tup[0]
        out_dir = os.path.join(out_root, slug)
        # 已有 icon-0.jpeg 就跳过
        existing = os.path.join(out_dir, "icon-0.jpeg")
        if os.path.exists(existing) and os.path.getsize(existing) > 10000:
            print(f"  [{i:2d}/{len(items)}] {slug} ... SKIP (exists)")
            success += 1
            continue
        kwargs = {k: tup[idx] for k, idx in fields.items()}
        prompt = builder(**kwargs)
        print(f"  [{i:2d}/{len(items)}] {slug} ... ", end="", flush=True)
        try:
            saved = gen_image(prompt, out_dir, "icon")
            print(f"OK ({os.path.getsize(saved)//1024}KB)")
            success += 1
        except Exception as e:
            print(f"FAIL: {e}")
            fail += 1
        time.sleep(1)  # 防止 rate limit
    print(f"  --> {success} ok, {fail} fail", flush=True)
    return success, fail


if __name__ == "__main__":
    if not API_KEY:
        print("Set MINIMAX_API_KEY env var", file=sys.stderr)
        sys.exit(1)

    # 可选：命令行指定单个分类（pills/artifacts/herbs/pets/skills/realms/all）
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"

    total_ok, total_fail = 0, 0
    categories = [
        ("pills", "丹药 PILLS", PILLS, build_pill_prompt,
            {"name_zh": 1, "color_key": 4, "inner_pattern": 5}),
        ("artifacts", "法器 ARTIFACTS", ARTIFACTS, build_artifact_prompt,
            {"name_zh": 1, "color_key": 4, "shape_desc": 5}),
        ("herbs", "灵草 HERBS", HERBS, build_herb_prompt,
            {"name_zh": 1, "color_key": 4, "plant_desc": 5}),
        ("pets", "灵宠 PETS", PETS, build_pet_prompt,
            {"name_zh": 1, "color_key": 4, "creature_desc": 5}),
        ("skills", "技能 SKILLS", SKILLS, build_skill_prompt,
            {"name_zh": 1, "color_key": 5, "rune_desc": 6}),
        ("realms", "境界 REALMS", REALMS, build_realm_prompt,
            {"name_zh": 1, "level": 2, "color_key": 3, "ring_desc": 4}),
    ]
    for key, name, items, builder, fields in categories:
        if arg != "all" and arg != key:
            continue
        s, f = run_category(name, items, builder, key, fields)
        total_ok += s; total_fail += f
        if arg != "all":
            break

    print(f"\n===== TOTAL: {total_ok} ok, {total_fail} fail =====")