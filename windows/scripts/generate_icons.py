#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""
Loom Browser — Cross-Platform Aperture Loom PNG & Windows ICO Generator
by Edap Digital

Generates all Gecko branding PNGs and multi-resolution Windows .ico files from
about-logo.svg. Uses ImageMagick (`magick`) or Qt6 (`PySide6`/`PyQt6`) when
available, and automatically falls back to a built-in zero-dependency pure-Python
antialiased SDF renderer so Windows builds ALWAYS get crisp Loom icons without
requiring any third-party software.
"""

from __future__ import annotations

import argparse
import math
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

ICON_SIZES = (16, 22, 24, 32, 48, 64, 128, 256)
ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)


# ---------------------------------------------------------------------------
# Pure-Python PNG Encoder & Antialiased Aperture Loom SDF Renderer (Fallback)
# ---------------------------------------------------------------------------
def _png_chunk(tag: bytes, data: bytes) -> bytes:
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def _encode_png_rgba(width: int, height: int, rgba: bytearray) -> bytes:
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0 (None)
        row_start = y * stride
        raw.extend(rgba[row_start : row_start + stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + _png_chunk(b"IEND", b"")
    )


def _encode_png_rgb(width: int, height: int, rgb: bytearray) -> bytes:
    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)
        row_start = y * stride
        raw.extend(rgb[row_start : row_start + stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + _png_chunk(b"IEND", b"")
    )


def _sd_rounded_box(px: float, py: float, cx: float, cy: float, hx: float, hy: float, r: float) -> float:
    qx = abs(px - cx) - (hx - r)
    qy = abs(py - cy) - (hy - r)
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def _sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = max(0.0, min(1.0, (pax * bax + pay * bay) / denom)) if denom > 0.0 else 0.0
    return math.hypot(pax - bax * h, pay - bay * h)


def _sd_main_l(px: float, py: float) -> float:
    # Vertical leg (170,162)->(170,308), arc center (206,308) r=36 in lower-left quadrant,
    # horizontal leg (206,344)->(344,344)
    d1 = _sd_segment(px, py, 170.0, 162.0, 170.0, 308.0)
    d2 = _sd_segment(px, py, 206.0, 344.0, 344.0, 344.0)
    if px <= 206.0 and py >= 308.0:
        d3 = abs(math.hypot(px - 206.0, py - 308.0) - 36.0)
    else:
        d3 = min(math.hypot(px - 170.0, py - 308.0), math.hypot(px - 206.0, py - 344.0))
    return min(d1, d2, d3)


def _sd_inner_l(px: float, py: float) -> float:
    d1 = _sd_segment(px, py, 242.0, 172.0, 242.0, 268.0)
    d2 = _sd_segment(px, py, 242.0, 268.0, 334.0, 268.0)
    return min(d1, d2)


def _blend_over(
    dr: float, dg: float, db: float, da: float,
    sr: float, sg: float, sb: float, sa: float,
) -> tuple[float, float, float, float]:
    if sa <= 0.0:
        return dr, dg, db, da
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return 0.0, 0.0, 0.0, 0.0
    out_r = (sr * sa + dr * da * (1.0 - sa)) / out_a
    out_g = (sg * sa + dg * da * (1.0 - sa)) / out_a
    out_b = (sb * sa + db * da * (1.0 - sa)) / out_a
    return out_r, out_g, out_b, out_a


def _cov(sd: float, aa: float) -> float:
    if sd <= -aa:
        return 1.0
    if sd >= aa:
        return 0.0
    return 0.5 - sd / (2.0 * aa)


def _render_aperture_rgba(size: int, *, private: bool = False) -> bytearray:
    """Render the exact Aperture Loom SVG geometry at `size x size` RGBA."""
    buf = bytearray(size * size * 4)
    scale = 512.0 / float(size)
    aa = max(0.75 * scale, 0.6)

    top_bg = (0x15, 0x14, 0x1E) if private else (0x16, 0x17, 0x1C)
    bot_bg = (0x0B, 0x0C, 0x0F)
    dot_col = (0xAD, 0xB5, 0xE2) if private else (0xD3, 0xBF, 0xA7)

    idx = 0
    for py_i in range(size):
        y = (py_i + 0.5) * scale
        t = max(0.0, min(1.0, (y - 20.0) / 472.0))
        bg_r = top_bg[0] + (bot_bg[0] - top_bg[0]) * t
        bg_g = top_bg[1] + (bot_bg[1] - top_bg[1]) * t
        bg_b = top_bg[2] + (bot_bg[2] - top_bg[2]) * t
        rim_a_base = 0.16 + (0.04 - 0.16) * t

        for px_i in range(size):
            x = (px_i + 0.5) * scale
            r = g = b = a = 0.0

            # 1. Background rounded rect (20..492, rx=112)
            d_bg = _sd_rounded_box(x, y, 256.0, 256.0, 236.0, 236.0, 112.0)
            c_bg = _cov(d_bg, aa)
            if c_bg > 0.0:
                r, g, b, a = _blend_over(r, g, b, a, bg_r, bg_g, bg_b, c_bg)

                # 2. Rim stroke (22..490, rx=110, width=4 -> half=2)
                d_rim = abs(_sd_rounded_box(x, y, 256.0, 256.0, 234.0, 234.0, 110.0)) - 2.0
                c_rim = _cov(d_rim, aa)
                if c_rim > 0.0:
                    r, g, b, a = _blend_over(r, g, b, a, 255.0, 255.0, 255.0, c_rim * rim_a_base)

                # 3. Inner aperture frame (112..400, rx=70, width=20 -> half=10)
                d_frame = abs(_sd_rounded_box(x, y, 256.0, 256.0, 144.0, 144.0, 70.0)) - 10.0
                c_frame = _cov(d_frame, aa)
                if c_frame > 0.0:
                    r, g, b, a = _blend_over(r, g, b, a, 0xF3, 0xF5, 0xF9, c_frame * 0.18)

                # 4. Main L-path (width=44 -> half=22)
                d_ml = _sd_main_l(x, y) - 22.0
                c_ml = _cov(d_ml, aa)
                if c_ml > 0.0:
                    r, g, b, a = _blend_over(r, g, b, a, 0xF4, 0xF6, 0xFA, c_ml)

                # 5. Secondary inner L-path (width=22 -> half=11)
                d_il = _sd_inner_l(x, y) - 11.0
                c_il = _cov(d_il, aa)
                if c_il > 0.0:
                    r, g, b, a = _blend_over(r, g, b, a, 0x9A, 0xA3, 0xB2, c_il * 0.58)

                # 6. Aperture dot (cx=330, cy=184, r=24)
                d_dot = math.hypot(x - 330.0, y - 184.0) - 24.0
                c_dot = _cov(d_dot, aa)
                if c_dot > 0.0:
                    r, g, b, a = _blend_over(r, g, b, a, dot_col[0], dot_col[1], dot_col[2], c_dot)

            buf[idx] = int(max(0, min(255, round(r))))
            buf[idx + 1] = int(max(0, min(255, round(g))))
            buf[idx + 2] = int(max(0, min(255, round(b))))
            buf[idx + 3] = int(max(0, min(255, round(a * 255.0))))
            idx += 4
    return buf


def _write_about_png_pure(out_path: Path) -> None:
    """Create 300x236 PNG24 about.png with 168x168 logo centered on #0b0c0f."""
    w, h = 300, 236
    logo_sz = 168
    logo = _render_aperture_rgba(logo_sz, private=False)
    bg = (0x0B, 0x0C, 0x0F)
    rgb = bytearray(w * h * 3)
    for i in range(0, len(rgb), 3):
        rgb[i] = bg[0]
        rgb[i + 1] = bg[1]
        rgb[i + 2] = bg[2]

    ox = (w - logo_sz) // 2
    oy = (h - logo_sz) // 2
    for ly in range(logo_sz):
        for lx in range(logo_sz):
            li = (ly * logo_sz + lx) * 4
            la = logo[li + 3] / 255.0
            if la <= 0.0:
                continue
            di = ((oy + ly) * w + (ox + lx)) * 3
            rgb[di] = int(round(logo[li] * la + bg[0] * (1.0 - la)))
            rgb[di + 1] = int(round(logo[li + 1] * la + bg[1] * (1.0 - la)))
            rgb[di + 2] = int(round(logo[li + 2] * la + bg[2] * (1.0 - la)))
    out_path.write_bytes(_encode_png_rgb(w, h, rgb))


