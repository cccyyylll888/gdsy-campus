"""Deterministic broadleaf sprays for the campus trees, in the local XZ plane.

The root is the origin, Z follows the growing tip, X spans the crown and Y
gives it depth.  Distances are relative to a shoot about 90 cm long. All
levels sample the same internodes, independent of renderer or frame number.
"""

from math import cos, sin, sqrt, tau
from random import Random


def _add(a, b):
    return a[0] + b[0], a[1] + b[1], a[2] + b[2]


def _scale(a, k):
    return a[0] * k, a[1] * k, a[2] * k


def _sub(a, b):
    return a[0] - b[0], a[1] - b[1], a[2] - b[2]


def _cross(a, b):
    x, y, z = a
    u, v, w = b
    return y * w - z * v, z * u - x * w, x * v - y * u


def _unit(a):
    return _scale(a, 1.0 / sqrt(sum(x * x for x in a)))


def _frame(direction):
    side = _unit((direction[2], 0, -direction[0]))
    return side, _cross(side, direction)


def _turn(x, y, angle):
    return _add(_scale(x, cos(angle)), _scale(y, sin(angle)))


def _joint(points, t):
    """Interpolate on the actual stem segment to keep every leaflet attached."""
    s = t * (len(points) - 1)
    i = min(int(s), len(points) - 2)
    tangent = _sub(points[i + 1], points[i])
    return _add(points[i], _scale(tangent, s - i)), _unit(tangent)


class _Mesh:
    def __init__(self, level):
        self.level = level
        self.v = []
        self.faces = []
        self.leaves = 0

    def vertex(self, p, n, u, v, shade):
        self.v.append((*p, *n, u, v, float(shade)))
        return len(self.v) - 1

    def stem(self, points, radius, main=False):
        # Near twigs have a tapered polygonal cross-section. Distant stems
        # use a narrow strip, with exactly the same centreline and joints.
        sides = (5 if main else 3) if self.level == 0 else 2
        for i, point in enumerate(points):
            a = points[max(0, i - 1)]
            b = points[min(i + 1, len(points) - 1)]
            tangent = _unit(_sub(b, a))
            side, normal = _frame(tangent)
            t = i / (len(points) - 1)
            width = radius * (1 - 0.84 * t)
            start = len(self.v)
            for j in range(sides):
                n = _turn(side, normal, tau * j / sides)
                p = _add(point, _scale(n, width))
                self.vertex(p, n if sides > 2 else normal, j / sides, t, 8)
            if i:
                for j in range(sides if sides > 2 else 1):
                    u = start + j
                    v = start + (j + 1) % sides
                    self.faces.extend(((u - sides, u, v), (u - sides, v, v - sides)))

    def leaf(self, base, direction, roll, length, width, curl, twist, shade):
        side = _turn(*_frame(direction), roll)
        normal = _cross(side, direction)
        if self.level == 2:
            width *= 1.46
            length *= 1.17
        start = self.vertex(base, normal, 0.5, 0.0, shade)
        # The spine rises from the petiole, arcs into the light, then droops
        # at the tip. The two flanks turn gradually along the midrib.
        bend = _scale(normal, curl * length)
        ribs = (
            ((0.064, 0.27), (0.15, 0.65), (0.28, 0.91), (0.43, 1.0),
             (0.58, 0.95), (0.71, 0.77), (0.84, 0.46), (0.932, 0.15)),
            ((0.28, 0.93), (0.67, 0.92)),
            ((0.43, 1.0),),
        )[self.level]
        prev = None
        for t, breadth in ribs:
            # Broader shoulders on some blades, narrower bases on others.
            breadth *= 1.0 + 0.34 * twist * (t - 0.45)
            centre = _add(base, _add(_scale(direction, t * length), _scale(bend, 4 * t * (1 - t))))
            tangent = _unit(_add(direction, _scale(normal, curl * 4 * (1 - 2 * t))))
            axis = _turn(side, _cross(side, tangent), twist * (t - 0.4))
            n = _cross(axis, tangent)
            row = []
            for x in ((-1, 0, 1) if self.level == 0 else (-1, 1)):
                span = width * breadth * (1 + x * 0.075 * sin(4.3 * t + roll))
                fold = 0.083 + 0.036 * sin(11 * t + roll * 3 + x)
                p = _add(centre, _scale(axis, 0.5 * x * span))
                p = _add(p, _scale(n, -abs(x) * span * fold))
                norm = _unit(_add(n, _scale(axis, 0.18 * x)))
                row.append(self.vertex(p, norm, 0.5 + 0.5 * x, t, shade))
            for k in range(len(row) - 1):
                if prev is None:
                    self.faces.append((start, row[k + 1], row[k]))
                else:
                    self.faces.append((prev[k], prev[k + 1], row[k + 1]))
                    self.faces.append((prev[k], row[k + 1], row[k]))
            prev = row
        tip = _add(base, _scale(direction, length))
        n = _unit(_add(normal, _scale(direction, 4 * curl)))
        tip_index = self.vertex(tip, n, 0.5, 1.0, shade)
        for k in range(len(prev) - 1):
            self.faces.append((prev[k], prev[k + 1], tip_index))
        self.leaves += 1


