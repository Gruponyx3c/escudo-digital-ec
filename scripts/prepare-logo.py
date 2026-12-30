#!/usr/bin/env python3
"""
Prepara las variantes transparentes del logotipo oficial de ONYXGROUP
a partir de la imagen original (99041.png / onyxgroup-owl-original.png)
con fondo papel crema (#EFECE6).

Uso:
  python3 scripts/prepare-logo.py [ruta-entrada] [directorio-salida]

Genera:
  - onyxgroup-owl.png  (versión oscura transparente de alta resolución)
  - owl-dark.png       (tinta negra #000000 sobre fondo transparente)
  - owl-light.png      (tinta blanca #FFFFFF sobre fondo transparente)
  - favicon-32.png     (ícono 32x32 sobre fondo negro)
  - icon-192.png       (ícono PWA 192x192)
  - icon-512.png       (ícono PWA 512x512)
  - og-image.png       (tarjeta Open Graph 1200x630 B&N)
"""

from __future__ import annotations

import os
import sys
from PIL import Image, ImageDraw, ImageFont


def remove_paper_background(
    img: Image.Image,
    low_lum: int = 118,
    high_lum: int = 178,
    ink_rgb: tuple[int, int, int] = (0, 0, 0),
    pad_ratio: float = 0.08,
) -> Image.Image:
    """Extrae el búho monocromático mediante mate de luminancia suave."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    pixels = rgba.load()

    # Calcular luminancia y encontrar bounding box del búho (evitando viñeta de esquinas)
    margin_x = int(w * 0.12)
    margin_y = int(h * 0.12)
    min_x, min_y = w, h
    max_x, max_y = 0, 0

    for y in range(margin_y, h - margin_y):
        for x in range(margin_x, w - margin_x):
            r, g, b, a = pixels[x, y]
            if a == 0:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 145:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    if max_x <= min_x or max_y <= min_y:
        raise RuntimeError("No se detectó la silueta oscura del búho en la imagen.")

    # Recorte cuadrado centrado con margen uniforme
    bw = max_x - min_x + 1
    bh = max_y - min_y + 1
    side = int(max(bw, bh) * (1 + pad_ratio * 2))
    cx = (min_x + max_x) // 2
    cy = (min_y + max_y) // 2

    crop_x0 = max(0, cx - side // 2)
    crop_y0 = max(0, cy - side // 2)
    crop_x1 = min(w, crop_x0 + side)
    crop_y1 = min(h, crop_y0 + side)

    cropped = rgba.crop((crop_x0, crop_y0, crop_x1, crop_y1))
    cw, ch = cropped.size
    cpx = cropped.load()

    out = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    opx = out.load()
    ox = (side - cw) // 2
    oy = (side - ch) // 2

    span = float(high_lum - low_lum)
    ir, ig, ib = ink_rgb

    for y in range(ch):
        for x in range(cw):
            r, g, b, a = cpx[x, y]
            if a == 0:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum >= high_lum:
                alpha = 0
            elif lum <= low_lum:
                alpha = 255
            else:
                alpha = int(round(255.0 * (high_lum - lum) / span))
            if alpha > 0:
                opx[ox + x, oy + y] = (ir, ig, ib, alpha)

    return out


def make_square_icon(owl_light: Image.Image, size: int, padding: float = 0.14) -> Image.Image:
    """Genera un ícono cuadrado con fondo negro #000000 y búho blanco centrado."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 255))
    inner = int(size * (1 - padding * 2))
    resized = owl_light.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = (size - inner) // 2
    canvas.alpha_composite(resized, (offset, offset))
    return canvas.convert("RGB")


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def make_og_image(owl_light: Image.Image) -> Image.Image:
    """Genera tarjeta Open Graph 1200x630 en estética editorial suiza B&N."""
    img = Image.new("RGB", (1200, 630), (255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Banda superior negra
    draw.rectangle([0, 0, 1200, 160], fill=(0, 0, 0))
    owl_resized = owl_light.resize((104, 104), Image.Resampling.LANCZOS)
    img.paste(owl_resized, (64, 28), owl_resized)

    f_brand = load_font(44, bold=True)
    f_pill = load_font(22, bold=True)
    f_title = load_font(58, bold=True)
    f_sub = load_font(28, bold=False)
    f_meta = load_font(20, bold=True)

    draw.text((190, 56), "ONYXGROUP", fill=(255, 255, 255), font=f_brand)
    draw.rounded_rectangle([830, 52, 1136, 108], radius=28, outline=(255, 255, 255), width=3)
    draw.text((864, 67), "ESCUDO DIGITAL EC", fill=(255, 255, 255), font=f_pill)

    # Contenido editorial B&N
    draw.text((64, 224), "Verificador local anti-estafas", fill=(17, 17, 17), font=f_title)
    draw.text((64, 296), "y guía ciudadana LOPDP 2026.", fill=(17, 17, 17), font=f_title)

    draw.text(
        (64, 398),
        "Analiza SMS, enlaces y mensajes sospechosos en Ecuador sin enviar",
        fill=(74, 74, 74),
        font=f_sub,
    )
    draw.text(
        (64, 438),
        "ningún dato fuera de tu navegador. Privado por diseño y auditable.",
        fill=(74, 74, 74),
        font=f_sub,
    )

    draw.line([(64, 520), (1136, 520)], fill=(17, 17, 17), width=3)
    draw.text(
        (64, 548),
        "100% LOCAL  ·  DOMINIOS .GOB.EC  ·  ANTI-HOMÓGRAFOS  ·  LOPDP 2026",
        fill=(17, 17, 17),
        font=f_meta,
    )

    return img


def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    src_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, "scripts", "99041.png")
    out_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, "public", "assets")

    if not os.path.exists(src_path):
        print(f"Error: no se encontró el archivo fuente: {src_path}", file=sys.stderr)
        sys.exit(1)

    os.makedirs(out_dir, exist_ok=True)
    src = Image.open(src_path)

    owl_dark = remove_paper_background(src, ink_rgb=(0, 0, 0))
    owl_light = remove_paper_background(src, ink_rgb=(255, 255, 255))

    # Redimensionar a 512x512 nítido para web/canvas
    owl_dark_512 = owl_dark.resize((512, 512), Image.Resampling.LANCZOS)
    owl_light_512 = owl_light.resize((512, 512), Image.Resampling.LANCZOS)

    owl_dark_512.save(os.path.join(out_dir, "onyxgroup-owl.png"), "PNG", optimize=True)
    owl_dark_512.save(os.path.join(out_dir, "owl-dark.png"), "PNG", optimize=True)
    owl_light_512.save(os.path.join(out_dir, "owl-light.png"), "PNG", optimize=True)

    make_square_icon(owl_light_512, 32, padding=0.12).save(os.path.join(out_dir, "favicon-32.png"), "PNG", optimize=True)
    make_square_icon(owl_light_512, 192, padding=0.14).save(os.path.join(out_dir, "icon-192.png"), "PNG", optimize=True)
    make_square_icon(owl_light_512, 512, padding=0.14).save(os.path.join(out_dir, "icon-512.png"), "PNG", optimize=True)
    make_og_image(owl_light_512).save(os.path.join(out_dir, "og-image.png"), "PNG", optimize=True)

    print("Assets generados correctamente en:", out_dir)


if __name__ == "__main__":
    main()
