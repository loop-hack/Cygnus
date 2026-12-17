from collections import deque
from pathlib import Path
import sys
from PIL import Image


def channel_diff(rgb, bg):
    return max(abs(rgb[0] - bg[0]), abs(rgb[1] - bg[1]), abs(rgb[2] - bg[2]))


def sample_background(img):
    w, h = img.size
    points = [(10, 10), (w - 10, 10), (10, h - 10)]
    samples = [img.getpixel(pt)[:3] for pt in points]
    return tuple(sum(c[i] for c in samples) // len(samples) for i in range(3))


def crop_subject(img, bg_rgb, thresh=30):
    w, h = img.size
    px = img.load()
    cutoff_x = int(w * 0.85)
    cutoff_y = int(h * 0.85)

    min_x, min_y = w, h
    max_x, max_y = -1, -1

    for y in range(h):
        for x in range(w):
            if x >= cutoff_x and y >= cutoff_y:
                continue
            if channel_diff(px[x, y][:3], bg_rgb) > thresh:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    if max_x < 0:
        raise RuntimeError("Could not detect the logo foreground.")

    for y in range(cutoff_y, h):
        for x in range(cutoff_x, w):
            px[x, y] = (*bg_rgb, 255)

    bw = max_x - min_x + 1
    bh = max_y - min_y + 1
    side = max(bw, bh)
    pad = max(16, int(side * 0.04))
    canvas_side = side + 2 * pad

    square = Image.new("RGBA", (canvas_side, canvas_side), (*bg_rgb, 255))
    crop = img.crop((min_x, min_y, max_x + 1, max_y + 1))
    square.paste(crop, ((canvas_side - bw) // 2, (canvas_side - bh) // 2))
    return square


def remove_outer_bg(img, bg_rgb, tol=24):
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    q = deque()

    def try_push(x, y):
        idx = y * w + x
        if not visited[idx] and channel_diff(px[x, y][:3], bg_rgb) <= tol:
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_push(x, 0)
        try_push(x, h - 1)
    for y in range(h):
        try_push(0, y)
        try_push(w - 1, y)

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        if x > 0:
            try_push(x - 1, y)
        if x + 1 < w:
            try_push(x + 1, y)
        if y > 0:
            try_push(x, y - 1)
        if y + 1 < h:
            try_push(x, y + 1)

    return rgba


def place_centered(subject, canvas_size, bg_rgba, fill_ratio):
    target = int(canvas_size * fill_ratio)
    scaled = subject.resize((target, target), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (canvas_size, canvas_size), bg_rgba)
    offset = (canvas_size - target) // 2
    canvas.paste(scaled, (offset, offset), scaled)
    return canvas


def main():
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python3 make_assets.py <path-to-downloaded-logo>")

    src = Path(sys.argv[1]).expanduser()
    if not src.exists():
        raise SystemExit(f"File not found: {src}")

    assets_dir = Path("assets")
    public_dir = Path("public")
    assets_dir.mkdir(parents=True, exist_ok=True)
    public_dir.mkdir(parents=True, exist_ok=True)

    raw = Image.open(src).convert("RGBA")
    bg_rgb = sample_background(raw)
    bg_hex = f"#{bg_rgb[0]:02x}{bg_rgb[1]:02x}{bg_rgb[2]:02x}"

    square_subject = crop_subject(raw, bg_rgb)
    transparent_subject = remove_outer_bg(square_subject, bg_rgb)

    icon_fg = place_centered(transparent_subject, 1024, (0, 0, 0, 0), 0.64)
    icon_fg.save(assets_dir / "icon-foreground.png")

    icon_bg = Image.new("RGB", (1024, 1024), bg_rgb)
    icon_bg.save(assets_dir / "icon-background.png")

    icon_only = place_centered(
        transparent_subject, 1024, (*bg_rgb, 255), 0.78
    ).convert("RGB")
    icon_only.save(assets_dir / "icon-only.png")

    splash = place_centered(
        transparent_subject, 2732, (*bg_rgb, 255), 0.42
    ).convert("RGB")
    splash.save(assets_dir / "splash.png")
    splash.save(assets_dir / "splash-dark.png")

    icon_only.resize((512, 512), Image.Resampling.LANCZOS).save(
        assets_dir / "playstore-icon-512.png"
    )
    icon_only.resize((64, 64), Image.Resampling.LANCZOS).save(
        public_dir / "favicon.png"
    )

    print(f"Done. Sampled background hex: {bg_hex}")


if __name__ == "__main__":
    main()