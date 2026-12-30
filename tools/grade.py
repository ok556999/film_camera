from PIL import Image, ImageEnhance, ImageFilter, ImageChops
import numpy as np, random
im = Image.open('assets/scene.jpg').convert('RGB')
a = np.asarray(im).astype(np.float32)/255.0

def curve(x, lift=0, gain=1, contrast=1):
    x = x*gain + lift
    x = (x-0.5)*contrast + 0.5
    return np.clip(x,0,1)

def sat(x, s):
    l = (x[...,0]*0.299 + x[...,1]*0.587 + x[...,2]*0.114)[...,None]
    return np.clip(l + (x-l)*s, 0, 1)

def grain(x, amt, seed):
    rng = np.random.default_rng(seed)
    n = rng.normal(0, amt, x.shape[:2])[...,None]
    # grain more visible in midtones
    l = x.mean(axis=2, keepdims=True)
    w = 1 - np.abs(l-0.5)*1.2
    return np.clip(x + n*np.clip(w,0.3,1), 0, 1)

def save(x, name):
    Image.fromarray((np.clip(x,0,1)*255).astype(np.uint8)).save(f'assets/{name}.jpg', quality=90)

save(a, 'film-none')

# Ektar 100: vivid, high saturation, crisp, very fine grain
x = sat(a, 1.45); x = curve(x, contrast=1.12)
x[...,2] = np.clip(x[...,2]*1.03, 0, 1)
save(grain(x, 0.012, 1), 'film-ektar')

# portra 400: natural, slightly warm, balanced
x = sat(a, 0.98); x = curve(x, lift=0.02, contrast=0.96)
x[...,0] = np.clip(x[...,0]*1.04+0.01,0,1); x[...,2] = np.clip(x[...,2]*0.95,0,1)
save(grain(x, 0.02, 2), 'film-portra')

# ultramax 400: vivid saturated, clear
x = sat(a, 1.3); x = curve(x, contrast=1.08)
x[...,0] = np.clip(x[...,0]*1.03,0,1)
save(grain(x, 0.022, 3), 'film-ultramax')

# gold 200: warm golden, yellow/red bright, greens olive, low contrast
x = sat(a, 1.08); x = curve(x, lift=0.05, contrast=0.86)
x[...,0] = np.clip(x[...,0]*1.08+0.03,0,1); x[...,1] = np.clip(x[...,1]*1.03+0.02,0,1); x[...,2] = np.clip(x[...,2]*0.82,0,1)
# olive greens: push green channel toward yellow where green dominates
g = (a[...,1] > a[...,0]) & (a[...,1] > a[...,2])
x[...,0] = np.where(g, np.clip(x[...,0]+0.05,0,1), x[...,0])
save(grain(x, 0.035, 4), 'film-gold')

# colorplus 200: soft, slightly warm, low saturation, vintage, faded blacks
x = sat(a, 0.72); x = curve(x, lift=0.07, contrast=0.84)
x[...,0] = np.clip(x[...,0]*1.03+0.02,0,1); x[...,1] = np.clip(x[...,1]+0.01,0,1); x[...,2] = np.clip(x[...,2]*0.93+0.02,0,1)
save(grain(x, 0.03, 5), 'film-colorplus')

# Tri-x 400: B&W, strong contrast, visible grain
l = (a[...,0]*0.30 + a[...,1]*0.55 + a[...,2]*0.15)
l = curve(l, contrast=1.3)
x = np.repeat(l[...,None], 3, axis=2)
save(grain(x, 0.07, 6), 'film-trix')

# ektachrome E100: slide, neutral, accurate, slightly higher sat, fine grain, deep blacks
x = sat(a, 1.15); x = curve(x, lift=-0.015, contrast=1.14)
save(grain(x, 0.012, 7), 'film-e100')
print('ok')
