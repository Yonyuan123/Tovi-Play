// Tovi Play Mandatory 27-Page Interactive Onboarding Tutorial (v4.5.0)
// Page 1 = Cover & Instructions; Pages 2..27 = 26 Complete Feature Guide Pages (zero feature pages removed)
// No skip button. Right-swipe / Back exits entire app (app.terminate) and resumes at max(0, lastPage - 1).
module.exports = function (toviRequire) {
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  var appMod = null;
  try {
    var _am = $app_require$("@app-module/system.app");
    appMod = _am && _am.default ? _am.default : _am;
  } catch (e) {}

  var PAGES = [
    // Page 1: Independent Cover & Reading Notice (NO feature content removed!)
    {
      ch: "阅读须知",
      title: "欢迎来到 Tovi Play",
      b1: "1. 本引导共 27 页，逐项拆解手表端全部核心功能与准确按钮入口，帮你快速掌握多功能商店。",
      b2: "2. 为避免漏看重要功能与安全提示，本教程不可跳过；全部阅读完毕并在末页确认后，本设备将永久不再弹出。",
      b3: "3. 若中途右滑或按返回键，将直接退出应用；下次重新进入时仍会弹出，并自动定位到上次阅读页的上一页。"
    },
    // Chapter 1: Dual Store Overview & Home (Pages 2-5)
    {
      ch: "一 · 双频道总览",
      title: "什么是 Tovi Play？",
      b1: "1. Tovi Play 现已全面升级为「多功能双频道商店」，同时承载两大完整生态：",
      b2: "2. 【RPK 快应用商店】提供经静态扫描与 AI 审核的手表软件、游戏与实用工具。",
      b3: "3. 【个性主题商店】提供原厂及社区表盘、全局中文字体、图标包、头像框、壁纸与个人中心背景。"
    },
    {
      ch: "一 · 双频道总览",
      title: "一键切换两大商店",
      b1: "1. 入口位置：首页顶部居中胶囊切换栏【应用 / 主题】。",
      b2: "2. 点击「应用」进入 RPK 快应用频道；点击「主题」进入个性主题频道，两频道界面完全独立互不干扰。",
      b3: "3. 频道切换自动记忆：下次打开应用会自动停留在你上次使用的频道。"
    },
    {
      ch: "一 · 双频道总览",
      title: "搜索与独立筛选页",
      b1: "1. 入口位置：首页顶部搜索栏，以及搜索栏右侧的【筛选】图标按钮。",
      b2: "2. 点击搜索框可调起手表输入法按名称、包名或创作者检索资源。",
      b3: "3. 点击右侧【筛选】按钮会打开独立全屏筛选页（解决右滑误退出的问题），可清晰选择分类、排序与机型适配。"
    },
    {
      ch: "一 · 双频道总览",
      title: "排行榜与实时热度榜",
      b1: "1. 入口位置：首页快捷入口栏【排行 / 热度榜】按钮。",
      b2: "2. 榜单采用独立整页展示，顶部高亮呈现本周前三名与实时热度值，下方可继续浏览完整排名。",
      b3: "3. 点击榜单中任意一项应用或主题，均可直达对应的作品详情页进行安装、评分或评论。"
    },
    // Chapter 2: Theme Store Ecosystem (Pages 6-11)
    {
      ch: "二 · 个性主题",
      title: "表盘下载与大屏适配",
      b1: "1. 入口位置：切换至【主题】频道 -> 筛选【表盘】-> 点击任意表盘进入详情页。",
      b2: "2. 服务端已针对大屏机型自动等比全屏适配，解决表盘缩在左上角的问题。",
      b3: "3. 点击【下载并立即应用】即可自动下载并写入系统表盘库；已下载的表盘可随时一键启用或清理。"
    },
    {
      ch: "二 · 个性主题",
      title: "全局中文字体管理",
      b1: "1. 入口位置：【主题】频道 -> 筛选【字体】，全库已升级为 7000+ 字扩展字库并严守固件体积安全线。",
      b2: "2. 点击【下载并立即应用】后，重启快应用或切换页面即可全局生效。",
      b3: "3. 删除字体：在详情页或【我的】->【我的主题】点删除，系统会自动切回默认字体并清理残留目录与配置。"
    },
    {
      ch: "二 · 个性主题",
      title: "桌面图标与安全保护",
      b1: "1. 入口位置：【主题】频道 -> 筛选【图标】。",
      b2: "2. ND02 机型可直接下载应用；非 ND02 机型更换第三方图标存在黑屏风险，应用前系统会强制二次确认。",
      b3: "3. 若需恢复原厂桌面图标，可在【我的】或【设置 -> 存储与恢复】一键还原系统默认。"
    },
    {
      ch: "二 · 个性主题",
      title: "头像框与全站展示",
      b1: "1. 入口位置：【主题】频道 -> 筛选【头像框】下载启用，或在【个人主页 -> 佩戴头像框】自由切换。",
      b2: "2. 双轨同步：在手表启用商店头像框会自动同步至云端，官网与手表主页也可手动挑选或卸下。",
      b3: "3. 佩戴后，你的高清透明头像框会在手表和网页端的个人主页、评论区、粉丝列表与消息中心向所有人展示。"
    },
    {
      ch: "二 · 个性主题",
      title: "高清壁纸与相册直装",
      b1: "1. 入口位置：【主题】频道 -> 筛选【壁纸】。",
      b2: "2. 主按钮支持直接写入系统壁纸库；若你的机型不支持直写，点击下方【存相册设壁纸】可一键保存至手表相册。",
      b3: "3. 详情页点击预览图可进入高清大图查看页，方便确认显示细节。"
    },
    {
      ch: "二 · 个性主题",
      title: "个人中心背景库管理",
      b1: "1. 入口位置：【主题】频道 -> 筛选【个人中心背景】，或进入【个人主页 -> 个人中心背景库】。",
      b2: "2. 所有图片均由服务端自动转码为官方同规格 320×360 真 RGBA PNG，彻底告别黑屏与卡顿。",
      b3: "3. 支持新增多套背景并自由切换，系统会永久保留官方原版默认背景，随时可一键还原（仅开放写权限机型生效）。"
    },
    // Chapter 3: RPK App Store & Management (Pages 12-16)
    {
      ch: "三 · 快应用商店",
      title: "RPK 详情与高清截图",
      b1: "1. 入口位置：【应用】频道 -> 点击任意应用进入详情页。",
      b2: "2. 页面完整展示应用图标、包名、版本号、安装包大小、作者与最近更新时间。",
      b3: "3. 下方支持查看最多 10 张应用截图：点击放大、双击全屏、左右切换浏览，助你提前了解应用界面。"
    },
    {
      ch: "三 · 快应用商店",
      title: "4 种 RPK 安装方式",
      b1: "1. 在 RPK 详情页点击【安装应用】，会弹出安装方式选择页（也可在设置中修改默认方式）。",
      b2: "2. 推荐【方式 3 · 本地解压直写】与【方式 4 · 云端分片直写】，直接写入快应用目录，装后重启手表生效且更隐蔽。",
      b3: "3. 【方式 1/2】调用系统原生安装器无需重启，但可能触发系统日志上报，请按需谨慎选用。"
    },
    {
      ch: "三 · 快应用商店",
      title: "我的软件：更新与卸载",
      b1: "1. 入口位置：首页快捷栏【我的】-> 顶部切至【我的软件】。",
      b2: "2. 自动扫描本机已装快应用并检测商店新版（内置严格防降级校验，绝不误推旧版）。",
      b3: "3. 点击任意软件（含未上架商店的本机软件）均会进入自定义详情页，可查看包信息、一键更新或安全卸载。"
    },
    {
      ch: "三 · 快应用商店",
      title: "手表端直传 RPK 上架",
      b1: "1. 入口位置：【应用】频道顶部【上传】图标按钮。",
      b2: "2. 支持双来源：【已装应用打包】直接读取手表已装软件打包上传，或切至【本地 .rpk】扫描磁盘安装包。",
      b3: "3. 自动识别包名、版本号与图标，作者默认当前昵称可修改，并支持调用手表相册多选最多 10 张截图提交审核。"
    },
    {
      ch: "三 · 快应用商店",
      title: "DIY 表盘与直装码",
      b1: "1. 入口位置：【主题】频道 -> 快捷入口【DIY 码】。",
      b2: "2. 你可在电脑或手机访问官网「创作工坊」高度自定义表盘、图标、壁纸与头像框，支持可视化与代码双模式。",
      b3: "3. 生成 6 位直装码后，在手表 DIY 页输入直装码即可秒速拉取并安装你的专属作品。"
    },
    // Chapter 4: Community, Emoji & Messages (Pages 17-20)
    {
      ch: "四 · 社区互动",
      title: "点赞、收藏、评分与催更",
      b1: "1. 入口位置：任意主题或 RPK 详情页中部互动栏。",
      b2: "2. 支持一键点赞、加入收藏（可在首页【收藏】分类快速找回）、1~5 星评分，以及向作者发送【催更】提醒。",
      b3: "3. 下方【多机型实测反馈】可提交你的机型可用/异常状态，帮助其他表友避坑。"
    },
    {
      ch: "四 · 社区互动",
      title: "评论区与 100 枚分类表情",
      b1: "1. 入口位置：任意作品详情页底部【写评论】或点击他人评论下的【回复】按钮。",
      b2: "2. 专属「评论与表情编辑页」内置 100 枚超清 PNG 表情并按 5 大分类分页加载，切换秒开零卡顿。",
      b3: "3. 对他人回复会自动归组到浅灰嵌套框中并支持展开查看更多回复，交流清晰不混乱。"
    },
    {
      ch: "四 · 社区互动",
      title: "输入法表情双向同步",
      b1: "1. 在「评论/简介编辑页」点击任意表情图，该表情会立刻以超清 PNG 形式显示在上方输入框预览中。",
      b2: "2. 点击上方输入框会唤起手表原生输入法，已选表情会自动转译为标准 Emoji 供你在输入法中正常编辑或删除。",
      b3: "3. 退出输入法后预览框会 100% 同步最新文本；发表后手表端以超清 PNG 渲染，网页端自动展示系统原生表情。"
    },
    {
      ch: "四 · 社区互动",
      title: "消息中心与官方公告",
      b1: "1. 入口位置：首页右上角铃铛图标【消息中心】（有未读时会显示红点计数）。",
      b2: "2. 顶部分区汇总【更新公告】与【催更提醒】，下方按时间展示评论回复、点赞关注、审核通知与安全助手提醒。",
      b3: "3. 点击公告或系统通知会进入独立阅读页查看完整正文；点击评论提醒可直达对应作品详情页。"
    },
    // Chapter 5: Profile, Bio, Check-in & Levels (Pages 21-23)
    {
      ch: "五 · 个人中心",
      title: "个人主页与双频道作品",
      b1: "1. 入口位置：首页快捷栏【主页】，或点击任意评论/作品的作者头像进入对方主页。",
      b2: "2. 在创作者主页可查看粉丝数、关注数、获赞总数与认证徽章，并可一键筛选对方的【RPK 应用】或【个性主题】。",
      b3: "3. 出于账号安全，手表识别令牌码仅在本人页面可见，他人无法查看你的识别码。"
    },
    {
      ch: "五 · 个人中心",
      title: "头像、昵称与带表情简介",
      b1: "1. 入口位置：进入本人的【个人主页】即可操作全部个人资料。",
      b2: "2. 支持调用系统原生相册/相机修改头像、进入独立页修改唯一昵称（不允许重名）、佩戴全站可见头像框。",
      b3: "3. 新增【编辑简介】：点击进入专属简介编辑页，同样支持输入文字与 56 枚超清表情，保存后全站即时生效。"
    },
    {
      ch: "五 · 个人中心",
      title: "每日打卡与 Lv1~Lv6",
      b1: "1. 入口位置：首页或个人主页【打卡】按钮。",
      b2: "2. 可查看你加入 Tovi Play 的陪伴天数与当月打卡日历，每日打卡、评论或上传作品均可积累成长经验。",
      b3: "3. 等级徽章（Lv1~Lv6）纯属社区活跃记录，不含任何特权或歧视含义，人人平等交流。"
    },
    // Chapter 6: Security, Settings, Cleaner & Finish (Pages 24-27)
    {
      ch: "六 · 安全与设置",
      title: "绑定官网与手表确认登录",
      b1: "1. 入口位置：首页【绑定】或【设置 -> 账号与安全】查看你的 1 分钟动态二维码与识别码。",
      b2: "2. 官网登录支持三种安全方式：① 摄像头扫 1 分钟动态码；② 账号密码登录；③ 输入识别码触发手表端弹窗确认。",
      b3: "3. 识别码登录时仅当手表打开 Tovi Play 才会弹出授权框；强烈建议在官网绑定 QQ 邮箱或 2FA，开启后登录均强制二次校验。"
    },
    {
      ch: "六 · 安全与设置",
      title: "二级设置与字体外观",
      b1: "1. 入口位置：首页顶部或快捷栏齿轮图标【设置】。",
      b2: "2. 设置页采用清晰的二级分板块结构：外观与字体、下载与安装方式、账号与安全、缓存清理、关于设备等互不拥挤。",
      b3: "3. 在【外观与字体】中可自由切换标准 / 偏大 / 超大三档字号，所有切换项均在独立选择页中带绿色对勾高亮提示。"
    },
    {
      ch: "六 · 安全与设置",
      title: "深度清理与设备信息",
      b1: "1. 入口位置：【设置 -> 存储清理】与【设置 -> 关于设备】。",
      b2: "2. 存储清理可实时查看剩余空间并一键清理缩略图缓存、临时安装包及残留文件，防止手表空间爆满。",
      b3: "3. 【关于设备】完整展示机型代号、固件版本、屏幕分辨率、API 能力矩阵与权限状态，方便排查机型兼容问题。"
    },
    {
      ch: "六 · 准备就绪",
      title: "基础功能指南已完成",
      b1: "1. 你已掌握主题、快应用、分类表情评论、头像框、个人主页与账号安全等基础功能。",
      b2: "2. 反馈交流可加入官方 Tovi Play 反馈群（QQ 群：YOUR_COMMUNITY_GROUP）或小猪的 NovaRpk 反馈群（YOUR_COMMUNITY_GROUP），详情见【设置 -> 关于 Tovi Play】。",
      b3: "3. 接下来继续查看 v5.0.0 全新升级亮点！"
    },
    // v5.0.0 Incremental Update Pages (ver: 2 — Returning v4.x users ONLY see these 3 pages!)
    {
      ver: 2,
      ch: "v5.0 新增 · 一键直达",
      title: "安装后直接打开应用",
      b1: "1. 在「RPK 安装页」安装完成后，页面底部会直接出现【立即打开应用】绿色按钮，一点直达。",
      b2: "2. 已安装应用在详情页顶部同样提供【立即打开应用】按钮，无需退回手表桌面翻找。",
      b3: "3. 你还可在【设置 -> 主题与急救/安装策略】中开启「装完自动打开」偏好。"
    },
    {
      ver: 2,
      ch: "v5.0 新增 · 提速与申诉",
      title: "流畅提速、申诉选作品与跑马灯",
      b1: "1. 表情选择页升级为 5 分页按需渲染，手表打包上传 RPK 升级为低占用流式分片，告别卡顿与忽快忽慢。",
      b2: "2. 所有主题与 RPK 详情页均已标明【作品 ID】，在【作品申诉】页可直接点选你的全部作品，无需手抄编号。",
      b3: "3. 智能跑马灯仅在标题超宽时才平滑滚动；消息中心对点赞、评论、回复、催更与评分全面独立分标提醒。"
    },
    {
      ver: 2,
      ch: "v5.0 新增 · 生态与守护",
      title: "NovaStore 合作与未成年人保护",
      b1: "1. 【设置 -> 合作伙伴 · NovaStore】全新上线：展示小猪打造的 NovaStore，已装可一键打开，未装支持 4 种安装器直装。",
      b2: "2. 平台全面强化儿童手表未成年人安全巡逻与合规防护，全库中文字体同步升级至 7000+ 字。",
      b3: "3. 点击下方按钮即可开启 Tovi Play v5.0.0 之旅；日后随时可在【设置 -> 重温新手教程】再次查阅！"
    }
  ];

  var ALL_TOTAL = PAGES.length;

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        {
          type: "div",
          attr: {},
          classList: ["topBar"],
          children: [
            { type: "text", attr: { value: function () { return this.curCh; } }, classList: ["chPill"] },
            {
              type: "div",
              attr: {},
              classList: ["topRight"],
              children: [
                { type: "text", attr: { value: function () { return (this.pageIdx + 1) + "/" + this.totalPages; } }, classList: ["pgNum"] },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!this.reviewMode; },
                  classList: ["skipBtn"],
                  events: { click: function () { this.exitReview(); } },
                  children: [{ type: "text", attr: { value: "跳过" }, classList: ["skipTxt"] }]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["progBg"],
          children: [
            { type: "div", attr: {}, style: { width: function () { return this.progPx + "px"; } }, classList: ["progFg"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["bodyList"],
          children: [
            {
              type: "list-item",
              attr: { type: "card" },
              classList: ["cardWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return this.curTitle; } }, classList: ["cTitle"] },
                    { type: "text", attr: { value: function () { return this.curB1; } }, classList: ["cBullet"] },
                    { type: "text", attr: { value: function () { return this.curB2; } }, classList: ["cBullet"] },
                    { type: "text", attr: { value: function () { return this.curB3; } }, classList: ["cBullet"] }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["footBar"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["fBtn", this.pageIdx > 0 ? "fPrev" : "fPrevDis"]; },
              events: { click: function () { this.prevPage(); } },
              children: [
                { type: "text", attr: { value: "上一页" }, classList: ["fPrevTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["fBtn", this.isLast ? "fDone" : "fNext"]; },
              events: { click: function () { this.nextOrFinish(); } },
              children: [
                { type: "text", attr: { value: function () { return this.isLast ? (this.reviewMode ? "完成浏览并返回" : "我已全面了解，开启") : "下一页"; } }, classList: ["fNextTxt"] }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { width: "240px", height: "240px", backgroundColor: "#000000", flexDirection: "column" },
      ".topBar": { width: "240px", height: "32px", paddingLeft: "10px", paddingRight: "8px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0E0E12" },
      ".topRight": { flexDirection: "row", alignItems: "center" },
      ".skipBtn": { marginLeft: "6px", paddingLeft: "7px", paddingRight: "7px", height: "20px", borderRadius: "10px", backgroundColor: "#262834", alignItems: "center", justifyContent: "center" },
      ".skipTxt": { fontSize: "10px", fontWeight: "bold", color: "#93C5FD" },
      ".chPill": { fontSize: "12px", fontWeight: "bold", color: "#FF6B4A", lines: 1 },
      ".pgNum": { fontSize: "12px", fontWeight: "bold", color: "#A1A1AA", lines: 1 },
      ".progBg": { width: "240px", height: "3px", backgroundColor: "#1E1F26", flexDirection: "row" },
      ".progFg": { height: "3px", backgroundColor: "#FF6B4A" },
      ".bodyList": { width: "240px", height: "163px", flexDirection: "column" },
      ".cardWrap": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "6px", flexDirection: "column" },
      ".card": { width: "224px", backgroundColor: "#14151B", borderRadius: "14px", padding: "10px", borderWidth: "1px", borderColor: "#262833", flexDirection: "column" },
      ".cTitle": { fontSize: "15px", fontWeight: "bold", color: "#FFFFFF", marginBottom: "6px" },
      ".cBullet": { fontSize: "12px", color: "#D4D4DC", marginBottom: "5px" },
      ".footBar": { width: "240px", height: "42px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0A0A0D" },
      ".fBtn": { height: "32px", borderRadius: "16px", alignItems: "center", justifyContent: "center" },
      ".fPrev": { width: "74px", backgroundColor: "#23252E" },
      ".fPrevDis": { width: "74px", backgroundColor: "#15161B" },
      ".fPrevTxt": { fontSize: "12px", color: "#D4D4DC", fontWeight: "bold" },
      ".fNext": { width: "142px", backgroundColor: "#FF6B4A" },
      ".fDone": { width: "142px", backgroundColor: "#10B981" },
      ".fNextTxt": { fontSize: "12px", color: "#000000", fontWeight: "bold" }
    },
    vm: {
      data: function () {
        return {
          reviewMode: false,
          deltaMode: false,
          activePages: PAGES,
          pageIdx: 0,
          totalPages: ALL_TOTAL,
          progPx: 10,
          isLast: false,
          curCh: PAGES[0].ch,
          curTitle: PAGES[0].title,
          curB1: PAGES[0].b1,
          curB2: PAGES[0].b2,
          curB3: PAGES[0].b3
        };
      },
      onInit: function (params) {
        var self = this;
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "tutorial", ["review"]);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._tutorialPayload) {
          if (def._tutorialPayload.review) rp.review = def._tutorialPayload.review;
          def._tutorialPayload = null;
        }
        self.reviewMode = String(rp.review || "") === "1";
        if (self.reviewMode) {
          self.deltaMode = false;
          self.activePages = PAGES;
          self.totalPages = PAGES.length;
          self.applyPage(0);
          return;
        }
        cache.getPref("tovi_onboard_v450_done", "0", function (oldDone) {
          var isReturning = String(oldDone || "0") === "1";
          self.deltaMode = isReturning;
          if (isReturning) {
            var delta = [];
            for (var k = 0; k < PAGES.length; k++) {
              if (PAGES[k].ver === 2) delta.push(PAGES[k]);
            }
            self.activePages = delta.length ? delta : PAGES;
          } else {
            self.activePages = PAGES;
          }
          self.totalPages = self.activePages.length;
          cache.getPref("tovi_onboard_v500_page", "-1", function (raw) {
            var prev = parseInt(String(raw || "-1"), 10);
            var startIdx = 0;
            if (!isNaN(prev) && prev >= 0) {
              startIdx = Math.max(0, Math.min(self.totalPages - 1, prev - 1));
            }
            self.applyPage(startIdx);
          });
        });
      },
      applyPage: function (idx) {
        var list = this.activePages || PAGES;
        var tot = list.length || 1;
        var i = Math.max(0, Math.min(tot - 1, Number(idx || 0)));
        var p = list[i] || list[0];
        this.pageIdx = i;
        this.totalPages = tot;
        this.isLast = (i >= tot - 1);
        this.progPx = Math.max(8, Math.round(((i + 1) * 240) / tot));
        this.curCh = p.ch;
        this.curTitle = p.title;
        this.curB1 = p.b1;
        this.curB2 = p.b2;
        this.curB3 = p.b3;
        if (!this.reviewMode) {
          cache.setPref("tovi_onboard_v500_page", String(i));
        }
      },
      exitReview: function () {
        bridge.navBack();
      },
      prevPage: function () {
        if (this.pageIdx <= 0) {
          bridge.toast("当前已是第 1 页");
          return;
        }
        this.applyPage(this.pageIdx - 1);
      },
      nextOrFinish: function () {
        var self = this;
        if (!self.isLast) {
          self.applyPage(self.pageIdx + 1);
          return;
        }
        if (self.reviewMode) {
          bridge.toast("已返回设置中心");
          bridge.navBack();
          return;
        }
        cache.setPref("tovi_onboard_v450_done", "1", function () {
          cache.setPref("tovi_onboard_v500_done", "1", function () {
            cache.setPref("tovi_onboard_v500_page", String((self.activePages || PAGES).length - 1), function () {
              bridge.toast("欢迎体验 Tovi Play v5.0.0！");
              bridge.navBack();
            });
          });
        });
      },
      onBackPress: function () {
        if (this.reviewMode) {
          return false;
        }
        cache.setPref("tovi_onboard_v500_page", String(this.pageIdx));
        try {
          if (appMod && appMod.terminate) {
            appMod.terminate();
            return true;
          }
        } catch (e) {}
        return true;
      }
    }
  };
};
