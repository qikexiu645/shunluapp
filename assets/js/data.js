/* =========================================================
   顺路 · 数据层（演示数据，可整体替换为后端接口）
   ========================================================= */
(function () {
  'use strict';

  /*
   * 食堂菜单参考（公开报道整理，非学校官方每日菜单；价格为演示价格）：
   * - 凤凰餐厅“国庆面”：炒面、捞面（台海网 2020-10-01）
   *   https://www.taihainet.com/news/xmnews/szjj/2020-10-01/2432726_3.html
   * - 城院餐厅民族美食文化节：大盘鸡、手抓饭、黄金馕饼、羊排、饺子（厦大后勤集团）
   *   https://hqjt.xmu.edu.cn/info/3652/278522.htm
   * - 城院毕业鱼宴：水煮鱼、剁椒鱼、红烧鱼、糖醋鱼、清蒸鱼、红烧肉等（厦大后勤集团）
   *   https://hqjt.xmu.edu.cn/info/3171/270782.htm
   * - 南区白鹭食堂以厦门本地风味与大众快餐整理。
   */

  const MERCHANTS = [
    {
      id: 'm1',
      name: '南校区 · 白鹭食堂',
      short: '白鹭食堂',
      emoji: '🍜',
      cat: 'canteen',
      catLabel: '食堂',
      rating: 4.7,
      sales: 1860,
      distance: 180,
      eta: 15,
      fee: 2,
      packing: 1,
      tint: 'rgba(255, 92, 51, .14)',
      tags: ['厦门风味', '大众快餐'],
      promo: '满 20 减 3 · 米饭免费续',
      notice: '沙茶面可备注加辣 / 加醋；菜品以当日窗口供应为准',
      badge: '南区',
      groups: ['厦门风味', '大众快餐', '汤面小吃', '饮品'],
      dishes: [
        { id: 'd101', name: '沙茶面', desc: '沙茶汤底、猪肝、瘦肉、豆干，厦门本地味', price: 14, emoji: '🍜', tags: ['招牌', '微辣'], sales: 520, group: '厦门风味', hot: true },
        { id: 'd102', name: '海蛎煎', desc: '海蛎、地瓜粉、鸡蛋，现煎外酥里嫩', price: 12, emoji: '🍳', tags: ['厦门小吃'], sales: 380, group: '厦门风味' },
        { id: 'd103', name: '面线糊', desc: '细面线、大肠、醋肉，配油条更香', price: 8, emoji: '🥣', tags: ['暖胃'], sales: 300, group: '厦门风味' },
        { id: 'd104', name: '同安封肉饭', desc: '封肉软糯、香菇板栗，配米饭和时蔬', price: 16, emoji: '🍛', tags: ['闽南'], sales: 260, group: '大众快餐', hot: true },
        { id: 'd105', name: '米饭', desc: '东北大米，可免费续', price: 2, emoji: '🍚', tags: [], sales: 900, group: '大众快餐' },
        { id: 'd106', name: '红烧肉套餐', desc: '红烧肉、卤蛋、时蔬，家常下饭', price: 15, emoji: '🥩', tags: ['家常'], sales: 340, group: '大众快餐' },
        { id: 'd107', name: '番茄炒蛋', desc: '番茄酸甜、鸡蛋滑嫩，家常必点', price: 7, emoji: '🍅', tags: ['家常'], sales: 480, group: '大众快餐' },
        { id: 'd108', name: '炒时蔬', desc: '当季青菜，蒜蓉清炒', price: 5, emoji: '🥬', tags: [], sales: 420, group: '大众快餐' },
        { id: 'd109', name: '四果汤', desc: '石花膏、阿达子、红豆、仙草，冰镇', price: 8, emoji: '🍧', tags: ['解暑'], sales: 460, group: '饮品', hot: true },
        { id: 'd110', name: '花生汤', desc: '花生软糯、汤色乳白，厦门甜汤', price: 6, emoji: '🥜', tags: ['甜汤'], sales: 210, group: '饮品' },
        { id: 'd111', name: '炒面', desc: '厦门风味炒面，配豆芽、肉丝', price: 10, emoji: '🍝', tags: ['现炒'], sales: 330, group: '汤面小吃' },
        { id: 'd112', name: '酸梅汤', desc: '自制冰镇酸梅汤', price: 5, emoji: '🧃', tags: [], sales: 260, group: '饮品' }
      ]
    },
    {
      id: 'm2',
      name: '北校区 · 凤凰餐厅',
      short: '凤凰餐厅',
      emoji: '🍗',
      cat: 'canteen',
      catLabel: '食堂',
      rating: 4.6,
      sales: 1540,
      distance: 420,
      eta: 18,
      fee: 2.5,
      packing: 1,
      tint: 'rgba(231, 154, 36, .16)',
      tags: ['民族风味', '鱼宴特色'],
      promo: '满 25 减 4 · 二楼风味窗口',
      notice: '大盘鸡 / 手抓饭每日限量；部分菜品为校园活动同款',
      badge: '凤凰',
      groups: ['民族风味', '凤凰一楼', '鱼宴特色', '饮品'],
      dishes: [
        { id: 'd201', name: '大盘鸡拌面', desc: '新疆大盘鸡、土豆、皮带面，微辣', price: 18, emoji: '🍗', tags: ['招牌', '微辣'], sales: 420, group: '民族风味', hot: true },
        { id: 'd202', name: '手抓饭', desc: '羊肉、胡萝卜、葡萄干，油亮喷香', price: 16, emoji: '🍚', tags: ['新疆'], sales: 300, group: '民族风味' },
        { id: 'd203', name: '黄金馕饼', desc: '现烤馕饼，外脆内软，可蘸大盘鸡汤汁', price: 6, emoji: '🫓', tags: ['现烤'], sales: 380, group: '民族风味' },
        { id: 'd204', name: '烤羊排', desc: '孜然烤羊排，外焦里嫩', price: 22, emoji: '🍖', tags: ['限量'], sales: 160, group: '民族风味' },
        { id: 'd205', name: '韭菜猪肉饺子', desc: '皮薄馅足，现包现煮', price: 12, emoji: '🥟', tags: ['手工'], sales: 240, group: '凤凰一楼' },
        { id: 'd206', name: '炒面', desc: '凤凰餐厅国庆面同款，镬气十足', price: 10, emoji: '🍝', tags: ['现炒'], sales: 350, group: '凤凰一楼' },
        { id: 'd207', name: '捞面', desc: '清汤捞面，配青菜与卤蛋', price: 10, emoji: '🍜', tags: [], sales: 280, group: '凤凰一楼' },
        { id: 'd208', name: '麻辣水煮鱼', desc: '鱼片滑嫩，麻辣鲜香，配米饭', price: 18, emoji: '🐟', tags: ['招牌', '麻辣'], sales: 260, group: '鱼宴特色', hot: true },
        { id: 'd209', name: '剁椒鱼块', desc: '剁椒蒸鱼块，鲜辣下饭', price: 16, emoji: '🌶️', tags: ['下饭'], sales: 190, group: '鱼宴特色' },
        { id: 'd210', name: '红烧肉', desc: '肥而不腻，配米饭和青菜', price: 15, emoji: '🥩', tags: ['家常'], sales: 320, group: '凤凰一楼' },
        { id: 'd211', name: '冰可乐', desc: '冰镇 330ml', price: 3.5, emoji: '🥤', tags: [], sales: 600, group: '饮品' }
      ]
    },
    {
      id: 'm4',
      name: '树下咖啡 Tree Coffee',
      short: '树下咖啡',
      emoji: '☕',
      cat: 'drink',
      catLabel: '咖啡',
      rating: 4.9,
      sales: 642,
      distance: 420,
      eta: 22,
      fee: 3,
      packing: .5,
      tint: 'rgba(150, 106, 74, .18)',
      tags: ['手冲精品', '自习首选'],
      promo: '第二杯半价 · 新生 8 折',
      notice: '冰量 / 糖度可在备注中说明',
      badge: '高分',
      groups: ['咖啡', '甜点'],
      dishes: [
        { id: 'd401', name: '生椰拿铁', desc: '厚椰乳 + 双份浓缩，招牌必点', price: 15, orig: 18, emoji: '🥥', tags: ['招牌'], sales: 380, group: '咖啡', hot: true },
        { id: 'd402', name: '冰美式', desc: '深烘豆，清爽回甘', price: 12, emoji: '☕', tags: ['低卡'], sales: 260, group: '咖啡' },
        { id: 'd403', name: '燕麦拿铁', desc: '燕麦奶顺滑，乳糖不耐友好', price: 16, emoji: '🥛', tags: [], sales: 190, group: '咖啡' },
        { id: 'd404', name: '手冲单品', desc: '当日豆单请备注偏好', price: 20, emoji: '🫖', tags: ['精品'], sales: 60, group: '咖啡' },
        { id: 'd405', name: '提拉米苏', desc: '现做冷藏，咖啡酒香', price: 18, emoji: '🍰', tags: ['甜点'], sales: 150, group: '甜点', hot: true },
        { id: 'd406', name: '黄油可颂', desc: '每日现烤，酥到掉渣', price: 10, emoji: '🥐', tags: [], sales: 210, group: '甜点' }
      ]
    },
    {
      id: 'm5',
      name: '茶山派 · 鲜果茶',
      short: '茶山派',
      emoji: '🧋',
      cat: 'drink',
      catLabel: '奶茶',
      rating: 4.8,
      sales: 1580,
      distance: 380,
      eta: 20,
      fee: 2.5,
      packing: .5,
      tint: 'rgba(236, 114, 156, .14)',
      tags: ['鲜果现切', '0 植脂末'],
      promo: '满 15 减 3 · 加料免费',
      notice: '默认七分糖、少冰，可备注调整',
      badge: '热销',
      groups: ['鲜果茶', '奶茶', '加料'],
      dishes: [
        { id: 'd501', name: '满杯百香果', desc: '两颗百香果 + 茉莉绿茶，酸甜爆汁', price: 12, emoji: '🍹', tags: ['招牌'], sales: 640, group: '鲜果茶', hot: true },
        { id: 'd502', name: '杨枝甘露', desc: '芒果、西柚、椰浆，料多到吸不动', price: 18, emoji: '🥭', tags: ['人气'], sales: 520, group: '鲜果茶' },
        { id: 'd503', name: '暴打柠檬茶', desc: '手打香水柠檬，解腻醒神', price: 10, emoji: '🍋', tags: ['低卡'], sales: 480, group: '鲜果茶' },
        { id: 'd504', name: '茉莉奶绿', desc: '茉莉初雪茶底，清甜不腻', price: 14, emoji: '🧋', tags: [], sales: 390, group: '奶茶' },
        { id: 'd505', name: '芋泥波波奶茶', desc: '手捣芋泥 + 黑糖波波', price: 16, emoji: '🍠', tags: ['饱腹'], sales: 300, group: '奶茶' },
        { id: 'd506', name: '加珍珠', desc: '黑糖珍珠一份', price: 2, emoji: '⚫', tags: [], sales: 800, group: '加料' }
      ]
    },
    {
      id: 'm7',
      name: '果切研究所',
      short: '果切研究所',
      emoji: '🍉',
      cat: 'fruit',
      catLabel: '水果',
      rating: 4.9,
      sales: 920,
      distance: 350,
      eta: 18,
      fee: 2,
      packing: 1,
      tint: 'rgba(14, 159, 120, .16)',
      tags: ['现切现装', '冰镇'],
      promo: '满 20 减 4 · 第二份半价',
      notice: '水果每日现切，建议 2 小时内食用',
      badge: '',
      groups: ['鲜果盒', '甜品'],
      dishes: [
        { id: 'd701', name: '冰镇西瓜盒', desc: '麒麟瓜现切，去籽更省心', price: 12, emoji: '🍉', tags: ['招牌'], sales: 520, group: '鲜果盒', hot: true },
        { id: 'd702', name: '芒果双拼', desc: '小台芒 + 椰奶冻', price: 16, emoji: '🥭', tags: [], sales: 260, group: '鲜果盒' },
        { id: 'd703', name: '缤纷果切拼盘', desc: '六种当季水果，一人食刚好', price: 22, emoji: '🍇', tags: ['丰盛'], sales: 180, group: '鲜果盒' },
        { id: 'd704', name: '草莓酸奶杯', desc: '希腊酸奶 + 草莓 + 燕麦脆', price: 18, emoji: '🍓', tags: ['低卡'], sales: 210, group: '甜品' },
        { id: 'd705', name: '椰奶冻', desc: '椰香浓郁，Q 弹不腻', price: 10, emoji: '🥥', tags: [], sales: 160, group: '甜品' }
      ]
    },
    {
      id: 'm8',
      name: '深夜食堂 · 烧烤',
      short: '深夜食堂',
      emoji: '🍢',
      cat: 'night',
      catLabel: '夜宵',
      rating: 4.6,
      sales: 1120,
      distance: 500,
      eta: 26,
      fee: 3,
      packing: 1,
      tint: 'rgba(217, 58, 18, .15)',
      tags: ['营业到 23:30', '炭火现烤'],
      promo: '22:00 后满 30 减 5',
      notice: '夜间 22:00 后配送至宿舍楼下',
      badge: '夜宵',
      groups: ['烤串', '主食', '饮品'],
      dishes: [
        { id: 'd801', name: '烤五花肉串（3 串）', desc: '外焦里嫩，孜然辣椒面', price: 12, emoji: '🍖', tags: ['招牌'], sales: 460, group: '烤串', hot: true },
        { id: 'd802', name: '烤鸡翅（2 只）', desc: '秘制腌料，炭火慢烤', price: 12, emoji: '🍗', tags: [], sales: 380, group: '烤串' },
        { id: 'd803', name: '蒜蓉烤茄子', desc: '整只茄子，蒜蓉粉丝', price: 12, emoji: '🍆', tags: ['素菜'], sales: 210, group: '烤串' },
        { id: 'd804', name: '烤韭菜', desc: '一把 8 串，孜然味足', price: 6, emoji: '🌿', tags: [], sales: 160, group: '烤串' },
        { id: 'd805', name: '炒方便面', desc: '大火快炒，加蛋加肠', price: 10, emoji: '🍝', tags: ['饱腹'], sales: 300, group: '主食' },
        { id: 'd806', name: '冰镇汽水', desc: '北冰洋 330ml', price: 4, emoji: '🥤', tags: [], sales: 420, group: '饮品' }
      ]
    },
    {
      id: 'm9',
      name: '老王炸鸡 · 手作',
      short: '老王炸鸡',
      emoji: '🍗',
      cat: 'night',
      catLabel: '炸物',
      rating: 4.5,
      sales: 760,
      distance: 460,
      eta: 24,
      fee: 3,
      packing: 1,
      tint: 'rgba(221, 146, 28, .17)',
      tags: ['现点现炸', '韩式风味'],
      promo: '满 28 减 4 · 送腌萝卜',
      notice: '炸物现做，高峰期出餐约 15 分钟',
      badge: '',
      groups: ['炸鸡', '小食', '饮品'],
      dishes: [
        { id: 'd901', name: '韩式炸鸡（半只）', desc: '甜辣 / 蜂蜜芥末，二选一备注', price: 28, orig: 32, emoji: '🍗', tags: ['招牌'], sales: 340, group: '炸鸡', hot: true },
        { id: 'd902', name: '鸡米花', desc: '外酥里嫩，配番茄酱', price: 12, emoji: '🍿', tags: [], sales: 290, group: '小食' },
        { id: 'd903', name: '黄金薯条', desc: '粗薯条，撒海苔盐', price: 9, emoji: '🍟', tags: [], sales: 380, group: '小食' },
        { id: 'd904', name: '蜂蜜芥末酱', desc: '蘸什么都好吃', price: 1.5, emoji: '🍯', tags: [], sales: 200, group: '小食' },
        { id: 'd905', name: '冰可乐', desc: '330ml', price: 3, emoji: '🥤', tags: [], sales: 420, group: '饮品' }
      ]
    },
    {
      id: 'm10',
      name: '甜心烘焙坊',
      short: '甜心烘焙',
      emoji: '🧁',
      cat: 'dessert',
      catLabel: '甜品',
      rating: 4.8,
      sales: 530,
      distance: 390,
      eta: 20,
      fee: 2,
      packing: .5,
      tint: 'rgba(236, 114, 156, .16)',
      tags: ['每日现烤', '低糖配方'],
      promo: '满 25 减 3 · 19:00 后 8 折',
      notice: '蛋糕类建议尽快食用，冷藏保存',
      badge: '',
      groups: ['面包', '蛋糕', '饮品'],
      dishes: [
        { id: 'd1001', name: '肉松小贝（4 个）', desc: '海苔肉松 + 沙拉酱，经典回购款', price: 8, emoji: '🥯', tags: ['招牌'], sales: 380, group: '面包', hot: true },
        { id: 'd1002', name: '全麦贝果', desc: '低糖低油，自习早餐好搭档', price: 9, emoji: '🥐', tags: ['低糖'], sales: 210, group: '面包' },
        { id: 'd1003', name: '提拉米苏盒子', desc: '马斯卡彭 + 手指饼干', price: 15, emoji: '🍰', tags: [], sales: 260, group: '蛋糕' },
        { id: 'd1004', name: '巴斯克芝士', desc: '焦香表皮，流心内里', price: 16, emoji: '🧀', tags: ['人气'], sales: 180, group: '蛋糕' },
        { id: 'd1005', name: '冰拿铁', desc: '拼配豆，微苦回甘', price: 13, emoji: '🥤', tags: [], sales: 150, group: '饮品' }
      ]
    }
  ];

  const CATEGORIES = [
    { id: 'all', label: '全部', emoji: '🍽️' },
    { id: 'canteen', label: '食堂', emoji: '🍚' },
    { id: 'drink', label: '奶茶咖啡', emoji: '🧋' },
    { id: 'fruit', label: '水果', emoji: '🍉' },
    { id: 'dessert', label: '甜品', emoji: '🧁' },
    { id: 'night', label: '夜宵', emoji: '🍢' }
  ];

  const BUILDINGS = [
    { id: 'b1', name: '南苑 3 号楼', zone: '南区宿舍', walk: '步行 4 分钟' },
    { id: 'b2', name: '南苑 1 号楼', zone: '南区宿舍', walk: '步行 3 分钟' },
    { id: 'b3', name: '北苑 5 号楼', zone: '北区宿舍', walk: '步行 7 分钟' },
    { id: 'b4', name: '图书馆 3F', zone: '学习区', walk: '步行 6 分钟' },
    { id: 'b5', name: '教学楼 A 座', zone: '教学区', walk: '步行 5 分钟' },
    { id: 'b6', name: '实验楼', zone: '教学区', walk: '步行 8 分钟' },
    { id: 'b7', name: '体育馆', zone: '运动区', walk: '步行 9 分钟' },
    { id: 'b8', name: '大学生活动中心', zone: '生活区', walk: '步行 6 分钟' }
  ];

  const HERO_SLIDES = [
    { tone: 'warm', eyebrow: '顺路 · 校园代拿', title: '食堂排队？\n交给我们', desc: '下单代取，最快 15 分钟送到楼下', cta: '立即点单', emoji: '🍱', act: 'scroll-rec' },
    { tone: 'ink', eyebrow: '南北食堂', title: '白鹭 & 凤凰\n两区都好味', desc: '南区厦门风味，北区民族风味', cta: '去看看', emoji: '🍱', act: 'scroll-rec' },
    { tone: 'mint', eyebrow: '夜间配送', title: '夜宵到 23:30', desc: '烧烤、炸鸡、甜品，深夜也不打烊', cta: '看看夜宵', emoji: '🍢', act: 'night' }
  ];

  const REVIEW_POOL = [
    { name: '林同学', emoji: '🐰', stars: 5, text: '比自己下楼还快，代拿小哥直接送到楼下，汤都没洒，好评！', ago: '2 天前' },
    { name: '吴同学', emoji: '🐻', stars: 5, text: '备注了少辣真的做到啦，包装也很仔细，会回购。', ago: '3 天前' },
    { name: '赵同学', emoji: '🐱', stars: 4, text: '味道很稳，高峰期稍微久了一点点，但代拿费很值。', ago: '5 天前' },
    { name: '陈同学', emoji: '🦊', stars: 5, text: '晚自习点的，送到图书馆门口，不用出楼太爽了。', ago: '1 周前' },
    { name: '周同学', emoji: '🐼', stars: 5, text: '分量很足，价格也适合学生党，宿舍四个人一起点更划算。', ago: '1 周前' },
    { name: '何同学', emoji: '🐨', stars: 4, text: '整体不错，就是排队有点久，感谢代拿同学帮忙催单。', ago: '2 周前' }
  ];

  const HOT_SEARCH = ['沙茶面', '海蛎煎', '大盘鸡', '手抓饭', '四果汤', '果切', '炸鸡'];

  const STATUS = {
    pending: { label: '待接单', pill: '', desc: '正在为你匹配代拿员，请稍候' },
    accepted: { label: '已接单', pill: 'blue', desc: '代拿员正赶往商家，马上取餐' },
    purchased: { label: '已取餐', pill: 'blue', desc: '已购买并取餐，正在赶来' },
    delivering: { label: '配送中', pill: '', desc: '马上送达，请留意手机来电' },
    arrived: { label: '已送达', pill: 'green', desc: '餐品已送达，请下楼取餐' },
    completed: { label: '已完成', pill: 'gray', desc: '感谢使用顺路，期待下次为你服务' },
    cancelled: { label: '已取消', pill: 'gray', desc: '订单已取消，款项将原路退回' }
  };

  const FLOW = ['pending', 'accepted', 'purchased', 'delivering', 'arrived'];

  const TIMELINE_LABELS = {
    pending: '订单已提交 · 等待接单',
    accepted: '代拿员已接单',
    purchased: '已购买 · 正在取餐',
    delivering: '开始配送',
    arrived: '已送达目的地',
    completed: '已确认收货',
    cancelled: '订单已取消'
  };

  const RATING_TAGS = ['准时送达', '态度很好', '包装完好', '沟通顺畅', '下次还点'];

  const STATUSBAR_BATTERY = 92;

  window.ShunluData = {
    MERCHANTS, CATEGORIES, BUILDINGS, HERO_SLIDES,
    REVIEW_POOL, HOT_SEARCH, STATUS, FLOW, TIMELINE_LABELS, RATING_TAGS,
    STATUSBAR_BATTERY
  };
})();
