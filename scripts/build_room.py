"""Models the room and calculates its light with Blender's Cycles.

    uv venv -p 3.13 .venv && uv pip install -p .venv bpy==5.2.6 pillow pyoidn==2.5.1.0
    .venv/bin/python scripts/build_room.py [--draft]

Reads src/scene/room.json. Writes the files the site loads into src/assets/room.
Everything here uses the site's axes in metres: x right, y up, z towards the open corner.
"""

import json
import math
import random
import sys
from pathlib import Path

import bpy  # Has to come first: it provides bmesh and mathutils.
import bmesh
import numpy as np
import pyoidn
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/assets/room"
DRAFT = "--draft" in sys.argv
SIZE = 1024 if DRAFT else 2048
SAMPLES = 24 if DRAFT else 96

room = json.loads((ROOT / "src/scene/room.json").read_text())
HALF, WALL_H, WALL_T = room["half"], room["wallHeight"], room["wallThickness"]
RACK, WINDOW, FIRE = room["rack"], room["window"], room["fire"]
RACK_TOP = RACK["base"] + RACK["shelfHeight"] * 3
# The light images store square roots of light up to this strength.
LIGHT_RANGE = 6.0

rng = random.Random(7)
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def srgb(hex_color):
    channels = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


# --- Surface pictures. Filtering noise in frequency space makes them repeat without seams.


def noise(size, across, along, seed):
    white = np.random.default_rng(seed).standard_normal((size, size))
    fy, fx = np.meshgrid(np.fft.fftfreq(size) * size, np.fft.fftfreq(size) * size, indexing="ij")
    band = np.exp(-((fx / across) ** 2) - (fy / along) ** 2)
    out = np.fft.ifft2(np.fft.fft2(white) * band).real
    return (out - out.mean()) / out.std()


def shade(tone, dark, light):
    t = np.clip(tone, 0, 1)[..., None]
    return np.array(dark) * (1 - t) + np.array(light) * t


def wood_tone(size, seed):
    v, u = np.mgrid[0:size, 0:size] / size
    rings = np.sin(2 * np.pi * (7 * u + 0.55 * noise(size, 3, 1.2, seed)))
    return 0.62 + 0.07 * rings + 0.07 * noise(size, 90, 2, seed + 1) + 0.07 * noise(size, 260, 7, seed + 2)


def floor_picture(size=2048):
    """Oak chevron, four columns of 40 cm."""
    v, u = np.mgrid[0:size, 0:size] / size * 1.6
    column = np.floor(u / 0.4).astype(int)
    x = u - column * 0.4
    slant = np.where(column % 2 == 0, v + x, v + 0.4 - x)
    row = np.floor(slant / 0.16).astype(int)
    row_repeat = row % 10
    tones = np.random.default_rng(3).uniform(size=(4, 10))
    shifts = np.random.default_rng(4).integers(0, size, (4, 10))
    across = slant / 0.16 - row
    grain = wood_tone(size, 20)
    gu = ((across * 0.12 * size).astype(int) + shifts[column, row_repeat]) % size
    gv = ((x * 1.41 * 0.7 * size).astype(int) + shifts[column, row_repeat] * 3) % size
    tone = grain[gv, gu] - 0.06 + (tones[column, row_repeat] - 0.5) * 0.2
    color = shade(tone, (112, 76, 48), (208, 165, 118))
    seam = np.minimum(across, 1 - across) * 0.16 / 1.41
    seam = np.minimum(seam, np.minimum(x, 0.4 - x))
    return color * (0.45 + 0.55 * np.clip(seam / 0.0022, 0, 1))[..., None]


def stone_picture(size=512):
    t = 0.72 + 0.09 * noise(size, 6, 6, 40) + 0.08 * noise(size, 60, 60, 41)
    return shade(t, (70, 66, 62), (255, 250, 244))


def fabric_picture(size=512):
    v, u = np.mgrid[0:size, 0:size] / size
    weave = np.sin(u * 2 * np.pi * 96) * np.sin(v * 2 * np.pi * 96)
    t = 0.8 + 0.07 * weave + 0.05 * noise(size, 120, 120, 50) + 0.03 * noise(size, 5, 5, 51)
    return shade(t, (110, 110, 110), (255, 255, 255))


def log_end_picture(size=256):
    v, u = np.mgrid[0:size, 0:size] / size * 2 - 1
    radius = np.hypot(u, v) * (1 + 0.03 * noise(size, 3, 3, 60))
    t = 0.72 + 0.13 * np.sin(radius * 46) + 0.05 * noise(size, 50, 50, 61)
    color = shade(t, (120, 78, 44), (240, 200, 150))
    return np.where((radius > 0.86)[..., None], np.array((84, 58, 40)), color)


def rug_picture(size=1024):
    v, u = np.mgrid[0:size, 0:size] / size * 2 - 1
    radius, angle = np.hypot(u, v), np.arctan2(v, u)
    cream, green, red, gold = (np.array(c, float) for c in ((222, 205, 172), (52, 78, 66), (134, 58, 46), (190, 146, 88)))
    color = np.broadcast_to(green, (size, size, 3)).copy()

    def ring(inner, outer, value):
        color[(radius >= inner) & (radius < outer)] = value

    def petals(count, at, length, width, value):
        step = 2 * np.pi / count
        local = (angle + step / 2) % step - step / 2
        color[((radius - at) / length) ** 2 + (local * at / width) ** 2 < 1] = value

    ring(0.93, 0.96, cream)
    petals(44, 0.85, 0.045, 0.028, gold)
    ring(0.74, 0.77, cream)
    ring(0, 0.74, red)
    petals(22, 0.6, 0.095, 0.05, green)
    petals(22, 0.6, 0.05, 0.022, cream)
    ring(0.42, 0.45, cream)
    ring(0, 0.42, green)
    petals(12, 0.24, 0.12, 0.045, gold)
    ring(0, 0.07, cream)
    wool = 1 + 0.05 * noise(size, 220, 220, 70) + 0.04 * noise(size, 6, 6, 71)
    return color * wool[..., None]


