"""用原工程的网格渲染正射底图、天空可见性体积和局部反射环境。"""

from pathlib import Path
import os, sys, json, gzip
import numpy as np
from math import cos, sin, sqrt
from PIL import Image

here = Path(__file__).resolve().parent
root = here.parent
out = root / ".build/data"
out.mkdir(exist_ok=True, parents=True)

os.environ.update(SS_AOSIZE="1800", SS_AON="14", SS_CUBE="192")
from lighting import Lighting, ortho, gl, assign, log, file

f = Lighting(1936, 2376, 4096)
c = f.ctx
c.enable_only(gl.DEPTH_TEST)
sun = [0.76, -0.55, 1.016]


def make_map():
    f.light(
        dict(name="荔湾 · 正射", look=(-93, -10, 5.0), span=687, sun=sun, golden=0.15)
    )
    mvp = np.array(
        [
            [1 / 242.0, 0.0, 0.0, 93.0 / 242.0],
            [0.0, 1 / 297.0, 0.0, 10.0 / 297.0],
            [0.0, 0.0, -1 / 220.0, 0.165],
            [0.0, 0.0, 0.0, 1.0],
        ]
    )
    f.world.use()
    f.world.clear(0, 0, 0, 0, depth=1.0)
    assign(f.main, eye=(-93.0, -10.0, 3300.0))
    f.draw(f.main, mvp, 2.0)
    f.graded.use()
    f.color.use(5)
    f.normal.use(6)
    f.depth.use(7)
    c.enable_only(gl.NOTHING)
    assign(
        f.post,
        eye=(-93.0, -10.0, 6000.0),
        invVP=np.linalg.inv(mvp),
        planes=(1.0, 100.0),
        focusPix=58.0,
        air=0.0001,
        EV=0.12,
    )
    f.blit.render(vertices=3)
    data = f.graded.read(components=3, alignment=1)
    im = Image.frombytes("RGB", (f.w, f.h), data).transpose(
        Image.Transpose.FLIP_TOP_BOTTOM
    )

    im = im.resize((1540, 1890), Image.Resampling.LANCZOS)
    im.save(out / "campus.webp", quality=92)

    log("map ready", c.error)


def make_probe():
    # OpenGL cube face order +X -X +Y -Y +Z -Z in Z-up model space
    points = [
        (86, 10, 2.8),
        (56, 0, 1.5),
        (36, 0, 1.8),
        (2, -4, 4),
        (-28, -9, 6),
        (22.1, 33.65, 10),
        (0, 78, 5),
        (54, 50, 9),
        (-130, -120, 7),
        (-83, -55, 7),
        (26, -38.66, 9),
        (-3, 156, 9),
        (69, 121, 16),
        (-28, 94, 7),
        (-138, 2, 8),
        (-29, -177, 10),
        (-115.76, 103.77, 2.56),
        (-123.4, 99.94, 2.05),
        (48.14, -6.46, 2.49),
        (1.0, 33.0, 2.3),
        (-52.0, 45.0, 2.12),
    ]
    cs = f.csize
    atlas = np.zeros((len(points) * cs, cs * 6, 4), "uint8")
    for i, p in enumerate(points):
        f.capture(p)
        for j in range(6):
            a = (
                np.frombuffer(f.cube.read(j, alignment=1), dtype="f2")
                .reshape(cs, cs, 4)
                .astype("f")
            )
            rgb = np.nan_to_num(np.clip(a[:, :, :3], 0, 4))
            pixels = np.dstack((np.sqrt(rgb / (1.0 + rgb)), np.clip(a[:, :, 3:], 0, 1)))
            atlas[i * cs : (i + 1) * cs, j * cs : (j + 1) * cs] = np.uint8(
                np.round(pixels * 255)
            )
        if i % 4 == 0:
            log("probe", i, c.error)
    Image.fromarray(atlas).save(out / "probes.webp", quality=86)
    (out / "probes.json").write_text(json.dumps(points), "utf-8")
    log("reflections", c.error)


def make_volume():
    # Precompute skylight in a dense 3D lattice. Occluders come from the actual scene.
    # Z samples are closer to each other on the first six metres of the facades.
    W, H = 484, 594
    zvals = np.arange(39, dtype="f") * 0.875 + 0.29
    prog = c.program(
        vertex_shader=file("screen.vert"),
        fragment_shader="""#version 330
 uniform float altitude;
 uniform sampler2D depthImage;
 uniform mat4 sunProj;
 in vec2 uv;
 out float occ;
 void main(){
  vec3 p=vec3(uv.x*484.-335.,uv.y*594.-307.,altitude);
  vec3 s=(sunProj*vec4(p,1.)).xyz*.5+.5;
  float delta=(s.z-textureLod(depthImage,s.xy,0.).x)*1400.;
  occ=smoothstep(.09,.38,delta)*(1.-smoothstep(8.,62.,delta)*.92);
 }
 """,
    )
    va = c.vertex_array(prog, [])
    field = c.texture((W, H), 1, dtype="f2")
    fb = c.framebuffer([field])
    n = 44
    arr = np.zeros((len(zvals), H, W), "f")
    for k in range(n):
        a = 2.399963 * k + 0.623
        h = ((k + 0.43) / n) ** 0.82
        d = sqrt(1 - h * h)
        v = [d * cos(a), d * sin(a), h]
        mat = ortho((-93, -10, 14), v, 729)
        c.enable_only(gl.DEPTH_TEST)
        f.ao_fbo.use()
        f.ao_fbo.clear(depth=1.0)
        f.draw(f.caster, mat, 0.0, True)
        c.enable_only(gl.NOTHING)
        fb.use()
        f.ao_depth.use(11)
        assign(prog, sunProj=mat, depthImage=11)
        for j, z in enumerate(zvals):
            assign(prog, altitude=float(z))
            va.render(vertices=3)
            buf = fb.read(components=1, alignment=1, dtype="f2")
            arr[j] += np.frombuffer(buf, dtype="f2").reshape(H, W)
        if k % 8 == 0:
            log("sky vis", k, c.error)
    # Suppress high frequency noise at the boundary of shadows.
    from scipy.ndimage import gaussian_filter

    m = gaussian_filter(arr / n, (0.33, 0.41, 0.41), mode="nearest")
    atlas = np.clip(255.0 - np.rint(m * 63.5) * 4.0, 0.0, 255.0).astype("B")
    with (
        (out / "ao.gz").open("wb") as stream,
        gzip.GzipFile(
            filename="", fileobj=stream, mode="wb", compresslevel=5, mtime=0
        ) as fd,
    ):
        fd.write(atlas.tobytes())
    log("volume ready", atlas.shape, (out / "ao.gz").stat().st_size, c.error)


if __name__ == "__main__":
    make_map()
    if "--map" not in sys.argv:
        make_probe()
        make_volume()
    if c.error != "GL_NO_ERROR":
        raise RuntimeError("Invalid rendering state")
    log("done")
