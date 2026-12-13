"""Generate demo radiology images and the brand mark for Noor Dental Suite."""
import math, random, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

OUT = os.path.join(os.path.dirname(__file__), "..", "core", "assets")
XRAY = os.path.join(OUT, "xrays")
BRAND = os.path.join(OUT, "brand")
os.makedirs(XRAY, exist_ok=True)
os.makedirs(BRAND, exist_ok=True)

random.seed(7)


def noise(img, amount=14):
    w, h = img.size
    n = Image.effect_noise((w, h), amount).convert("L")
    return ImageChops.add(img, n, scale=2.0, offset=-24)


def vignette(img, strength=0.85):
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([-w * 0.15, -h * 0.25, w * 1.15, h * 1.25], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(min(w, h) // 6))
    black = Image.new("L", (w, h), 0)
    return Image.composite(img, black, mask.point(lambda v: int(255 * strength + v * (1 - strength))))


def tooth(d, cx, cy, w, h, tone, root_len=0.0, root_count=2):
    """Draw one tooth: crown box + optional roots."""
    for i in range(root_count):
        off = (i - (root_count - 1) / 2) * w * 0.42
        tip = (cx + off * 1.35, cy + h * 0.55 + root_len)
        d.polygon([(cx + off - w * 0.22, cy + h * 0.3), (cx + off + w * 0.22, cy + h * 0.3), tip],
                  fill=int(tone * 0.78))
    d.rounded_rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], radius=w * 0.28, fill=tone)
    d.rounded_rectangle([cx - w * 0.34, cy - h * 0.34, cx + w * 0.34, cy + h * 0.1], radius=w * 0.22,
                        fill=min(255, int(tone * 1.18)))