def painting_picture(size=512):
    v, u = np.mgrid[0:size, 0:size] / size
    color = shade(v * 1.5, (96, 148, 172), (244, 206, 150))
    sun = np.hypot(u - 0.66, (v - 0.4) * 0.72) < 0.055
    color[sun] = (255, 240, 200)
    for base, height, waves, tint in [(0.55, 0.075, 1.6, (139, 163, 154)), (0.65, 0.065, 2.3, (95, 130, 114)), (0.77, 0.055, 1.2, (59, 97, 80)), (0.9, 0.035, 2.8, (36, 68, 58))]:
        ridge = base - np.sin(u * waves * 5 + waves) * height - np.sin(u * waves * 13) * height * 0.25
        color[v > ridge] = tint
    return color


PICTURES = {
    "wood": lambda: shade(wood_tone(1024, 10), (120, 92, 68), (255, 238, 214)),
    "floor": floor_picture,
    "stone": stone_picture,
    "fabric": fabric_picture,
    "log_end": log_end_picture,
    "rug": rug_picture,
    "painting": painting_picture,
}
# Metres covered by one copy of each picture.
TILE = {"wood": 1.0, "floor": 1.6, "stone": 0.9, "fabric": 0.5, "log_end": 1.0, "rug": 1.0, "painting": 1.0, "plain": 1.0}


# --- Modelling. Parts collect into one mesh per material, with colour stored at the corners.

parts = {name: bmesh.new() for name in [*PICTURES, "plain"]}
for bm in parts.values():
    bm.loops.layers.uv.new("picture")
    bm.loops.layers.float_color.new("tint")


def place(position=(0, 0, 0), turn=(0, 0, 0)):
    return Matrix.Translation(Vector(position)) @ Euler(turn).to_matrix().to_4x4()


def add(shape, material, color, at, grain=1, fit=None, vary=0.0):
    """Adds a shape to a material. `grain` is the axis that wood grain follows. `fit` stretches one picture over x and z or x and y."""
    target = parts[material]
    uv, tint = target.loops.layers.uv["picture"], target.loops.layers.float_color["tint"]
    base = srgb(color) if isinstance(color, str) else color
    k = 1 + rng.uniform(-vary, vary)
    rgba = (*(min(1, c * k) for c in base), 1)
    shift = (rng.random(), rng.random())
    shape.normal_update()
    vertex = {v: target.verts.new(at @ v.co) for v in shape.verts}
    for face in shape.faces:
        try:
            new = target.faces.new([vertex[v] for v in face.verts])
        except ValueError:
            continue
        new.smooth = True
        n = [abs(c) for c in face.normal]
        facing = n.index(max(n))
        axes = [a for a in (0, 1, 2) if a != facing]
        if grain in axes:
            axes = [a for a in axes if a != grain] + [grain]
        for loop, old in zip(new.loops, face.loops):
            p = old.vert.co
            if fit:
                loop[uv].uv = (p[fit[0]] / fit[2] + 0.5, p[fit[1]] / fit[2] + 0.5)
            else:
                loop[uv].uv = (p[axes[0]] / TILE[material] + shift[0], p[axes[1]] / TILE[material] + shift[1])
            loop[tint] = rgba
    shape.free()


def box(size, bevel=0.0, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.49), segments=segments, profile=0.5, affect="EDGES")
    return bm


def cylinder(top, bottom, height, sides=20):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=bottom, radius2=top, depth=height)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-math.pi / 2, 3, "X"), verts=bm.verts)
    return bm