def _render_with_pure_python(brand_dir: Path) -> None:
    content_dir = brand_dir / "content"
    content_dir.mkdir(parents=True, exist_ok=True)

    for size in ICON_SIZES:
        rgba = _render_aperture_rgba(size, private=False)
        (brand_dir / f"default{size}.png").write_bytes(_encode_png_rgba(size, size, rgba))

    for size in (70, 150):
        rgba = _render_aperture_rgba(size, private=False)
        (brand_dir / f"VisualElements_{size}.png").write_bytes(_encode_png_rgba(size, size, rgba))

    for fname, size, priv in (
        ("about-logo.png", 192, False),
        ("about-logo@2x.png", 384, False),
        ("about-logo-private.png", 192, True),
        ("about-logo-private@2x.png", 384, True),
    ):
        rgba = _render_aperture_rgba(size, private=priv)
        (content_dir / fname).write_bytes(_encode_png_rgba(size, size, rgba))

    _write_about_png_pure(content_dir / "about.png")


# ---------------------------------------------------------------------------
# Optional High-Speed Backends: ImageMagick (`magick`) and Qt6 (`QtSvg`)
# ---------------------------------------------------------------------------
def _render_with_magick(svg_path: Path, brand_dir: Path) -> bool:
    magick = shutil.which("magick")
    if not magick or not svg_path.is_file():
        return False

    content_dir = brand_dir / "content"
    content_dir.mkdir(parents=True, exist_ok=True)
    svg_text = svg_path.read_text(encoding="utf-8")
    priv_svg_text = svg_text.replace("#d3bfa7", "#adb5e2").replace("#16171c", "#15141e")

    with tempfile.NamedTemporaryFile("w", suffix=".svg", encoding="utf-8", delete=False) as tf:
        tf.write(priv_svg_text)
        priv_svg = Path(tf.name)

    try:
        cmds = [
            [magick, "-background", "none", "-density", "384", str(svg_path), "-resize", "192x192", f"PNG32:{content_dir / 'about-logo.png'}"],
            [magick, "-background", "none", "-density", "512", str(svg_path), "-resize", "384x384", f"PNG32:{content_dir / 'about-logo@2x.png'}"],
            [magick, "-background", "#0b0c0f", "-density", "384", str(svg_path), "-resize", "168x168", "-gravity", "center", "-extent", "300x236", f"PNG24:{content_dir / 'about.png'}"],
            [magick, "-background", "none", "-density", "384", str(priv_svg), "-resize", "192x192", f"PNG32:{content_dir / 'about-logo-private.png'}"],
            [magick, "-background", "none", "-density", "512", str(priv_svg), "-resize", "384x384", f"PNG32:{content_dir / 'about-logo-private@2x.png'}"],
            [magick, "-background", "none", "-density", "384", str(svg_path), "-resize", "70x70", f"PNG32:{brand_dir / 'VisualElements_70.png'}"],
            [magick, "-background", "none", "-density", "384", str(svg_path), "-resize", "150x150", f"PNG32:{brand_dir / 'VisualElements_150.png'}"],
        ]
        for s in ICON_SIZES:
            cmds.append([
                magick, "-background", "none", "-density", "384", str(svg_path),
                "-resize", f"{s}x{s}", f"PNG32:{brand_dir / f'default{s}.png'}",
            ])
        for cmd in cmds:
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return True
    except Exception:
        return False
    finally:
        priv_svg.unlink(missing_ok=True)