def make_shoot(seed, level):
    """Return [(xyz, normal, uv, shade)...] flattened per vertex, faces, leaf count.

    Shades 0..7 follow the small-leaved fig palette and 8 denotes wood.
    Level 0 uses 32 triangles per blade, level 1 uses four, level 2 uses two
    and retains selected leaves spread across the shoot, including its tips.
    """
    if level not in (0, 1, 2):
        raise ValueError("Unknown shoot level")
    rng = Random(830713 + 1201 * seed)
    rand = rng.uniform
    mesh = _Mesh(level)
    lean = rand(-0.065, 0.065)
    curve = rand(-0.048, 0.048)
    phase = rand(0, tau)
    axis = []
    for i in range(7):
        t = i / 6
        axis.append((lean * t + curve * sin(4 * t), 0.032 * sin(5 * t) * t, 0.835 * t))
    mesh.stem(axis, 0.0078, True)
    first = rng.choice((-1, 1))
    for j in range(12):
        side = first * (-1 if j % 2 else 1)
        if j == 11:
            stem = axis
        else:
            t = j / 10
            root, _ = _joint(axis, 0.078 + 0.704 * t + rand(-0.016, 0.016))
            spread = 0.335 - 0.098 * t**2 + rand(-0.034, 0.032)
            depth = 0.124 * sin(2.4 * j + phase) + rand(-0.04, 0.04)
            end = (side * spread + lean * t, depth, root[2] + 0.126 + t * 0.088 + rand(-0.044, 0.045))
            offset = (rand(-0.019, 0.019), rand(-0.041, 0.045), rand(-0.035, 0.04))
            stem = [
                _add(_add(root, _scale(_sub(end, root), u)), _scale(offset, sin(u * tau / 2)))
                for u in (0, 0.35, 0.69, 1)
            ]
            mesh.stem(stem, 0.0039)
        flip = rng.choice((-1, 1))
        for k in range(8):
            fraction = 1 if k == 7 else (k + rand(0.55, 1.03)) / 8
            if j == 11:
                fraction = 0.619 + 0.381 * fraction
            base, tangent = _joint(stem, fraction)
            outward = flip * (-1 if k % 2 else 1)
            yaw = rand(0.84, 1.31) - 0.24 * fraction if k < 7 else rand(-0.24, 0.24)
            aim = _turn(tangent, _frame(tangent)[0], yaw * outward)
            aim = _unit((aim[0], aim[1] * 0.75 + rand(-0.53, 0.53), aim[2] + 0.11))
            roll = rand(-1.16, 1.16)
            length = rand(0.14, 0.194)
            width = min(0.093, length * rand(0.405, 0.56))
            curl, twist = rand(-0.061, 0.099), rand(-0.86, 0.86)
            shade = rng.choice((0, 1, 1, 2, 5, 5, 7, 7) if k < 3 else (1, 2, 2, 3, 5, 5, 6, 7))
            if k == 7 or j > 9 and k > 4:
                shade = rng.choice((2, 3, 4, 5, 6, 6))
            if level < 2 or k == 7 or (k + j) % 7 not in (1, 3, 6):
                mesh.leaf(base, aim, roll, length, width, curl, twist, shade)
    return mesh.v, mesh.faces, mesh.leaves
