# 用自己的修改预览校园

网页用 WebGL 2 实时绘制模型。公开站显示已通过校验的主分支。未提交的 Blender 编辑只在自己电脑上可见。每次保存分区后，本机预览会重新导出网格、计算通行范围和光照，完成后点「原位更新」就能从相同角度看差异。

## 第一次运行

先按 [项目说明](README.md) 用 Git LFS 取得 18 个 Blender 文件。需要 Blender 4.5 LTS、Python 3.11 和 Node.js 22 或更新版本。光照处理需要 OpenGL 3.3，Linux 无显示器环境可用 Mesa EGL。网页端需要支持 WebGL 2 与 DecompressionStream 的浏览器。

在 Windows 的项目根目录打开 PowerShell。把 Blender 路径换成本机的程序路径，PowerShell 的环境变量只对这个窗口生效。

~~~powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools\requirements.txt
$env:BLENDER_BIN = Join-Path $env:ProgramFiles 'Blender Foundation\Blender 4.5\blender.exe'
.\.venv\Scripts\python.exe tools\build.py --preview --watch --open
~~~

如果已经配置了 BLENDER_BIN 或可从命令行运行 blender，可以双击 [本机预览.cmd](本机预览.cmd)。预览只绑定本机回环地址 [127.0.0.1:8186](http://127.0.0.1:8186/)，关闭启动窗口或按 Ctrl+C 即可结束。端口占用时加 `--port 8187`。如果在另一台设备打开视角链接，看到的会是公开站的同一角度。

在 macOS 或 Linux 的项目根目录运行以下命令。Blender 可执行文件也可通过 `--blender` 指定。macOS 常见路径为 `/Applications/Blender.app/Contents/MacOS/Blender`。

~~~sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r tools/requirements.txt
.venv/bin/python tools/build.py --preview --watch --open
~~~

## 推送前的本地检查

两人直接在 `main` 上协作。开工前约好各自改的文件，拉取最新版本。同一个 `.blend` 轮流改。漫游页按 G 可以查分区，GitHub 认领记录可选。

1. **看效果**。修改分区后保存并关闭文件，重开 `Campus.blend` 核对接缝和遮挡。新增物体放进分区主集合或其子集合，保留原点、集合名和相对路径。涉及道路或楼梯时，在本机预览里走一遍。
2. **准备分区**。先用 Ctrl+C 结束预览，避免两个进程同时写入 `.build`。如果改了 `parts/` 下的文件，确认暂存区为空后运行 `python tools/share.py 06`，把 06 换成实际编号。脚本会在 `.local/backups` 留下副本，清理本机路径并只暂存该分区。请自行检查物体名、备注和贴图中是否含个人信息。
3. **完整构建**。模型、贴图、漫游页面或构建脚本有变化时，运行 `python tools/build.py`。预览用的 `--preview` 会跳过文件路径检查和部分步行测试。只改文档时核对排版、链接和暂存差异即可。

上面的命令使用装好依赖的 Python。按本文创建虚拟环境后，Windows 可将 `python` 换成 `.\.venv\Scripts\python.exe`，macOS 和 Linux 使用 `.venv/bin/python`。

检查通过后，按 [README 的提交示例](README.md#提交示例)提交并直接 `git push origin main`。[GitHub Actions](https://github.com/cccyyylll888/gdsy-campus/actions/workflows/campus.yml) 会重新构建，成功后把 `.build/site` 发布到 GitHub Pages。构建失败时公开站保留上次发布的版本。

## 渲染和通行检查

本机通过 Blender 4.5 程序导出。Linux 构建在单独的 Python 3.11 环境中使用 Blender 官方 bpy 4.5.18，隔离它所需的 NumPy 版本。两种方式都执行同一份导出脚本。

| 文件 | 负责的内容 |
| --- | --- |
| [导出](tools/export_scene.py) | 由 Blender 直接加载 Campus.blend 与 15 个分区，读取求值后的网格、变换、材质与植物实例。 |
| [网格打包](tools/pack.py) | 整理空间分块、可见距离、碰撞三角面和贴图。 |
| [照明](tools/bake.py) | 计算正北俯视图、局部反射与环境遮挡。太阳光、近远阴影和视角由浏览器计算。 |
| [漫游](tour/viewer.js) · [分区](tour/collab.js) | 第一人称、飞行、环绕、触屏、分享、分工及校对。 |
| [步行检查](tour/tests) | 在与网页相同的碰撞和寻路代码里重建步行网格，核对穿楼、台阶、湖岸和 3,534 组路线。 |
| [网页组装](tools/assemble.py) · [核验](tools/verify.py) | 压缩分块，逐字节检查解压结果，核对页面资源和版本。 |

**美术范围**　共享材质保留项目的网页配色、纹理和着色方式。新增的普通 Principled BSDF 材质可读取底色、粗糙度和金属度，网页最多容纳 256 个材质。任意节点树、几何节点产生的特殊属性、动画和外部新贴图不保证自动转换。图书馆玻璃与喷泉石材使用预调色。请先对比浏览器与 Blender 的画面。

**分批加载**　首次进入会先载入可步行的地面、墙体、楼梯、树木和主要外观。左上角显示细节进度。后续网格、原始精度贴图及光照完成后会原位更新，不改变位置。浏览器可在不同发布版本间重用内容相同的资源。网络中断可选「继续载入细节」。构建时将完整网格逐个顶点和逐个三角形与导出文件核对，碰撞面、可见性和选区归属保持一致。

**通行范围**　常规地面、台阶、墙体和树干由几何重算。教学楼两端的玻璃梯和外梯、万有楼首层报告厅阶梯、饭堂外楼梯、湖岸、部分花池、地库边界和具名路径含手工约束。修改这些区域时也要复核 [reference.json](reference.json)、[walk.js](tour/walk.js)、[nav.js](tour/nav.js) 及 [path.js](tour/path.js)。改动 JSON 不会反写 Blender。机位保存在 [cameras.json](tour/cameras.json)，修改固定机位时同步修改 Review.blend。乐学、恒学的东端和博学的西端玻璃幕墙边线还用于 [玻璃反射](tour/gl/light.frag)，移动楼梯间时需同步更新。[通行测试](tour/tests/passages.js) 复核三栋楼入口每级的标高、两跨通行、侧间窗墙、二至五层楼板、饮水点前的净空和导航中的跨层路段。调整挑廊或饮水机时，同步核对 [walk.js](tour/walk.js) 的楼层范围和 [nav.js](tour/nav.js) 的位置名称。

**定位和隐私**　网页分区以碰撞面反查，点到玻璃或小构件时可能选中后方的墙。必要时直接按文件名查找。收藏保存在浏览器本地。认领和反馈会打开公开的 GitHub 编辑页，提交前请检查链接和文字。分享视角仅包含虚拟校园坐标及视角信息。公开网页中的渲染数据和仓库中的三维源文件均可被下载。

### 枝叶材质复核

校园树木主要在 `parts/15-trees.blend`。27 株近景树保留独立树形，其余按树种、分叉形态和修剪方向复用网格。修改单株时先确认网格用户数，必要时为它创建单用户副本。物体原点在树根，保留平面等比缩放和 `species` 属性，网页依此设置树干碰撞半径。组合网格另有万有广场、德政楼和园林分区内的树枝与盆栽。

导出时记录每个植被网格的实际最大半径和高度范围，烘焙与网页据此判断可见性。`tools/pack.py` 从 16 个水平方向比较树冠外轮廓，为行道树和榕树选择近似的远景网格，保持树高和平均冠幅。轮廓差异过大的修剪树及两类棕榈保持原形。检查机位 5、62、81、148、194，并切换流畅和精细画质观察远近过渡。

网页端的叶片亮度按透明度预乘后再缩放，打包和烘焙共用 `tools/foliage.py`。更换枝叶纹理时同步复核其中的亮度基准、主着色器与阴影着色器，检查近看、远看和逆光画面。

建议在机位 20、46、64、144 检查植被；分别转动视角走近，对照树根、叶缘、树影与道路接缝。机位 64 只看模型，照片 165 属于另一条路。网页的阴影按光照与位置缓存，叶尖的风动不会逐帧更新整张阴影。

### 近景逐片叶

在 Campus.blend 或 Review.blend 中将活动相机移到树旁，按 F12 渲染。树木、园林、道路三个分区的阔叶枝梢会按活动相机位置切换。默认范围为 25 米，在几何节点修改器「近景逐叶 · 按相机距离切换」中可调。编辑时默认关闭该修改器的视口显示，以免整校场景在拖动相机时反复生成叶片。需要局部检查时，可在分区文件中设置相机，选中对应树木并打开修改器的显示器图标。

面属性 `shoot_panel` 标记原叶簇，`bud_origin`、`bud_axis`、`bud_side` 和 `bud_form` 记录各枝的起点、朝向、侧向和样式。移动整棵树可以直接用物体变换。编辑局部树冠时，要同时更新这些面属性，保留折叠面顺序和原叶片的单位 UV 范围。四种枝形由 [shoots.py](tools/shoots.py) 定义，Blender 分区内保存了最高精度的实例源网格。修改生成器后需同步更新分区内的枝形。

网页复用相同的枝形生成器，由 [leaves.js](tour/leaves.js) 在相机附近按距离实例化。精细画质覆盖 23 米，常规为 16 米，流畅为 10 米。精细和常规画质下，最近一档的每枝有 96 片叶，每片 32 个三角面。中距和较远处简化曲面，超出逐叶范围的树冠、远处阴影及烘焙贴图沿用叶簇。近距大枝在网页中进一步分成三枝。网页和 Cycles 的光照、枝条细分与材质存在差异。
