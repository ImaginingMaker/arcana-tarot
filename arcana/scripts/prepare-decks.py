#!/usr/bin/env python3
"""
Prepare deck art & structured data for ARCANA.

Sources (authoritative, public-domain / Wikimedia Commons via 引用/TarotCards):
  - 引用/TarotCards/tarot/rider-waite/full        (RWS 1909, Geldard scans, 1086x1862)
  - 引用/TarotCards/tarot/marseille/full          (Tarot de Marseille, 813x1536 PNG)
  - 引用/TarotCards/tarot/vieville/full           (Tarot de Viéville, 1706x3041)
  - 引用/TarotCards/tarot/sola-busca/720px        (Sola Busca 1491, 720x1332)
  - 引用/TarotCards/tarot/visconti-sforza/720px   (Visconti-Sforza, 720x1440)

Meanings (Chinese):
  - 引用/tarot-archive/tarot-data.js (78 张中文字义, converted via node)

Outputs:
  - public/decks/<deck>/cards/<cardId>.webp (height 1400, WebP q82)
  - public/decks/<deck>/cover.webp
  - public/decks/<deck>/back.webp (when an authentic back exists)
  - src/data/deckCards.generated.json
  - src/data/meanings.zh.json

Requires: python3 + Pillow, node + json5 (for parsing tarot-data.js without executing it).
"""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image

PROJECT = Path(__file__).resolve().parents[1]
WORKSPACE = PROJECT.parent
SRC_DECKS = WORKSPACE / "引用" / "TarotCards" / "tarot"
MEANINGS_JS = WORKSPACE / "引用" / "tarot-archive" / "tarot-data.js"

PUBLIC_DECKS = PROJECT / "public" / "decks"
DATA_DIR = PROJECT / "src" / "data"
TARGET_HEIGHT = 1400
WEBP_QUALITY = 82

SUIT_PREFIX = {"Cups": "cups", "Wands": "wands", "Swords": "swords", "Pents": "pentacles"}
RANK_NAMES = {1: "01", 2: "02", 3: "03", 4: "04", 5: "05", 6: "06", 7: "07", 8: "08", 9: "09", 10: "10",
              11: "page", 12: "knight", 13: "queen", 14: "king"}

ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
         "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"]

# canonical RWS archetype keys for majors
RWS_MAJOR_KEYS = {
    "Fool": "major-00", "Magician": "major-01", "High_Priestess": "major-02", "Empress": "major-03",
    "Emperor": "major-04", "Hierophant": "major-05", "Lovers": "major-06", "Chariot": "major-07",
    "Strength": "major-08", "Hermit": "major-09", "Wheel_of_Fortune": "major-10", "Justice": "major-11",
    "Hanged_Man": "major-12", "Death": "major-13", "Temperance": "major-14", "Devil": "major-15",
    "Tower": "major-16", "Star": "major-17", "Moon": "major-18", "Sun": "major-19",
    "Judgement": "major-20", "World": "major-21",
}

# French majors (Marseille / Viéville) -> canonical RWS archetype key
FR_MAJOR_KEYS = {
    "Le_Mat": "major-00", "Le_Bateleur": "major-01", "La_Papesse": "major-02", "L_Imperatrice": "major-03",
    "L_Empereur": "major-04", "Le_Pape": "major-05", "L_Amoureux": "major-06", "Le_Chariot": "major-07",
    "La_Justice": "major-11", "L_Ermite": "major-09", "La_Roue_de_Fortune": "major-10", "La_Force": "major-08",
    "Le_Pendu": "major-12", "La_Mort": "major-13", "Temperance": "major-14", "Le_Diable": "major-15",
    "La_Maison_Dieu": "major-16", "L_Etoile": "major-17", "La_Lune": "major-18", "Le_Soleil": "major-19",
    "Le_Jugement": "major-20", "Le_Monde": "major-21",
}

