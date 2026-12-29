"""Run with python -I pipeline/rocky.py to bake seamless mineral grain and warped fractures for the cabin figurine."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

rng = np.random.default_rng(1701)
size = 512
y, x = np.mgrid[:size, :size] / size

def noise(n):
    return map_coordinates(rng.normal(size=(n, n)), [y*n, x*n], mode='grid-wrap')

def warp():
    return .019*noise(8) + .005*noise(36) + .0016*noise(128)

points = np.stack([x+warp(), y+warp()], axis=-1) % 1
d, i = cKDTree(rng.random((54, 2)), boxsize=1).query(points, k=2)
edge = (d[:,:,1]-d[:,:,0])*size
grain = noise(512)
stone = 199 + 16*noise(7) + 18*noise(23) + 14*noise(62) + 15*noise(160) + 22*grain
stone += rng.normal(0,9,54)[i[:,:,0]]
stone += 22*np.exp(-abs(edge-3)) - (124+35*noise(12))*np.exp(-edge/1.8)
stone -= 75*(grain < -1.75)
Image.fromarray(np.clip(stone, 30, 255).astype('uint8')).save(
    Path(__file__).resolve().parents[1]/'public/assets/rocky.webp', quality=87)