def _render_with_qt(svg_path: Path, brand_dir: Path) -> bool:
    if not svg_path.is_file():
        return False
    try:
        from PySide6 import QtCore, QtGui, QtSvg  # type: ignore
    except ImportError:
        try:
            from PyQt6 import QtCore, QtGui, QtSvg  # type: ignore
        except ImportError:
            return False

    try:
        app = QtGui.QGuiApplication.instance() or QtGui.QGuiApplication(["generate_icons", "-platform", "offscreen"])
        _ = app
        svg_bytes = svg_path.read_bytes()
        priv_bytes = (
            svg_path.read_text(encoding="utf-8")
            .replace("#d3bfa7", "#adb5e2")
            .replace("#16171c", "#15141e")
            .encode("utf-8")
        )
        renderer = QtSvg.QSvgRenderer(QtCore.QByteArray(svg_bytes))
        priv_renderer = QtSvg.QSvgRenderer(QtCore.QByteArray(priv_bytes))
        if not renderer.isValid():
            return False

        def save_square(rend, size: int, dst: Path) -> None:
            img = QtGui.QImage(size, size, QtGui.QImage.Format.Format_ARGB32_Premultiplied)
            img.fill(QtCore.Qt.GlobalColor.transparent)
            p = QtGui.QPainter(img)
            p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
            p.setRenderHint(QtGui.QPainter.RenderHint.SmoothPixmapTransform, True)
            rend.render(p, QtCore.QRectF(0, 0, size, size))
            p.end()
            img.save(str(dst), "PNG")

        content_dir = brand_dir / "content"
        content_dir.mkdir(parents=True, exist_ok=True)
        for s in ICON_SIZES:
            save_square(renderer, s, brand_dir / f"default{s}.png")
        for s in (70, 150):
            save_square(renderer, s, brand_dir / f"VisualElements_{s}.png")
        save_square(renderer, 192, content_dir / "about-logo.png")
        save_square(renderer, 384, content_dir / "about-logo@2x.png")
        save_square(priv_renderer, 192, content_dir / "about-logo-private.png")
        save_square(priv_renderer, 384, content_dir / "about-logo-private@2x.png")

        about_img = QtGui.QImage(300, 236, QtGui.QImage.Format.Format_RGB888)
        about_img.fill(QtGui.QColor("#0b0c0f"))
        p = QtGui.QPainter(about_img)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        renderer.render(p, QtCore.QRectF((300 - 168) / 2, (236 - 168) / 2, 168, 168))
        p.end()
        about_img.save(str(content_dir / "about.png"), "PNG")
        return True
    except Exception:
        return False