def panorama(path):
    W, H = 1600, 720
    img = Image.new("L", (W, H), 8)
    d = ImageDraw.Draw(img)
    # soft tissue / bone field
    for i in range(60):
        y = H * 0.18 + i * 6
        d.arc([W * 0.03, y - 330, W * 0.97, y + 330], 200, 340, fill=38 + i // 3)
    # condyles
    for cx in (W * 0.08, W * 0.92):
        d.ellipse([cx - 70, H * 0.3, cx + 70, H * 0.44], fill=120)
    # mandible arc
    d.arc([W * 0.02, H * 0.42, W * 0.98, H * 1.15], 200, 340, fill=95, width=26)
    # maxilla arc
    d.arc([W * 0.05, H * 0.02, W * 0.95, H * 0.72], 200, 340, fill=88, width=18)

    n = 16
    for i in range(n):
        t = i / (n - 1)
        x = W * 0.13 + t * W * 0.74
        # curve the arch
        ytop = H * 0.46 - math.sin(t * math.pi) * 34
        ybot = H * 0.60 - math.sin(t * math.pi) * 26
        scale = 0.85 + 0.35 * math.sin(t * math.pi)
        w = 46 * scale
        h = 56 * scale
        tooth(d, x, ytop, w, h, 200 + random.randint(-18, 18), root_len=70 * scale, root_count=2)
        tooth(d, x + 3, ybot, w * 0.95, h * 0.9, 196 + random.randint(-18, 18), root_len=0, root_count=2)
    # sinus shadows
    for cx in (W * 0.27, W * 0.73):
        d.ellipse([cx - 130, H * 0.24, cx + 130, H * 0.4], fill=52)
    # impacted wisdom tooth (clinical detail)
    tooth(d, W * 0.855, H * 0.545, 44, 40, 175, root_len=26, root_count=2)

    img = img.filter(ImageFilter.GaussianBlur(1.6))
    img = noise(img, 26)
    img = vignette(img, 0.9)
    img = ImageChops.multiply(img, Image.linear_gradient("L").resize((W, H)).transpose(Image.ROTATE_270))
    img.convert("RGB").save(path, quality=92)


def periapical(path):
    W, H = 900, 1100
    img = Image.new("L", (W, H), 10)
    d = ImageDraw.Draw(img)
    d.rectangle([0, H * 0.1, W, H * 0.34], fill=64)  # bone
    d.arc([-100, H * 0.32, W + 100, H * 0.9], 190, 350, fill=110, width=18)
    for i, x in enumerate((W * 0.3, W * 0.5, W * 0.7)):
        tooth(d, x, H * 0.4, 190, 220, 208 + i * 4, root_len=250, root_count=2)
    # apical radiolucency on the middle tooth (case detail)
    d.ellipse([W * 0.5 - 46, H * 0.78, W * 0.5 + 46, H * 0.87], fill=26)
    img = img.filter(ImageFilter.GaussianBlur(1.2))
    img = noise(img, 22)
    img = vignette(img, 0.95)
    img.convert("RGB").save(path, quality=92)


def bitewing(path):
    W, H = 1200, 640
    img = Image.new("L", (W, H), 12)
    d = ImageDraw.Draw(img)
    d.rectangle([0, H * 0.06, W, H * 0.2], fill=70)
    for i in range(6):
        x = W * 0.12 + i * W * 0.15
        tooth(d, x, H * 0.42, 150, 170, 205 + random.randint(-10, 10), root_len=90, root_count=2)
        tooth(d, x + 6, H * 0.66, 145, 150, 198 + random.randint(-10, 10), root_len=0, root_count=2)
    # interproximal caries notch
    d.ellipse([W * 0.415, H * 0.33, W * 0.45, H * 0.4], fill=95)
    img = img.filter(ImageFilter.GaussianBlur(1.0))
    img = noise(img, 20)
    img = vignette(img, 0.92)
    img.convert("RGB").save(path, quality=92)


def cbct(path):
    W, H = 900, 900
    img = Image.new("L", (W, H), 6)
    d = ImageDraw.Draw(img)
    d.ellipse([W * 0.06, H * 0.06, W * 0.94, H * 0.94], fill=26)
    d.ellipse([W * 0.16, H * 0.16, W * 0.84, H * 0.84], fill=58)
    d.ellipse([W * 0.24, H * 0.3, W * 0.76, H * 0.8], fill=40)
    # jaw section
    d.arc([W * 0.2, H * 0.36, W * 0.8, H * 0.9], 195, 345, fill=150, width=40)
    for i in range(7):
        x = W * 0.3 + i * W * 0.062
        tooth(d, x, H * 0.52 - math.sin(i / 6 * math.pi) * 18, 46, 56, 215, root_len=60, root_count=1)
    d.ellipse([W * 0.52, H * 0.72, W * 0.6, H * 0.8], fill=120)
    img = img.filter(ImageFilter.GaussianBlur(1.4))
    img = noise(img, 18)
    img = vignette(img, 0.98)
    img.convert("RGB").save(path, quality=92)


def brand_mark():
    S = 512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([8, 8, S - 8, S - 8], radius=112, fill=(13, 22, 38, 255))
    d.rounded_rectangle([8, 8, S - 8, S - 8], radius=112, outline=(45, 212, 191, 90), width=3)
    # tooth silhouette
    d.ellipse([S * 0.28, S * 0.2, S * 0.72, S * 0.58], fill=(226, 245, 243, 255))
    d.rounded_rectangle([S * 0.28, S * 0.36, S * 0.72, S * 0.62], radius=30, fill=(226, 245, 243, 255))
    d.polygon([(S * 0.32, S * 0.55), (S * 0.40, S * 0.55), (S * 0.355, S * 0.82)], fill=(226, 245, 243, 255))
    d.polygon([(S * 0.60, S * 0.55), (S * 0.68, S * 0.55), (S * 0.645, S * 0.82)], fill=(226, 245, 243, 255))
    d.arc([S * 0.3, S * 0.24, S * 0.7, S * 0.52], 200, 340, fill=(45, 212, 191, 255), width=10)
    img.save(os.path.join(BRAND, "mark.png"))


panorama(os.path.join(XRAY, "panoramic-01.png"))
periapical(os.path.join(XRAY, "periapical-26.png"))
bitewing(os.path.join(XRAY, "bitewing-right.png"))
cbct(os.path.join(XRAY, "cbct-36.png"))
brand_mark()
print("assets written")
