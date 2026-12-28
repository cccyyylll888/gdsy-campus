// 瞬移点是可选的起点，主视角不绑定任何摄影机或路径。
const locations = [
  {
    name: '省实路一号',
    label: '东门',
    p: [104.43, -1.67, 0.35],
    at: [81.4, 1.28, 4.324],
    pin: [82, 0.48],
    hint: '正中为伸缩门，步行请从右侧岗亭进',
  },
  {
    name: '东门内',
    label: '喷泉',
    p: [75.6, -0.08, 0.4],
    at: [24, -2.03, 5.26],
    pin: [56.74, -1.37],
    hint: '喷泉与林荫道',
  },
  {
    name: '石球喷泉',
    label: '叠水',
    p: [58.949, 3.146, 0.439],
    at: [47.986, -2.024, 1.88],
    pin: [47.986, -2.024],
    hint: '两层莲瓣叠水',
  },
  {
    name: '院士广场',
    label: '院士广场',
    p: [14.32, -1.97, 0.63],
    at: [2.196, -2.024, 2.021],
    pin: [2.2, -2.024],
    hint: '登字石、黑白双球与环形荷花池',
  },
  {
    name: '北草坪',
    label: 'SSER',
    p: [-2.079, 21.781, 0.5],
    at: [0.43, 11.83, 1.31],
    pin: [0, 12],
    hint: '白色 SSER 雕塑',
  },
  {
    name: '德政楼',
    label: '钟楼',
    p: [46.6, -7.43, 16.91],
    at: [19.3, 42.3, 21.63],
    fly: true,
    walkTo: [0.62, 33.65, 0.43],
    pin: [21.2, 44.2],
    hint: '望向钟楼与玻璃幕墙',
  },
  {
    name: '乐学楼长廊',
    label: '乐学楼',
    p: [36.6, 45.961, 8.53],
    at: [64.35, 45.821, 9.91],
    pin: [54, 52],
    hint: '三楼 · 可沿外廊通往东端玻璃楼梯',
  },
  {
    name: '万有广场',
    label: '万有广场',
    p: [0.045, 58.4, wanyouPlazaZ + 0.2],
    at: [0.02, 94, 9.32],
    pin: [0, 69],
    hint: '在万有楼西过厅上四级台阶到广场，直行可去承运坛',
  },
  {
    name: '万有楼平台',
    label: '万有楼',
    p: [0.01, 88.2, 4.39],
    at: [0, 97, 7.6],
    pin: [0, 96],
    hint: '石阶顶端 · 美字雕塑',
  },
  {
    name: '崇实楼',
    label: '崇实楼',
    p: [77.49, 103.81, 45.6],
    at: [-8.47, 130.3, 13.1],
    pin: [17.4, 141.7],
    hint: '俯瞰弧形空中花园',
    fly: true,
  },
  {
    name: '天象馆',
    label: '天象馆',
    p: [20.3, 171.4, 37.83],
    at: [46.62, 154.64, 19.3],
    pin: [46.62, 154.64],
    hint: '白色穹顶上空',
    fly: true,
  },
  {
    name: '新综合楼与图书馆',
    label: '图书馆',
    p: [-51.21, 257.54, 52.04],
    at: [5, 167.5, 15.97],
    pin: [11, 189],
    hint: '弧形立面、三角中庭和地理园',
    fly: true,
  },
  {
    name: '新楼北花园',
    label: '日晷',
    p: [-14.8, 210.85, 0.5],
    at: [-21.743, 205.26, 1.3],
    pin: [-21.743, 205.26],
    hint: '日晷与曲径',
  },
  {
    name: '第一体育馆',
    label: '体育馆',
    p: [-15.66, -1.57, 0.38],
    at: [-37.3, -2.65, 6.32],
    pin: [-67, -2.7],
    hint: '玻璃幕墙与门廊',
  },
  {
    name: '篮球场',
    label: '篮球场',
    p: [-47.75, -68.06, 0.41],
    at: [-83.87, -57.5, 3.02],
    pin: [-73, -67],
    hint: '两排八片露天球场 · 两边都有低栏',
  },
  {
    name: '田径场',
    label: '跑道',
    p: [-211.5, -60.6, 0.44],
    at: [-207.55, 32.3, 5.18],
    pin: [-210, -64],
    hint: '红跑道 · 外侧金属围栏',
  },
  {
    name: '足球场',
    label: '足球场',
    p: [-169.44, -18.96, 0.44],
    at: [-232.3, -14.84, 8.1],
    pin: [-169, -19],
    hint: '中圈望向看台',
  },
  {
    name: '师生饭堂',
    label: '饭堂',
    p: [-123.198, -113.729, 0.35],
    at: [-138.825, -129.356, 7.95],
    pin: [-134.93, -125.46],
    hint: '从操场与篮球场之间的校道，向西南走进圆厅',
  },
  {
    name: '宿舍区',
    label: '宿舍区',
    p: [39, -34.9, 0.44],
    at: [12, -41.1, 7.83],
    pin: [19, -54],
    hint: '宿舍楼前的校道',
  },
  {
    name: '南侧扩建区',
    label: '南侧扩建区',
    p: [-111, -152.5, 41.56],
    at: [-31, -223.18, 12.5],
    pin: [-45, -207],
    hint: '扩建区体量与连廊',
    fly: true,
  },
  {
    name: '校园上空',
    label: '鸟瞰',
    p: [197, 171, 141],
    at: [-57, 20, 5],
    pin: [118, 123],
    hint: '东侧俯瞰整个荔湾校区',
    fly: true,
  },
  {
    name: '后门',
    label: '后门',
    p: [-148.53, 106.72, 0.46],
    at: [-153.44, 115.56, 2.41],
    pin: [-153.44, 115.56],
    hint: '龙溪大道一侧的入口',
  },
  {
    name: '敬师亭',
    label: '敬师亭',
    p: [-121.69, 97.65, 0.64],
    at: [-112.5, 103.98, 1.573],
    pin: [-119.96, 98.36],
    hint: '从敬师亭沿折桥走到湖岸',
  },
  {
    name: '世界冠军林',
    label: '冠军林',
    p: [-119.57, 67.47, 0.54],
    at: [-109.84, 59.12, 4.22],
    pin: [-110.3, 60.42],
    hint: '博学楼西 · 榕树和题名石',
  },
  {
    name: '一体北花廊',
    label: '花廊',
    p: [4.32, 33.65, 0.44],
    at: [-28.92, 33.65, 4.19],
    pin: [-28.92, 33.65],
    hint: '沿德政楼前的黑色柏油路望向田径场',
  },
  {
    name: '南侧林荫路',
    label: '宣传栏',
    p: [18.85, -34.97, 0.44],
    at: [-31.03, -34.96, 3.36],
    pin: [-8.4, -34.97],
    hint: '尔雅楼前的宣传栏与连廊',
  },
  {
    name: '承运坛',
    label: '承运坛',
    p: [-22.59, 117.91, 0.54],
    at: [0.21, 119.28, 2.95],
    pin: [0, 116.7],
    hint: '万有楼背后的扇形台阶',
  },
  {
    name: '格致楼外弧',
    label: '外弧校道',
    p: [-68.29, 130.34, 0.4],
    at: [-39.8, 146.22, 4.67],
    pin: [-69.94, 129.4],
    hint: '沿弧形教学楼走向新综合楼',
  },
  {
    name: '新楼前广场',
    label: '红色雕塑',
    p: [0.61, 154.22, 0.44],
    at: [12.39, 172.35, 7.92],
    pin: [1.786, 165.955],
    hint: '红色雕塑与架空通道',
  },
  {
    name: '第二体育馆',
    label: '二体',
    p: [-218.56, 4.64, 0.47],
    at: [-251.32, -6.4, 8.14],
    pin: [-251.46, -5.66],
    hint: '跑道西侧的彩色看台',
  },
  {
    name: '南侧圆廊',
    label: '圆廊',
    p: [-14.68, -163.25, 0.52],
    at: [-13, -185.18, 8.34],
    pin: [-14.68, -171.35],
    hint: '新旧校区之间的斜路与圆形院落',
  },
  {
    name: '敬师亭湖边木栏',
    label: '湖边木栏',
    p: [-122.34, 114.6, 0.53],
    at: [-119.97, 98.36, 1.923],
    pin: [-122.33, 115.8],
    hint: '隔着湖面望向敬师亭和折桥',
  },
  {
    name: '博学楼首层',
    label: '博学楼',
    p: [-55.61, 39.66, 0.5],
    at: [-53.02, 48.326, 2.26],
    pin: [-55.61, 52.346],
    hint: '上两级台阶进入门廊，往东可到外梯，往西可到玻璃梯',
  },
  {
    name: '乐学楼首层',
    label: '乐学楼下',
    p: [55.1, 39.01, 0.57],
    at: [54.87, 49.21, 2.137],
    pin: [53.41, 46.05],
    hint: '从校道上三级台阶，穿过两侧房间之间的门厅到内庭',
  },
  {
    name: '恒学楼首层',
    label: '恒学楼',
    p: [65.55, 82.31, 0.52],
    at: [66.89, 97.7, 2.284],
    pin: [65.8, 95.47],
    hint: '池塘一侧上三级台阶，往西是外梯，往东是玻璃梯',
  },
  {
    name: '德政楼门厅',
    label: '德政楼',
    p: [0.021, 32.14, 0.46],
    at: [0, 44.021, 3.649],
    pin: [0.02, 45.42],
    hint: '台阶、双层门廊与万有广场',
  },
  {
    name: '崇实楼门廊',
    label: '崇实楼下',
    p: [42.0177, 125.5196, 0.414],
    at: [42.9962, 133.2469, 1.74],
    pin: [42.4221, 127.5558],
    hint: '有题牌的砖柱、白瓷圆柱与伸缩门',
  },
  {
    name: '图书馆阅览区',
    label: '阅览区',
    p: [28.293, 176.741, 0.544],
    at: [18.121, 179.452, 1.732],
    pin: [21.698, 179.06],
    hint: '窗边长桌与弧端书架 · 布局推定',
  },
  {
    name: '饭堂内厅',
    label: '内厅',
    p: [-145.228, -129.66, 0.63],
    at: [-157.44, -133.711, 1.957],
    pin: [-158.43, -130.33],
    hint: '沿主通道向西走到取餐窗，左侧为长桌和圆桌区',
  },
  {
    name: '宿舍样板间',
    label: '床位示意',
    p: [3.674, -54.936, 4.612],
    at: [3.69, -48.69, 5.845],
    pin: [3.673, -51.73],
    hint: '按照片 158 布置 · 房位示意',
    level: true,
  },
  {
    name: '饭堂圆桌区',
    label: '圆桌区',
    p: [-172.2724, -130.7767, 5.158],
    at: [-162.6394, -128.8817, 6.34],
    pin: [-172.2724, -130.7767],
    hint: '沿正门右侧外梯上二楼，向东转入南厅可上三楼 · 布局推定',
    level: true,
  },
  {
    name: '教学区东侧校道',
    label: '东侧小路',
    p: [90.105, 56.19, 0.416],
    at: [94.51, 94.38, 3.746],
    pin: [92.3, 73.6],
    hint: '树阵、路缘与东侧围墙 · 局部参考 165',
  },
  {
    name: '万有楼报告厅',
    label: '报告厅',
    p: [0, 101.117, 0.389],
    at: [-0.341, 104.586, 2.116],
    pin: [0, 99.211],
    hint: '讲台靠承运坛，座席面向北 · 从大台阶两侧进厅',
  },
  {
    name: '万有楼自习室',
    label: '自习室',
    p: [-22.636, 94.24, 0.463],
    at: [-23.431, 104, 1.683],
    pin: [-23.4, 96.6],
    hint: '西翼自习室 · 室内布置推定',
  },
  {
    name: '一体内场',
    label: '一体内场',
    p: [-68.316, -2.65, 0.461],
    at: [-99.47, -2.65, 5.662],
    pin: [-73.161, -2.65],
    hint: '从银柱正门进入 · 舞台朝向推定',
  },
  {
    name: '院士园南侧',
    label: '院士园南',
    p: [42.428, -12.475, 0.461],
    at: [48.19, -11.896, 2.179],
    pin: [31.64, -12.472],
    hint: '靠生活区 · 与北侧步道对称',
  },
  {
    name: '图书馆地库入口',
    label: '地库坡道',
    p: [-10.221, 161.236, 0.394],
    at: [-14.931, 183.18, -1.324],
    pin: [-10.699, 163.348],
    hint: '从综合楼下沿坡道进入地下停车场',
  },
  {
    name: '图书馆地下一层',
    label: '地库 B1',
    p: [-8.496, 188.101, -3.247],
    at: [13.91, 193.73, -1.804],
    pin: [-8.496, 188.101],
    hint: 'B1 · 绿色标识，停车位布置为推定',
  },
  {
    name: '图书馆地下二层',
    label: '地库 B2',
    p: [27.255, 184.51, -6.681],
    at: [4.39, 180.829, -5.243],
    pin: [27.255, 184.51],
    hint: 'B2 · 蓝色标识，可从内梯上楼',
  },
  {
    name: '图书馆三角中庭',
    label: '中庭 3F',
    p: [9.734, 189.321, 8.403],
    at: [17.881, 199.267, 14.57],
    pin: [19.27, 194.099],
    hint: '三层回廊 · 根据设计图复原',
  },
  {
    name: '三层特藏展示区',
    label: '特藏 3F',
    p: [23.45, 180.607, 8.424],
    at: [14.342, 187.715, 11.474],
    pin: [18.35, 182.03],
    hint: '拱廊、吊环灯和临空展柜 · 设计图参考',
  },
  {
    name: '院士园北侧',
    label: '院士园北',
    p: [54.891, 8.787, 0.436],
    at: [45.722, 5.155, 1.513],
    pin: [39.788, 8.424],
    hint: '靠教学区 · 临水石座和方形树池',
  },
  {
    name: '正门右侧入口',
    label: '步行入口',
    p: [91.063, 8.377, 0.343],
    at: [80.878, 8.374, 2.514],
    pin: [81.374, 8.381],
    hint: '面对校门右手边，从银柱和岗亭之间进校',
  },
  {
    name: '足球场东侧围栏',
    label: '场边低栏',
    p: [-119.631, -22.216, 0.382],
    at: [-122.814, -6.74, 1.521],
    pin: [-122.719, -19.992],
    hint: '围栏在最外侧跑道与步道之间',
  },
  {
    name: '篮球场另一侧',
    label: '球场东侧',
    p: [-38.369, -83.628, 0.406],
    at: [-86.218, -57.899, 2.111],
    pin: [-39.16, -78.7],
    hint: '靠宿舍一侧 · 看低栏和出入口',
  },
  {
    name: '乐学楼东侧玻璃楼梯',
    label: '玻璃梯',
    p: [85.06, 45.461, 0.391],
    at: [85.06, 49.91, 3.217],
    pin: [83.355, 45.85],
    hint: '校训墙旁，从一楼拾级而上',
  },
  {
    name: '乐学楼五层东端',
    label: '玻璃梯五楼',
    p: [82.59, 45.461, 16.581],
    at: [80.44, 45.879, 17.872],
    pin: [85.26, 49.63],
    hint: '东端玻璃梯上方，向西进入外廊',
  },
  {
    name: '教学区西直廊 · 博学楼',
    label: '西直廊',
    p: [-28.92, 7.221, 0.403],
    at: [-28.92, 51.21, 3.254],
    pin: [-28.92, 45.886],
    hint: '从一体银柱旁望北，穿过红砖柱廊',
  },
  {
    name: '教学区东直廊 · 乐学楼',
    label: '东直廊',
    p: [29.84, 40.765, 0.398],
    at: [31.43, 73.2, 2.004],
    pin: [32.02, 65.91],
    hint: '从校道入口沿首层穿向恒学楼',
  },
  {
    name: '尔雅楼西门',
    label: '尔雅西门',
    p: [-34.82, -63.90, 0.36],
    at: [-28.12, -63.90, 2.21],
    pin: [-29.21, -63.90],
    hint: '篮球场东侧，沿三级台阶到门廊',
  },
  {
    name: '两舍之间的小卖部',
    label: '小卖部',
    p: [6.43, -79.65, 0.36],
    at: [6.43, -85.47, 1.86],
    pin: [6.43, -85.51],
    hint: '从两舍之间的连廊走进小卖部，店内有货架、冷柜和收银台',
  },
  {
    name: '敬业楼前',
    label: '敬业楼',
    p: [-81.26, -104.53, 0.33],
    at: [-80.61, -112.43, 4.89],
    pin: [-79.5, -113.2],
    hint: '篮球场南侧，望向树荫下的绿色棚顶',
  },
  {
    name: '弧厅与西廊 · 操场方向',
    label: '弧厅转角',
    p: [-65.082, 84.655, .396],
    at: [-45.64, 108.135, 7.36],
    pin: [-54.44, 91.25],
    hint: '沿水泥路经过胸像，右手是弧厅，前方是双层西廊',
  },
  {
    name: '崇实楼二楼 · 东直廊',
    label: '东廊二楼',
    p: [39.326, 111.01, 4.414],
    at: [42.965, 133.5, 5.739],
    pin: [39.326, 111.01],
    hint: '往前直通崇实楼过厅，回头通往万有楼与恒学楼',
  },
];
// The westbound stair and its short turn south into the upstairs doorway.
const diningStairArea = (x, y) =>
  (x > -157.75 && x < -139.75 && y > -120.95 && y < -118.06) ||
  (x > -157.75 && x < -154.65 && y > -122.45 && y <= -120.95);