# French display names keep accents nicer
FR_DISPLAY = {
    "Le_Mat": "Le Mat", "Le_Bateleur": "Le Bateleur", "La_Papesse": "La Papesse",
    "L_Imperatrice": "L'Impératrice", "L_Empereur": "L'Empereur", "Le_Pape": "Le Pape",
    "L_Amoureux": "L'Amoureux", "Le_Chariot": "Le Chariot", "La_Justice": "La Justice",
    "L_Ermite": "L'Ermite", "La_Roue_de_Fortune": "La Roue de Fortune", "La_Force": "La Force",
    "Le_Pendu": "Le Pendu", "La_Mort": "La Mort", "Temperance": "Tempérance", "Le_Diable": "Le Diable",
    "La_Maison_Dieu": "La Maison Dieu", "L_Etoile": "L'Étoile", "La_Lune": "La Lune", "Le_Soleil": "Le Soleil",
    "Le_Jugement": "Le Jugement", "Le_Monde": "Le Monde",
}


def load_meanings() -> dict:
    # 只解析静态对象，不执行参考仓库中的 JavaScript。
    node_code = r'''
const fs = require('fs');
const JSON5 = require('json5');
const source = fs.readFileSync(process.argv[1], 'utf8');
const start = source.indexOf('[', source.indexOf('const tarotCards'));
const end = source.indexOf('\n];', start);
if (start < 0 || end < 0) throw new Error('无法定位静态 tarotCards 数组');
// 两个已知包装器只负责补齐元数据，读取牌义只需保留对象内容。
const data = source.slice(start, end + 2)
  .replace(/\bminorCard\s*\(/g, '')
  .replace(/\}\),/g, '},')
  .replace(/(^\s*\})\s*\)/gm, '$1')
  .replace(/\bimage:\s*tarotImage\s*\(\s*("[^"]+")\s*\)/g, 'image: $1');
const cards = JSON5.parse(data).map(card => ({
  group: 'minor',
  groupName: '小阿卡纳',
  ...card,
}));
if (cards.length !== 78 || new Set(cards.map(c => c.id)).size !== 78) {
  throw new Error('牌义数据应为 78 条且 ID 唯一');
}
for (const card of cards) {
  for (const field of ['id', 'name', 'englishName', 'symbolism', 'learningTip']) {
    if (typeof card[field] !== 'string' || !card[field]) throw new Error(`缺少字段：${card.id}.${field}`);
  }
  for (const side of [card.upright, card.reversed]) {
    if (!Array.isArray(side.keywords) || !side.keywords.length || !side.meaning || !side.advice) {
      throw new Error(`正逆位字段不完整：${card.id}`);
    }
    if (side.keywords.some(keyword => typeof keyword !== 'string')) throw new Error(`关键词不是文本：${card.id}`);
  }
}
process.stdout.write(JSON.stringify(cards));
'''
    raw = subprocess.check_output(["node", "-e", node_code, str(MEANINGS_JS)], cwd=PROJECT)
    cards = json.loads(raw)
    out = {}
    for c in cards:
        out[c["id"]] = {
            "id": c["id"], "name": c["name"], "englishName": c["englishName"], "number": c["number"],
            "group": c["group"], "suit": c["suit"], "suitName": c.get("suitName"),
            "tags": c.get("tags", []), "upright": c["upright"], "reversed": c["reversed"],
            "symbolism": c.get("symbolism", ""), "learningTip": c.get("learningTip", ""),
        }
    return out


