// Tovi Play Watch "关于" Page (Modeled after NovaStore)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var bridge = toviRequire("xtcBridge");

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
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: "关于 Tovi Play" }, classList: ["hTitle"] },
            { type: "div", attr: {}, classList: ["hSpacer"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            // App Brand Card
            {
              type: "list-item",
              attr: { type: "brand" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["brandCard"],
                  children: [
                    { type: "image", attr: { src: "/common/img/icon.png" }, classList: ["logoImg"] },
                    { type: "text", attr: { value: "Tovi Play" }, classList: ["brandName"] },
                    { type: "text", attr: { value: function () { return "版本 v" + TS.APP_VERSION_NAME + " · " + (TS.APP_CHANNEL_LABEL || "正式版"); } }, classList: ["brandVer"] }
                  ]
                }
              ]
            },
            // Author & Co-Creator Side-by-Side Avatars (Left: AA永远a, Right: 小猪)
            {
              type: "list-item",
              attr: { type: "devs" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "作者与特别致谢" }, classList: ["cardTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["avRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["avCol"],
                          children: [
                            { type: "image", attr: { src: "/common/img/about/aa.png" }, classList: ["avImg"] },
                            { type: "text", attr: { value: "AA永远a" }, classList: ["avName"] },
                            { type: "text", attr: { value: "项目作者" }, classList: ["avRole"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["avCol"],
                          children: [
                            { type: "image", attr: { src: "/common/img/about/xz.png" }, classList: ["avImg"] },
                            { type: "text", attr: { value: "小猪" }, classList: ["avName"] },
                            { type: "text", attr: { value: "特别致谢" }, classList: ["avRole"] }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // Thanks List: Gemini 4 + 小猪
            {
              type: "list-item",
              attr: { type: "thanks" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "感谢列表" }, classList: ["cardTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["creditRow"],
                      children: [
                        { type: "image", attr: { src: "/common/img/about/gemini4.png" }, classList: ["creditIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["creditTxt"],
                          children: [
                            { type: "text", attr: { value: "Gemini 4" }, classList: ["creditName"] },
                            { type: "text", attr: { value: "核心架构与技术支持" }, classList: ["creditSub"] }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["creditRow"],
                      children: [
                        { type: "image", attr: { src: "/common/img/about/xz.png" }, classList: ["creditIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["creditTxt"],
                          children: [
                            { type: "text", attr: { value: "小猪" }, classList: ["creditName"] },
                            { type: "text", attr: { value: "实机测试与社区共建" }, classList: ["creditSub"] }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // Official GitHub Open-Source Repository Card
            {
              type: "list-item",
              attr: { type: "github_os" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["qqCardSub"],
                  events: { click: function () { bridge.toast("GitHub: github.com/Yonyuan123/Tovi-Play"); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/file_code.png" }, classList: ["qqLogo"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["creditTxt"],
                      children: [
                        { type: "text", attr: { value: "GitHub 开源仓库 (AGPL-3.0)" }, classList: ["qqTitle"] },
                        { type: "text", attr: { value: "Yonyuan123/Tovi-Play" }, classList: ["qqNumSub"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Official Tovi Play Feedback QQ Group Card
            {
              type: "list-item",
              attr: { type: "qq_tovi" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["qqCard"],
                  events: { click: function () { bridge.toast("Tovi Play反馈群: YOUR_COMMUNITY_GROUP"); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/icon.png" }, classList: ["qqLogo"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["creditTxt"],
                      children: [
                        { type: "text", attr: { value: "Tovi Play反馈群" }, classList: ["qqTitle"] },
                        { type: "text", attr: { value: "YOUR_COMMUNITY_GROUP" }, classList: ["qqNum"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Partner XiaoZhu Feedback QQ Group Card
            {
              type: "list-item",
              attr: { type: "qq" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["qqCardSub"],
                  events: { click: function () { bridge.toast("小猪的 NovaRpk 反馈群: YOUR_COMMUNITY_GROUP"); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/about/qq_group.png" }, classList: ["qqLogo"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["creditTxt"],
                      children: [
                        { type: "text", attr: { value: "小猪的 NovaRpk 反馈群" }, classList: ["qqTitle"] },
                        { type: "text", attr: { value: "YOUR_COMMUNITY_GROUP" }, classList: ["qqNumSub"] }
                      ]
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
      ".page": { width: "240px", height: "240px", flexDirection: "column", backgroundColor: TS.C.bg },
      ".header": { width: "240px", height: "42px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.C.bg },
      ".hBtn": { width: "32px", height: "32px", borderRadius: "16px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".hSpacer": { width: "32px", height: "32px" },
      ".ic18": { width: "16px", height: "16px" },
      ".hTitle": { fontSize: "19px", fontWeight: "bold", color: TS.C.text },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "10px" },
      ".brandCard": { width: "224px", borderRadius: "18px", backgroundColor: TS.C.surface, paddingTop: "14px", paddingBottom: "14px", flexDirection: "column", alignItems: "center" },
      ".logoImg": { width: "54px", height: "54px", borderRadius: "14px" },
      ".brandName": { fontSize: "21px", fontWeight: "bold", color: TS.C.text, marginTop: "8px" },
      ".brandVer": { fontSize: "13px", color: TS.C.sub, marginTop: "4px" },
      ".card": { width: "224px", borderRadius: "18px", backgroundColor: TS.C.surface, paddingTop: "12px", paddingBottom: "12px", paddingLeft: "12px", paddingRight: "12px", flexDirection: "column" },
      ".cardTitle": { fontSize: "15px", fontWeight: "bold", color: TS.C.accent, marginBottom: "8px" },
      ".avRow": { width: "200px", flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
      ".avCol": { width: "92px", flexDirection: "column", alignItems: "center", paddingTop: "6px", paddingBottom: "6px", borderRadius: "14px", backgroundColor: TS.C.surface2 },
      ".avImg": { width: "56px", height: "56px", borderRadius: "28px" },
      ".avName": { fontSize: "15px", fontWeight: "bold", color: TS.C.text, marginTop: "6px" },
      ".avRole": { fontSize: "12px", color: TS.C.sub, marginTop: "2px" },
      ".creditRow": { width: "200px", flexDirection: "row", alignItems: "center", paddingTop: "6px", paddingBottom: "6px" },
      ".creditIc": { width: "36px", height: "36px", borderRadius: "18px", marginRight: "10px" },
      ".creditTxt": { width: "154px", flexDirection: "column" },
      ".creditName": { fontSize: "16px", fontWeight: "bold", color: TS.C.text },
      ".creditSub": { fontSize: "12px", color: TS.C.sub, marginTop: "2px" },
      ".qqCard": { width: "224px", borderRadius: "18px", backgroundColor: TS.C.surface2, paddingTop: "12px", paddingBottom: "12px", paddingLeft: "14px", paddingRight: "14px", flexDirection: "row", alignItems: "center", borderWidth: "1px", borderColor: TS.C.accent },
      ".qqCardSub": { width: "224px", borderRadius: "18px", backgroundColor: TS.C.surface, paddingTop: "12px", paddingBottom: "12px", paddingLeft: "14px", paddingRight: "14px", flexDirection: "row", alignItems: "center", borderWidth: "1px", borderColor: "#2C2D34" },
      ".qqLogo": { width: "42px", height: "42px", borderRadius: "10px", marginRight: "12px" },
      ".qqTitle": { fontSize: "13px", color: TS.C.sub },
      ".qqNum": { fontSize: "18px", fontWeight: "bold", color: TS.C.accent, marginTop: "2px" },
      ".qqNumSub": { fontSize: "17px", fontWeight: "bold", color: TS.C.text, marginTop: "2px" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" } }
      ]
    },
    vm: {
      data: function () { return {}; },
      onInit: function () { bridge.enableSwipeBack(); }
    }
  };
};
