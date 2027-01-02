// Tovi Play Watch v3.9.2 Level-1 Hub -> Level-2 Real-Feature Settings (Zero Useless Diagnostics)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var perf = toviRequire("perfGuard");
  var rpkInst = toviRequire("rpkInstaller");

  var SORT_DEFS = [
    { id: "default", label: "默认推荐", desc: "官方与社区精选综合排序", tag: "推荐" },
    { id: "hot", label: "热门下载", desc: "按全站综合热度由高到低" },
    { id: "rating", label: "五星好评", desc: "优先展示表友高分口碑作品" },
    { id: "newest", label: "最新发布", desc: "第一时间浏览最新上架资源" },
    { id: "size_asc", label: "体积最小", desc: "优先轻量小包，节省手表空间" },
    { id: "size_desc", label: "体积最大", desc: "优先完整大包资源" }
  ];

  var FONT_SCALES = [
    { id: "0", label: "标准字号", desc: "默认紧凑排版，一屏显示更多内容" },
    { id: "1", label: "大字(护眼)", desc: "标题与正文同步加大，更清晰易读", tag: "推荐" },
    { id: "2", label: "特大字号", desc: "超大字体高辨识度，轻松不费眼" }
  ];

  var BOOT_CHANNELS = [
    { id: "last", label: "记住上次频道", desc: "自动回到上次退出时停留的频道", tag: "推荐" },
    { id: "theme", label: "始终进主题", desc: "每次打开直接进入个性主题商店" },
    { id: "rpk", label: "始终进应用", desc: "每次打开直接进入 RPK 快应用商店" }
  ];

  var METHOD_CYCLE = [
    { id: "auto", label: "智能(小3/大4)", desc: "小于1MB本地解压，大包云端分片防闪退", tag: "推荐" },
    { id: "3", label: "方式3·本地直写", desc: "本地解压写入快应用目录，离线友好" },
    { id: "4", label: "方式4·云端分片", desc: "逐文件下载写入，极低内存占用防崩溃" },
    { id: "1", label: "方式1·系统URL", desc: "直接唤起手表系统自带安装器" },
    { id: "2", label: "方式2·缓存系统", desc: "下载缓存后交由系统安装器安装" }
  ];

  var INTERVAL_CYCLE = [
    { id: "30", val: 30, label: "极速(30ms)", desc: "写入最快，适合大内存旗舰手表" },
    { id: "60", val: 60, label: "均衡(60ms)", desc: "速度与稳定性最佳平衡", tag: "推荐" },
    { id: "120", val: 120, label: "稳妥(120ms)", desc: "降低 I/O 负载，老款机型更防闪退" }
  ];

  var INST_TYPE_OPTS = [
    { id: "0", label: "用户应用(0)", desc: "普通用户快应用，支持自由卸载", tag: "推荐" },
    { id: "1", label: "系统应用(1)", desc: "以系统应用标识登记，部分权限更高", tag: "风险", tagTone: "warn" }
  ];

  var PERM_MODE_OPTS = [
    { id: "app", label: "按应用声明", desc: "仅授予 manifest 声明的必要权限", tag: "推荐" },
    { id: "all", label: "全部权限(-1)", desc: "授予全部快应用权限位，便于调试", tag: "风险", tagTone: "warn" }
  ];

  var HUB_ITEMS = [
    { id: "credits", title: "Credit 积分中心", sub: "余额、每日随机签到、活动与明细", ic: "/common/img/ic/credit.png", nav: "credits" },
    { id: "beta", title: "灰度内测通道", sub: "输入8位内测码抢先体验或看已加入内测", ic: "/common/img/ic/beta.png", nav: "beta" },
    { id: "checkin", title: "陪伴日历与打卡", sub: "查看入驻天数、每日打卡与Lv等级", ic: "/common/img/ic/calendar.png", nav: "checkin" },
    { id: "rpkup", title: "手表上传 RPK", sub: "已装应用打包或本地上传+多选截图", ic: "/common/img/ic/upload.png", nav: "rpkup" },
    { id: "filemgr", title: "文件工作台", sub: "MT双栏管理、多格式预览解压、30分闪传", ic: "/common/img/ic/filemgr.png", nav: "filemgr" },
    { id: "appearance", title: "外观与阅读", sub: "字号、动态加载、智能减压、字幕", ic: "/common/img/ic/palette.png" },
    { id: "rpk", title: "RPK 安装策略", sub: "安装方式、装完打开、写入速度", ic: "/common/img/ic/download.png" },
    { id: "theme", title: "主题与急救", sub: "自动应用、兼容过滤、默认还原", ic: "/common/img/ic/diy.png" },
    { id: "storage", title: "存储与清理", sub: "剩余空间、清缓存、快捷启停应用", ic: "/common/img/ic/delete.png" },
    { id: "account", title: "账号与版本", sub: "绑定二维码、主页、更新指南", ic: "/common/img/ic/person.png" },
    { id: "pm_privacy", title: "私信与隐私", sub: "留存条数(50-500)、防打扰与黑名单", ic: "/common/img/ic/lock.png" },
    { id: "partner_nova", title: "合作伙伴", sub: "NovaStore · 小猪打造", ic: "/common/img/about/qq_group.png" },
    { id: "tutorial_review", title: "重温新手教程", sub: "30页全功能指南（支持随时跳过退出）", ic: "/common/img/ic/book.png" },
    { id: "debug", title: "调试与实验功能", sub: "自动化网络/接口检测与高级调试工具", ic: "/common/img/ic/bug.png" },
    { id: "compat", title: "我的手表兼容性", sub: "一键体检本机表盘/图标/字体/RPK支持情况", ic: "/common/img/ic/compat.png", nav: "guide" },
    { id: "device", title: "关于设备", sub: "手表固件、电量、存储与硬件参数", ic: "/common/img/ic/device.png", nav: "device" },
    { id: "legal", title: "法律条款", sub: "用户/隐私/Credit积分/创作者全部协议", ic: "/common/img/ic/legal.png", nav: "legal" },
    { id: "opensource", title: "GitHub 开源仓库", sub: "Yonyuan123/Tovi-Play · AGPL-3.0", ic: "/common/img/ic/file_code.png" },
    { id: "donate", title: "赞赏支持", sub: "微信赞赏码 · 纯自愿无任何回馈", ic: "/common/img/ic/heart_on.png" },
    { id: "about", title: "关于 Tovi Play", sub: "作者介绍、致谢与反馈QQ群", ic: "/common/img/icon.png", nav: "about" }
  ];

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        {
          type: "div",
          attr: {},
          classList: ["header"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.handleBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.headerTitle; } }, classList: ["hTitle"] },
            { type: "div", attr: {}, classList: ["hSpacer"] }
          ]
        },
        // Level 1: 5 Clean Hub Cards
        {
          type: "list",
          attr: {},
          shown: function () { return !this.subPage; },
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "hub" },
              classList: ["hubItem"],
              repeat: { exp: function () { return this.hubItems; }, value: "h" },
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["hubCard"],
                  events: { click: function () { this.openSub(this.h.id, this.h.title); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.h.ic; } }, classList: ["hubIc"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["hubTxt"],
                      children: [
                        { type: "text", attr: { value: function () { return this.h.title; } }, classList: ["hubTitle"] },
                        { type: "text", attr: { value: function () { return this.h.sub; } }, classList: ["hubSub"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                  ]
                }
              ]
            }
          ]
        },
        // Level 2: Focused Sub-Page (Zero shown on list-item — uses repeat [1]/[])
        {
          type: "list",
          attr: {},
          shown: function () { return !!this.subPage; },
          classList: ["scroll"],
          children: [
            // Sub 1: Appearance & Reading
            {
              type: "list-item",
              attr: { type: "sub_app" },
              repeat: { exp: function () { return this.subAppRows; }, value: "sa" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openFontPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "字体大小: " + this.fontScaleLabel; } }, classList: function () { return ["optRowTxt", this.fsCls]; } },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    { type: "text", attr: { value: function () { return "预览效果：当前字体（" + this.fontScaleLabel + "）"; } }, classList: function () { return ["fontPrevTxt", this.fsCls]; } },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleMarquee(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "跑马灯字幕: " + (this.mqOn ? "已开启" : "已关闭(默认)"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.mqOn ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openSubModePicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "字幕方式: " + this.subModeLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openMqSpeedPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "滚动速度: " + this.mqSpeedLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["mqPrevCard"],
                      children: [
                        { type: "text", attr: { value: function () { return "字幕实时预览 (" + this.subModeLabel + (this.mqOn ? (" · " + this.mqSpeedLabel) : "") + ")"; } }, classList: ["mqPrevCap"] },
                        {
                          type: "text",
                          attr: { value: function () { return this.subPreviewText; } },
                          shown: function () { return !this.mqOn; },
                          classList: function () { return ["mqPrevStatic", this.fsCls, this.subMode === "wrap" ? "mqPrevWrap" : "mqPrevLine"]; }
                        },
                        {
                          type: "marquee",
                          attr: {
                            scrollamount: function () { return this.mqScrollAmount; },
                            value: function () { return this.subPreviewRaw; }
                          },
                          shown: function () { return this.mqOn; },
                          classList: function () { return ["mqPrevRoll", this.fsCls]; }
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["mqSpdRow"],
                          children: [
                            {
                              type: "div",
                              attr: {},
                              classList: ["mqSpdBtn"],
                              events: { click: function () { this.stepMqSpeed(-1); } },
                              children: [{ type: "text", attr: { value: "慢一点" }, classList: ["mqSpdBtnTxt"] }]
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.mqSpeedLabel; } },
                              classList: ["mqSpdVal"]
                            },
                            {
                              type: "div",
                              attr: {},
                              classList: ["mqSpdBtn"],
                              events: { click: function () { this.stepMqSpeed(1); } },
                              children: [{ type: "text", attr: { value: "快一点" }, classList: ["mqSpdBtnTxt"] }]
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openBootPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "启动频道: " + this.bootChanLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openSortPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "默认排序: " + this.defaultSortLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleListMode(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "列表加载: " + (this.listMode === "classic" ? "经典翻页" : "动态加载(推荐)"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.listMode === "classic" ? "/common/img/ic/radio_off.png" : "/common/img/ic/check_green.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    { type: "text", attr: { value: function () { return "智能减压引擎: " + this.perfStatusText + "（自动分帧/限流/释放内存）"; } }, classList: ["cardSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleLowData(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "省流无图: " + (this.lowData ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.lowData ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Sub 2: RPK Install Policy
            {
              type: "list-item",
              attr: { type: "sub_rpk" },
              repeat: { exp: function () { return this.subRpkRows; }, value: "sr" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleAntiCrash(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "防崩溃安装: " + (this.antiCrash ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.antiCrash ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    { type: "text", attr: { value: "默认开启低内存防闪退保护；若部分机型无法安装可关闭" }, classList: ["cardSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openMethodPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "默认方式: " + this.defMethodLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openSelfUpdMethodPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "商店更新: " + this.selfUpdMethodLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openIntervalPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "写入速度: " + this.intervalLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openInstallTypePicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "应用类型: " + (this.installType === 1 ? "系统(1)" : "用户(0)"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openPermModePicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "权限授予: " + (this.permMode === "all" ? "全部(-1)" : "按声明"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleAutoClean(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "装完清缓存: " + (this.autoClean ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.autoClean ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Sub 3: Theme & Emergency Restore
            {
              type: "list-item",
              attr: { type: "sub_thm" },
              repeat: { exp: function () { return this.subThmRows; }, value: "st" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleAutoOpenAfterInstall(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "装完自动打开: " + (this.autoOpenAfterInstall ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.autoOpenAfterInstall ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleAutoApply(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "下完自动应用: " + (this.autoApply ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.autoApply ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.toggleCompatOnly(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "仅看本机兼容: " + (this.compatOnly ? "已开" : "已关"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.compatOnly ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    { type: "text", attr: { value: "急救还原默认（防黑屏）" }, classList: ["subLabel"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.doRestore("dial"); } },
                      children: [{ type: "text", attr: { value: "恢复系统默认表盘" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.doRestore("icon"); } },
                      children: [{ type: "text", attr: { value: "恢复默认应用图标" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.doRestore("font"); } },
                      children: [{ type: "text", attr: { value: "恢复系统默认字体" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Sub 4: Storage & Cleanup
            {
              type: "list-item",
              attr: { type: "sub_st" },
              repeat: { exp: function () { return this.subStRows; }, value: "ss" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return this.devLine; } }, classList: ["cardTitle"] },
                    { type: "text", attr: { value: function () { return "存储状态: " + this.spaceText; } }, classList: ["cardSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["priBtn"],
                      events: { click: function () { this.clearAppCache(); } },
                      children: [{ type: "text", attr: { value: "一键清空本地缓存" }, classList: ["priBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.cleanStuckQueue(); } },
                      children: [{ type: "text", attr: { value: function () { return this.cleaningQueue ? "正在深度清理队列..." : "深度清理下载队列"; } }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("clean"); } },
                      children: [{ type: "text", attr: { value: "清理主题配额空间" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("mine", { mode: "rpk" }); } },
                      children: [{ type: "text", attr: { value: "管理与卸载已装应用" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Sub 5: Account & Version
            {
              type: "list-item",
              attr: { type: "sub_acc" },
              repeat: { exp: function () { return this.subAccRows; }, value: "sac" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "Tovi Play v" + TS.APP_VERSION_NAME + " · " + (TS.APP_CHANNEL_LABEL || "正式版"); } }, classList: ["cardTitle"] },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.updInfo && this.updInfo.hasUpdate); },
                      classList: ["updMetaRow"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.updChannelLabel; } },
                          classList: function () { return ["updBadge", this.updIsBeta ? "updBadgeBeta" : "updBadgeStable"]; }
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.updSizeText; } },
                          shown: function () { return !!this.updSizeText; },
                          classList: ["updSizePill"]
                        }
                      ]
                    },
                    { type: "text", attr: { value: function () { return this.updText; } }, classList: ["cardSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["priBtn"],
                      events: { click: function () { this.handleUpdateTap(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.updInfo && this.updInfo.hasUpdate ? "安装新版 v" + this.updInfo.versionName : (this.checkingUpd ? "检查中..." : "检查应用更新"); } }, classList: ["priBtnTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.openSelfUpdMethodPicker(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "更新方式: " + this.selfUpdMethodLabel; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("bind"); } },
                      children: [{ type: "text", attr: { value: "绑定二维码与设备安全" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("author", { token: "SELF", tab: "works" }); } },
                      children: [{ type: "text", attr: { value: "我的创作者主页" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("guide"); } },
                      children: [{ type: "text", attr: { value: "机型兼容与使用指南" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Sub 7: Dedicated Partner Ad Section (Split into 4 compact <list-item> cards — ZERO ACE Lite vertical compression!)
            {
              type: "list-item",
              attr: { type: "sub_nova_1" },
              repeat: { exp: function () { return this.subNovaRows; }, value: "_nv1" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["novaHead"],
                      children: [
                        { type: "image", attr: { src: "/common/img/about/qq_group.png" }, classList: ["novaLogo"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["novaHeadTxt"],
                          children: [
                            { type: "text", attr: { value: "NovaStore" }, classList: ["novaName"] },
                            { type: "text", attr: { value: "v1.0.9 · 快应用商店" }, classList: ["novaTag"] }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["novaAuthorRow"],
                      children: [
                        { type: "image", attr: { src: "/common/img/about/xz.png" }, classList: ["novaAuthorAv"] },
                        { type: "text", attr: { value: "开发者：小猪" }, classList: ["novaAuthorTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_nova_2" },
              repeat: { exp: function () { return this.subNovaRows; }, value: "_nv2" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaCard"],
                  children: [
                    { type: "text", attr: { value: "独立开发者小猪打造的" }, classList: ["novaDescLine"] },
                    { type: "text", attr: { value: "轻量纯净手表应用商店，" }, classList: ["novaDescLine"] },
                    { type: "text", attr: { value: "资源丰富、流畅易用。" }, classList: ["novaDescLine"] },
                    { type: "text", attr: { value: "官网：rtos.xnn.lol" }, classList: ["novaDescUrl"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_nova_3" },
              repeat: { exp: function () { return this.subNovaOpenRows; }, value: "_nv3" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaOpenBtn"],
                  events: { click: function () { this.openNovaStore(); } },
                  children: [{ type: "text", attr: { value: "已安装 · 立即打开" }, classList: ["novaOpenTxt"] }]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_nova_4" },
              repeat: { exp: function () { return this.subNovaRows; }, value: "_nv4" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.novaInstalledPkg ? "选择安装器覆盖更新：" : "未安装 · 选择安装器："; } }, classList: ["novaSecLbl"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["priBtn"],
                      events: { click: function () { this.installNovaWith("3"); } },
                      children: [{ type: "text", attr: { value: "方式3 · 本地直写(推荐)" }, classList: ["priBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.installNovaWith("4"); } },
                      children: [{ type: "text", attr: { value: "方式4 · 云端分片直写" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_nova_5" },
              repeat: { exp: function () { return this.subNovaRows; }, value: "_nv5" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.installNovaWith("1"); } },
                      children: [{ type: "text", attr: { value: "方式1 · 系统安装(URL)" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.installNovaWith("2"); } },
                      children: [{ type: "text", attr: { value: "方式2 · 缓存系统安装" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Level 2: Private Messages & Privacy Settings (Retention + DND + Blacklist)
            {
              type: "list-item",
              attr: { type: "sub_pm_1" },
              repeat: { exp: function () { return this.subPmRows; }, value: "_pm1" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "私信与协作组隐私设置" }, classList: ["cardTitle"] },
                    { type: "text", attr: { value: "全量 AES-256-GCM 密文落盘，可自定义保留条数并管理黑名单。" }, classList: ["cardSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.cyclePmKeep(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "单会话留存: " + this.pmMaxKeep + " 条"; } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["arrIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.togglePmStranger(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "未互关 1+1 打招呼: " + (this.pmAllowStranger ? "允许" : "拒绝"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.pmAllowStranger ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.togglePmNightDnd(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "夜间防打扰(22-7点): " + (this.pmNightDnd ? "已开" : "关闭"); } }, classList: ["optRowTxt"] },
                        { type: "image", attr: { src: function () { return this.pmNightDnd ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } }, classList: ["swIc"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { bridge.navPush("legal", { doc: "pm_protocol" }); } },
                      children: [{ type: "text", attr: { value: "查看《私信与协作组合规协议》" }, classList: ["secBtnTxt"] }]
                    },
                    { type: "text", attr: { value: function () { return "黑名单管理（共 " + this.pmBlacklist.length + " 人）"; } }, classList: ["subLabel"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_pm_blk" },
              repeat: { exp: function () { return this.pmBlockRows; }, value: "bk" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["optRow"],
                      events: { click: function () { this.unblockPmUser(this.bk); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.bk.nickname || this.bk.token; } }, classList: ["optRowTxt"] },
                        { type: "text", attr: { value: "移出" }, classList: ["updBadge", "updBadgeBeta"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Level 2: Open-Source Repository (Settings -> GitHub)
            {
              type: "list-item",
              attr: { type: "sub_open_1" },
              repeat: { exp: function () { return this.subOpenRows; }, value: "_op1" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["novaCard"],
                  events: { click: function () { bridge.toast("GitHub: github.com/Yonyuan123/Tovi-Play"); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["novaHead"],
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/file_code.png" }, classList: ["novaLogo"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["novaHeadTxt"],
                          children: [
                            { type: "text", attr: { value: "Tovi Play 开源" }, classList: ["novaName"] },
                            { type: "text", attr: { value: "GNU AGPL-3.0" }, classList: ["novaTag"] }
                          ]
                        }
                      ]
                    },
                    { type: "text", attr: { value: "GitHub 官方开源地址：" }, classList: ["novaDescLine"] },
                    { type: "text", attr: { value: "github.com/Yonyuan123/Tovi-Play" }, classList: ["novaDescUrl"] },
                    { type: "text", attr: { value: "完整开放手表端、官网与后端源码，" }, classList: ["novaDescLine"] },
                    { type: "text", attr: { value: "欢迎在电脑或手机浏览器访问 Star！" }, classList: ["novaDescLine"] }
                  ]
                }
              ]
            },
            // Level 2: Voluntary WeChat Appreciation (Settings -> Donate)
            {
              type: "list-item",
              attr: { type: "sub_donate_1" },
              repeat: { exp: function () { return this.subDonateRows; }, value: "_dn1" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["donateCard"],
                  children: [
                    { type: "text", attr: { value: "微信扫一扫 · AA永远a" }, classList: ["donateWxTag"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["donateQrBox"],
                      children: [
                        { type: "image", attr: { src: function () { return this.donateQrUrl; } }, classList: ["donateQrImg"] }
                      ]
                    },
                    { type: "text", attr: { value: "手机微信扫码自愿赞赏" }, classList: ["donateSubTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "sub_donate_2" },
              repeat: { exp: function () { return this.subDonateRows; }, value: "_dn2" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["donateWarnCard"],
                  children: [
                    { type: "text", attr: { value: "重要声明 · 纯无偿无回馈" }, classList: ["donateWarnTitle"] },
                    { type: "text", attr: { value: "1. 捐赠不会获得任何回馈，" }, classList: ["donateWarnLine"] },
                    { type: "text", attr: { value: "不送积分、特权或认证徽章。" }, classList: ["donateWarnLine"] },
                    { type: "text", attr: { value: "2. 不赞赏亦可免费使用全站。" }, classList: ["donateWarnLine"] },
                    { type: "text", attr: { value: "3. 未成年人须经家长同意！" }, classList: ["donateWarnLine"] }
                  ]
                }
              ]
            },
            // Level 2: Debug & Experimental Diagnostics Lab
            {
              type: "list-item",
              attr: { type: "sub_dbg" },
              repeat: { exp: function () { return this.subDbgRows; }, value: "_d" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "自动化网络与接口全面检测" }, classList: ["cardTitle"] },
                    { type: "text", attr: { value: function () { return this.diagReport; } }, classList: ["diagBox"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["priBtn"],
                      events: { click: function () { this.runAutoDiagnostics(); } },
                      children: [{ type: "text", attr: { value: function () { return this.diagRunning ? "正在逐项检测..." : "一键运行全面自检"; } }, classList: ["priBtnTxt"] }]
                    },
                    { type: "text", attr: { value: "实验性调试工具箱" }, classList: ["dbgSecTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expUploadDiag(); } },
                      children: [{ type: "text", attr: { value: "上报完整设备诊断快照至云端" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expSyncOfficialHf(); } },
                      children: [{ type: "text", attr: { value: "强制重同步官方原生头像框" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expInspectThemeRaw(); } },
                      children: [{ type: "text", attr: { value: "查看本机主题/字体原始快照" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expTestPkgRead(); } },
                      children: [{ type: "text", attr: { value: "测试 5 级快应用目录读取链" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expResetTutorial(); } },
                      children: [{ type: "text", attr: { value: "重置新手教程标记（调试用）" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.expClearTempCache(); } },
                      children: [{ type: "text", attr: { value: "清空临时缓存（保留手表绑定）" }, classList: ["secBtnTxt"] }]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "32px", height: "32px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".hSpacer": { width: "32px", height: "32px" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "152px", fontSize: "17px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".scroll": { width: "240px", height: "198px" },
      ".hubItem": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "7px" },
      ".hubCard": {
        flexDirection: "row",
        alignItems: "center",
        width: "224px",
        height: "56px",
        paddingLeft: "12px",
        paddingRight: "10px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card
      },
      ".hubIc": { width: "22px", height: "22px" },
      ".hubTxt": { flexDirection: "column", width: "158px", marginLeft: "10px" },
      ".hubTitle": { width: "158px", height: "22px", fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".hubSub": { width: "158px", height: "18px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, lines: 1, textOverflow: "ellipsis", marginTop: "2px" },
      ".diagBox": { width: "204px", fontSize: "11px", color: "#A7F3D0", backgroundColor: "#11161F", borderRadius: "10px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "7px", paddingBottom: "7px", marginTop: "6px", marginBottom: "8px" },
      ".dbgSecTitle": { width: "204px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, marginTop: "10px", marginBottom: "4px" },
      ".arrIc": { width: "14px", height: "14px" },
      ".section": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "10px" },
      ".card": {
        flexDirection: "column",
        alignItems: "center",
        width: "224px",
        paddingTop: "10px",
        paddingBottom: "14px",
        paddingLeft: "8px",
        paddingRight: "8px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card
      },
      ".cardTitle": { width: "204px", fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, marginBottom: "4px" },
      ".cardSub": { width: "204px", fontSize: "13px", color: TS.COLORS.onSurfaceVariant, lines: 3, marginBottom: "6px" },
      ".subLabel": { width: "204px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.primary, marginTop: "10px", marginBottom: "2px" },
      ".priBtn": { justifyContent: "center", alignItems: "center", width: "206px", height: "40px", borderRadius: "14px", backgroundColor: TS.COLORS.primary, marginTop: "6px" },
      ".priBtnTxt": { fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".secBtn": { justifyContent: "center", alignItems: "center", width: "206px", height: "40px", borderRadius: "14px", backgroundColor: TS.COLORS.surfaceHigh, marginTop: "7px", "opacity:active": "0.7" },
      ".secBtnTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody },
      ".optRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "206px", height: "42px", borderRadius: "14px", backgroundColor: TS.COLORS.surfaceHigh, paddingLeft: "12px", paddingRight: "10px", marginTop: "7px", "opacity:active": "0.7" },
      ".optRowTxt": { width: "164px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody, lines: 1, textOverflow: "ellipsis" },
      ".swIc": { width: "18px", height: "18px" },
      ".fontPrevTxt": { width: "204px", color: TS.COLORS.teal, textAlign: "center", marginTop: "6px", marginBottom: "2px" },
      ".mqPrevCard": { flexDirection: "column", alignItems: "center", width: "206px", borderRadius: "12px", backgroundColor: "#11161F", paddingLeft: "8px", paddingRight: "8px", paddingTop: "7px", paddingBottom: "8px", marginTop: "7px" },
      ".mqPrevCap": { width: "190px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginBottom: "4px" },
      ".mqPrevStatic": { width: "190px", color: TS.COLORS.teal, fontWeight: "bold" },
      ".mqPrevLine": { lines: 1, textOverflow: "ellipsis" },
      ".mqPrevWrap": { lines: 2, textOverflow: "ellipsis" },
      ".mqPrevRoll": { width: "190px", height: "24px", color: TS.COLORS.teal, fontWeight: "bold" },
      ".mqSpdRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "190px", marginTop: "6px" },
      ".mqSpdBtn": { justifyContent: "center", alignItems: "center", width: "58px", height: "26px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceDim, "opacity:active": "0.7" },
      ".mqSpdBtnTxt": { fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".mqSpdVal": { width: "68px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.primary, textAlign: "center" },
      ".updMetaRow": { flexDirection: "row", alignItems: "center", width: "204px", marginBottom: "6px" },
      ".updBadge": { fontSize: "11px", fontWeight: "bold", borderRadius: "8px", paddingLeft: "7px", paddingRight: "7px", paddingTop: "2px", paddingBottom: "2px", marginRight: "6px" },
      ".updBadgeStable": { backgroundColor: "#122B20", color: "#4ADE80", borderWidth: "1px", borderColor: "#22C55E" },
      ".updBadgeBeta": { backgroundColor: "#3B280D", color: "#F5B841", borderWidth: "1px", borderColor: "#D97706" },
      ".updSizePill": { fontSize: "11px", fontWeight: "bold", borderRadius: "8px", paddingLeft: "7px", paddingRight: "7px", paddingTop: "2px", paddingBottom: "2px", backgroundColor: TS.COLORS.surfaceHigh, color: TS.COLORS.onSurfaceBody },
      ".novaCard": { flexDirection: "column", alignItems: "center", width: "224px", paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "16px", backgroundColor: TS.COLORS.card },
      ".novaHead": { flexDirection: "row", alignItems: "center", width: "204px", height: "46px", marginBottom: "8px" },
      ".novaLogo": { width: "42px", height: "42px", borderRadius: "10px" },
      ".novaHeadTxt": { flexDirection: "column", justifyContent: "center", width: "150px", height: "44px", marginLeft: "10px" },
      ".novaName": { width: "150px", height: "22px", fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1 },
      ".novaTag": { width: "150px", height: "18px", fontSize: "12px", color: TS.COLORS.teal, marginTop: "2px", lines: 1 },
      ".novaAuthorRow": { flexDirection: "row", alignItems: "center", width: "204px", height: "36px", paddingLeft: "8px", paddingRight: "8px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".novaAuthorAv": { width: "24px", height: "24px", borderRadius: "12px" },
      ".novaAuthorTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, marginLeft: "8px", width: "156px", height: "20px", lines: 1 },
      ".novaDescLine": { width: "204px", height: "22px", fontSize: "14px", color: "#E5E7EB", lines: 1 },
      ".novaDescUrl": { width: "204px", height: "22px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.teal, marginTop: "4px", lines: 1 },
      ".novaSecLbl": { width: "204px", height: "22px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.primary, marginBottom: "4px", lines: 1 },
      ".novaOpenBtn": { justifyContent: "center", alignItems: "center", width: "224px", height: "44px", borderRadius: "16px", backgroundColor: "#10B981" },
      ".novaOpenTxt": { fontSize: "15px", fontWeight: "bold", color: "#000000" },
      ".donateCard": { flexDirection: "column", alignItems: "center", width: "224px", paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "16px", backgroundColor: TS.COLORS.card },
      ".donateWxTag": { width: "204px", height: "22px", fontSize: "13px", fontWeight: "bold", color: "#4ADE80", textAlign: "center", marginBottom: "6px", lines: 1 },
      ".donateQrBox": { justifyContent: "center", alignItems: "center", width: "188px", height: "188px", borderRadius: "14px", backgroundColor: "#FFFFFF" },
      ".donateQrImg": { width: "176px", height: "176px" },
      ".donateSubTxt": { width: "204px", height: "20px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "6px", lines: 1 },
      ".donateWarnCard": { flexDirection: "column", alignItems: "center", width: "224px", paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "16px", backgroundColor: "#2B1F0E", borderWidth: "1px", borderColor: "#D97706" },
      ".donateWarnTitle": { width: "204px", height: "22px", fontSize: "13px", fontWeight: "bold", color: "#FBBF24", marginBottom: "4px", lines: 1 },
      ".donateWarnLine": { width: "204px", height: "20px", fontSize: "12px", color: "#FDE68A", lines: 1 },
      ".fsStd": { fontSize: "14px" },
      ".fsLg": { fontSize: "17px" },
      ".fsXl": { fontSize: "20px" },
      "@MEDIA": [
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          hubItems: HUB_ITEMS,
          subPage: "",
          subAppRows: [],
          subRpkRows: [],
          subThmRows: [],
          subStRows: [],
          subAccRows: [],
          subPmRows: [],
          pmBlockRows: [],
          pmBlacklist: [],
          pmMaxKeep: 200,
          pmAllowStranger: true,
          pmNightDnd: true,
          subNovaRows: [],
          subNovaOpenRows: [],
          subOpenRows: [],
          subDonateRows: [],
          donateQrUrl: cache.DEFAULT_API_BASE + "/assets/donate_qr_watch.png",
          subDbgRows: [],
          novaInstalledPkg: "",
          autoOpenAfterInstall: false,
          diagRunning: false,
          cleaningQueue: false,
          diagReport: "点击下方按钮开始 6 项自动化网络、分发线路、账号态、主题接口与存储自检。",
          headerTitle: "设置中心",
          updInfo: null,
          updChannelLabel: "正式版",
          updIsBeta: false,
          updSizeText: "",
          checkingUpd: false,
          updText: "点击检查 Tovi Play 更新",
          spaceText: "读取中...",
          devLine: "手表设备",
          defaultSort: "default",
          defaultSortLabel: "默认推荐",
          listMode: "dynamic",
          perfStatusText: "流畅低负载",
          lowData: false,
          fontScale: "0",
          fontScaleLabel: "标准",
          fsCls: "fsStd",
          subMode: "head",
          subModeLabel: "只显示前(默认)",
          mqOn: false,
          mqSpeedId: "normal",
          mqSpeedLabel: "适中(25)",
          mqScrollAmount: "25",
          subPreviewRaw: "【Tovi精选】超长手表主题与快应用跑马灯滚动字幕实时调速演示 v" + TS.APP_VERSION_NAME,
          subPreviewText: "【Tovi精选】超长手表主题与快应用…",
          antiCrash: true,
          bootChan: "last",
          bootChanLabel: "记住上次",
          autoApply: true,
          compatOnly: false,
          autoClean: true,
          defMethod: "auto",
          defMethodLabel: "智能(小3/大4)",
          selfUpdMethod: "1",
          selfUpdMethodLabel: "方式1·系统URL",
          writeInterval: 60,
          intervalLabel: "均衡(60ms)",
          installType: 0,
          permMode: "app"
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        this.refreshInfo();
        this._reloadPrefs();
      },
      onShow: function () {
        if (perf && perf.refreshBatteryStatus) perf.refreshBatteryStatus(false);
        if (bridge.startWatchLoginPoller) bridge.startWatchLoginPoller("passive");
        this._reloadPrefs();
      },
      onHide: function () {
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      onDestroy: function () {
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      _reloadPrefs: function () {
        var self = this;
        cache.getPref("tovi_default_sort", "default", function (ds) {
          self.defaultSort = ds || "default";
          self._syncLabels();
        });
        cache.getPref("tovi_list_mode", "dynamic", function (lm) { self.listMode = String(lm) === "classic" ? "classic" : "dynamic"; });
        if (perf && perf.getStatusLabel) self.perfStatusText = perf.getStatusLabel();
        cache.getPref("tovi_low_data", "0", function (ld) { self.lowData = String(ld) === "1"; });
        cache.getPref("tovi_font_scale", "0", function (fs) { self.fontScale = String(fs || "0"); self._syncLabels(); });
        TS.getSubtitlePrefs(cache, function (sp) {
          self.subMode = sp.mode;
          self.subModeLabel = sp.modeLabel;
          self.mqOn = sp.isMarquee;
          self.mqSpeedId = sp.speedId;
          self.mqSpeedLabel = sp.speedLabel;
          self.mqScrollAmount = sp.scrollamount;
          self.subPreviewText = TS.formatSubtitle(self.subPreviewRaw, 12, sp.mode);
        });
        cache.getPref("tovi_boot_channel", "last", function (bc) { self.bootChan = String(bc || "last"); self._syncLabels(); });
        cache.getPref("tovi_auto_apply", "1", function (aa) { self.autoApply = String(aa) !== "0"; });
        cache.getPref("tovi_auto_open_after_install", "0", function (ao) { self.autoOpenAfterInstall = String(ao) === "1"; });
        cache.getPref("tovi_compat_only", "0", function (co) { self.compatOnly = String(co) === "1"; });
        cache.getPref("tovi_rpk_clean_cache", "1", function (cc) { self.autoClean = String(cc) !== "0"; });
        rpkInst.getInstallPrefs(function (p) {
          self.defMethod = p.defaultMethod;
          self.selfUpdMethod = p.selfUpdateMethod || "1";
          self.writeInterval = p.writeInterval;
          self.installType = p.installType;
          self.permMode = p.permMode;
          self.antiCrash = p.antiCrash !== false;
          self._syncLabels();
        });
      },
      _syncSubRows: function () {
        this.subAppRows = this.subPage === "appearance" ? [1] : [];
        this.subRpkRows = this.subPage === "rpk" ? [1] : [];
        this.subThmRows = this.subPage === "theme" ? [1] : [];
        this.subStRows = this.subPage === "storage" ? [1] : [];
        this.subAccRows = this.subPage === "account" ? [1] : [];
        this.subPmRows = this.subPage === "pm_privacy" ? [1] : [];
        this.pmBlockRows = this.subPage === "pm_privacy" ? (this.pmBlacklist || []) : [];
        this.subNovaRows = this.subPage === "partner_nova" ? [1] : [];
        this.subNovaOpenRows = (this.subPage === "partner_nova" && !!this.novaInstalledPkg) ? [1] : [];
        this.subOpenRows = this.subPage === "opensource" ? [1] : [];
        this.subDonateRows = this.subPage === "donate" ? [1] : [];
        this.subDbgRows = this.subPage === "debug" ? [1] : [];
      },
      _syncLabels: function () {
        var i;
        for (i = 0; i < SORT_DEFS.length; i++) if (SORT_DEFS[i].id === this.defaultSort) this.defaultSortLabel = SORT_DEFS[i].label;
        for (i = 0; i < FONT_SCALES.length; i++) if (FONT_SCALES[i].id === this.fontScale) this.fontScaleLabel = FONT_SCALES[i].label;
        this.fsCls = this.fontScale === "2" ? "fsXl" : (this.fontScale === "1" ? "fsLg" : "fsStd");
        for (i = 0; i < BOOT_CHANNELS.length; i++) if (BOOT_CHANNELS[i].id === this.bootChan) this.bootChanLabel = BOOT_CHANNELS[i].label;
        for (i = 0; i < METHOD_CYCLE.length; i++) if (METHOD_CYCLE[i].id === this.defMethod) this.defMethodLabel = METHOD_CYCLE[i].label;
        this.selfUpdMethodLabel = rpkInst.getSelfUpdateMethodDef(this.selfUpdMethod).label;
        this.intervalLabel = this.writeInterval + "ms";
        for (i = 0; i < INTERVAL_CYCLE.length; i++) if (INTERVAL_CYCLE[i].val === this.writeInterval) this.intervalLabel = INTERVAL_CYCLE[i].label;
      },
      openSub: function (id, title) {
        if (id === "tutorial_review") {
          var def = this.$app && this.$app.$def && this.$app.$def.data;
          if (def) def._tutorialPayload = { review: "1" };
          bridge.navPush("tutorial", { review: "1" });
          return;
        }
        var i;
        for (i = 0; i < HUB_ITEMS.length; i++) {
          if (HUB_ITEMS[i].id === id && HUB_ITEMS[i].nav) {
            bridge.navPush(HUB_ITEMS[i].nav);
            return;
          }
        }
        this.subPage = String(id || "");
        this.headerTitle = String(title || "设置");
        this._syncSubRows();
        if (this.subPage === "storage") this.refreshInfo();
        if (this.subPage === "partner_nova") this.checkNovaInstalled();
        if (this.subPage === "pm_privacy") this.loadPmPrivacy();
      },
      loadPmPrivacy: function () {
        var self = this;
        api.getPmPrefs(function (ok, res) {
          if (ok && res && res.prefs) {
            self.pmMaxKeep = Number(res.prefs.maxKeep || 200);
            self.pmAllowStranger = res.prefs.allowStrangerOne !== false;
            self.pmNightDnd = res.prefs.nightDnd !== false;
          }
        });
        api.getBlacklist(function (ok, res) {
          if (ok && res && res.items) {
            self.pmBlacklist = res.items;
            self._syncSubRows();
          }
        });
      },
      cyclePmKeep: function () {
        var self = this;
        var opts = [50, 100, 200, 500];
        var idx = opts.indexOf(Number(self.pmMaxKeep || 200));
        var next = opts[(idx + 1) % opts.length];
        api.savePmPrefs({ maxKeep: next }, function (ok, res, err) {
          if (ok) {
            self.pmMaxKeep = next;
            bridge.toast("单会话保留上限已设为 " + next + " 条");
          } else {
            bridge.toast(api.humanError(res, err, "保存失败"));
          }
        });
      },
      togglePmStranger: function () {
        var self = this;
        var next = !self.pmAllowStranger;
        api.savePmPrefs({ allowStrangerOne: next }, function (ok, res, err) {
          if (ok) {
            self.pmAllowStranger = next;
            bridge.toast(next ? "已允许未互关 1+1 打招呼" : "已关闭未互关私信");
          } else {
            bridge.toast(api.humanError(res, err, "保存失败"));
          }
        });
      },
      togglePmNightDnd: function () {
        var self = this;
        var next = !self.pmNightDnd;
        api.savePmPrefs({ nightDnd: next }, function (ok, res, err) {
          if (ok) {
            self.pmNightDnd = next;
            bridge.toast(next ? "已开启 22:00-07:00 防打扰" : "已关闭夜间防打扰");
          } else {
            bridge.toast(api.humanError(res, err, "保存失败"));
          }
        });
      },
      unblockPmUser: function (bk) {
        var self = this;
        if (!bk || !bk.token) return;
        api.unblockAuthor(bk.token, function (ok, res, err) {
          if (ok) {
            bridge.toast("已将 " + (bk.nickname || "对方") + " 移出黑名单");
            self.loadPmPrivacy();
          } else {
            bridge.toast(api.humanError(res, err, "移出失败"));
          }
        });
      },
      checkNovaInstalled: function () {
        var self = this;
        bridge.hasInstalledApp(["com.xtc.nova.store", "com.xtc.nova.rpkstore"], function (inst, pkg) {
          self.novaInstalledPkg = inst ? String(pkg || "com.xtc.nova.store") : "";
          self._syncSubRows();
        });
      },
      openNovaStore: function () {
        if (!this.novaInstalledPkg) {
          bridge.toast("未检测到 NovaStore，请选择下方方式安装");
          return;
        }
        bridge.launchApp(this.novaInstalledPkg);
      },
      installNovaWith: function (mid) {
        var dlUrl = cache.DEFAULT_API_BASE + "/dl/partner/NovaStore_1.0.9.rpk";
        var appObj = {
          id: "partner_novastore",
          name: "NovaStore",
          packageName: "com.xtc.nova.store",
          versionName: "1.0.9",
          versionCode: 10,
          sizeBytes: 126743,
          rpkUrl: dlUrl,
          rpkFallbackUrl: dlUrl
        };
        bridge.navPush("rpkinstall", { method: String(mid || "3"), appJson: JSON.stringify(appObj) });
      },
      toggleAutoOpenAfterInstall: function () {
        var self = this;
        self.autoOpenAfterInstall = !self.autoOpenAfterInstall;
        cache.setPref("tovi_auto_open_after_install", self.autoOpenAfterInstall ? "1" : "0", function () {
          bridge.toast(self.autoOpenAfterInstall ? "安装完成后将尝试自动打开应用" : "已关闭装完自动打开");
        });
      },
      handleBack: function () {
        if (this.subPage) {
          this.subPage = "";
          this.headerTitle = "设置中心";
          this._syncSubRows();
          return;
        }
        bridge.navBack();
      },
      openStrategyPicker: function (ctx) {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerConfirm = null;
          def._pickerCtx = ctx;
        }
        bridge.navPush("picker", { key: ctx.key });
      },
      openFontPicker: function () {
        this.openStrategyPicker({
          key: "font_scale",
          title: "字体大小",
          sub: "全局生效于手表各阅读页面，点选即实时预览",
          prefKey: "tovi_font_scale",
          current: String(this.fontScale || "0"),
          options: FONT_SCALES
        });
      },
      toggleMarquee: function () {
        var self = this;
        var nextMode = self.mqOn ? "head" : "marquee";
        cache.setPref("tovi_sub_mode", nextMode, function () {
          self._reloadPrefs();
          bridge.toast(nextMode === "marquee" ? "已开启跑马灯滚动字幕" : "已关闭跑马灯（恢复只显示前）");
        });
      },
      openSubModePicker: function () {
        this.openStrategyPicker({
          key: "sub_mode",
          title: "字幕显示方式",
          sub: "支持只显示前、只显示后、首尾保留、跑马灯滚动、多行完整",
          prefKey: "tovi_sub_mode",
          current: String(this.subMode || "head"),
          options: TS.SUBTITLE_MODES
        });
      },
      openMqSpeedPicker: function () {
        this.openStrategyPicker({
          key: "mq_speed",
          title: "跑马灯滚动速度",
          sub: "对应手表固件 marquee scrollamount 参数，返回后可在预览区继续微调",
          prefKey: "tovi_mq_speed",
          current: String(this.mqSpeedId || "normal"),
          options: TS.MARQUEE_SPEEDS
        });
      },
      stepMqSpeed: function (delta) {
        var self = this;
        var arr = TS.MARQUEE_SPEEDS;
        var idx = 1;
        for (var i = 0; i < arr.length; i++) {
          if (arr[i].id === self.mqSpeedId) { idx = i; break; }
        }
        var nextIdx = Math.max(0, Math.min(arr.length - 1, idx + delta));
        var chosen = arr[nextIdx];
        cache.setPref("tovi_mq_speed", chosen.id, function () {
          self.mqSpeedId = chosen.id;
          self.mqSpeedLabel = chosen.label;
          self.mqScrollAmount = chosen.amount;
          if (!self.mqOn) {
            cache.setPref("tovi_sub_mode", "marquee", function () {
              self.subMode = "marquee";
              self.subModeLabel = "跑马灯滚动";
              self.mqOn = true;
              bridge.toast("已启用跑马灯 · " + chosen.label);
            });
          } else {
            bridge.toast("滚动速度已调为 " + chosen.label);
          }
        });
      },
      openBootPicker: function () {
        this.openStrategyPicker({
          key: "boot_channel",
          title: "启动频道策略",
          sub: "设置每次打开 Tovi Play 时默认进入的频道",
          prefKey: "tovi_boot_channel",
          current: String(this.bootChan || "last"),
          options: BOOT_CHANNELS
        });
      },
      openSortPicker: function () {
        this.openStrategyPicker({
          key: "default_sort",
          title: "默认排序策略",
          sub: "设置进入商店大厅后的默认排序方式",
          prefKey: "tovi_default_sort",
          current: String(this.defaultSort || "default"),
          options: SORT_DEFS
        });
      },
      toggleListMode: function () {
        var self = this;
        self.listMode = self.listMode === "classic" ? "dynamic" : "classic";
        cache.setPref("tovi_list_mode", self.listMode, function () {
          bridge.toast(self.listMode === "classic" ? "已切回经典翻页模式" : "已开启双向动态加载");
        });
      },
      toggleLowData: function () {
        var self = this;
        self.lowData = !self.lowData;
        if (perf && perf.syncFlags) perf.syncFlags(undefined, self.lowData);
        cache.setPref("tovi_low_data", self.lowData ? "1" : "0", function () { bridge.toast(self.lowData ? "已开省流无图" : "已关省流模式"); });
      },
      toggleAntiCrash: function () {
        var self = this;
        self.antiCrash = !self.antiCrash;
        cache.setPref("tovi_rpk_anticrash", self.antiCrash ? "1" : "0", function () {
          bridge.toast(self.antiCrash ? "防崩溃安装已开启" : "已关闭防崩溃安装");
        });
      },
      openMethodPicker: function () {
        this.openStrategyPicker({
          key: "rpk_def_method",
          title: "默认安装方式",
          sub: "安装 RPK 时优先推荐的默认安装策略",
          prefKey: "tovi_rpk_def_method",
          current: String(this.defMethod || "auto"),
          options: METHOD_CYCLE
        });
      },
      openSelfUpdMethodPicker: function () {
        this.openStrategyPicker({
          key: "self_upd_method",
          title: "应用更新安装方式",
          sub: "更新 Tovi Play 自身时使用的安装方式，可选免官方接口直写",
          prefKey: "tovi_self_upd_method",
          current: String(this.selfUpdMethod || "1"),
          options: rpkInst.SELF_UPDATE_METHODS
        });
      },
      openIntervalPicker: function () {
        this.openStrategyPicker({
          key: "rpk_interval",
          title: "写入速度策略",
          sub: "调整分片写入间隔以兼顾速度与防崩溃",
          prefKey: "tovi_rpk_interval",
          current: String(this.writeInterval || 60),
          options: INTERVAL_CYCLE
        });
      },
      openInstallTypePicker: function () {
        this.openStrategyPicker({
          key: "rpk_inst_type",
          title: "应用安装类型",
          sub: "决定写入 package.json 时的应用类型标识",
          prefKey: "tovi_rpk_inst_type",
          current: String(this.installType === 1 ? "1" : "0"),
          options: INST_TYPE_OPTS
        });
      },
      openPermModePicker: function () {
        this.openStrategyPicker({
          key: "rpk_perm_mode",
          title: "权限授予策略",
          sub: "安装快应用时授予系统权限的范围",
          prefKey: "tovi_rpk_perm_mode",
          current: String(this.permMode || "app"),
          options: PERM_MODE_OPTS
        });
      },
      toggleAutoClean: function () {
        var self = this;
        self.autoClean = !self.autoClean;
        cache.setPref("tovi_rpk_clean_cache", self.autoClean ? "1" : "0", function () { bridge.toast(self.autoClean ? "装完自动清缓存" : "保留临时缓存"); });
      },
      toggleAutoApply: function () {
        var self = this;
        self.autoApply = !self.autoApply;
        cache.setPref("tovi_auto_apply", self.autoApply ? "1" : "0", function () { bridge.toast(self.autoApply ? "下完将自动应用主题" : "下完仅保存不自动应用"); });
      },
      toggleCompatOnly: function () {
        var self = this;
        self.compatOnly = !self.compatOnly;
        cache.setPref("tovi_compat_only", self.compatOnly ? "1" : "0", function () { bridge.toast(self.compatOnly ? "已开启仅看本机兼容" : "已显示全部机型作品"); });
      },
      clearAppCache: function () {
        var self = this;
        cache.writeCatalogCache({ items: [] }, function () {
          bridge.toast("本地缓存已彻底清空");
          self.refreshInfo();
        });
      },
      cleanStuckQueue: function () {
        var self = this;
        if (self.cleaningQueue) return;
        self.cleaningQueue = true;
        bridge.cleanDownloadQueue(function (ok, msg) {
          self.cleaningQueue = false;
          bridge.toast(String(msg || (ok ? "队列清理完成" : "清理失败")));
          self.refreshInfo();
        });
      },
      refreshInfo: function () {
        var self = this;
        bridge.getSpaceInfo(function (ok, sp) {
          self.spaceText = (ok && sp && sp.totalKb > 0) ? (Math.floor(sp.freeKb / 1024) + "MB 可用") : "系统存储正常";
        });
        bridge.getWatchAndDeviceInfo(function (info) {
          self.devLine = (info && info.model ? info.model : "手表") + " · " + (info && info.firmware ? info.firmware : "-");
        });
      },
      checkUpdate: function () {
        var self = this;
        if (self.checkingUpd) return;
        self.checkingUpd = true;
        self.updText = "正在检查更新...";
        api.checkAppUpdate(TS.APP_VERSION_CODE, function (ok, res, err) {
          self.checkingUpd = false;
          if (!ok || !res) { self.updText = api.humanError(res, err, "检查更新失败"); return; }
          self.updInfo = res;
          var rm = TS.formatReleaseMeta(res);
          self.updChannelLabel = rm.channelLabel;
          self.updIsBeta = rm.isBeta;
          self.updSizeText = rm.sizeLabel ? ("大小 " + rm.sizeLabel) : "";
          self.updText = res.hasUpdate
            ? ("新版 v" + rm.versionName + "（" + rm.channelLabel + (rm.sizeLabel ? (" · " + rm.sizeLabel) : "") + "）：" + (res.changelog || ""))
            : ("已是最新版本 (v" + TS.APP_VERSION_NAME + " " + (TS.APP_CHANNEL_LABEL || "正式版") + ")");
        });
      },
      handleUpdateTap: function () {
        var self = this;
        if (self.updInfo && self.updInfo.hasUpdate) {
          self.updText = "正在使用「" + self.selfUpdMethodLabel + "」启动更新...";
          bridge.installRpkUpdate(self.updInfo, function (st) { self.updText = String(st || ""); }, function (ok, msg) {
            self.updText = ok ? String(msg || "已安装新版，请完全退出后重进生效") : String(msg || "");
            bridge.toast(self.updText);
          });
          return;
        }
        self.checkUpdate();
      },
      doRestore: function (kind) {
        bridge.restoreDefault(kind, function (ok, msg) { bridge.toast(msg); });
      },
      runAutoDiagnostics: function () {
        var self = this;
        if (self.diagRunning) return;
        self.diagRunning = true;
        var lines = [];
        function pushLine(t) {
          lines.push(t);
          self.diagReport = lines.join("\n");
        }
        pushLine("[1/6] 检测主服务器连通性与延迟...");
        var t0 = Date.now();
        api.checkHealth(function (hok, hres, herr) {
          var ms = Date.now() - t0;
          lines[0] = hok ? ("✔ 主服务器正常 (" + ms + "ms)") : ("✘ 主服务器异常: " + api.humanError(hres, herr, ""));
          pushLine("[2/6] 检测高速资源分发线路...");
          var t1 = Date.now();
          api.probeRawUrl(cache.DEFAULT_DL_BASE + "/dial/559.zip", function (cok, ccode) {
            lines[1] = cok ? ("✔ 资源分发线路正常 (" + (Date.now() - t1) + "ms)") : ("✘ 分发线路异常(" + String(ccode || "超时") + ")");
            pushLine("[3/6] 检测账号认证与资料接口...");
            api.getProfile(function (pok, pres, perr) {
              lines[2] = (pok && pres && pres.ok) ? ("✔ 账号接口正常 (" + String((pres.profile && pres.profile.nickname) || "已登录") + ")") : ("✘ 账号态异常: " + api.humanError(pres, perr, ""));
              pushLine("[4/6] 检测手表原生主题接口...");
              bridge.getThemeState(function (tok, tst) {
                if (tok && tst) {
                  var dCnt = (tst.tsDialList || []).length;
                  var fCnt = (tst.tsFontList || []).length;
                  var hCnt = (tst.tsHeadFrameList || []).length;
                  lines[3] = "✔ 原生主题正常 (表盘" + dCnt + "/字体" + fCnt + "/框" + hCnt + ")";
                } else {
                  lines[3] = "✘ 原生主题接口受限或不可用";
                }
                pushLine("[5/6] 测试 5 级快应用列表读取...");
                cache.readQuickAppPackageJson(function (qok, qlist, qtier) {
                  lines[4] = qok ? ("✔ 快应用读取成功 (" + (qlist ? qlist.length : 0) + "个·" + String(qtier || "OK") + ")") : "✘ 本机未开放 package.json 读取";
                  pushLine("[6/6] 检测手表剩余可用存储...");
                  bridge.getSpaceInfo(function (sok, sp) {
                    lines[5] = (sok && sp && sp.totalKb > 0) ? ("✔ 剩余存储 " + Math.floor(sp.freeKb / 1024) + "MB / 总" + Math.floor(sp.totalKb / 1024) + "MB") : "✔ 存储状态正常";
                    self.diagReport = lines.join("\n");
                    self.diagRunning = false;
                    bridge.toast("6 项自动化全面检测完成");
                  });
                });
              });
            });
          });
        });
      },
      expUploadDiag: function () {
        var self = this;
        self.diagReport = "正在采集设备硬件、能力探测与主题摘要并上传至云端...";
        bridge.runFullDiag(function (ok, msg) {
          self.diagReport = ok ? ("✔ 云端诊断快照已上报：" + String(msg || "成功")) : ("✘ 上报失败：" + String(msg || "网络异常"));
          bridge.toast(ok ? "诊断快照已上报云端" : "上报失败，请检查网络");
        });
      },
      expSyncOfficialHf: function () {
        var self = this;
        self.diagReport = "正在调用 xtcMod.getAvatarFrame 强制重同步官方头像框...";
        bridge.syncOfficialAvatarFrame(true, function (ok, res) {
          self.diagReport = ok ? ("✔ 官方头像框同步成功\n" + String(res || "")) : "✘ 本机未检测到官方头像框或读取失败";
          bridge.toast(ok ? "官方头像框已同步至全站" : "未检测到官方头像框");
        });
      },
      expInspectThemeRaw: function () {
        var self = this;
        self.diagReport = "正在读取本机主题与字体原始状态...";
        bridge.getRawThemeSummary(function (ok, sum) {
          if (ok && sum) {
            self.diagReport = "本机原始主题摘要:\n" + String(typeof sum === "string" ? sum : JSON.stringify(sum)).slice(0, 260);
          } else {
            self.diagReport = "读取原始主题摘要失败或本机未返回数据";
          }
        });
      },
      expTestPkgRead: function () {
        var self = this;
        self.diagReport = "正在测试 5 级 package.json 读取链路...";
        cache.readQuickAppPackageJson(function (ok, list, tier) {
          if (ok) {
            self.diagReport = "✔ 读取成功！命中层级: " + String(tier || "标准") + "\n共发现 " + (list ? list.length : 0) + " 个已装快应用。";
            bridge.toast("快应用读取测试成功");
          } else {
            self.diagReport = "✘ 5 级读取均未命中，该机型固件未开放快应用目录读权限。";
            bridge.toast("本机型未开放目录读权限");
          }
        });
      },
      expResetTutorial: function () {
        cache.setPref("tovi_onboard_v500_done", "0", function () {
          cache.setPref("tovi_onboard_v500_page", "-1", function () {
            cache.setPref("tovi_onboard_v450_done", "0", function () {
              bridge.toast("已重置教程标记，下次重启首页将弹出新手教程");
            });
          });
        });
      },
      expClearTempCache: function () {
        cache.setPref("tovi_synced_official_hf", "", function () {
          cache.clearCatalogCache(function () {
            bridge.toast("已清理临时缓存（手表绑定状态已安全保留）");
          });
        });
      }
    }
  };
};