def lathe(profile, sides=32):
    bm = bmesh.new()
    rings = []
    for radius, y in profile:
        if radius == 0:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append([bm.verts.new((radius * math.cos(2 * math.pi * i / sides), y, radius * math.sin(2 * math.pi * i / sides))) for i in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            corners = [a[i % len(a)], b[i % len(b)], b[j % len(b)], a[j % len(a)]]
            bm.faces.new(list(dict.fromkeys(corners)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cushion(width, height, depth, steps=10):
    """A stuffed pillow, thickest in the middle."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=steps, y_segments=steps, size=0.5)
    front = bm.faces[:]
    back = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + front)
    back_verts = {g for g in back["geom"] if isinstance(g, bmesh.types.BMVert)}
    for v in bm.verts:
        u, w = v.co.x * 2, v.co.y * 2
        puff = math.sqrt(max(0, (1 - abs(u) ** 3.2) * (1 - abs(w) ** 3.2)))
        pinch = 1 - 0.07 * (1 - abs(u)) ** 1 * abs(w) ** 6 - 0.07 * (1 - abs(w)) * abs(u) ** 6
        side = -1 if v in back_verts else 1
        v.co = Vector((u * width / 2 * pinch, w * height / 2 * pinch, side * puff * depth / 2))
    bmesh.ops.reverse_faces(bm, faces=[g for g in back["geom"] if isinstance(g, bmesh.types.BMFace)])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    return bm


OAK, WALNUT, TIMBER, DARK = "#ab8a68", "#785a45", "#c0a17c", "#4a372b"
SLATE, CHALK, IRON, BRASS = "#6f7784", "#f4f2ee", "#2b2826", "#c89a4c"


def build_shell():
    span = HALF * 2 + WALL_T
    middle = -WALL_T / 2
    add(box((HALF * 2, 0.04, HALF * 2)), "floor", "#ffffff", place((0, -0.02, 0)), grain=2)
    add(box((span, 0.3, span)), "plain", SLATE, place((middle, -0.19, middle)))
    # A narrow lip finishes the two open sides of the floor.
    add(box((span + 0.12, 0.3, 0.12), 0.01), "plain", SLATE, place((middle + 0.06, -0.147, HALF + 0.06)))
    add(box((0.12, 0.3, span), 0.01), "plain", SLATE, place((HALF + 0.06, -0.147, middle)))

    add(box((span, WALL_H, WALL_T)), "plain", SLATE, place((middle, WALL_H / 2, -HALF - WALL_T / 2 - 0.02)))
    add(box((span, 0.05, WALL_T + 0.05), 0.006), "plain", CHALK, place((middle, WALL_H + 0.025, -HALF - WALL_T / 2 + 0.01)))
    boards = 24
    width = HALF * 2 / boards
    for i in range(boards):
        add(box((width - 0.006, WALL_H, 0.04), 0.006), "wood", WALNUT, place((-HALF + (i + 0.5) * width, WALL_H / 2, -HALF)), vary=0.14)

    w = WINDOW
    runs = [(-HALF - WALL_T, w["from"], 0, WALL_H), (w["to"], HALF, 0, WALL_H), (w["from"], w["to"], 0, w["bottom"]), (w["from"], w["to"], w["top"], WALL_H)]
    for z0, z1, y0, y1 in runs:
        add(box((WALL_T, y1 - y0, z1 - z0)), "plain", SLATE, place((-HALF - WALL_T / 2 - 0.02, (y0 + y1) / 2, (z0 + z1) / 2)))
    add(box((WALL_T + 0.05, 0.05, HALF * 2), 0.006), "plain", CHALK, place((-HALF - WALL_T / 2 + 0.01, WALL_H + 0.025, 0)))
    rows = 18
    height = WALL_H / rows
    for i in range(rows):
        y = (i + 0.5) * height
        gaps = [(-HALF, w["from"]), (w["to"], HALF)] if w["bottom"] < y < w["top"] else [(-HALF, HALF)]
        for z0, z1 in gaps:
            add(box((0.05, height - 0.004, z1 - z0), 0.012), "wood", TIMBER, place((-HALF, y, (z0 + z1) / 2)), grain=2, vary=0.1)


def build_window():
    w = WINDOW
    middle, tall = (w["from"] + w["to"]) / 2, w["top"] - w["bottom"]
    wide = w["to"] - w["from"]
    x = -HALF - 0.1
    for y in (w["bottom"], w["top"]):
        add(box((0.34, 0.09, wide + 0.18), 0.01), "wood", OAK, place((x + 0.04, y, middle)), grain=2)
    for i in range(4):
        add(box((0.3, tall, 0.09), 0.01), "wood", OAK, place((x + 0.02, (w["bottom"] + w["top"]) / 2, w["from"] + wide * i / 3)))
    add(box((0.42, 0.05, wide + 0.3), 0.012), "wood", OAK, place((-HALF + 0.1, w["bottom"] + 0.05, middle)), grain=2)


def rack_frame(slot):
    if slot["wall"] == "back":
        return place((slot["along"], 0, -HALF + 0.02))
    return place((-HALF + 0.02, 0, slot["along"]), (0, math.pi / 2, 0))


def build_rack(slot):
    local = rack_frame(slot)
    W, D, base, board, side = RACK["width"], RACK["depth"], RACK["base"], RACK["board"], RACK["side"]

    def piece(size, at, color=OAK, bevel=0.005, grain=0, vary=0.07):
        add(box(size, bevel), "wood", color, local @ place(at), grain=grain, vary=vary)

    panels = 5
    for i in range(panels):
        w = (W - 0.02) / panels
        piece((w - 0.003, RACK_TOP, 0.03), ((i - (panels - 1) / 2) * w, RACK_TOP / 2, 0.015), WALNUT, 0.003, 1)
    for s in (-1, 1):
        piece((side, RACK_TOP, D), (s * (W / 2 - side / 2), RACK_TOP / 2, D / 2), grain=1)
    for i in range(3):
        piece((W - side * 2, board, D - 0.012), (0, base + i * RACK["shelfHeight"] - board / 2, D / 2))
    piece((W, 0.26, D + 0.02), (0, RACK_TOP + 0.13, D / 2 + 0.01))
    piece((W + 0.09, 0.05, D + 0.09), (0, RACK_TOP + 0.285, D / 2 + 0.03), bevel=0.018)
    piece((W + 0.04, 0.03, D + 0.05), (0, RACK_TOP + 0.245, D / 2 + 0.02), bevel=0.01)
    piece((W - side * 2, base - board, D - 0.05), (0, (base - board) / 2, D / 2 - 0.01), WALNUT)
    piece((W + 0.03, 0.09, D + 0.03), (0, 0.045, D / 2 + 0.015), bevel=0.012)
    w = (W - side * 2) / 4
    for i in range(4):
        x = (i - 1.5) * w
        top, bottom = base - board - 0.02, 0.11
        middle, tall, z = (top + bottom) / 2, top - bottom, D - 0.022
        frame = 0.055
        for s in (-1, 1):
            piece((frame, tall, 0.026), (x + s * (w / 2 - frame / 2 - 0.004), middle, z), bevel=0.004, grain=1)
            piece((w - frame * 2, frame, 0.026), (x, middle + s * (tall / 2 - frame / 2), z), bevel=0.004)
        piece((w - frame * 2, tall - frame * 2, 0.014), (x, middle, z - 0.008), bevel=0, grain=1)
        knob = lathe([(0, 0.032), (0.012, 0.03), (0.016, 0.022), (0.012, 0.012), (0.007, 0.006), (0.007, 0)], 14)
        add(knob, "plain", BRASS, local @ place((x + (0.5 - i % 2) * 2 * (w / 2 - 0.035), middle + 0.03, z + 0.01), (math.pi / 2, 0, 0)))


def build_fireplace():
    origin = (FIRE["x"], 0, -HALF)
    local = place(origin)
    wide, deep, opening, sill = 2.6, 0.64, 1.44, FIRE["floor"]
    lintel = 1.5
    grout = "#5d554c"
    add(box((wide - 0.06, WALL_H - lintel, deep - 0.05)), "stone", grout, local @ place((0, (WALL_H + lintel) / 2, deep / 2 - 0.025)))
    for s in (-1, 1):
        add(box(((wide - opening) / 2 - 0.03, lintel, deep - 0.05)), "stone", grout, local @ place((s * (wide + opening) / 4, lintel / 2, deep / 2 - 0.025)))
    add(box((opening + 0.1, lintel, 0.06)), "stone", "#3a322c", local @ place((0, lintel / 2, 0.05)))
    tones = ["#a79c8d", "#8f8779", "#b8ab98", "#9b8f80", "#7f7a72", "#ab9a84"]

    def course(y, height, runs, depth_range):
        for x0, x1 in runs:
            x = x0
            while x < x1 - 0.01:
                w = rng.uniform(0.2, 0.52)
                if x1 - x - w < 0.17:
                    w = x1 - x
                d = rng.uniform(*depth_range)
                stone = box((w - 0.016, height - 0.016, d), 0.022, 3)
                for v in stone.verts:
                    v.co += Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * 0.0035
                add(stone, "stone", rng.choice(tones), local @ place((x + w / 2, y + height / 2, d / 2 + deep - 0.6)), vary=0.12)
                x += w

    y = sill
    while y < WALL_H - 0.02:
        h = min(rng.uniform(0.17, 0.27), WALL_H - y)
        if WALL_H - y - h < 0.12:
            h = WALL_H - y
        if y < lintel < y + h + 0.1:
            h = lintel - y
        beside = y < lintel - 0.01
        runs = [(-wide / 2, -opening / 2), (opening / 2, wide / 2)] if beside else [(-wide / 2, wide / 2)]
        course(y, h, runs, (0.6, 0.64))
        y += h
    add(box((wide + 0.16, 0.05, deep + 0.1), 0.006), "plain", CHALK, local @ place((0, WALL_H + 0.031, deep / 2 - 0.05)))

    flags = [(-1.42, -0.66), (-0.66, 0.1), (0.1, 0.78), (0.78, 1.42)]
    for x0, x1 in flags:
        add(box((x1 - x0 - 0.012, sill, 1.32), 0.018, 3), "stone", "#8c8378", local @ place(((x0 + x1) / 2, sill / 2, 0.68)), vary=0.1)
    beam = box((wide + 0.3, 0.2, 0.34), 0.02, 3)
    add(beam, "wood", DARK, local @ place((0, lintel + 0.1, deep + 0.09)), grain=0)

    pit = place((FIRE["x"], sill, FIRE["z"]))
    stones = 15
    for i in range(stones):
        a = 2 * math.pi * i / stones
        cobble = box((0.2, 0.13, 0.14), 0.045, 3)
        add(cobble, "stone", rng.choice(tones), pit @ place((math.cos(a) * 0.56, 0.06, math.sin(a) * 0.3), (0, math.pi / 2 - a, 0)), vary=0.15)
    add(cylinder(0.5, 0.5, 0.04, 24), "plain", "#1c1512", pit @ Matrix.Diagonal((1, 1, 0.52, 1)) @ place((0, 0.03, 0)))
    for x, y, z, spin, tilt in [(-0.1, 0.13, 0.08, 0.2, 0), (0.1, 0.13, -0.08, -0.3, 0), (0, 0.24, 0, 0.55, 0.1)]:
        add(cylinder(0.062, 0.07, 0.8, 14), "wood", "#4a3020", pit @ place((x, y, z), (0, spin, math.pi / 2 + tilt)))

    for x, h in [(-1.05, 0.24), (-0.9, 0.16), (1.0, 0.2)]:
        stand = local @ place((x, lintel + 0.2, deep + 0.12))
        add(lathe([(0, 0), (0.06, 0), (0.062, 0.012), (0.03, 0.022), (0.03, 0.035), (0, 0.035)], 20), "plain", BRASS, stand)
        add(cylinder(0.026, 0.027, h, 16), "plain", "#f1e7d2", stand @ place((0, 0.035 + h / 2, 0)))
    clock = local @ place((0, 2.55, deep + 0.05), (math.pi / 2, 0, 0))
    add(lathe([(0, 0), (0.36, 0), (0.37, 0.03), (0.35, 0.06), (0.325, 0.06), (0.315, 0.035), (0, 0.035)], 48), "plain", BRASS, clock)


def build_logs():
    x0, z = -HALF + 0.06, -HALF + 0.26
    y, row = 0.1, 0
    while y < 2.3:
        x = x0 + 0.06 + (row % 2) * 0.055
        while x < x0 + 0.62:
            r = rng.uniform(0.05, 0.058)
            log = place((x, y + rng.uniform(-0.004, 0.004), z + rng.uniform(-0.02, 0.02)), (math.pi / 2, rng.uniform(0, 6), 0))
            add(cylinder(r, r, 0.42, 12), "wood", "#6b4a32", log, vary=0.25)
            face = bmesh.new()
            bmesh.ops.create_circle(face, cap_ends=True, segments=12, radius=r)
            add(face, "log_end", "#ffffff", place((log.translation.x, log.translation.y, log.translation.z + 0.2115), (0, 0, rng.uniform(0, 6))), fit=(0, 1, r * 2.1), vary=0.16)
            x += 0.113
        y += 0.098
        row += 1


def build_armchair(position, turn, color):
    at = place(position, (0, turn, 0))

    def soft(size, where, tilt=(0, 0, 0), bevel=0.07):
        add(box(size, bevel, 5), "fabric", color, at @ place(where, tilt))

    soft((0.76, 0.2, 0.74), (0, 0.31, 0.02))
    add(cushion(0.62, 0.68, 0.24), "fabric", color, at @ place((0, 0.46, 0.08), (math.pi / 2, 0, 0)))
    soft((0.7, 0.86, 0.17), (0, 0.76, -0.33), (-0.17, 0, 0), 0.08)
    add(cushion(0.56, 0.62, 0.2), "fabric", color, at @ place((0, 0.8, -0.23), (-0.17, 0, 0)))
    for s in (-1, 1):
        soft((0.14, 0.32, 0.72), (s * 0.4, 0.5, 0.02), (0, 0, -s * 0.05), 0.065)
        soft((0.12, 0.52, 0.3), (s * 0.37, 0.88, -0.24), (-0.17, s * 0.25, 0), 0.055)
        for z in (-0.28, 0.3):
            add(cylinder(0.026, 0.014, 0.23, 12), "wood", DARK, at @ place((s * 0.32, 0.112, z), (z * 0.4, 0, s * 0.12)))
    add(cushion(0.4, 0.36, 0.16), "fabric", "#b9783f", at @ place((0.07, 0.68, -0.06), (-0.35, 0.1, 0.12)))


def build_chair(position, turn, color):
    at = place(position, (0, turn, 0))
    shell = bmesh.new()
    steps = 14
    rows = []
    # A curved tub: the seat runs into the back, and the sides come forward as low arms.
    for j in range(9):
        t = j / 8
        row = []
        for i in range(steps + 1):
            a = math.pi * (-0.12 + 1.24 * i / steps)
            lift = 0.17 + 0.23 * max(0, math.sin(a)) ** 2
            row.append(shell.verts.new((math.cos(a) * (0.2 + 0.07 * t), 0.45 + t * lift, 0.02 - math.sin(a) * (0.17 + 0.09 * t))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(steps):
            shell.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.recalc_face_normals(shell, faces=shell.faces)
    bmesh.ops.solidify(shell, geom=shell.faces[:], thickness=0.035)
    add(shell, "fabric", color, at)
    add(box((0.46, 0.09, 0.45), 0.04, 4), "fabric", color, at @ place((0, 0.45, 0.04)))
    for x in (-1, 1):
        for z in (-1, 1):
            add(cylinder(0.014, 0.009, 0.43, 10), "plain", IRON, at @ place((x * 0.2, 0.21, 0.03 + z * 0.18), (z * -0.14, 0, x * 0.14)))


def build_book(at, size, color):
    w, h, d = size
    add(box((w, h, d), 0.003), "plain", color, at)
    add(box((w - 0.004, h - 0.014, d + 0.002)), "plain", "#e9dfc9", at @ place((0.006, 0, 0)))


def build_table():
    x, z = 1.75, 1.7
    long, deep, high = 2.3, 0.98, 0.74
    for i in range(4):
        add(box((long, 0.05, deep / 4 - 0.003), 0.006), "wood", WALNUT, place((x, high - 0.025, z + (i - 1.5) * deep / 4)), grain=0, vary=0.12)
    for sx in (-1, 1):
        for sz in (-1, 1):
            add(box((0.075, high - 0.05, 0.075), 0.006), "wood", DARK, place((x + sx * (long / 2 - 0.12), (high - 0.05) / 2, z + sz * (deep / 2 - 0.1))))
        add(box((0.03, 0.09, deep - 0.25)), "wood", DARK, place((x + sx * (long / 2 - 0.12), high - 0.1, z)), grain=2)
    for sz in (-1, 1):
        add(box((long - 0.3, 0.09, 0.03)), "wood", DARK, place((x, high - 0.1, z + sz * (deep / 2 - 0.1))), grain=0)
    rose = "#b98274"
    for cx, cz, turn in [(-0.5, -0.78, 0.12), (0.52, -0.8, -0.1), (-0.55, 0.82, math.pi - 0.15), (0.48, 0.92, math.pi + 0.3)]:
        build_chair((x + cx, 0, z + cz), turn, rose)

    lamp = place((x + 0.82, high, z - 0.12))
    add(lathe([(0, 0), (0.1, 0), (0.1, 0.012), (0.02, 0.03), (0.012, 0.3), (0, 0.3)], 24), "plain", BRASS, lamp)
    shade_shape = lathe([(0.15, 0.27), (0.09, 0.45), (0.086, 0.45), (0.146, 0.27)], 28)
    add(shade_shape, "plain", "#f2e2c4", lamp)
    for i, (color, turn) in enumerate([("#8c2f2a", 0.2), ("#1f5a7a", 0.05), ("#b07d22", 0.33)]):
        build_book(place((x - 0.75, high + 0.022 + i * 0.045, z - 0.1), (0, turn, 0)) , (0.28, 0.042, 0.2), color)
    opened = place((x - 0.05, high + 0.006, z + 0.14), (0, -0.2, 0))
    add(box((0.44, 0.008, 0.3)), "plain", "#2d6a4a", opened)
    for s in (-1, 1):
        leaf = bmesh.new()
        columns = [[leaf.verts.new((s * 0.21 * t, 0.006 + 0.035 * math.sin(math.pi * min(1, t * 1.02)) ** 0.7 * (1 - t * 0.55), side * 0.14)) for side in (-1, 1)] for t in [k / 8 for k in range(9)]]
        for a, b in zip(columns, columns[1:]):
            leaf.faces.new((a[0], a[1], b[1], b[0]))
        for f in leaf.faces:
            f.normal_update()
            if f.normal.y < 0:
                f.normal_flip()
        add(leaf, "plain", "#f3ead6", opened)
    bowl = place((x + 0.36, high, z + 0.1))
    add(lathe([(0, 0.004), (0.06, 0), (0.13, 0.055), (0.15, 0.085), (0.14, 0.085), (0.12, 0.058), (0, 0.02)], 28), "plain", "#3d4a4f", bowl)
    for px, py, pz in [(0, 0.075, 0.06), (0.06, 0.078, -0.02), (-0.06, 0.078, -0.015), (0, 0.13, 0.0)]:
        lemon = bmesh.new()
        bmesh.ops.create_uvsphere(lemon, u_segments=14, v_segments=10, radius=0.042)
        add(lemon, "plain", "#d9a427", bowl @ place((px, py, pz)) @ Matrix.Diagonal((1.15, 0.95, 1, 1)))


def build_sitting_corner():
    fx = FIRE["x"]
    add(lathe([(0, 0.014), (1.75, 0.014), (1.76, 0)], 72), "rug", "#ffffff", place((fx + 0.15, 0, -1.55)), fit=(0, 2, 3.52))
    build_armchair((fx - 0.95, 0, -1.05), math.pi - 0.75, "#4f6f62")
    build_armchair((fx + 1.3, 0, -1.2), -math.pi + 0.85, "#4f6f62")
    stool = place((fx + 0.62, 0, -2.25), (0, 0.85, 0))
    add(box((0.56, 0.17, 0.42), 0.06, 5), "fabric", "#4f6f62", stool @ place((0, 0.32, 0)))
    for sx in (-1, 1):
        for sz in (-1, 1):
            add(cylinder(0.02, 0.012, 0.24, 10), "wood", DARK, stool @ place((sx * 0.21, 0.12, sz * 0.15)))
    table = place((fx + 0.15, 0.014, -0.72))
    add(lathe([(0, 0.46), (0.29, 0.46), (0.3, 0.45), (0.3, 0.435), (0.28, 0.425), (0.04, 0.42), (0.03, 0.2), (0.05, 0.05), (0.19, 0.02), (0.19, 0), (0, 0)], 36), "wood", WALNUT, table, grain=0)
    build_book(table @ place((-0.07, 0.485, 0.03), (0, 0.5, 0)), (0.2, 0.05, 0.27), "#6c3a62")
    add(lathe([(0, 0), (0.036, 0), (0.042, 0.09), (0.038, 0.09), (0.033, 0.075), (0, 0.075)], 22), "plain", "#e7e1d6", table @ place((0.14, 0.46, -0.06)))


def build_sideboard():
    at = place((room["sideboard"], 0, -HALF + 0.03))
    wide, deep, low, high = 1.7, 0.42, 0.16, 0.78

    def piece(size, where, color=WALNUT, grain=0, bevel=0.006):
        add(box(size, bevel), "wood", color, at @ place(where), grain=grain, vary=0.08)

    piece((wide, high - low, deep), (0, (high + low) / 2, deep / 2))
    piece((wide + 0.06, 0.035, deep + 0.04), (0, high + 0.0175, deep / 2 + 0.01), OAK)
    for i in range(3):
        for row in range(2):
            x, y = (i - 1) * (wide / 3), low + (row + 0.5) * (high - low) / 2
            piece((wide / 3 - 0.02, (high - low) / 2 - 0.02, 0.02), (x, y, deep + 0.008), OAK)
            add(box((0.11, 0.014, 0.02), 0.005), "plain", BRASS, at @ place((x, y, deep + 0.028)))
    for sx in (-1, 1):
        for sz in (0.06, deep - 0.06):
            add(cylinder(0.024, 0.014, low, 12), "wood", DARK, at @ place((sx * (wide / 2 - 0.1), low / 2, sz)))

    top = high + 0.035
    player = at @ place((-0.42, top, deep / 2 + 0.01))
    add(box((0.46, 0.1, 0.34), 0.012), "wood", DARK, player @ place((0, 0.06, 0)), grain=0)
    add(cylinder(0.145, 0.145, 0.012, 40), "plain", "#17161a", player @ place((-0.06, 0.118, 0)))
    add(cylinder(0.05, 0.05, 0.014, 24), "plain", "#b07d22", player @ place((-0.06, 0.119, 0)))
    add(box((0.012, 0.012, 0.2), 0.003), "plain", BRASS, player @ place((0.15, 0.135, 0.02), (0, 0.35, 0)))
    vase = at @ place((0.5, top, deep / 2))
    add(lathe([(0, 0), (0.05, 0), (0.085, 0.09), (0.07, 0.18), (0.035, 0.23), (0.045, 0.26), (0.036, 0.26), (0.03, 0.22), (0, 0.2)], 28), "plain", "#c8b49a", vase)
    for i in range(9):
        a = i * 2.4
        stem = vase @ place((0, 0.24, 0), (math.cos(a) * 0.35, 0, math.sin(a) * 0.35))
        add(cylinder(0.003, 0.004, 0.36, 6), "plain", "#8a6a45", stem @ place((0, 0.18, 0)))
        add(cushion(0.045, 0.09, 0.035, 4), "plain", rng.choice(["#d9c39a", "#c99a68", "#e6d6b8"]), stem @ place((0, 0.38, 0)))

    frame = at @ place((0, 2.1, 0.02))
    pw, ph = 1.3, 0.94
    for s in (-1, 1):
        add(box((pw + 0.14, 0.07, 0.05), 0.008), "wood", OAK, frame @ place((0, s * (ph / 2 + 0.035), 0.01)), grain=0)
        add(box((0.07, ph, 0.05), 0.008), "wood", OAK, frame @ place((s * (pw / 2 + 0.035), 0, 0.01)))
    sheet = bmesh.new()
    sheet.faces.new([sheet.verts.new(c) for c in ((-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0))])
    add(sheet, "painting", "#ffffff", frame @ place((0, 0, 0.008)) @ Matrix.Diagonal((pw, ph, 1, 1)), fit=(0, 1, 1))


def build_tree():
    at = place((-HALF + 0.72, 0, 0.42))
    add(lathe([(0, 0.0), (0.17, 0), (0.23, 0.4), (0.25, 0.42), (0.25, 0.45), (0.215, 0.45), (0.21, 0.4), (0, 0.4)], 32), "plain", "#4b4f5c", at)
    add(cylinder(0.018, 0.026, 0.62, 10), "wood", "#6a5038", at @ place((0, 0.68, 0)))
    for _ in range(330):
        a, up = rng.uniform(0, 2 * math.pi), rng.uniform(-1, 1)
        r = rng.uniform(0.6, 1) ** 0.5
        flat = math.sqrt(1 - up * up)
        p = Vector((math.cos(a) * flat * 0.4 * r, 1.22 + up * 0.4 * r, math.sin(a) * flat * 0.4 * r))
        leaf = bmesh.new()
        s = rng.uniform(0.8, 1.25)
        points = [(0, 0, 0), (0.028 * s, 0.007, 0.05 * s), (0, -0.004, 0.115 * s), (-0.028 * s, 0.007, 0.05 * s)]
        v = [leaf.verts.new(q) for q in points]
        leaf.faces.new((v[0], v[2], v[1]))
        leaf.faces.new((v[0], v[3], v[2]))
        add(leaf, "plain", rng.choice(["#3f6b34", "#4d7a3b", "#35592d", "#5d8a45"]), at @ place(p, (rng.uniform(-0.9, 0.5), math.pi / 2 - a + rng.uniform(-0.8, 0.8), rng.uniform(-0.5, 0.5))), vary=0.15)
    for i in range(9):
        a, up = i * 2.4, rng.uniform(-0.8, 0.6)
        fruit = bmesh.new()
        bmesh.ops.create_uvsphere(fruit, u_segments=12, v_segments=8, radius=0.036)
        flat = math.sqrt(1 - up * up)
        add(fruit, "plain", "#dd8a1f", at @ place((math.cos(a) * flat * 0.41, 1.2 + up * 0.4, math.sin(a) * flat * 0.41)))


# --- Books change with the library, so only their light is calculated here.


def quads(name, corners):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([TO_BLENDER @ c for quad in corners for c in quad], [], [tuple(range(i, i + 4)) for i in range(0, len(corners) * 4, 4)])
    return bpy.data.objects.new(name, mesh)


def shelf_frames():
    for slot in room["racks"]:
        for shelf in range(3):
            yield rack_frame(slot) @ place((0, RACK["base"] + (2 - shelf) * RACK["shelfHeight"], 0))


def build_catchers():
    """One sheet per shelf that catches light where the spines will be. Sheets sit side by side in their picture: racks across, shelves down."""
    wide, z, top = RACK["width"] - RACK["side"] * 2, RACK["depth"] - 0.04, 0.6
    sheets = [[frame @ Vector(p) for p in ((-wide / 2, 0.002, z), (wide / 2, 0.002, z), (wide / 2, top, z), (-wide / 2, top, z))] for frame in shelf_frames()]
    thing = quads("catchers", sheets)
    uv = thing.data.uv_layers.new(name="light").data
    racks = len(room["racks"])
    for i in range(len(sheets)):
        column, row = i // 3, i % 3
        for k, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv[i * 4 + k].uv = ((column + u) / racks, 1 - (row + 1 - v) / 3)
    return thing


def build_stand_ins():
    """Plain books that shade the shelves while the room's own light is calculated."""
    sheets = []
    for frame in shelf_frames():
        x = -RACK["width"] / 2 + RACK["side"] + 0.04
        while x < RACK["width"] / 2 - RACK["side"] - 0.12:
            w, h = rng.uniform(0.05, 0.13), rng.uniform(0.44, 0.62)
            front, back = RACK["depth"] - 0.06, 0.12
            corner = [Vector((x + a * w, b * h, front if c else back)) for a, b, c in ((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))]
            for side in ((4, 5, 6, 7), (7, 6, 2, 3), (0, 4, 7, 3), (5, 1, 2, 6)):
                sheets.append([frame @ corner[k] for k in side])
            x += w + (0.07 if rng.random() < 0.18 else 0.008)
    return quads("stand_ins", sheets)


# --- Faces nobody can see take no space in the light images, but still block light.


def split_hidden():
    verts, faces, owners = [], [], []
    for name, bm in parts.items():
        first = len(verts)
        bm.verts.index_update()
        verts += [v.co.copy() for v in bm.verts]
        for face in bm.faces:
            faces.append([first + v.index for v in face.verts])
            owners.append((name, face))
    tree = BVHTree.FromPolygons(verts, faces)
    directions = []
    for lift in (-24, -10, 3, 14, 28, 45, 65, 82):
        for around in range(-65, 156, 20):
            a, e = math.radians(around), math.radians(lift)
            # Level and upward looks only happen close to a shelf.
            directions.append((Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))), 30 if lift > 5 else 1.2))

    def seen(face):
        middle = face.calc_center_median()
        points = [middle] + [middle.lerp(v.co, 0.93) for v in face.verts] + [middle.lerp(v.co, 0.5) for v in face.verts]
        outside = middle.x < -HALF - 0.2 or middle.z < -HALF - 0.2
        for d, reach in directions:
            if outside and (min(d.x, d.z) < 0 or reach < 30):
                continue
            if face.normal.dot(d) > 0.02:
                for p in points:
                    if tree.ray_cast(p + face.normal * 0.0008, d, reach)[0] is None:
                        return True
        return False

    hidden = bmesh.new()
    copies = {}
    for name, face in owners:
        face.normal_update()
        if not seen(face):
            hidden.faces.new([hidden.verts.new(v.co) for v in face.verts])
            copies.setdefault(name, []).append(face)
    for name, gone in copies.items():
        bmesh.ops.delete(parts[name], geom=gone, context="FACES")
    print("hidden faces", sum(map(len, copies.values())), "of", len(faces), flush=True)
    mesh = bpy.data.meshes.new("hidden")
    hidden.transform(TO_BLENDER)
    hidden.to_mesh(mesh)
    return bpy.data.objects.new("hidden", mesh)


# --- Light


def material_for(name, picture):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    out, bsdf = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeBsdfDiffuse")
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "tint"
    color = tint.outputs["Color"]
    if picture:
        image = nodes.new("ShaderNodeTexImage")
        image.image = picture
        uv = nodes.new("ShaderNodeUVMap")
        uv.uv_map = "picture"
        links.new(uv.outputs["UV"], image.inputs["Vector"])
        mix = nodes.new("ShaderNodeVectorMath")
        mix.operation = "MULTIPLY"
        links.new(image.outputs["Color"], mix.inputs[0])
        links.new(color, mix.inputs[1])
        color = mix.outputs["Vector"]
    links.new(color, bsdf.inputs["Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    target = nodes.new("ShaderNodeTexImage")
    target.name = "bake"
    nodes.active = target
    return material


def add_light(kind, name, position, strength, color, aim=None, **settings):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = strength, color
    for key, value in settings.items():
        setattr(data, key, value)
    thing = bpy.data.objects.new(name, data)
    thing.location = TO_BLENDER @ Vector(position)
    if aim:
        direction = TO_BLENDER.to_3x3() @ Vector(aim)
        thing.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(thing)
    return thing


def fill_gaps(light, known):
    """Spreads light into the empty parts of the picture. Black there would show as dark edges when the picture is scaled down."""
    if known.all() or min(known.shape) < 2:
        return light
    h, w = known.shape[0] // 2, known.shape[1] // 2
    weight = known.reshape(h, 2, w, 2).sum(axis=(1, 3))
    small = (light * known[..., None]).reshape(h, 2, w, 2, 3).sum(axis=(1, 3)) / np.maximum(weight, 1)[..., None]
    small = fill_gaps(small.astype(np.float32), weight > 0)
    return np.where(known[..., None], light, small.repeat(2, axis=0).repeat(2, axis=1)).astype(np.float32)


def bake(objects, size, samples):
    width, height = size if isinstance(size, tuple) else (size, size)
    image = bpy.data.images.new("bake", width, height, float_buffer=True, alpha=True)
    image.generated_color = (0, 0, 0, 0)
    for material in bpy.data.materials:
        if material.node_tree and "bake" in material.node_tree.nodes:
            material.node_tree.nodes["bake"].image = image
    scene = bpy.context.scene
    scene.cycles.samples = samples
    bpy.ops.object.select_all(action="DESELECT")
    for thing in objects:
        thing.select_set(True)
        thing.data.uv_layers.active = thing.data.uv_layers["light"]
    bpy.context.view_layer.objects.active = objects[0]
    scene.render.bake.margin = max(2, width // 512)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)[::-1]
    light = fill_gaps(np.ascontiguousarray(pixels[..., :3]), pixels[..., 3] > 0.5)
    return pyoidn.denoise(light, hdr=True, filter_type="RTLightmap")


def save_light(name, light, quality):
    stored = np.sqrt(np.clip(light / LIGHT_RANGE, 0, 1)) * 255
    dither = np.random.default_rng(1).uniform(-0.5, 0.5, stored.shape)
    Image.fromarray(np.clip(stored + dither, 0, 255).astype(np.uint8)).save(OUT / f"{name}.webp", quality=quality, method=6)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene

    build_shell()
    build_window()
    for slot in room["racks"]:
        build_rack(slot)
    build_fireplace()
    build_logs()
    build_sitting_corner()
    build_table()
    build_sideboard()
    build_tree()

    hidden = split_hidden()
    models = []
    for name, bm in parts.items():
        picture = None
        if name in PICTURES:
            pixels = np.clip(PICTURES[name](), 0, 255).astype(np.uint8)
            Image.fromarray(pixels).save(OUT / f"{name}.webp", quality=88, method=6)
            path = f"/tmp/room_{name}.png"
            Image.fromarray(pixels).save(path)
            picture = bpy.data.images.load(path)
        mesh = bpy.data.meshes.new(name)
        bm.transform(TO_BLENDER)
        bm.to_mesh(mesh)
        bm.free()
        mesh.set_sharp_from_angle(angle=math.radians(38))
        mesh.uv_layers.new(name="light")
        mesh.materials.append(material_for(name, picture))
        models.append(bpy.data.objects.new(name, mesh))
    catchers, stand_ins = build_catchers(), build_stand_ins()
    gray = bpy.data.materials.new("gray")
    gray.use_nodes = True
    gray.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.17, 0.14, 1)
    target = gray.node_tree.nodes.new("ShaderNodeTexImage")
    target.name = "bake"
    gray.node_tree.nodes.active = target
    for thing in (hidden, catchers, stand_ins):
        thing.data.materials.append(gray)
        scene.collection.objects.link(thing)
    for thing in models:
        scene.collection.objects.link(thing)
        thing.data.uv_layers["light"].active = True
        thing.select_set(True)
    print("vertices", sum(len(m.data.vertices) for m in models), flush=True)

    bpy.context.view_layer.objects.active = models[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=4 / 2048, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")
    print("unwrapped", flush=True)

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 5
    scene.cycles.sample_clamp_indirect = 8
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    sky = world.node_tree.nodes["Background"]
    sky.inputs["Color"].default_value = (0.78, 0.86, 1, 1)

    w = WINDOW
    glass = ((w["bottom"] + w["top"]) / 2, (w["from"] + w["to"]) / 2)
    day = [
        add_light("SUN", "sun", (-9, 6, -2), 9, (1, 0.83, 0.62), (0.80, -0.56, 0.24), angle=0.03),
        add_light("AREA", "window", (-HALF - 0.02, *glass), 170, (0.82, 0.9, 1), (1, -0.12, 0), shape="RECTANGLE", size=w["to"] - w["from"], size_y=w["top"] - w["bottom"]),
        add_light("AREA", "above", (1.2, 7.5, 1.2), 520, (1, 0.95, 0.88), (-0.12, -1, -0.12), shape="DISK", size=7),
        add_light("POINT", "lamp", (1.75 + 0.82, 0.74 + 0.34, 1.7 - 0.12), 14, (1, 0.66, 0.34), shadow_soft_size=0.04),
    ]
    fire = [
        add_light("POINT", "flames", (FIRE["x"], FIRE["floor"] + 0.42, FIRE["z"] + 0.05), 100, (1, 1, 1), shadow_soft_size=0.2),
    ]
    # Stops the sun from shining over the wall, as if the roof were still on.
    awning = bpy.data.meshes.new("awning")
    x = -HALF - 0.03
    corners = [(x, WALL_H + 0.06, -9), (x, 12, -9), (x, 12, 9), (x, WALL_H + 0.06, 9)]
    awning.from_pydata([TO_BLENDER @ Vector(c) for c in corners], [], [(0, 1, 2, 3)])
    roof = bpy.data.objects.new("awning", awning)
    scene.collection.objects.link(roof)
    roof.visible_diffuse = False

    def light_up(size, samples):
        catchers.hide_render, stand_ins.hide_render = True, False
        room_light = bake(models, size, samples)
        catchers.hide_render, stand_ins.hide_render = False, True
        return room_light, bake([catchers], (64 * len(room["racks"]), 192), samples * 2)

    sky.inputs["Strength"].default_value = 0.55
    for thing in fire:
        thing.hide_render = True
    daylight, book_daylight = light_up(SIZE, SAMPLES)
    print("daylight done", flush=True)

    sky.inputs["Strength"].default_value = 0
    for thing in day:
        thing.hide_render = True
    for thing in fire:
        thing.hide_render = False
    firelight, book_firelight = light_up(SIZE, SAMPLES)
    print("firelight done", flush=True)

    def gray_light(light):
        return np.repeat(light.mean(axis=2, keepdims=True), 3, axis=2)

    save_light("daylight", daylight, 92)
    save_light("firelight", gray_light(firelight), 90)
    # Daylight on the books in the upper half, firelight in the lower half.
    save_light("book_light", np.concatenate([book_daylight, gray_light(book_firelight)]), 95)
    shelves = book_daylight.reshape(3, 64, -1, 64, 3).mean(axis=(1, 3, 4)).T
    (OUT / "light.json").write_text(json.dumps({"range": LIGHT_RANGE, "shelfBrightness": shelves.round(3).tolist()}) + "\n")

    bpy.ops.object.select_all(action="DESELECT")
    for thing in models:
        thing.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / "room.glb"), use_selection=True, export_normals=False, export_image_format="NONE", export_vertex_color="NAME", export_vertex_color_name="tint", export_yup=True)


main()
