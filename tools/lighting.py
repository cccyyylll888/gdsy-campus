"""Light capture and overhead map from the evaluated meshes. Linux uses a headless EGL context."""

from pathlib import Path
import time, sys, os, json
from math import sin, cos, pi, atan2, sqrt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
src = ROOT / "tour/gl"
AS = ROOT / "textures"
CACHE = ROOT / ".build/scene"
import cv2 as cv, moderngl as gl

start = time.perf_counter()


def log(*args):
    print("%7.2f" % (time.perf_counter() - start), *args, flush=True)


def unit(x):
    return np.array(x) / np.linalg.norm(x)


def look(cam, tar):
    f = unit(np.array(tar) - cam)
    side = unit(np.cross(f, [0, 0, 1]))
    up = np.cross(side, f)
    m = np.identity(4)
    m[:3, :3] = [side, up, -f]
    m[:3, 3] = -m[:3, :3] @ cam
    return m


def ortho(center, sun, span):
    a = np.diag([2 / span, 2 / span, -2 / 1400, 1])
    return a @ look(np.array(center), np.array(center) - sun)


def lensmatrix(lens, aspect, near, far):
    f = 2 * lens / 36
    return np.array(
        [
            [f, 0, 0, 0],
            [0, f * aspect, 0, 0],
            [0, 0, (far + near) / (near - far), 2 * far * near / (near - far)],
            [0, 0, -1, 0],
        ],
        dtype=float,
    )


def planeSet(m):
    planes = np.concatenate((m[3] + m[:3], m[3] - m[:3]))
    return planes / np.linalg.norm(planes[:, :3], axis=1)[:, None]


def mask(center, rad, planes):
    return (
        (center @ planes[:, :3].T + planes[:, 3]) + (rad @ np.abs(planes[:, :3].T))
        >= 0.0
    ).all(axis=1)


def assign(p, **kwargs):
    for name, v in kwargs.items():
        if name not in p:
            continue
        if isinstance(v, np.ndarray):
            if v.ndim == 2:
                p[name].write(np.ascontiguousarray(v.T, dtype="f").tobytes())
                continue
            v = tuple(float(i) for i in v)
        p[name].value = v


def file(name):
    return (src / name).read_text("utf-8-sig")