const diningRoomArea = (x, y) => x > -175.3 && x < -142.19 && y > -136.33 && y < -120.95;
function teachingStair([x, y, z]) {
  if (z < 0 || z >= 21) return null;
  if (x > 81.335 && x < 86.52 && y > 44.135 && y < 50.849) return ['乐学楼', '东侧玻璃梯'];
  if (x > 85.275 && x < 90.396 && y > 87.051 && y < 93.748) return ['恒学楼', '东侧玻璃梯'];
  if (x > -89.33 && x < -83.02 && y > 43.845 && y < 49.745) return ['博学楼', '西侧玻璃梯'];
  if (z >= 19.32) return null;
  if (x > 32.53 && x < 38.59 && y > 41.36 && y < 44.23) return ['乐学楼', '西侧外梯'];
  if (x > 40.53 && x < 46.59 && y > 84.279 && y < 87.409) return ['恒学楼', '西侧外梯'];
  if (x > -38.47 && x < -32.2 && y > 41.34 && y < 44.36) return ['博学楼', '东侧外梯'];
  return null;
}
const eastGalleryX = (y) => 29.84 + Math.max(0, y - 52.42) * (13.11 / 80.98);
const galleryTitle = ([x, y, z]) => {
  if (x > 38.66 && x < 47.24 && y > 124.8 && y < 141.71) {
    if (z < 3.77) return '崇实楼门廊';
    if (y > 131.87 && z < 7.75) return '崇实楼 · 二楼过厅';
  }
  if (Math.abs(x - eastGalleryX(y)) < 2.28 && y > 88.7 && y < 133.6 && z < 10.76)
    return z < 3.75 ? '承运坛 · 东廊下' : z < 7.78 ? '承运坛 · 东直廊二楼' : '东直廊上层';
  if (Math.abs(x + 32.43) < 2.15 && y > 105.6 && y < 122 && z < 10.8)
    return z < 3.76 ? '承运坛 · 西廊下' : z < 7.8 ? '承运坛 · 西廊二楼' : '西廊上层';
  return '';
};
const positionTitle = ([x, y, z]) => {
  // The glass corners overlap the wider road and courtyard labels below.
  const stair = teachingStair([x, y, z]);
  if (stair) return stair.join(' · ');
  if (x > -33.73 && x < -30.86 && y > 90.02 && y < 97.2 && z < 10.74)
    return '万有楼 · 西侧折返梯';
  if (z < 3.5 && y >= 56.42 && y < 91.565) {
    const edge = wanyouStairEdge(x, y);
    if (edge && Math.abs(x) <= edge && Math.abs(x) >= (y >= 89.36 ? 26.16 : 25.14)) {
      return x < 0 ? '万有楼 · 西过厅短阶' : '万有广场 · 东侧台阶';
    }
    if (y >= 84 && onWanyouPlaza(x, y)) return '万有广场';
  }
  if (x > -34.01 && x < -27 && y > 89.15 && y < 105.64 && z < 10.85)
    return z < 3.7 ? '万有楼 · 西侧过厅' : z < 7.85 ? '万有楼 · 二楼西廊' : '万有楼 · 三楼西廊';
  if (x > -27.24 && x < -12.64 && z < 3.5) {
    if (y > 41.57 && y < 44.13) return '德政楼 · 西侧前梯';
    if (y > 54.99 && y < 57) return '德政楼 · 西侧后梯';
  }
  if (x > 20.05 && x < 23.56 && y > 47.38 && y < 49.94 && z > 9.46 && z < 12.02)
    return '德政楼 · 三楼东侧过厅';
  if (Math.abs(x) < 14.35 && y > 86.85 && y < 94.68 && z > 4.43 && z < 7.67)
    return '万有楼 · 大台阶二楼平台';
  // The entrances and the drink stations partially overlap the pond's map bounds.
  if (z >= 0 && z < 3.6) {
    if (x > 38.7 && x < 60.7 && y > 40.52 && y < 45.14) return '乐学楼 · 首层入口';
    if (x > 46.7 && x < 68.7 && y > 83.44 && y < 88.06) return '恒学楼 · 首层入口';
    if (x > -60.25 && x < -39.53 && y > 41.66 && y < 45.14) return '博学楼 · 首层入口';
  }
  if (z >= 4.1 && z < 20.2) {
    const floor = 2 + Math.floor((z - 4.1) / 4.05);
    if (x > 57.89 && x < 60.8 && y > 41.9 && y < 44.43) return '乐学楼 · ' + floor + '楼饮水处';
    if (x > 65.89 && x < 68.8 && y > 84.82 && y < 87.35) return '恒学楼 · ' + floor + '楼饮水处';
    if (x > -60.25 && x < -57.34 && y > 41.89 && y < 44.43) return '博学楼 · ' + floor + '楼饮水处';
  }

  if (
    x > 78 && x < 92.06 && y > 27.62 && y < 46.2 && z < 4 &&
    (y < 44.1 || x > 86.55) &&
    (x < 79.66 || x > 81.42 || y > 30.31) &&
    inCampus(x, y)
  ) return '乐学楼东侧 · 校门旁空地';
  if (x > -116.65 && x <= 78 && y >= 30.69 && y <= 36.61 && z < 3.61)
    return x < -27 ? '博学楼前校道' : x > 28 ? '乐学楼前校道' : '德政楼前校道';
  if (x > -38.13 && x < -35.93 && y > 15.20 && y < 24.63 && z >= 0 && z < 5.2)
    return '第一体育馆 · 北侧楼梯';
  if (x > -38.7 && x < -34.39 && y >= -29.2 && y < 25.66 && z > 4.36 && z < 7.2)
    return '第一体育馆 · 二楼外廊';
  if (x > -32.1 && x < -25.9 && y > 29.3 && y < 40.5 && z >= 3.61 && z < 7.6)
    return '一体与博学楼 · 跨路花廊';
  if (x > 42 && x < 72.8 && y > 58.12 && y < 86.8 && z < 12)
    return '乐学楼与南山楼 · 池塘';
  if (x > -31.86 && x < -26.7 && y > -66.7 && y < -61.2 && z < 4)
    return '尔雅楼 · 西侧大门';
  if (x > -31.2 && x < -27.2 && y > -111 && y < -31 && z >= 4 && z < 7.3)
    return '一体至宿舍 · 二层连廊';
  if (x > -32 && x < 76.9 && y >= -37.9 && y < -32.1 && z < 3.85)
    return '尔雅楼前林荫校道';
  if (x > 1.7 && x < 12 && y > -92.5 && y < -76.4 && z < 5.7)
    return '尔雅楼与新进楼 · 小卖部';
  if (x > -48 && x < -19 && y > 168 && y < 209 && z < 10)
    return '图书馆西北侧 · 地理园';
  if (x > 87.2 && x < 102 && y > 49.6 && y < 112 && z < 16)
    return '教学楼东侧校道';
  if (x > 23.43 && x < 30.45 && y > 47.42 && y < 49.89 && z > 8.1 && z < 11.77)
    return '乐学楼与德政楼 · 三层连廊楼梯';
  if (y > (Math.abs(x) < 9.24 ? 90.3 : 91.63) && y < 105.5 && Math.abs(x) < 30.71 && z < 4.03)
    return Math.abs(x) < 14.15 ? '万有楼报告厅' : '万有楼自习室';
  if (x < -39.51 && x > -106.3 && y > -28.862 && y < 23.533 && z < 17)
    return x > -50.57 && z > 5.34 ? '一体 · 看台' : '一体内场';
  if (z > 94) return '校园上空';
  const gallery = galleryTitle([x, y, z]);
  if (gallery) return gallery;
  if (x > 7 && x < 26.3 && y > 179.28 && y < 188.09 && z > 9.21 && z < 11.95)
    return '图书馆 · 三层特藏展示区';
  if (x > 5.2 && x < 32.4 && y > 186.63 && y < 204.31 && z > 8.84 && z < 25.42)
    return '图书馆 · 三角中庭';
  if (x > -0.361 && x < 4.554 && y > 177.96 && y < 186.78) return '图书馆 · 内楼梯';
  if (y > 161.4 && y < 207 && z < 1.54 && inCarPark(x, y))
    return z < -3.542 ? '图书馆地下二层' : z < -0.45 ? '图书馆地下一层' : '地库坡道';
  if (x > 7.621 && x < 31.2 && y > 170.5 && y < 185.9 && z >= 1.48 && z < 8.28)
    return z > 4.242 ? '图书馆 · 二层阅览区' : '图书馆阅览区';
  if (diningStairArea(x, y) && z < 8.72) return '饭堂 · 操场侧外楼梯';
  if (x > -189 && x < -134 && y > -144 && y < -116.6 && z < 13.4) {
    const dx = x + 165.1, dy = y + 127.6;
    const u = dx * Math.cos(0.075) + dy * Math.sin(0.075);
    const v = dy * Math.cos(0.075) - dx * Math.sin(0.075);
    if (z < 4.24 && u > -21.8 && v > -12.4 && v < 4.03) {
      if (u > 22.4) return '饭堂圆厅';
      if (u < -13.8) return '饭堂一楼 · 后厨示意';
      if (u > -11.5 && u < 0.6 && v < -4.6) return '饭堂一楼 · 圆桌区';
      return u < -10 ? '饭堂一楼 · 取餐窗' : '饭堂内厅';
    }
    if (u > -8.2 && u < 17.4 && v > -14 && v < 4.65 && z > 4.95) {
      if (u > 4.58 && u < 13.8 && v > -8.68 && v < -6.64 && z < 11.4)
        return '饭堂 · 二至三楼内梯';
      if (z > 9.5) return '饭堂三楼 · 布局推定';
      if (v < -6.15) return '饭堂二楼 · 木柱餐区';
    }
  }
  if (diningRoomArea(x, y) && z > 4.85 && z < 9.15)
    return '饭堂圆桌区 · 布局推定';
  if (x > 1.741 && x < 5.611 && y < -43.94 && y > -55.177 && z > 4.39 && z < 7.724) return '宿舍样板间';
  if (x > 85 && x < 103 && y > 45 && y < 114) return '教学区东侧校道';
  if (x > 75 && x < 92 && y > 7.168 && y < 9.57) return '正门右侧步行入口';
  if (x > 78 && Math.abs(y) < 33) return '省实路一号';
  if (x > 10.943 && x < 59.4 && Math.abs(y + 2.024) > 6.272 && Math.abs(y + 2.024) < 15.623)
    return y < -2.024 ? '院士园 · 南侧' : '院士园 · 北侧';
  if (x > 52.7 && y > -21 && y < 20) return x > 64 ? '东门内' : '喷水池';
  if (x > 25 && x <= 52.7 && Math.abs(y + 2.024) < 11) return '石球喷泉';
  if (z > 4.16 && z < 8.12 && x > 7.1 && x < 31.6 && y > 175.71 && y < 190.7) return '图书馆 · 二层阅览区';
  if (x > 33 && x < 94 && y > 146 && y < 229) {
    for (const [cx, cy, angle, w, d] of [[81.38, 164.84, -.15, 9.15, 16.44], [58.11, 201.67, .51, 17.54, 19.94]]) {
      const dx = x - cx, dy = y - cy, c = Math.cos(angle), s = Math.sin(angle);
      if (Math.abs(dx*c + dy*s) < w && Math.abs(dy*c - dx*s) < d) return '图书馆东北侧 · 空地';
    }
  }
  if (y > 169 && x > -61) return x < -14 && y > 182 ? '新楼北花园' : '新综合楼';
  if (x > -64.3 && x < -35 && y > 85.71 && y < 106) return '万有楼 · 弧厅弯道';
  if (Math.hypot(x - 46.62, y - 154.64) < 14.8) return '天象馆';
  if (y > 149 && y < 172 && x > -27 && x < 35) return '新楼前广场';
  if (x < -110 && x > -132 && y > 108 && y < 120) return '敬师亭 · 湖边木栏';
  if (x < -93 && x > -143 && y > 117 && y < 159) return '网球场边 · 生物园';
  if (x > -134 && x < -101 && y > 87.4 && y < 110.4) return '敬师亭与小湖';
  if (x > -60.5 && x < -14 && y > 122 && y < 149 && z > 3.61 && z < 7.3) return '格致楼 · 二层外廊';
  if (x > 50.54 && x < 62.7 && y > 47.15 && y < 57.4 && z > 4.05 && z < 8.25) return '乐学楼 · 二层教室';
  if (x > -81 && x < -70.62 && y > 47.5 && y < 57.35 && z < 4.13) return '博学楼 · 教师办公室';
  if (y > 114 && x < -36 && x > -103) return '格致楼外弧';
  if (y > 124 && x > -99 && x <= -22) return '格致楼';
  if ((y > 129 && y < 151.5 && x > -22 && x < 77) || (y > 119 && y < 142 && x > 39 && x < 90)) return '崇实楼';
  if (y > 105 && Math.abs(x) < 24) return '承运坛';
  if (z < 3.55 && y > 40.41 && y < 89.65) {
    if (Math.abs(x + 28.92) < 2.24) return '西直廊 · 博学楼';
    if (Math.abs(x - eastGalleryX(y)) < 2.24) return '东直廊 · 乐学楼';
  }
  if (z < 3.51 && y > 16.38 && y < 23.7 && Math.abs(x + 28.92) < 3.3) return '一体 · 北侧红砖门廊';
  if (z < 3.51 && y > -29.1 && y < -23.0 && Math.abs(x + 28.92) < 3.3) return '一体 · 南侧红砖门廊';
  if (y > 54 && y < 87.91 && ((x < -26.56 && x > -32.23) || Math.abs(x - eastGalleryX(y)) < 2.21))
    return x > 0 ? '东侧连廊' : '西侧连廊';
  if (y > 84 && x > -32 && x < 31) return '万有楼平台';
  if (y > 52 && x >= -31 && x <= 32) return '万有广场';
  if (y > 84 && y < 102.2 && x > 39.9 && x < 90.55) return z < 3.91 ? '恒学楼首层' : '恒学楼';
  if (y > 59.61 && x > 31 && x < 86) return x < 72 ? '乐学楼与恒学楼内庭' : '教学楼连廊';
  if (y > 43.5 && y < 59.61 && x > 30 && x < 87)
    return z >= 21 ? '乐学楼上方' : z > 3 ? '乐学楼长廊' : '乐学楼首层';
  if (y > 42.41 && y < 59.62 && x < -28 && x > -92) return z < 3.91 ? '博学楼首层' : '博学楼';
  if (y > 36.6 && y < 52.4 && Math.abs(x) < 8.48) return '德政楼门厅';
  if ((y > 35 && y <= 53 && Math.abs(x) < 32) || (x > 21 && x < 38 && y > 36.6 && y < 39))
    return '德政楼';
  if (y > 6 && y < 30.69 && Math.abs(x) < 9) return '北草坪';
  if (x < -143 && y > 95) return '后门';
  if (x < -108 && x > -130 && y > 88 && y < 111) return '敬师亭';
  if (x < -94 && x > -121 && y > 36.6 && y < 83) return '世界冠军林';
  if (x < -117 && x > -123 && y > -163 && y < 74) return '田径场东校道';
  if (x < -36 && x > -111 && y < -38 && y > -99) return '篮球场';
  if (y < 0.156 * x - 151.8)
    return (x + 14.68) ** 2 + (y + 171.35) ** 2 < 372 ? '南侧圆廊' : '南侧扩建区';
  if (y < -112 && x < -116) return '师生饭堂';
  if ((y < -108.1 && x > -116) || (y < -37.9 && x > -32)) return '宿舍区';
  if (x < -222 && y < 59 && y > -90) return '第二体育馆';
  if (x < -120 && y < 78 && y >= -108)
    return Math.abs(x + 169.44) < 34 && Math.abs(y + 18.96) < 53 ? '足球场' : '田径场';
  if (x < -105 && y > 115) return '网球场';
  if (x < -35 && x > -119 && y < -99 && y > -108.1) return '球场南校道';
  if (y >= -38 && y < 18 && x < -12 && x > -112) return '第一体育馆';
  if (x > -33 && x < 28 && y > -26 && y <= 28) return '院士广场';
  if (!inCampus(x, y)) return x > 74 ? '省实路' : '荔湾校区周边';
  return '校园林荫道';
};
const gate = 0,
  overlook = 20;