def convert(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        w, h = im.size
        expected_height = min(h, TARGET_HEIGHT)
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            # 不仅看时间戳，也确认尺寸与当前目标高度一致，修改清晰度后能自动重生成。
            try:
                with Image.open(dst) as existing:
                    if existing.height == expected_height:
                        return
            except Exception:
                pass
        rgb = im.convert("RGB")
        if h > TARGET_HEIGHT:
            nw = round(w * TARGET_HEIGHT / h)
            rgb = rgb.resize((nw, TARGET_HEIGHT), Image.LANCZOS)
        rgb.save(dst, "WEBP", quality=WEBP_QUALITY, method=6)


def parse_minor(filename: str):
    """Return (suit, rank_key, rank_num) for e.g. Cups11.jpg / Pents14.png."""
    stem = Path(filename).stem
    for prefix, suit in SUIT_PREFIX.items():
        if stem.startswith(prefix):
            num = int(stem[len(prefix):])
            return suit, RANK_NAMES[num], num
    return None


def minor_card(deck_out: str, src_file: str, meanings: dict) -> dict | None:
    parsed = parse_minor(src_file)
    if not parsed:
        return None
    suit, rank_key, rank_num = parsed
    card_id = f"{suit}-{rank_key}" if rank_num >= 11 else f"{suit}-{rank_num:02d}"
    m = meanings[card_id]
    return {
        "id": card_id,
        "name": m["name"],
        "nameEn": m["englishName"],
        "numberLabel": m["number"],
        "arcana": "minor",
        "suit": suit,
        "rank": rank_num,
        "meaningKey": card_id,
        "sourceFile": src_file,
        "image": f"/decks/{deck_out}/cards/{card_id}.webp",
    }


def build_deck(deck_out: str, src_dir: Path, deck_kind: str, meanings: dict,
               cover_source: str, back_source: str | None, src_subdir: str = "") -> dict:
    image_root = src_dir / src_subdir if src_subdir else src_dir
    files = sorted(f.name for f in image_root.iterdir() if f.is_file() and not f.name.startswith("."))
    cards = []
    back_path = None

    for fname in files:
        if fname.lower().startswith("cover"):
            continue
        src = image_root / fname
        card = None
        if deck_kind == "rws":
            stem = Path(fname).stem
            parts = stem.split("_", 1)
            if len(parts) == 2 and parts[0].isdigit() and parts[1] in RWS_MAJOR_KEYS:
                num = int(parts[0])
                key = RWS_MAJOR_KEYS[parts[1]]
                m = meanings[key]
                card = {
                    "id": key, "name": m["name"], "nameEn": m["englishName"],
                    "numberLabel": ROMAN[num], "arcana": "major", "suit": "major",
                    "rank": num, "meaningKey": key, "sourceFile": fname,
                    "image": f"/decks/{deck_out}/cards/{key}.webp",
                }
        elif deck_kind in ("marseille", "vieville"):
            stem = Path(fname).stem
            parts = stem.split("_", 1)
            if len(parts) == 2 and parts[0].isdigit() and parts[1] in FR_MAJOR_KEYS:
                num = int(parts[0])
                key = FR_MAJOR_KEYS[parts[1]]
                m = meanings[key]
                order_index = list(FR_MAJOR_KEYS).index(parts[1])
                card = {
                    "id": key, "name": m["name"], "nameEn": FR_DISPLAY[parts[1]],
                    "numberLabel": ROMAN[num], "arcana": "major", "suit": "major",
                    "rank": num, "meaningKey": key, "sourceFile": fname,
                    "image": f"/decks/{deck_out}/cards/{key}.webp",
                    "order": order_index,
                }
        elif deck_kind == "visconti":
            stem = Path(fname).stem
            parts = stem.split("_", 1)
            if len(parts) == 2 and parts[0].isdigit() and parts[1] in RWS_MAJOR_KEYS:
                num = int(parts[0])
                key = RWS_MAJOR_KEYS[parts[1]]
                m = meanings[key]
                card = {
                    "id": key, "name": m["name"], "nameEn": m["englishName"],
                    "numberLabel": ROMAN[num], "arcana": "major", "suit": "major",
                    "rank": num, "meaningKey": key, "sourceFile": fname,
                    "image": f"/decks/{deck_out}/cards/{key}.webp",
                }
        elif deck_kind == "sola-busca":
            stem = Path(fname).stem
            if stem.isdigit():
                n = int(stem)
                if n <= 21:
                    card_id = f"major-{n:02d}"
                    card = {
                        "id": card_id, "name": f"大阿卡纳 {n:02d}", "nameEn": f"Arcana {n:02d}",
                        "numberLabel": ROMAN[n], "arcana": "major", "suit": "major",
                        "rank": n, "meaningKey": None, "sourceFile": fname,
                        "image": f"/decks/{deck_out}/cards/{card_id}.webp",
                    }
                else:
                    # 22-35 Cups, 36-49 Pentacles(Coins), 50-63 Swords, 64-77 Wands
                    block = (n - 22) // 14
                    inside = (n - 22) % 14
                    suit = ["cups", "pentacles", "swords", "wands"][block]
                    rank_num = inside + 1
                    rank_key = RANK_NAMES[rank_num]
                    card_id = f"{suit}-{rank_key}" if rank_num >= 11 else f"{suit}-{rank_num:02d}"
                    m = meanings[card_id]
                    card = {
                        "id": card_id, "name": m["name"], "nameEn": m["englishName"],
                        "numberLabel": m["number"], "arcana": "minor", "suit": suit,
                        "rank": rank_num, "meaningKey": card_id, "sourceFile": fname,
                        "image": f"/decks/{deck_out}/cards/{card_id}.webp",
                    }
        if not card:
            minor = minor_card(deck_out, fname, meanings)
            card = minor
        if card:
            convert(src, PUBLIC_DECKS / deck_out / "cards" / f"{card['id']}.webp")
            cards.append(card)

    # cover
    convert(image_root / cover_source, PUBLIC_DECKS / deck_out / "cover.webp")
    # back
    if back_source:
        convert(image_root / back_source, PUBLIC_DECKS / deck_out / "back.webp")
        back_path = f"/decks/{deck_out}/back.webp"

    return {"cards": cards, "cover": f"/decks/{deck_out}/cover.webp", "back": back_path}




# ---------------------------------------------------------------------------
# Procedural antique card backs (for decks without an authentic back scan)
# ---------------------------------------------------------------------------
import math
import random

BACK_PALETTES = {
    "marseille": {"center": "#16263a", "edge": "#070d16", "gold": "#cfa961", "bright": "#f1d898", "dim": "#6d5630"},
    "sola-busca": {"center": "#221812", "edge": "#0b0705", "gold": "#c49a55", "bright": "#ecd49a", "dim": "#6b512c"},
    "visconti-sforza": {"center": "#2a1210", "edge": "#0e0605", "gold": "#d4ad63", "bright": "#f6dda3", "dim": "#74562c"},
}


def hex_rgba(h: str, a: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def make_procedural_back(dst: Path, palette: dict) -> None:
    from PIL import ImageDraw
    SS = 2
    W, H = 900 * SS, 1575 * SS
    cx, cy = W / 2, H / 2
    rnd = random.Random(1909)

    # --- background: vertical gradient + radial vignette ---
    c_top, c_mid, c_bot = hex_rgba(palette["center"])[:3], hex_rgba(palette["center"])[:3], hex_rgba(palette["edge"])[:3]
    bg = Image.new("RGB", (W, H))
    px = bg.load()
    # cheap vertical gradient (precompute rows)
    top_img = Image.new("RGB", (W, H), c_top)
    bot_img = Image.new("RGB", (W, H), c_bot)
    # radial vignette mask: 0 center -> 255 edge
    rad = Image.radial_gradient("L").resize((W, H), Image.BILINEAR)
    bg = Image.composite(bot_img, top_img, rad)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    gold = hex_rgba(palette["gold"])
    bright = hex_rgba(palette["bright"])
    dim = hex_rgba(palette["dim"])

    def circle(x, y, r, color, width=1, fill=None):
        d.ellipse([x - r, y - r, x + r, y + r], outline=color, width=width, fill=fill)

    def line(p1, p2, color, width=1):
        d.line([p1, p2], fill=color, width=width)

    # --- diamond lattice ---
    step = 120
    lat = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lat)
    for x in range(-H, W + H, step * 2):
        ld.line([(x, 0), (x + H, H)], fill=hex_rgba(palette["gold"], 26), width=2)
        ld.line([(x, 0), (x - H, H)], fill=hex_rgba(palette["gold"], 26), width=2)
    # star dots at diamond centers
    for gy in range(-1, H // step + 2):
        for gx in range(-1, W // (step * 2) + 2):
            px0 = gx * step * 2 + (step if gy % 2 else 0)
            py0 = gy * step
            if 0 <= px0 < W and 0 <= py0 < H:
                r = 5
                ld.polygon([(px0, py0 - r * 2), (px0 + r, py0), (px0, py0 + r * 2), (px0 - r, py0)],
                           fill=hex_rgba(palette["gold"], 70))
    # mask lattice away from center medallion & frame interior
    mask = Image.new("L", (W, H), 255)
    md = ImageDraw.Draw(mask)
    md.ellipse([cx - 520 * SS / 2 * 1.0, cy - 520 * SS / 2, cx + 520 * SS / 2, cy + 520 * SS / 2], fill=180)
    layer = Image.alpha_composite(layer, lat)
    d = ImageDraw.Draw(layer)

    # --- border frames ---
    def frame(margin, width, color, radius=26):
        d.rounded_rectangle([margin, margin, W - margin, H - margin], radius=radius, outline=color, width=width)

    frame(44 * SS // 1, 6 * SS, gold)
    frame(60 * SS // 1, 2 * SS, bright)
    frame(78 * SS // 1, 1 * SS, dim)
    # inner thin frame
    frame(96 * SS // 1, 1 * SS, hex_rgba(palette["gold"], 110))

    # corner emblems
    for sx in (1, -1):
        for sy in (1, -1):
            bx = (44 * SS if sx > 0 else W - 44 * SS)
            by = (44 * SS if sy > 0 else H - 44 * SS)
            px_c = bx + sx * 86 * SS // 2
            py_c = by + sy * 86 * SS // 2
            # diamond
            rr = 38 * SS // 2 + 18
            d.polygon([(px_c, py_c - rr), (px_c + rr, py_c), (px_c, py_c + rr), (px_c - rr, py_c)],
                      outline=bright, width=3 * SS // 1)
            circle(px_c, py_c, rr * 0.45, gold, width=2 * SS)
            circle(px_c, py_c, rr * 0.14, bright, fill=bright)
            # arcs
            arc_r = 66 * SS // 2 + 24
            for start in ((0, 90) if sx > 0 and sy > 0 else (270, 360) if sx > 0 else (90, 180) if sy > 0 else (180, 270),):
                d.arc([px_c - arc_r, py_c - arc_r, px_c + arc_r, py_c + arc_r], start=start[0], end=start[1],
                      fill=hex_rgba(palette["gold"], 190), width=2 * SS)

    # --- central medallion ---
    R = 500 * SS // 2 + 130  # ~ 380px base * 2? -> use scale relative
    R = int(92 * SS * 2.02)  # tuned radius ~ 372 base * SS? let's compute base = 372
    # use explicit base units then scale
    def sc(v):
        return int(v * SS)

    med = sc(300)
    for rr, w, col in [(med + 22, 5, gold), (med + 8, 2, bright), (med - 4, 1, dim),
                       (med - 46, 2, hex_rgba(palette["gold"], 150)), (med - 150, 3, gold)]:
        circle(cx, cy, rr, col, width=sc(w) if w > 1 else max(1, sc(w)))

    # ticks ring
    for i in range(72):
        ang = math.radians(i * 5)
        r1 = med - 46
        r2 = med - 22 if i % 6 else med - 8
        if i % 6 == 0:
            r2 = med - 4
        line((cx + math.cos(ang) * r1, cy + math.sin(ang) * r1),
             (cx + math.cos(ang) * r2, cy + math.sin(ang) * r2),
             hex_rgba(palette["gold"], 190), width=sc(2 if i % 6 == 0 else 1))

    # 16-point starburst
    for i in range(32):
        ang = math.radians(i * 360 / 32 - 90)
        long = (i % 2 == 0)
        r_out = (med - 150) if long else (med - 150) * 0.72
        r_in = med - 330 if long else med - 300
        r_in = 150
        if r_out <= r_in + 6:
            continue
        half = math.radians(4.2 if long else 3.2)
        p1 = (cx + math.cos(ang - half) * 110, cy + math.sin(ang - half) * 110)
        p2 = (cx + math.cos(ang) * r_out, cy + math.sin(ang) * r_out)
        p3 = (cx + math.cos(ang + half) * 110, cy + math.sin(ang + half) * 110)
        d.polygon([p1, p2, p3], outline=hex_rgba(palette["gold"], 170), width=sc(2))
        if long:
            d.polygon([p1, p2, p3], fill=hex_rgba(palette["gold"], 34))

    # inner rings
    for rr, w, col in [(240, 3, gold), (232, 1, bright), (168, 2, hex_rgba(palette["gold"], 200)), (116, 2, gold)]:
        circle(cx, cy, sc(rr), col, width=sc(w) if w > 1 else 1)

    # rosette: 8 petals
    for i in range(8):
        ang = math.radians(i * 45)
        pxp = cx + math.cos(ang) * sc(88)
        pyp = cy + math.sin(ang) * sc(88)
        petal = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        pd = ImageDraw.Draw(petal)
        pd.ellipse([pxp - sc(30), pyp - sc(62), pxp + sc(30), pyp + sc(62)], outline=hex_rgba(palette["gold"], 200), width=sc(2))
        petal = petal.rotate(math.degrees(ang) + 90, center=(pxp, pyp), resample=Image.BICUBIC)
        layer = Image.alpha_composite(layer, petal)
        d = ImageDraw.Draw(layer)

    circle(cx, cy, sc(42), bright, width=sc(3))
    circle(cx, cy, sc(30), hex_rgba(palette["gold"], 160), width=sc(1))
    circle(cx, cy, sc(12), bright, fill=bright)
    for i in range(8):
        ang = math.radians(i * 45)
        circle(cx + math.cos(ang) * sc(66), cy + math.sin(ang) * sc(66), sc(5), bright, fill=bright)

    # small satellite medallions: top & bottom suns, left & right crescents
    for sy in (-1, 1):
        oy = cy + sy * sc(490)
        circle(cx, oy, sc(64), gold, width=sc(3))
        circle(cx, oy, sc(52), hex_rgba(palette["gold"], 170), width=sc(1))
        for i in range(12):
            ang = math.radians(i * 30)
            r1, r2 = sc(64), sc(88 if i % 2 == 0 else 76)
            line((cx + math.cos(ang) * r1, oy + math.sin(ang) * r1),
                 (cx + math.cos(ang) * r2, oy + math.sin(ang) * r2), bright, width=sc(3 if i % 2 == 0 else 2))
        circle(cx, oy, sc(26), hex_rgba(palette["bright"], 200), width=sc(2))
        d.polygon([(cx, oy - sc(16)), (cx + sc(10), oy), (cx, oy + sc(16)), (cx - sc(10), oy)], fill=bright)

    for sx in (-1, 1):
        ox = cx + sx * sc(272)
        circle(ox, cy, sc(38), gold, width=sc(3))
        d.arc([ox - sc(24), cy - sc(24), ox + sc(24), cy + sc(24)], start=40 if sx > 0 else 220,
              end=320 if sx > 0 else 140, fill=bright, width=sc(3))
        circle(ox + sx * sc(8), cy, sc(5), bright, fill=bright)

    # --- subtle aged speckle / grain ---
    grain = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grain)
    for _ in range(6500):
        gx = rnd.randrange(W)
        gy = rnd.randrange(H)
        a = rnd.randint(6, 22)
        col = (255, 226, 170, a) if rnd.random() < 0.45 else (0, 0, 0, rnd.randint(8, 26))
        s = rnd.choice([1, 1, 1, 2])
        gd.rectangle([gx, gy, gx + s, gy + s], fill=col)
    layer = Image.alpha_composite(layer, grain)

    out = Image.alpha_composite(bg.convert("RGBA"), layer).convert("RGB").resize((900, 1575), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, "WEBP", quality=88, method=6)


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    meanings = load_meanings()
    (DATA_DIR / "meanings.zh.json").write_text(json.dumps(meanings, ensure_ascii=False, indent=1), encoding="utf-8")

    decks = {}
    decks["rider-waite"] = build_deck("rider-waite", SRC_DECKS / "rider-waite" / "full", "rws", meanings,
                                      cover_source="17_Star.jpg", back_source="Cover_Rare.jpg")
    decks["marseille"] = build_deck("marseille", SRC_DECKS / "marseille" / "full", "marseille", meanings,
                                    cover_source="17_L_Etoile.png", back_source=None)
    decks["vieville"] = build_deck("vieville", SRC_DECKS / "vieville" / "full", "vieville", meanings,
                                   cover_source="17_L_Etoile.jpg", back_source="Cover.jpg")
    decks["sola-busca"] = build_deck("sola-busca", SRC_DECKS / "sola-busca" / "720px", "sola-busca", meanings,
                                     cover_source="21.jpg", back_source=None)
    decks["visconti-sforza"] = build_deck("visconti-sforza", SRC_DECKS / "visconti-sforza" / "720px", "visconti", meanings,
                                          cover_source="17_Star.jpg", back_source=None)

    for deck_id, palette in BACK_PALETTES.items():
        if decks[deck_id]["back"] is None:
            back_file = PUBLIC_DECKS / deck_id / "back.webp"
            make_procedural_back(back_file, palette)
            decks[deck_id]["back"] = f"/decks/{deck_id}/back.webp"

    (DATA_DIR / "deckCards.generated.json").write_text(json.dumps(decks, ensure_ascii=False, indent=1), encoding="utf-8")

    for k, v in decks.items():
        print(f"{k:18s} cards={len(v['cards']):3d} cover={v['cover']} back={v['back']}")
    total = sum(f.stat().st_size for f in PUBLIC_DECKS.rglob("*.webp"))
    print(f"total webp size: {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()