class Lighting:
    def __init__(self, w, h, shadowSize):
        self.w = w
        self.h = h
        self.side = shadowSize
        self.ctx = c = gl.create_standalone_context(
            require=330, **({"backend": "egl"} if sys.platform == "linux" else {})
        )
        log("GL", c.info["GL_RENDERER"], "res", w, h, "shadow", shadowSize)
        self.main = c.program(
            vertex_shader=file("scene.vert"), fragment_shader=file("light.frag")
        )
        self.caster = c.program(
            vertex_shader=file("scene.vert"), fragment_shader=file("shadow.frag")
        )
        self.post = c.program(
            vertex_shader=file("screen.vert"), fragment_shader=file("grade.frag")
        )
        self.blit = c.vertex_array(self.post, [])
        self.db = geo = json.loads((CACHE / "scene.json").read_text(encoding="utf8"))
        log("GLSL linked")
        self.vbo = c.buffer(np.fromfile(CACHE / "position.f32", dtype="f"))
        self.ibo = c.buffer(np.fromfile(CACHE / "index.u32", dtype="i"))
        grid = np.array(geo["grid"])
        self.ranges = grid[:, :2].astype(int)
        self.center = (grid[:, 2:5] + grid[:, 5:8]) * 0.5
        self.rad = grid[:, 5:8] - self.center + 0.012
        self.slots = []
        for obj in geo["instance"]:
            vals = np.array(obj["instances"], "f")
            org = vals[:, :3].copy()
            org[:, 2] += vals[:, 5] * 0.521
            size = np.linalg.norm(vals[:, 3:5], axis=1) * 1.431 + 0.129
            rad = np.column_stack((size, size, vals[:, 5] * 0.7 + 0.14))
            self.slots.append((obj, org, rad, vals))
        self.trans = c.buffer(
            reserve=24 * max(5000, max(len(g["instances"]) for g in geo["instance"])),
            dynamic=True,
        )
        self.identity = c.buffer(np.array([0.0, 0.0, 0.0, 1.0, 0.0, 1.0], dtype="f"))
        self.va = {}
        for p in (self.main, self.caster):
            decl = (
                (self.vbo, "3f 3f 2f 1f", "pos", "nrm", "tex", "indexM")
                if "nrm" in p
                else (self.vbo, "3f 12x 2f 1f", "pos", "tex", "indexM")
            )
            for k, buff in enumerate([self.identity, self.trans]):
                self.va[p, k] = c.vertex_array(
                    p, [decl, (buff, "3f 3f /i", "offsetP", "spin")], self.ibo
                )
            assign(p, tableTex=0, maps=1, skyTex=2, shadowA=3, shadowB=4)
        assign(
            self.post,
            skyTex=2,
            baseTex=5,
            normTex=6,
            depthTex=7,
            pixel=(1.0 / w, 1.0 / h),
        )
        log("Buffers ready")
        self.textures()
        # Mirror a real, clipped copy of the scene only when the eye approaches a basin.
        ms = (max(96, w // 2), max(72, h // 2))
        self.refcol = c.texture(ms, 4, dtype="f2")
        self.refcol.filter = (gl.LINEAR, gl.LINEAR)
        self.refcol.repeat_x = self.refcol.repeat_y = False
        self.refplane = c.framebuffer(
            [self.refcol], depth_attachment=c.depth_renderbuffer(ms)
        )
        self.refempty = c.texture((1, 1), 4, bytes(4))
        self.refempty.use(12)
        assign(
            self.main,
            reflectionTex=12,
            mirrorClip=0.0,
            planeHeight=0.0,
            viewportPx=(w, h),
        )
        self.ao_size = int(os.environ.get("SS_AOSIZE", "1280"))
        self.ao_count = int(os.environ.get("SS_AON", "16"))
        self.ao_depth = c.depth_texture((self.ao_size, self.ao_size))
        self.ao_depth.compare_func = ""
        self.ao_fbo = c.framebuffer(depth_attachment=self.ao_depth)
        self.ao_tex = c.texture_array(
            (self.ao_size, self.ao_size, max(1, self.ao_count)), 1, dtype="f4"
        )
        self.ao_tex.filter = (gl.NEAREST, gl.NEAREST)
        self.ao_tex.repeat_x = self.ao_tex.repeat_y = False
        self.csize = int(os.environ.get("SS_CUBE", "512"))
        self.cube = c.texture_cube((self.csize, self.csize), 4, dtype="f2")
        self.cube.use(9)
        self.cp_fbo = c.framebuffer(
            [c.texture((self.csize, self.csize), 4, dtype="f2")],
            depth_attachment=c.depth_renderbuffer((self.csize, self.csize)),
        )
        assign(self.main, probeEnv=9, reflecting=0)
        self.shadows = []
        for i in range(2):
            sh = c.depth_texture((self.side, self.side))
            sh.repeat_x = sh.repeat_y = False
            sh.compare_func = "<="
            sh.filter = (gl.LINEAR, gl.LINEAR)
            self.shadows.append((sh, c.framebuffer(depth_attachment=sh)))
        self.color = c.texture((w, h), 4, dtype="f2")
        self.normal = c.texture((w, h), 4)
        self.depth = c.depth_texture((w, h))
        self.depth.compare_func = ""
        for t in [self.color, self.normal, self.depth]:
            t.filter = (gl.NEAREST, gl.NEAREST)
            t.repeat_x = t.repeat_y = False
        self.world = c.framebuffer(
            [self.color, self.normal], depth_attachment=self.depth
        )
        self.gradeTex = c.texture((w, h), 4)
        self.gradeTex.repeat_x = self.gradeTex.repeat_y = False
        self.graded = c.framebuffer([self.gradeTex])
        self.farsun = None
        log("FBO", c.error)

    def textures(self):
        c = self.ctx
        mats = self.db["mats"]
        names = sorted({m["tex"] for m in mats if m["tex"]})
        # Render style IDs are stable even when a material is added to the Blender model.
        styles = json.loads((src / "palette.json").read_text("utf8"))
        table = np.zeros((3, len(mats), 4), "f")
        for i, m in enumerate(mats):
            rgb = np.array(m["rgb"])
            rgb = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
            table[0, i] = [*rgb, m["kind"]]
            table[2, i, 0] = styles.get(m["name"], 300 + i)
            tex = m["tex"]
            den = {
                "leafy_grass": 0.50,
                "sparse_grass": 0.24,
                "aerial_grass_rock": 0.38,
                "asphalt_02": 0.35,
                "concrete_wall_008": 0.51,
            }.get(tex, 0.71)
            table[1, i] = [
                names.index(tex) if tex else -1,
                1.0 / den,
                m["rough"],
                m["metal"],
            ]
        self.mat = c.texture((len(mats), 3), 4, table, dtype="f4")
        self.mat.filter = (gl.NEAREST, gl.NEAREST)
        self.mat.use(0)
        side = 1024
        self.atlas = c.texture_array((side, side, len(names)), 2)
        for i, tex in enumerate(names):
            path = AS / (tex + ".png")
            if not path.is_file():
                path = AS / (tex + ".jpg")
            im = cv.imdecode(np.fromfile(path, dtype=np.uint8), -1)
            if im.shape[:2] != (side, side):
                im = cv.resize(
                    im,
                    (side, side),
                    interpolation=cv.INTER_AREA
                    if im.shape[0] > side
                    else cv.INTER_LINEAR,
                )
            if im.ndim == 2:
                gr = im
            else:
                gr = cv.cvtColor(im, cv.COLOR_BGR2GRAY)
            alpha = (
                im[:, :, 3]
                if im.ndim == 3 and im.shape[2] == 4
                else np.full_like(gr, 255)
            )
            tx = np.ascontiguousarray(np.dstack([gr, alpha])[::-1], dtype="uint8")
            self.atlas.write(tx, viewport=(0, 0, i, side, side, 1))
        self.atlas.build_mipmaps()
        self.atlas.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)
        self.atlas.anisotropy = 4
        self.atlas.use(1)
        sky = cv.imdecode(np.fromfile(AS / "sky.hdr", dtype=np.uint8), -1)[:, :, ::-1]
        self.sky = c.texture(
            (sky.shape[1], sky.shape[0]),
            3,
            np.ascontiguousarray(np.clip(sky, 0, 16), dtype="f4"),
            dtype="f4",
        )
        self.sky.build_mipmaps()
        self.sky.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)
        self.sky.repeat_x = True
        self.sky.repeat_y = False
        self.sky.use(2)
        log("textures", len(names), c.error)

    def draw(self, p, mvp, clock, shadow=False):
        assign(p, MVP=mvp, clockT=float(clock))
        planes = planeSet(mvp)
        visible = mask(self.center, self.rad, planes)
        vao = self.va[p, 0]
        # combine adjacent visible index ranges
        first, last = -1, -1
        for base, count in self.ranges[visible]:
            if base != last:
                if first != -1:
                    vao.render(vertices=int(last - first), first=int(first))
                first = base
            last = base + count
        if first != -1:
            vao.render(vertices=int(last - first), first=int(first))
        vao = self.va[p, 1]
        for db, org, rad, vs in self.slots:
            take = mask(org, rad, planes)
            sub = vs[take]
            if len(sub):
                self.trans.write(sub)
                vao.render(vertices=db["count"], first=db["base"], instances=len(sub))

    def bake(self, shot):
        side = self.ao_size
        span = shot.get("aow", shot["span"] * 1.51)
        # 24 evenly distributed samples of upper hemisphere visibility
        center = shot.get("aoc", shot["look"])
        count = self.ao_count
        vecs = []
        mats = []
        for k in range(24):
            az = 2.399963 * k + 0.813
            h = (k + 0.59) / max(1, count) if k < count else 0.99
            r = sqrt(1 - h * h)
            v = unit([r * cos(az), r * sin(az), h])
            matrix = ortho(center, v, span)
            vecs.append(v)
            mats.append(matrix.T)
            if k < count:
                self.ao_fbo.use()
                self.ao_fbo.clear(depth=1.0)
                self.draw(self.caster, matrix, 0.0, True)
                buf = self.ao_depth.read(alignment=1)
                self.ao_tex.write(buf, viewport=(0, 0, k, side, side, 1))
        self.ao_tex.use(8)
        assign(self.main, aoAtlas=8, aoN=count, aoStep=span / side, aoWidth=span)
        self.main["aoView"].write(np.array(mats, "f").tobytes())
        self.main["aoVec"].write(np.array(vecs, "f").tobytes())

    def capture(self, origin):
        # Generate all six cubemap faces from the real surrounding meshes.
        # Use one position per reflecting facade. Sky is filled from the HDR environment.
        if not origin:
            assign(self.main, reflecting=0)
            return
        c = self.ctx
        c.enable_only(gl.DEPTH_TEST)
        self.cp_fbo.use()
        assign(
            self.main,
            eye=np.asarray(origin, dtype=float),
            reflecting=0,
            probeOrigin=tuple(float(u) for u in origin),
        )
        assign(self.main, aoN=0)
        for k, (f, u) in enumerate(
            [
                ([1, 0, 0], [0, -1, 0]),
                ([-1, 0, 0], [0, -1, 0]),
                ([0, 1, 0], [0, 0, 1]),
                ([0, -1, 0], [0, 0, -1]),
                ([0, 0, 1], [0, -1, 0]),
                ([0, 0, -1], [0, -1, 0]),
            ]
        ):
            m = np.identity(4)
            m[:3, :3] = [np.cross(f, u), u, -np.array(f)]
            m[:3, 3] = -m[:3, :3] @ np.array(origin)
            self.cp_fbo.clear(0.0, 0.0, 0.0, 0.0, depth=1.0)
            self.draw(self.main, lensmatrix(18.0, 1.0, 0.31, 585.0) @ m, 0)
            data = self.cp_fbo.read(components=4, dtype="f2", alignment=1)
            self.cube.write(k, data)
        self.cube.build_mipmaps()
        self.cube.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)
        self.cube.use(9)
        assign(self.main, reflecting=1, aoN=self.ao_count)

    def light(self, shot):
        c = self.ctx
        self.shot = shot
        sun = unit(shot["sun"])
        self.mat.use(0)
        self.atlas.use(1)
        self.sky.use(2)
        spin = 0.0949707 + atan2(sun[1], sun[0]) / (2 * pi)
        for p in (self.main, self.post):
            assign(p, sunDir=sun, skySpin=spin, mood=float(shot.get("golden", 0.16)))
        far = ortho((-60, 4, 18), sun, 793)
        fine = ortho(shot["look"], sun, shot["span"])
        c.enable_only(gl.DEPTH_TEST)
        self.bake(shot)
        for k, mat in enumerate([fine, far]):
            if k == 1 and self.farsun == tuple(sun):
                continue
            tex, fbo = self.shadows[k]
            fbo.use()
            fbo.clear(depth=1.0)
            self.draw(self.caster, mat, 0, True)
        self.farsun = tuple(sun)
        for i, (tex, fbo) in enumerate(self.shadows):
            tex.use(3 + i)
        assign(
            self.main,
            lightFine=fine,
            lightFar=far,
            widths=(shot["span"], 793.0),
            texel=1.0 / self.side,
        )
        assign(self.post, EV=float(shot.get("ev", 0)), air=float(shot.get("air", 1)))
        self.capture(shot.get("probe"))
        log("Lighting", shot["name"], c.error)
