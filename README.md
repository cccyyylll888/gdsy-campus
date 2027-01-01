# 省实路一号

广东实验中学荔湾校区的校友三维复原项目。**只打开仓库根目录的 [Campus.blend](Campus.blend) 建模。** 建筑、道路、树木、贴图和 290 个校对机位都在这个文件里。用 Blender 4.5 LTS 打开即可跨楼编辑，漫游也从它生成。

[取得模型](#取得模型)　·　[两人协作](#两人协作)　·　[本机预览](BUILD.md)　·　[按地点查看](#按地点查看)　·　[机位索引](Review.md)　·　[地图与推定范围](地图依据.md)　·　[资料及使用范围](CREDITS.md)

不同年代的校园有变化，部分室内、背面和遮挡处按比例估建。本项目与校方无隶属关系，仅供虚拟漫游和模型校对。

## 取得模型

安装 [Git](https://git-scm.com/) 和 [Git LFS](https://git-lfs.com/)，在准备存放工程的目录运行以下命令。

~~~shell
git lfs install
git clone https://github.com/cccyyylll888/gdsy-campus.git
cd gdsy-campus
git lfs pull
git lfs fsck
~~~

`Campus.blend` 是仓库中唯一的 Blender 文件。若只拿到一百多字节的文件，说明拿到了 LFS 指针，请在仓库目录运行 `git lfs pull`。完整文件包含贴图，可以单独复制查看。参与修改请在 Git 工作目录内操作。

## 两人协作

**轮流编辑同一个 `Campus.blend`，继续直接推送到 `main`。** 即使修改不同楼栋，也先约好谁持有模型。另一人可以同时校对照片、整理反馈或修改网页。无需另开分支或先建 Issue。

1. 接手前确认上一位已完成推送，关闭 Blender 中的旧文件，检查工作区并拉取最新版本。打开仓库根目录的 `Campus.blend`。
2. 保存后重新打开文件，核对建筑交接、楼层标高、净宽和遮挡。用[本机预览](BUILD.md)走过改动处。网页按 G 可对照机位。
3. [准备并推送](#提交示例)后告知对方提交号和变更位置。对方拉取后重新打开模型，避免把旧窗口的内容保存到新版本上。

从旧工程迁移时，有未交接的修改先另存到仓库外。Git LFS 无法合并两套几何改动。发生冲突时保留两份文件，选最新模型作底，在 Blender 用「文件 → 追加」带入需要的对象，核对重复网格、材质、世界坐标和通路，避免强制推送。

## 在 Blender 打开

| 操作 | 方法 |
| --- | --- |
| 查看整校 | 当前保存视角是第 84 帧正门。第 1 帧俯瞰校园。小键盘 0 切换相机视图，中键环绕，滚轮缩放，Shift 加中键平移。 |
| 复核同一机位 | 鼠标放到时间线上，按左右方向键或输入帧号。第 3 帧看广场，49 看万有楼，71 看一体，113 看正北总平面，194 和 195 看东校道，252 看饭堂。 |
| 修改建筑 | 在大纲视图按物体名称搜索，小键盘句点聚焦。集合按功能组织。进入编辑模式，将鼠标移到构件表面按 L 可选相连面。 |
| 调整连廊 | 同时选择两端的建筑和楼板，在一个场景内对齐标高和开口。从通道两端检查踏步、护栏、悬空收边与遮挡。 |

## 在浏览器走一圈

**[进入漫游](https://cccyyylll888.github.io/gdsy-campus/)**　·　[俯瞰全校](https://cccyyylll888.github.io/gdsy-campus/#spot=21)　·　[院士广场](https://cccyyylll888.github.io/gdsy-campus/#review=3)　·　[敬师亭](https://cccyyylll888.github.io/gdsy-campus/#review=39)　·　[图书馆](https://cccyyylll888.github.io/gdsy-campus/#review=87)　·　[田径场](https://cccyyylll888.github.io/gdsy-campus/#review=102)

[![院士广场与第一体育馆的模型视角](tour/cover.webp)](https://cccyyylll888.github.io/gdsy-campus/)

**万有广场与两侧走廊**　[沿西廊到万有楼](https://cccyyylll888.github.io/gdsy-campus/#review=289)　·　[德政楼后梯旁](https://cccyyylll888.github.io/gdsy-campus/#review=290)　·　[西廊上广场](https://cccyyylll888.github.io/gdsy-campus/#review=284)　·　[低廊看台边](https://cccyyylll888.github.io/gdsy-campus/#review=285)　·　[回望西廊](https://cccyyylll888.github.io/gdsy-campus/#review=286)　·　[广场看正门](https://cccyyylll888.github.io/gdsy-campus/#review=287)　·　[沿高台南望](https://cccyyylll888.github.io/gdsy-campus/#review=288)

**教学区楼梯和连廊**　[德政楼西侧前梯](https://cccyyylll888.github.io/gdsy-campus/#review=280)　·　[德政楼西侧后梯](https://cccyyylll888.github.io/gdsy-campus/#review=281)　·　[西过厅的两个梯口](https://cccyyylll888.github.io/gdsy-campus/#review=276)　·　[西侧折返梯](https://cccyyylll888.github.io/gdsy-campus/#review=277)　·　[二楼穿楼通道](https://cccyyylll888.github.io/gdsy-campus/#review=278)　·　[三楼西廊回望](https://cccyyylll888.github.io/gdsy-campus/#review=279)　·　[大台阶与两翼](https://cccyyylll888.github.io/gdsy-campus/#review=282)　·　[德政楼东侧门](https://cccyyylll888.github.io/gdsy-campus/#review=283)

**沿 VLOG 看校园**　[学术报告厅](https://cccyyylll888.github.io/gdsy-campus/#review=255)　·　[博学西直廊](https://cccyyylll888.github.io/gdsy-campus/#review=257)　·　[万有过厅](https://cccyyylll888.github.io/gdsy-campus/#review=258)　·　[承运坛西廊](https://cccyyylll888.github.io/gdsy-campus/#review=259)　·　[教室样间](https://cccyyylll888.github.io/gdsy-campus/#review=260)　·　[小卖部](https://cccyyylll888.github.io/gdsy-campus/#review=262)　·　[一楼热菜窗](https://cccyyylll888.github.io/gdsy-campus/#review=265)　·　[尔雅楼门口](https://cccyyylll888.github.io/gdsy-campus/#review=267)　·　[一体北梯](https://cccyyylll888.github.io/gdsy-campus/#review=271)　·　[二体看台](https://cccyyylll888.github.io/gdsy-campus/#review=275)

**饭堂室内**　[一楼圆桌](https://cccyyylll888.github.io/gdsy-campus/#review=249)　·　[高脚长桌](https://cccyyylll888.github.io/gdsy-campus/#review=250)　·　[取餐窗](https://cccyyylll888.github.io/gdsy-campus/#review=251)　·　[二楼木柱餐区](https://cccyyylll888.github.io/gdsy-campus/#review=252)　·　[内梯（位置推定）](https://cccyyylll888.github.io/gdsy-campus/#review=253)　·　[三楼圆桌（布局推定）](https://cccyyylll888.github.io/gdsy-campus/#review=254)

**崇实楼与两侧连廊**　[东直廊进二楼](https://cccyyylll888.github.io/gdsy-campus/#review=241)　·　[首层伸缩门](https://cccyyylll888.github.io/gdsy-campus/#review=242)　·　[从承运坛看弧楼](https://cccyyylll888.github.io/gdsy-campus/#review=243)　·　[天象馆与附翼](https://cccyyylll888.github.io/gdsy-campus/#review=244)　·　[图书馆侧](https://cccyyylll888.github.io/gdsy-campus/#review=245)　·　[双层西廊](https://cccyyylll888.github.io/gdsy-campus/#review=246)　·　[万有楼弧厅](https://cccyyylll888.github.io/gdsy-campus/#review=247)　·　[操场侧挑檐](https://cccyyylll888.github.io/gdsy-campus/#review=248)

**教学楼门前台阶**　[乐学楼三级](https://cccyyylll888.github.io/gdsy-campus/#review=231)　·　[恒学楼三级](https://cccyyylll888.github.io/gdsy-campus/#review=232)　·　[博学楼两级](https://cccyyylll888.github.io/gdsy-campus/#review=233)

**宽廊转角的饮水点**　[乐学楼二楼](https://cccyyylll888.github.io/gdsy-campus/#review=141)　·　[恒学楼三楼](https://cccyyylll888.github.io/gdsy-campus/#review=234)　·　[博学楼四楼](https://cccyyylll888.github.io/gdsy-campus/#review=235)

**穿过教学楼架空层**　[乐学楼](https://cccyyylll888.github.io/gdsy-campus/#review=225)　·　[恒学楼](https://cccyyylll888.github.io/gdsy-campus/#review=226)　·　[博学楼](https://cccyyylll888.github.io/gdsy-campus/#review=34)　·　[博学楼西端玻璃梯](https://cccyyylll888.github.io/gdsy-campus/#review=227)

**沿教学楼前的直路**　[从乐学楼望德政楼](https://cccyyylll888.github.io/gdsy-campus/#review=197)　·　[乐学楼外梯](https://cccyyylll888.github.io/gdsy-campus/#review=199)　·　[恒学楼玻璃梯](https://cccyyylll888.github.io/gdsy-campus/#review=200)　·　[博学楼外梯](https://cccyyylll888.github.io/gdsy-campus/#review=211)　·　[德政楼正面](https://cccyyylll888.github.io/gdsy-campus/#review=198)　·　[万有楼屋面](https://cccyyylll888.github.io/gdsy-campus/#review=213)　·　[崇实楼内弧](https://cccyyylll888.github.io/gdsy-campus/#review=201)

**运动区和生活区**　[俯看校道](https://cccyyylll888.github.io/gdsy-campus/#review=208)　·　[跑道和球场](https://cccyyylll888.github.io/gdsy-campus/#review=203)　·　[足球门](https://cccyyylll888.github.io/gdsy-campus/#review=209)　·　[篮架](https://cccyyylll888.github.io/gdsy-campus/#review=210)　·　[一体弧顶](https://cccyyylll888.github.io/gdsy-campus/#review=223)　·　[一体南廊](https://cccyyylll888.github.io/gdsy-campus/#review=217)　·　[敬业楼连廊](https://cccyyylll888.github.io/gdsy-campus/#review=220)　·　[饭堂外梯](https://cccyyylll888.github.io/gdsy-campus/#review=221)

**步行定位**　[尔雅楼西门](https://cccyyylll888.github.io/gdsy-campus/#spot=60)　·　[两舍之间的小卖部](https://cccyyylll888.github.io/gdsy-campus/#spot=61)　·　[敬业楼前](https://cccyyylll888.github.io/gdsy-campus/#spot=62)

**校门与教学区**　[乐学楼校门侧空地](https://cccyyylll888.github.io/gdsy-campus/#review=193)　·　[沿校道向恒学楼](https://cccyyylll888.github.io/gdsy-campus/#review=195)　·　[乐学楼与德政楼间连廊](https://cccyyylll888.github.io/gdsy-campus/#review=175)　·　[东庭池塘](https://cccyyylll888.github.io/gdsy-campus/#review=178)　·　[两舍之间](https://cccyyylll888.github.io/gdsy-campus/#review=182)　·　[饭堂东北入口](https://cccyyylll888.github.io/gdsy-campus/#review=174)

**四处修订**　[冠军林升旗台](https://cccyyylll888.github.io/gdsy-campus/#review=151)　·　[博学楼西直廊](https://cccyyylll888.github.io/gdsy-campus/#review=154)　·　[格致楼过厅](https://cccyyylll888.github.io/gdsy-campus/#review=156)　·　[二体南梯](https://cccyyylll888.github.io/gdsy-campus/#review=158)　·　[二体北梯](https://cccyyylll888.github.io/gdsy-campus/#review=159)　·　[图书馆特藏台](https://cccyyylll888.github.io/gdsy-campus/#review=162)　·　[车库坡道](https://cccyyylll888.github.io/gdsy-campus/#review=166)

从一体北侧沿博学楼西直廊走，穿过万有楼首层，在承运坛西侧继续向北，可以进入格致楼。格致楼过厅内梯、二体端梯的入口和升旗台背侧按照片与既有结构估建。若实地印象有出入，可带机位号反馈。

**教学区校对**　[三栋楼与校道](https://cccyyylll888.github.io/gdsy-campus/#review=124)　·　[德政楼前](https://cccyyylll888.github.io/gdsy-campus/#review=12)　·　[一体望向西直廊](https://cccyyylll888.github.io/gdsy-campus/#review=47)　·　[东直廊](https://cccyyylll888.github.io/gdsy-campus/#review=120)　·　[乐学楼校训墙](https://cccyyylll888.github.io/gdsy-campus/#review=82)

[从乐学楼玻璃梯起步](https://cccyyylll888.github.io/gdsy-campus/#spot=56)，可以手动登楼。用地图的「沿路走」选择「乐学楼五层东端」，也能沿台阶上楼。选择「乐学楼长廊」可到三楼。

用 WASD 移动，鼠标拖动环顾。F 切换飞行和步行，E／Q 升降，双击建筑可以环绕。按 M 打开地图，选择「直达」或「沿路走」。触屏用左侧摇杆移动，右手拖动转头。

- **G 选地点和机位**。地点编号只用于导航、点选和浏览器优先加载。Shift 加单击建筑或路面可查坐标和附近地点。遇到树、玻璃和细杆请在列表里确认。
- **P 复制视角**。链接可恢复坐标、朝向、光线和视野。在地点面板点「标出问题」可生成附带当前视角和帧号的 GitHub 反馈草稿，提交后公开。
- **推送后刷新**。`main` 通过构建并发布后，网页会提示新版本。点「原位更新」可留在同一角度。[本机预览](BUILD.md)只显示本机修改。

## 按地点查看

旧的 `#zone=01` 至 `#zone=15` 链接继续有效。下表提供定位，每一处都在同一份 `Campus.blend` 中编辑。

| 漫游定位 | 地点 | 可检查的内容 |
| --- | --- | --- |
| [01 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=01) | 大门与校名墙 | 东门、校名墙、伸缩门、右侧入口与前池喷头 |
| [02 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=02) | 万有楼与广场 | 万有广场、万有楼台阶、报告厅、自习室与承运坛 |
| [03 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=03) | 教学楼与连廊 | 博学楼、乐学楼、恒学楼、首层台阶和通廊、外廊饮水点、乐学楼教室样间、三栋楼的玻璃梯、外梯及相邻连廊 |
| [04 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=04) | 德政楼与钟楼 | 德政楼门厅、玻璃幕墙与钟楼 |
| [05 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=05) | 崇实楼与天象馆 | 格致楼、崇实楼、弧形空中花园和天象馆 |
| [06 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=06) | 图书馆与新综合楼 | 综合教学大楼、图书馆阅览区、特藏区、三角中庭、外梯、内梯、两层地库和南山科教中心 |
| [07 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=07) | 第一体育馆 | 第一体育馆、北侧门廊楼梯、看台与舞台、奖杯柜、北侧花廊 |
| [08 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=08) | 运动场与二体 | 篮球场与两侧低栏、跑道、足球场与外圈围栏、第二体育馆 |
| [09 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=09) | 宿舍与饭堂 | 宿舍门廊与床位样间、小卖部、饭堂入口、操场侧外楼梯与两个就餐区、连廊、宣传栏和校道减速带 |
| [10 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=10) | 南侧扩建区 | 模型南侧的扩建校舍与宿舍，楼群内部仍待核实 |
| [11 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=11) | 院士园与敬师亭 | 院士广场、喷泉两侧的院士园与纪念像步道、石球和水池、敬师亭、题名石、湖面、折桥及临水木栏 |
| [12 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=12) | 校道与地面 | 道路、后门、冠军林、树池、活动栏杆和周边地形 |
| [13 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=13) | 河涌与龙溪大道 | 河涌、列车段、龙溪大道 |
| [14 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=14) | 周边楼群 | 远景楼群 |
| [15 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=15) | 校园树木 | 校内外植物和共用树种网格 |

## 提交示例

开工前检查状态。有未提交的工作时先妥善保留，确认工作区干净后再同步。

~~~shell
git status
git switch main
git pull --ff-only origin main
git lfs pull
~~~

保存并关闭 `Campus.blend`，结束监听中的本机预览。在[配好依赖的 Python 环境](BUILD.md#第一次运行)中，用空暂存区运行以下命令。

~~~shell
python tools/share.py
python tools/build.py
git lfs status
git diff --cached --check
git diff --cached --stat
~~~

`share.py` 会备份模型至 `.local/backups/`，清理本机路径，只暂存 `Campus.blend` 并检查 LFS 指针。它不会提交或推送。网页代码或文档的修改另用 `git add -- 文件路径` 暂存。只改文档时可直接核对排版、链接和暂存差异。

确认检查通过，暂存区仅有本次改动，再提交并推送。

~~~shell
git commit -m "校正东门门廊比例与相邻铺地"
git push origin main
~~~

如果远端已更新，先运行 `git fetch origin main`，查看双方改动。双方都改了模型时按[交接约定](#两人协作)保留两版处理。推送后可在 [Campus 构建](https://github.com/cccyyylll888/gdsy-campus/actions/workflows/campus.yml) 查看检查与自动发布进度。

## 共同约定

- 保持世界坐标。一个 Blender 单位等于一米，X 正向朝东、Y 正向朝北、Z 正向朝上。
- 新物体可以放在同一场景的任意可见集合。集合用于整理选择和显示。植物实例可能共用网格，修改前先看是否会影响同类植物。
- 共用材质和原始贴图均在 `Campus.blend` 内。网页当前使用全部 256 个材质槽，新构件请复用已有材质。保留已用材质和贴图的名称。交接前确认外部数据已打包，库链接已转成本地数据。
- 原始照片、视频、人员信息、备份和安装程序请留在本机。只提交有权分享的内容。模型整体的再使用许可尚未选定。

[Blender 的链接与追加](https://docs.blender.org/manual/en/4.5/files/linked_libraries/link_append.html) · [安装 Git LFS](https://git-lfs.com/)
