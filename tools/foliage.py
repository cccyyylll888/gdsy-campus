"""Shared mip-safe leaf packing for both the light bake and the WebGL viewer."""

import os
import cv2 as cv
import numpy as np


# Alpha-weighted mean luminance of the crown maps. Keep the surface tint
# in the material table while retaining contrast between leaves.
CROWN_LUMA = {"leaf": 139 / 255, "cluster": 137 / 255}


def sky_radiance(folder):
    # OpenCV's in-memory HDR decoder may create a temporary file. Read this
    # cached file directly, with an ASCII relative name even on Windows.
    sky = cv.imread(os.path.relpath(folder / "sky.hdr"), cv.IMREAD_UNCHANGED)
    if sky is None or sky.ndim != 3 or sky.shape[2] != 3:
        raise ValueError("Cannot read the packed sky.hdr")
    return sky[:, :, ::-1]


def surface_channels(folder, name, side, cutout):
    path = folder / (name + ".img")
    image = cv.imdecode(np.fromfile(path, dtype=np.uint8), -1)
    if image is None:
        raise ValueError(f"Cannot read texture {path.name}")

    transparent = image.ndim == 3 and image.shape[2] == 4
    if cutout:
        if not transparent:
            raise ValueError(f"Foliage needs an alpha channel in {path.name}")
        # Weight the luminance by leaf coverage BEFORE downsampling. Both
        # hardware mips and the small preview atlas average these two channels.
        gray = cv.cvtColor(image, cv.COLOR_BGRA2GRAY)
        alpha = image[:, :, 3]
        image = np.dstack((cv.multiply(gray, alpha, scale=1 / 255), alpha))

    if image.shape[:2] != (side, side):
        mode = cv.INTER_AREA if image.shape[0] > side else cv.INTER_LINEAR
        image = cv.resize(image, (side, side), interpolation=mode)
    if cutout:
        return image[:, :, 0], image[:, :, 1]

    gray = cv.cvtColor(image, cv.COLOR_BGR2GRAY) if image.ndim == 3 else image
    return gray, image[:, :, 3] if transparent else None