def build_ico(brand_dir: Path, out_names: tuple[str, ...] = ("firefox.ico", "firefox64.ico", "loom.ico")) -> None:
    images: list[tuple[int, bytes]] = []
    for s in ICO_SIZES:
        png_path = brand_dir / f"default{s}.png"
        if png_path.is_file():
            images.append((s, png_path.read_bytes()))
    if not images:
        raise RuntimeError(f"No default*.png files found in {brand_dir} to pack .ico")

    header = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = bytearray()
    body = bytearray()
    for s, data in images:
        dim = 0 if s >= 256 else s
        entries += struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset)
        body += data
        offset += len(data)
    ico_bytes = header + bytes(entries) + bytes(body)
    for name in out_names:
        (brand_dir / name).write_bytes(ico_bytes)


def generate_branding_icons(brand_dir: Path, svg_path: Path | None = None, *, prefer_pure: bool = False) -> str:
    brand_dir.mkdir(parents=True, exist_ok=True)
    svg = svg_path or (brand_dir / "content" / "about-logo.svg")

    backend = "pure-python"
    if not prefer_pure and _render_with_magick(svg, brand_dir):
        backend = "magick"
    elif not prefer_pure and _render_with_qt(svg, brand_dir):
        backend = "qt-svg"
    else:
        _render_with_pure_python(brand_dir)
        backend = "pure-python"

    build_ico(brand_dir)
    return backend


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Loom Browser PNG & Windows ICO branding icons.")
    parser.add_argument("brand_dir", help="Target branding directory (e.g. firefox/browser/branding/unofficial)")
    parser.add_argument("--svg", default="", help="Optional path to about-logo.svg")
    parser.add_argument("--pure", action="store_true", help="Force built-in zero-dependency Python renderer")
    args = parser.parse_args()

    brand_dir = Path(args.brand_dir)
    svg = Path(args.svg) if args.svg else None
    backend = generate_branding_icons(brand_dir, svg, prefer_pure=args.pure)
    print(f"[Loom Icons] PNG + Windows ICO marka ikonları üretildi ({backend}): {brand_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