class Visitor {
  constructor(world) {
    this.world = world;
    this.pos = [0, 0, 0];
    this.feet = [0, 0, 0];
    this.mode = 'walk';
    this.yaw = 0;
    this.pitch = 0;
    this.speed = 1;
    this.vel = [0, 0, 0];
    this.target = [0, 0, 0];
    this.radius = 100;
    this.dist = 0;
    this.stride = 0;
    this.lastSafe = null;
    this.effort = 0;
    this.ground = 0;
    this.contact = false;
    this.go(gate);
  }
  get normalFov() {
    return clamp((2 * Math.atan(0.902 / Math.pow(innerWidth / innerHeight, 0.87))) / DEG, 49, 89);
  }
  setFov(v) {
    this.fov = clamp(v, 21, 101);
  }
  lookAt(q) {
    let v = vSub(q, this.pos);
    this.yaw = yaw2(v[0], v[1]);
    this.pitch = Math.asin(clamp(v[2] / Math.max(0.001, len(v)), -1, 1));
  }
  halt() {
    this.atStill = false;
    this.vel = [0, 0, 0];
    this.contact = false;
    this.effort = 0;
  }
  land(point, cap = point[2] - 0.11, r = 10) {
    let foot = this.world.safeLanding(point[0], point[1], cap, r);
    if (!foot) return false;
    this.feet = foot;
    this.pos = [foot[0], foot[1], foot[2] + eyeLevel];
    this.mode = 'walk';
    this.lastSafe = [...this.pos];
    this.pitch = clamp(this.pitch, -0.53, 0.47);
    this.halt();
    return true;
  }
  go(i) {
    let site = locations[i];
    this.halt();
    this.fov = this.normalFov;
    if (!site.fly && this.land(site.p, site.p[2], 5.8)) this.mode = 'walk';
    else {
      this.mode = 'fly';
      this.pos = site.p.slice();
      this.pos[2] = Math.max(1.78, this.pos[2]);
    }
    this.lookAt(site.at);
    this.lastId = i;
    this.dist = 0;
  }
  groundHere() {
    if (this.mode === 'walk') return true;
    const z = inCarPark(this.pos[0], this.pos[1])
      ? this.pos[2] - 0.14
      : Math.max(0.41, this.pos[2] - 0.17);
    if (this.land(this.pos, z, 8)) return true;
    if (this.land(this.pos, 70, 16)) return true;
    return false;
  }
  fly() {
    this.mode = 'fly';
    this.halt();
  }
  orbit(center, whole = false) {
    this.halt();
    if (whole) {
      this.target = [-70, -5, 6];
      this.radius = Math.min(630, Math.max(322, 362 * Math.sqrt(1.42 / (innerWidth / innerHeight))));
      this.yaw = -2.077;
      this.pitch = -0.63;
      this.fov = this.normalFov;
    } else {
      this.target = center;
      let dir = vSub(center, this.pos);
      this.radius = clamp(len(dir), 2, 790);
      this.lookAt(center);
    }
    this.mode = 'orbit';
    this.orbitEye();
  }
  orbitEye() {
    const min = 0.66;
    this.pitch = clamp(
      this.pitch,
      -1.554,
      Math.asin(clamp((this.target[2] - min) / this.radius, -0.999, 0.999)),
    );
    this.pos = vSub(this.target, vMul(viewDir(this.yaw, this.pitch), this.radius));
    this.pos[2] = Math.max(min, this.pos[2]);
  }
  turn(dx, dy) {
    this.yaw = (this.yaw + dx + TAU) % TAU;
    this.pitch = clamp(this.pitch + dy, -1.55334, 1.55334);
    if (this.mode === 'orbit') this.orbitEye();
  }
  zoom(steps) {
    if (this.mode === 'orbit') {
      this.radius = clamp(this.radius * Math.exp(0.129 * steps), 1.4, 815);
      this.orbitEye();
    } else this.setFov(this.fov * Math.exp(0.083 * steps));
  }
  advance(dt, input) {
    let { x, y, z, spin, tilt, run, slow } = input;
    if (spin || tilt) this.turn(dt * spin * 1.57, dt * tilt * 1.24);
    let f = run ? 2.81 : slow ? 0.38 : 1,
      mag = Math.max(1, Math.hypot(x, y, z));
    x /= mag;
    y /= mag;
    z /= mag;
    if (this.mode === 'orbit') {
      if (x || z) this.turn(x * dt * 0.78 * f, z * dt * 0.62 * f);
      if (y) this.zoom(-y * dt * 6.46 * f);
      return;
    }
    let walk = this.mode === 'walk',
      s = this.speed * f * (walk ? 3.69 : 14.6);
    let k = 1 - Math.exp(-(walk ? 21 : 15) * dt);
    let vec = viewDir(this.yaw, walk ? 0 : this.pitch);
    vec[0] = vec[0] * y + Math.cos(this.yaw) * x;
    vec[1] = vec[1] * y - Math.sin(this.yaw) * x;
    vec[2] = vec[2] * y + z;
    for (let i = 0; i < 3; i++) {
      this.vel[i] = lerp(this.vel[i], s * vec[i], k);
      if (Math.abs(this.vel[i]) < 0.002) this.vel[i] = 0;
    }
    let [dx, dy, dz] = vMul(this.vel, dt);
    if (!walk) {
      this.pos[0] = clamp(this.pos[0] + dx, -542, 439);
      this.pos[1] = clamp(this.pos[1] + dy, -491, 517);
      this.pos[2] = clamp(this.pos[2] + dz, inCarPark(this.pos[0], this.pos[1]) ? -6.542 : 0.57, 444);
      this.dist += Math.hypot(dx, dy, dz);
      return;
    }
    let attempted = Math.hypot(dx, dy),
      travelled = 0;
    if (attempted > 0.00001) {
      travelled = this.world.step(this.feet, dx, dy);
      this.pos[0] = this.feet[0];
      this.pos[1] = this.feet[1];
      this.dist += travelled;
      this.effort = travelled < 0.14 * attempted ? this.effort + dt : 0;
    } else this.effort = 0;
    this.contact = this.effort > 0.45;
    if (this.atStill && !attempted) return;
    this.atStill = false;
    this.pos[2] = lerp(this.pos[2], this.feet[2] + eyeLevel, 1 - Math.exp(-17 * dt));
    if (travelled > 0) this.lastSafe = [...this.pos];
  }
  snapshot() {
    let { mode, pos, feet, yaw, pitch, target, radius, fov } = this;
    return { mode, pos: [...pos], feet: [...feet], yaw, pitch, target: [...target], radius, fov };
  }
  restore(s) {
    Object.assign(this, { ...s, pos: s.pos.slice(), feet: s.feet.slice(), target: s.target.slice() });
    this.halt();
  }
}
