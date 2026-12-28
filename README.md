# 省实路一号

广东实验中学荔湾校区的校友三维复原项目。校园按米建模，15 个分区共用一个坐标系。不同年代的影像有差异，部分室内和遮挡处按比例补画。此项目由校友维护，与校方无隶属关系，不能作为通行指南。

[分区表](#按文件分工)　·　[本机预览](BUILD.md)　·　[问题反馈](https://github.com/cccyyylll888/gdsy-campus/issues)　·　[290 个校对机位](Review.md)　·　[地图与推定范围](地图依据.md)　·　[资料及使用范围](CREDITS.md)

## 两人协作

**两人都直接在 `main` 上改，本地检查通过后提交，执行 `git push origin main` 就行。** 不用另开分支、建 Issue、提 PR 或等审核。

两人各用自己的 GitHub 账号，都需要仓库写入权限。首次使用先[取得模型](#取得模型)，日常操作见[提交示例](#提交示例)。

开工前互相说一声要改哪个文件，各自在本机拉取最新的 `main`。不同分区可以同时改，**同一个 `.blend` 一次只由一个人编辑**。前一个人推送后，另一个人拉取并重新打开文件再接手。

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

- **G 选分区**。在 15 个文件和 290 个机位间切换，同一个机位可反复比对。Shift 加单击建筑或路面可查所属文件。系统依据碰撞面判断，遇到树、玻璃和细杆请在列表里确认。
- **P 复制视角**。链接可恢复坐标、朝向、光线和视野。想让同学知道哪栋楼有问题，可在分区面板点「标出问题」。网页只打开一份 GitHub 草稿，点提交后才会公开。
- **推送后刷新**。`main` 通过构建并发布后，网页会提示哪些分区变了。点「原位更新」后留在同一角度。个人保存的模型可以[在本机预览](BUILD.md)，不会自行发布。

## 在 Blender 打开

| 想做什么 | 从这里开始 |
| --- | --- |
| 从任意角度看全校 | 用 Blender 4.5 LTS 打开 **Campus.blend**。中键环绕，滚轮缩放，Shift 加中键平移。 |
| 对比同一个角度 | 打开 **Review.blend**，鼠标放在时间轴，按左右箭头换机位。例如 03 广场、37 湖岸、84 大门、87 图书馆、99 篮球场、105 喷泉、[114 饭堂外楼梯](https://cccyyylll888.github.io/gdsy-campus/#review=114)、[117 万有楼北侧讲台](https://cccyyylll888.github.io/gdsy-campus/#review=117)。 |
| 修改建筑与环境 | 单独打开 **parts/** 下自己负责的文件。保存后重开 Campus.blend，或在大纲视图里重新加载该链接库。 |

## 取得模型

安装 [Git](https://git-scm.com/) 和 [Git LFS](https://git-lfs.com/)。在准备存放模型的目录打开终端。仅用 GitHub 的普通 ZIP 可能拿到很小的 LFS 指针。克隆完成后请保留目录结构。

~~~shell
git lfs install
git clone https://github.com/cccyyylll888/gdsy-campus.git
cd gdsy-campus
git lfs pull
git lfs fsck
~~~

如果 .blend 只有一百多字节，先在仓库目录运行 `git lfs pull`。出现粉色材质时，请检查 shared 和 textures 是否与 parts 同级，再用 Blender 的「文件 → 外部数据 → 报告缺失文件」检查路径。

## 按文件分工

按文件分工即可。比如篮球场和足球场都在 08，花园和湖岸都在 11，即使改的是不同地点，也要错开编辑。需要公开记录分工或反馈细节时，可以在漫游页按 G 打开对应分区。

| 漫游定位 | parts 下的文件 | 负责范围 |
| --- | --- | --- |
| [01 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=01) | [01-gate.blend](parts/01-gate.blend) | 东门、校名墙、伸缩门、右侧入口与前池喷头 |
| [02 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=02) | [02-wanyou.blend](parts/02-wanyou.blend) | 万有广场、万有楼台阶、报告厅、自习室与承运坛 |
| [03 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=03) | [03-teaching.blend](parts/03-teaching.blend) | 博学楼、乐学楼、恒学楼、首层台阶和通廊、外廊饮水点、乐学楼教室样间、三栋楼的玻璃梯、外梯及相邻连廊 |
| [04 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=04) | [04-clock.blend](parts/04-clock.blend) | 德政楼门厅、玻璃幕墙与钟楼 |
| [05 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=05) | [05-chongshi.blend](parts/05-chongshi.blend) | 格致楼、崇实楼、弧形空中花园和天象馆 |
| [06 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=06) | [06-library.blend](parts/06-library.blend) | 综合教学大楼、图书馆阅览区、特藏区、三角中庭、外梯、内梯、两层地库和南山科教中心 |
| [07 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=07) | [07-gym.blend](parts/07-gym.blend) | 第一体育馆、北侧门廊楼梯、看台与舞台、奖杯柜、北侧花廊 |
| [08 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=08) | [08-track.blend](parts/08-track.blend) | 篮球场与两侧低栏、跑道、足球场与外圈围栏、第二体育馆 |
| [09 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=09) | [09-dorms.blend](parts/09-dorms.blend) | 宿舍门廊与床位样间、小卖部、饭堂入口、操场侧外楼梯与两个就餐区、连廊、宣传栏和校道减速带 |
| [10 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=10) | [10-south.blend](parts/10-south.blend) | 模型南侧的扩建校舍与宿舍，分区名用于定位 |
| [11 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=11) | [11-gardens.blend](parts/11-gardens.blend) | 院士广场、喷泉两侧的院士园与纪念像步道、石球和水池、敬师亭、题名石、湖面、折桥及临水木栏 |
| [12 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=12) | [12-roads.blend](parts/12-roads.blend) | 道路、后门、冠军林、树池、活动栏杆和周边地形 |
| [13 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=13) | [13-canal.blend](parts/13-canal.blend) | 河涌、列车段、龙溪大道 |
| [14 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=14) | [14-skyline.blend](parts/14-skyline.blend) | 远景楼群 |
| [15 ↗](https://cccyyylll888.github.io/gdsy-campus/#zone=15) | [15-trees.blend](parts/15-trees.blend) | 校内外植物和共用树种网格 |

## 提交示例

**开工前**，在仓库根目录运行 `git status`，确认工作区干净后同步。

~~~shell
git switch main
git pull --ff-only origin main
~~~

**改完在本地检查**。以东门为例，保存并关闭 `parts/01-gate.blend`，重开 `Campus.blend` 看校道接缝，用 `Review.blend` 第 84 和 96 帧核对正面和右侧。结束本机预览后，在[配好依赖的 Python 环境](BUILD.md#第一次运行)中执行以下命令，`01` 换成实际分区号。

~~~shell
python tools/share.py 01
python tools/build.py
git lfs status
~~~

`share.py` 会备份、清理路径并暂存一个分区，运行前暂存区要为空。改网页或脚本时，用 `git add -- 文件路径` 暂存对应文件，再跑完整构建。只改文档时，暂存改过的文件，核对排版和链接即可。

**核对提交内容**。确认暂存区只有本次改动，检查未报错。

~~~shell
git diff --cached --check
git diff --cached --stat
~~~

**提交并直接推送**。提交说明写清改了哪里。

~~~shell
git commit -m "校正东门门廊比例"
git push origin main
~~~

如果对方先推送导致本次推送被拒，确认工作区干净后执行 `git pull --rebase origin main`，重新检查再推送。遇到 `.blend` 冲突就用 `git rebase --abort` 退出，按下方约定保留两版再处理。**不要强制推送**。网页会在 [Campus 构建](https://github.com/cccyyylll888/gdsy-campus/actions/workflows/campus.yml)通过后自动发布。

## 共同约定

- 分区中的主集合由总场景按名字引用。保留它的名称、文件名、相对路径和世界坐标。新增物体放进该集合或其下的子集合，放在场景根部的散件不会出现在总场景。场景用米为单位，正 X 向东，正 Y 向北，正 Z 向上。
- 总场景只负责装配和两盏固定灯。几何体在各分区编辑。部分构件合并在同一网格，编辑模式下可把光标放到一块独立结构上，按 L 选择相连面。植物复用网格，改动一种树的网格前先确认是否想改该类型的所有实例。
- 材质和天空来自 shared/Surfaces.blend。这个文件内的 206 个色卡只用于选材。建议由一位同学统筹共用材质，改一处会影响多栋楼。仅改变单个构件时，可在分区里复制出独立材质再改名。贴图位于 textures，保留相对路径。
- 多人若误改同一文件，各自先把版本另存到仓库外，选一个版本作底，再用 Blender 的“追加”功能移入另一版的必要物体，检查重复网格。Git LFS 不会自动合并两套几何修改。
- 原始照片、视频、人员信息、本地备份和安装程序请留在本机。只提交有权分享的内容。公开可浏览，模型整体的再使用许可尚未选定。

[Blender 的链接与追加](https://docs.blender.org/manual/en/4.5/files/linked_libraries/link_append.html) · [安装 Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/installing-git-large-file-storage)
