(function() {
  const LEGACY_DONE_KEY = "tovi_web_tour_v461_done";
  const DONE_KEY = "tovi_web_tour_v500_done";
  const STEP_KEY = "tovi_web_tour_v500_step";
  function pickVisible(selectors) {
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width > 4 && r.height > 4 && cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0") {
          return el;
        }
      } catch (_) {
      }
    }
    return null;
  }
  const STEPS = [
    {
      badge: "\u7B2C 1 \u6B65 \xB7 \u6B22\u8FCE\u5BFC\u89C8",
      title: "\u6B22\u8FCE\u6765\u5230 Tovi Play \u7F51\u9875\u7AEF\uFF01",
      body: "\u672C\u7F51\u9875\u7AEF\u65B0\u624B\u6559\u7A0B\u4E0E\u624B\u8868\u7AEF\u76F8\u4E92\u72EC\u7ACB\uFF0C\u63A5\u4E0B\u6765\u5C06\u7528\u805A\u5149\u706F\u7CBE\u51C6\u6307\u5411\u7F51\u9875\u7AEF\u5404\u6838\u5FC3\u529F\u80FD\u533A\uFF08\u652F\u6301\u7535\u8111\u4E0E\u624B\u673A\u6D4F\u89C8\u5668\u81EA\u9002\u5E94\uFF09\u3002\u9996\u6B21\u8FDB\u5165\u987B\u5B8C\u6574\u6D4F\u89C8\u81F3\u6700\u540E\u4E00\u9875\u65B9\u53EF\u5173\u95ED\uFF1B\u65E5\u540E\u53EF\u5728\u300C\u8BBE\u7F6E\u300D\u4E2D\u968F\u65F6\u91CD\u65B0\u6253\u5F00\u5E76\u81EA\u7531\u8DF3\u8FC7\u3002",
      selectors: [".topbar-brand"],
      placement: "bottom"
    },
    {
      badge: "\u7B2C 2 \u6B65 \xB7 \u53CC\u9891\u9053\u5207\u6362",
      title: "\u9876\u90E8\u300C\u4E3B\u9898 \u2194 \u5E94\u7528\u300D\u53CC\u9891\u9053\u4E00\u952E\u5207\u6362",
      body: "\u70B9\u51FB\u8FD9\u91CC\u53EF\u968F\u65F6\u5728\u300C\u4E2A\u6027\u4E3B\u9898\u5927\u5385\uFF08\u8868\u76D8\u3001\u56FE\u6807\u3001\u5168\u5C40\u4E2D\u6587\u5B57\u4F53\u3001\u5934\u50CF\u6846\u3001\u58C1\u7EB8\u3001\u4E2A\u4EBA\u4E2D\u5FC3\u80CC\u666F\uFF09\u300D\u4E0E\u300CRPK \u5FEB\u5E94\u7528\u5546\u5E97\u300D\u4E4B\u95F4\u65E0\u7F1D\u5207\u6362\uFF0C\u4E24\u5957\u9891\u9053\u6570\u636E\u72EC\u7ACB\u4E14\u8D26\u53F7\u4E92\u901A\u3002",
      selectors: [".tp-store-switcher"],
      placement: "bottom"
    },
    {
      badge: "\u7B2C 3 \u6B65 \xB7 \u5927\u5385\u4E0E\u641C\u4F5C\u8005",
      title: "\u8D44\u6E90\u5927\u5385\u3001\u641C\u7D22\u4E0E\u300C\u641C\u4F5C\u8005\u76F4\u8FBE\u5361\u7247\u300D",
      body: "\u5728\u5927\u5385\u4E2D\u53EF\u6309\u5206\u7C7B\u3001\u6807\u7B7E\u4E0E\u6392\u5E8F\u7B5B\u9009\u8D44\u6E90\uFF1B\u5728\u641C\u7D22\u6846\u8F93\u5165\u521B\u4F5C\u8005\u540D\u79F0\u540E\uFF0C\u641C\u7D22\u6846\u4E0B\u65B9\u4F1A\u81EA\u52A8\u5F39\u51FA\u8BE5\u4F5C\u8005\u7684\u4E13\u5C5E\u5361\u7247\uFF0C\u70B9\u51FB\u5373\u53EF\u76F4\u8FBE\u5176\u4E2A\u4EBA\u4E3B\u9875\u5E76\u7B5B\u9009\u5BF9\u65B9\u7684 RPK \u4E0E\u4E3B\u9898\u4F5C\u54C1\u3002",
      selectors: ["#lobby-search", "#rpk-search", "#nav-rail mdui-navigation-rail-item[value='lobby']", "#nav-bar mdui-navigation-bar-item[value='lobby']"],
      placement: "bottom"
    },
    {
      badge: "\u7B2C 4 \u6B65 \xB7 \u7EFC\u5408\u70ED\u5EA6\u699C",
      title: "\u5168\u7AD9\u53CC\u9891\u9053\u70ED\u5EA6\u6392\u884C\u699C",
      body: "\u300C\u70ED\u5EA6\u699C\u300D\u805A\u5408\u5C55\u793A\u672C\u5468\u7EFC\u5408\u70ED\u5EA6\u6700\u9AD8\u7684\u524D\u4E09\u7532\u53CA\u5168\u7AD9\u699C\u5355\uFF0C\u6DB5\u76D6\u4E3B\u9898\u4E0E RPK \u4E24\u5927\u9891\u9053\uFF0C\u53EF\u76F4\u89C2\u67E5\u770B\u70ED\u5EA6\u503C\u3001\u8BC4\u5206\u4E0E\u4E0B\u8F7D\u91CF\uFF0C\u70B9\u51FB\u4EFB\u610F\u6761\u76EE\u76F4\u63A5\u6253\u5F00\u4F5C\u54C1\u8BE6\u60C5\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='rank']", "#nav-bar mdui-navigation-bar-item[value='rank']"],
      placement: "right"
    },
    {
      badge: "\u7B2C 5 \u6B65 \xB7 \u521B\u4F5C\u5DE5\u574A",
      title: "\u9AD8\u81EA\u7531\u5EA6 DIY \u521B\u4F5C\u5DE5\u574A",
      body: "\u5728\u300C\u521B\u4F5C\u5DE5\u574A\u300D\u4E2D\uFF0C\u4F60\u53EF\u4EE5\u9AD8\u5EA6\u81EA\u5B9A\u4E49\u8868\u76D8\u5E03\u5C40\u3001\u684C\u9762\u56FE\u6807\u4E0E\u89C6\u89C9\u7EC4\u4EF6\uFF0C\u540C\u65F6\u652F\u6301\u76F4\u63A5\u7F16\u8F91\u5E95\u5C42\u4EE3\u7801\u53C2\u6570\uFF0C\u5E76\u5B9E\u65F6\u9884\u89C8\u667A\u80FD\u624B\u8868\u5B9E\u673A\u6548\u679C\u4E0E\u4E00\u952E\u751F\u6210\u53EF\u5B89\u88C5\u8D44\u6E90\u5305\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='diy']", "#nav-bar mdui-navigation-bar-item[value='diy']"],
      placement: "right"
    },
    {
      badge: "\u7B2C 6 \u6B65 \xB7 \u53D1\u5E03\u4E0E\u6821\u9A8C",
      title: "\u4F5C\u54C1\u4E0A\u4F20\u3001RPK \u81EA\u52A8\u89E3\u6790\u4E0E 7000+ \u5B57\u5B57\u4F53\u7F16\u8BD1",
      body: "\u300C\u4E0A\u4F20\u6821\u9A8C\u300D\u652F\u6301\u53D1\u5E03\u4E3B\u9898\u4E0E RPK \u5FEB\u5E94\u7528\uFF1A\u4E0A\u4F20 RPK \u65F6\u4F1A\u81EA\u52A8\u8BC6\u522B\u5305\u540D\u3001\u5E94\u7528\u56FE\u6807\u4E0E\u7248\u672C\u53F7\u5E76\u652F\u6301\u4E0A\u4F20\u6700\u591A 10 \u5F20\u622A\u56FE\uFF1B\u4E0A\u4F20 TTF/OTF \u5B57\u4F53\u65F6\u670D\u52A1\u7AEF\u4F1A\u81EA\u52A8\u7F16\u8BD1\u4E3A 7000+ \u5B57\u5168\u5C40\u4E2D\u6587\u5B57\u5E93\u5E76\u4E25\u5B88\u56FA\u4EF6\u4F53\u79EF\u5B89\u5168\u7EBF\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='upload']", "#nav-bar mdui-navigation-bar-item[value='upload']"],
      placement: "right",
      ver: 1
    },
    {
      badge: "\u7B2C 7 \u6B65 \xB7 \u6D88\u606F\u4E0E\u5B89\u5168\u52A9\u624B",
      title: "\u6D88\u606F\u4E2D\u5FC3\u3001\u5B98\u65B9\u516C\u544A\u4E0E Tovi \u5B89\u5168\u52A9\u624B",
      body: "\u300C\u6D88\u606F\u300D\u6C47\u603B\u4E86\u5B98\u65B9\u66F4\u65B0\u516C\u544A\u3001\u4F5C\u54C1\u50AC\u66F4\u63D0\u9192\u3001\u8BC4\u8BBA\u4E8C\u7EA7\u56DE\u590D\u3001\u4F5C\u54C1\u5BA1\u6838\u7ED3\u679C\u4EE5\u53CA Tovi \u5B89\u5168\u52A9\u624B\u63A8\u9001\u7684\u98CE\u63A7\u901A\u77E5\uFF1B\u672A\u8BFB\u65F6\u56FE\u6807\u4E0A\u4F1A\u81EA\u52A8\u4EAE\u8D77\u7EA2\u70B9\u63D0\u793A\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='messages']", "#nav-bar mdui-navigation-bar-item[value='messages']"],
      placement: "right"
    },
    {
      badge: "\u7B2C 8 \u6B65 \xB7 \u4E2A\u4EBA\u4E2D\u5FC3\u4E0E\u88C5\u626E",
      title: "\u4E2A\u4EBA\u4E3B\u9875\u3001\u9ED8\u8BA4\u5B98\u65B9\u5934\u50CF\u6846\u4E0E 100 \u679A\u8868\u60C5\u7B80\u4ECB",
      body: "\u5728\u300C\u4E2A\u4EBA\u4E2D\u5FC3\u300D\u53EF\u81EA\u5B9A\u4E49\u552F\u4E00\u6635\u79F0\u3001\u5E26 100 \u679A Google Noto \u8868\u60C5\u7684\u4E2A\u4EBA\u7B80\u4ECB\u3001\u7F51\u9875\u80CC\u666F\u3001\u6BCF\u65E5\u966A\u4F34\u6253\u5361\uFF08Lv1~Lv6\uFF09\uFF0C\u5E76\u53EF\u7BA1\u7406\u5168\u7AD9\u5934\u50CF\u6846\uFF08\u9ED8\u8BA4\u81EA\u52A8\u540C\u6B65\u624B\u8868\u7CFB\u7EDF\u9ED8\u8BA4\u5934\u50CF\u6846\uFF0C\u652F\u6301\u5207\u6362\u5546\u5E97\u6846\u3001\u6062\u590D\u9ED8\u8BA4\u6216\u5173\u95ED\uFF09\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='profile']", "#nav-bar mdui-navigation-bar-item[value='profile']"],
      placement: "right"
    },
    {
      badge: "\u7B2C 9 \u6B65 \xB7 \u4E92\u52A8\u4E0E\u7EF4\u6743\u4E3E\u62A5",
      title: "\u8BE6\u60C5\u63A8\u9001\u3001100 \u679A\u8868\u60C5\u8BC4\u8BBA\u4E0E\u4F5C\u54C1\u4E3E\u62A5\u7CFB\u7EDF",
      body: "\u70B9\u5F00\u4EFB\u610F\u4E3B\u9898\u6216 RPK \u5361\u7247\uFF0C\u53EF\u4E00\u952E\u63A8\u9001\u81F3\u7ED1\u5B9A\u7684\u624B\u8868\u3001\u63D0\u4EA4\u591A\u673A\u578B\u5B9E\u6D4B\u53CD\u9988\u3001\u4F7F\u7528 100 \u679A Google Noto \u8868\u60C5\u6216\u4EFB\u610F\u7CFB\u7EDF\u8F93\u5165\u6CD5\u8868\u60C5\u4E92\u52A8\u8BC4\u8BBA\uFF1B\u82E5\u53D1\u73B0\u4FB5\u6743\u6216\u6076\u610F\u4EE3\u7801\uFF0C\u53EF\u70B9\u300C\u4E3E\u62A5\u4F5C\u54C1\u300D\u591A\u9009\u7406\u7531\u5E76\u4E0A\u4F20\u8BC1\u636E\u622A\u56FE\u4EA4\u7531 AI \u9884\u5BA1\u4E0E\u4EBA\u5DE5\u5224\u51B3\u3002",
      selectors: ["#lobby-grid", "#rpk-grid", "#view-lobby", ".tovi-topbar"],
      placement: "center"
    },
    {
      badge: "\u7B2C 10 \u6B65 \xB7 \u8BA4\u8BC1\u4E0E\u7533\u8BC9",
      title: "\u5B98\u65B9/\u5F00\u53D1\u8005\u8BA4\u8BC1\u4E0E\u5B50\u7BA1\u7406\u5458\u62DB\u52DF",
      body: "\u300C\u8BA4\u8BC1\u7533\u8BF7\u300D\u652F\u6301\u7533\u62A5\u4F18\u8D28\u521B\u4F5C\u8005\u3001\u8BA4\u8BC1\u5F00\u53D1\u8005\u3001\u6838\u5FC3\u8BA4\u8BC1\u3001\u8D85\u4E25\u8C28 1 \u7EA7\u300C\u5B98\u65B9\u8BA4\u8BC1\u300D\uFF08\u4EC5\u8D85\u7EA7\u7BA1\u7406\u5458\u5BA1\u6279\uFF09\u4EE5\u53CA\u9AD8\u5B89\u5168\u540E\u53F0\u5B50\u7BA1\u7406\u5458\uFF1B\u82E5\u4F5C\u54C1\u906D\u9047\u8BEF\u5224\u6216\u6076\u610F\u4E3E\u62A5\uFF0C\u53EF\u5728\u300C\u8BBE\u7F6E\u300D\u6253\u5F00\u300C\u88AB\u4E0B\u67B6\u4F5C\u54C1\u7533\u8BC9\u5165\u53E3\u300D\u63D0\u4EA4\u53CD\u8BC1\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='apply']", "#nav-bar mdui-navigation-bar-item[value='apply']"],
      placement: "right"
    },
    {
      badge: "\u7B2C 11 \u6B65 \xB7 \u9876\u90E8\u5FEB\u6377\u64CD\u4F5C",
      title: "\u5916\u89C2\u914D\u8272\u3001\u6DF1\u6D45\u8272\u4E0E\u591A\u624B\u8868\u7BA1\u7406",
      body: "\u53F3\u4E0A\u89D2\u5DE5\u5177\u680F\u652F\u6301\u968F\u65F6\u5207\u6362\u6D45\u8272/\u6DF1\u8272\u6A21\u5F0F\u3001\u66F4\u6362 Material Design 3 \u4E3B\u9898\u8272\u3001\u67E5\u770B\u673A\u578B\u517C\u5BB9\u6307\u5357\uFF0C\u4EE5\u53CA\u7ED1\u5B9A\u591A\u53F0\u624B\u8868\u5E76\u5728\u9876\u90E8\u6807\u7B7E\u4E2D\u5FEB\u901F\u5207\u6362\u5F53\u524D\u63A8\u9001\u76EE\u6807\u3002",
      selectors: [".topbar-actions"],
      placement: "bottom"
    },
    {
      badge: "\u7B2C 12 \u6B65 \xB7 \u8BBE\u7F6E\u4E0E\u91CD\u6E29",
      title: "\u8BBE\u7F6E\u4E2D\u5FC3\uFF08\u968F\u65F6\u53EF\u91CD\u6E29\u672C\u6559\u7A0B\uFF09",
      body: "\u5728\u300C\u8BBE\u7F6E\u300D\u4E2D\u53EF\u7BA1\u7406\u767B\u5F55\u5BC6\u7801\u3001QQ \u90AE\u7BB1\u9A8C\u8BC1\u30012FA \u52A8\u6001\u4EE4\u724C\u3001\u8BED\u8A00\u4E0E\u9605\u8BFB\u5B57\u53F7\u3001\u901A\u77E5\u504F\u597D\u4E0E\u4F5C\u54C1\u7533\u8BC9\uFF1B\u65E5\u540E\u968F\u65F6\u53EF\u91CD\u6E29\u672C\u5F15\u5BFC\uFF08\u91CD\u6E29\u6A21\u5F0F\u652F\u6301\u968F\u65F6\u8DF3\u8FC7\u6216\u9000\u51FA\uFF09\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='settings']", "#nav-bar mdui-navigation-bar-item[value='settings']"],
      placement: "right",
      ver: 1
    },
    {
      badge: "v5.0 \u65B0\u589E \xB7 \u521B\u4F5C\u8005\u9762\u677F",
      title: "\u5168\u65B0\u300C\u521B\u4F5C\u8005\u6570\u636E\u9762\u677F\u300D\u4E0A\u7EBF",
      body: "\u70B9\u51FB\u4FA7\u8FB9\u680F\u300C\u6570\u636E\u9762\u677F\u300D\u6216\u5728\u8BBE\u7F6E\u4E2D\u8FDB\u5165\uFF0C\u5373\u53EF\u901A\u8FC7\u52A8\u6001\u6298\u7EBF\u56FE\u67E5\u770B\u8FD1 7 \u5929\u6216\u8FD1 30 \u5929\u7684\u4F5C\u54C1\u6D4F\u89C8\u3001\u4E0B\u8F7D\u3001\u70B9\u8D5E\u3001\u8BC4\u8BBA\u4E0E\u50AC\u66F4\u8D8B\u52BF\uFF0C\u5E76\u9010\u9879\u67E5\u770B\u6BCF\u6B3E\u4F5C\u54C1\u7684\u50AC\u66F4\u6570\u3001\u8BC4\u5206\u4E0E\u4F5C\u54C1 ID\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='creator']", "#view-creator", ".topbar-brand"],
      placement: "right",
      ver: 2
    },
    {
      badge: "v5.0 \u65B0\u589E \xB7 5 \u56FD\u8BED\u8A00\u5207\u6362",
      title: "\u5168\u7AD9 5 \u79CD\u8BED\u8A00\u5B9E\u65F6\u5207\u6362\uFF08\u542B\u4F5C\u54C1\u4E0E\u8BC4\u8BBA\u8BD1\u6587\uFF09",
      body: "\u70B9\u51FB\u9876\u90E8\u56FD\u65D7\u8BED\u8A00\u83DC\u5355\uFF0C\u5373\u53EF\u5728\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001English\u3001\u65E5\u672C\u8A9E\u3001\uD55C\uAD6D\uC5B4\u4E4B\u95F4\u4E00\u952E\u5207\u6362\uFF0C\u7F51\u7AD9\u754C\u9762\u3001\u534F\u8BAE\u6761\u6B3E\u4E43\u81F3\u4F5C\u54C1\u6807\u9898\u3001\u7B80\u4ECB\u3001\u8BC4\u8BBA\u4E0E\u4F5C\u8005\u540D\u5747\u53EF\u81EA\u52A8\u8BD1\u6587\u5C55\u793A\uFF0C\u5E76\u652F\u6301\u968F\u65F6\u5207\u6362\u300C\u663E\u793A\u539F\u6587\u300D\u3002",
      selectors: ["#tovi-lang-dd", ".topbar-actions"],
      placement: "bottom",
      ver: 2
    },
    {
      badge: "v5.0 \u65B0\u589E \xB7 \u7CBE\u7EC6\u901A\u77E5\u4E0E\u4F5C\u54C1\u7F16\u53F7",
      title: "\u5206\u7C7B\u4E92\u52A8\u63D0\u9192\u3001\u53EF\u590D\u5236\u4F5C\u54C1 ID \u4E0E\u751F\u6001\u5408\u4F5C",
      body: "\u70B9\u8D5E\u3001\u8BC4\u8BBA\u3001\u56DE\u590D\u3001\u50AC\u66F4\u4E0E\u8BC4\u5206\u73B0\u5747\u5728\u6D88\u606F\u4E2D\u5FC3\u4EE5\u72EC\u7ACB\u5F69\u8272\u6807\u7B7E\u7CBE\u51C6\u901A\u77E5\uFF1B\u4EFB\u610F\u4F5C\u54C1\u8BE6\u60C5\u5747\u5DF2\u5C55\u793A\u53EF\u4E00\u952E\u590D\u5236\u7684\u4F5C\u54C1 ID\uFF08\u4FBF\u4E8E\u7533\u8BC9\u4E0E\u53CD\u9988\uFF09\uFF1B\u540C\u65F6\u65B0\u589E\u751F\u6001\u5408\u4F5C\u63A8\u8350\u4E0E\u5F3A\u5316\u672A\u6210\u5E74\u4EBA\u4FDD\u62A4\u5DE1\u903B\u673A\u5236\u3002",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='messages']", "#tovi-novastore-banner", ".topbar-brand"],
      placement: "bottom",
      ver: 2
    }
  ];
  let activeSteps = STEPS;
  let overlay = null;
  let spotEl = null;
  let cardEl = null;
  let activeIdx = 0;
  let reviewMode = false;
  let deltaMode = false;
  let active = false;
  function ensureDom() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "tovi-web-tour-root";
    overlay.className = "tovi-tour-root hidden";
    overlay.innerHTML = `
      <div class="tovi-tour-backdrop" id="tovi-tour-backdrop"></div>
      <div class="tovi-tour-spotlight" id="tovi-tour-spotlight"></div>
      <div class="tovi-tour-card" id="tovi-tour-card" role="dialog" aria-modal="true">
        <div class="tovi-tour-head">
          <span class="tovi-tour-badge" id="tovi-tour-badge"></span>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="tovi-tour-count" id="tovi-tour-count"></span>
            <button type="button" class="tovi-tour-close hidden" id="tovi-tour-close" title="\u9000\u51FA\u6559\u7A0B">\xD7</button>
          </div>
        </div>
        <div class="tovi-tour-prog-track"><div class="tovi-tour-prog-fill" id="tovi-tour-prog"></div></div>
        <h3 class="tovi-tour-title" id="tovi-tour-title"></h3>
        <p class="tovi-tour-body" id="tovi-tour-body"></p>
        <div class="tovi-tour-hint" id="tovi-tour-hint"></div>
        <div class="tovi-tour-actions">
          <button type="button" class="tovi-tour-btn ghost hidden" id="tovi-tour-skip">\u8DF3\u8FC7\u6559\u7A0B</button>
          <div style="flex:1;"></div>
          <button type="button" class="tovi-tour-btn tonal" id="tovi-tour-prev">\u4E0A\u4E00\u6B65</button>
          <button type="button" class="tovi-tour-btn primary" id="tovi-tour-next">\u4E0B\u4E00\u6B65</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    spotEl = document.getElementById("tovi-tour-spotlight");
    cardEl = document.getElementById("tovi-tour-card");
    document.getElementById("tovi-tour-prev").onclick = () => {
      if (activeIdx > 0) renderStep(activeIdx - 1);
    };
    document.getElementById("tovi-tour-next").onclick = () => {
      if (activeIdx < activeSteps.length - 1) {
        renderStep(activeIdx + 1);
      } else {
        finishTour();
      }
    };
    document.getElementById("tovi-tour-skip").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.getElementById("tovi-tour-close").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.getElementById("tovi-tour-backdrop").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.addEventListener("keydown", (e) => {
      if (!active) return;
      if (e.key === "Escape") {
        if (reviewMode) closeTour();
        else {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    }, true);
    window.addEventListener("resize", () => {
      if (active) positionCardAndSpotlight();
    }, { passive: true });
    window.addEventListener("scroll", () => {
      if (active) positionCardAndSpotlight();
    }, { passive: true });
  }
  function positionCardAndSpotlight() {
    if (!active || !spotEl || !cardEl) return;
    const step = activeSteps[activeIdx] || activeSteps[0];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 768;
    const target = step.placement === "center" ? null : pickVisible(step.selectors || []);
    if (target) {
      const r = target.getBoundingClientRect();
      const pad = 6;
      const sx = Math.max(4, r.left - pad);
      const sy = Math.max(4, r.top - pad);
      const sw = Math.min(vw - sx - 4, r.width + pad * 2);
      const sh = Math.min(vh - sy - 4, r.height + pad * 2);
      spotEl.style.display = "block";
      spotEl.style.left = sx + "px";
      spotEl.style.top = sy + "px";
      spotEl.style.width = sw + "px";
      spotEl.style.height = sh + "px";
      if (isMobile) {
        const topbarEl = document.getElementById("tovi-topbar");
        const topClear = topbarEl ? Math.max(72, Math.ceil(topbarEl.getBoundingClientRect().bottom) + 8) : 98;
        const botClear = 84;
        cardEl.style.width = Math.min(360, vw - 24) + "px";
        cardEl.style.left = Math.max(12, Math.round((vw - Math.min(360, vw - 24)) / 2)) + "px";
        const cardH = cardEl.offsetHeight || 250;
        if (r.top > vh * 0.55) {
          cardEl.style.top = Math.max(topClear, Math.min(r.top - cardH - 16, vh - cardH - botClear)) + "px";
        } else {
          cardEl.style.top = Math.min(vh - cardH - botClear, Math.max(r.bottom + 14, topClear)) + "px";
        }
      } else {
        const cw = Math.min(400, vw - 32);
        cardEl.style.width = cw + "px";
        const ch = cardEl.offsetHeight || 240;
        let cx = r.right + 16;
        let cy = r.top;
        if (step.placement === "bottom" || cx + cw > vw - 16) {
          cx = Math.max(16, Math.min(r.left, vw - cw - 16));
          cy = r.bottom + 16;
        }
        if (cy + ch > vh - 16) {
          cy = Math.max(16, r.top - ch - 16);
        }
        if (cy < 16) cy = Math.max(16, Math.round((vh - ch) / 2));
        cardEl.style.left = Math.round(cx) + "px";
        cardEl.style.top = Math.round(cy) + "px";
      }
    } else {
      spotEl.style.display = "none";
      const cw = Math.min(420, vw - 24);
      cardEl.style.width = cw + "px";
      const ch = cardEl.offsetHeight || 250;
      cardEl.style.left = Math.round((vw - cw) / 2) + "px";
      cardEl.style.top = Math.max(20, Math.round((vh - ch) / 2)) + "px";
    }
  }
  function renderStep(idx) {
    activeIdx = Math.max(0, Math.min(activeSteps.length - 1, idx));
    const step = activeSteps[activeIdx];
    const isLast = activeIdx === activeSteps.length - 1;
    if (!reviewMode) {
      try {
        localStorage.setItem(STEP_KEY, String(activeIdx));
      } catch (_) {
      }
    }
    document.getElementById("tovi-tour-badge").textContent = step.badge;
    document.getElementById("tovi-tour-count").textContent = `${activeIdx + 1} / ${activeSteps.length}`;
    document.getElementById("tovi-tour-prog").style.width = `${Math.round((activeIdx + 1) * 100 / activeSteps.length)}%`;
    document.getElementById("tovi-tour-title").textContent = step.title;
    document.getElementById("tovi-tour-body").textContent = step.body;
    document.getElementById("tovi-tour-hint").textContent = reviewMode ? "\u5F53\u524D\u4E3A\u8BBE\u7F6E\u91CD\u6E29\u6A21\u5F0F\uFF1A\u53EF\u968F\u65F6\u70B9\u51FB\u300C\u8DF3\u8FC7\u6559\u7A0B\u300D\u6216\u53F3\u4E0A\u89D2 \xD7 \u9000\u51FA\u3002" : deltaMode ? "v5.0.0 \u65B0\u529F\u80FD\u589E\u91CF\u5F15\u5BFC\uFF1A\u8001\u7528\u6237\u4EC5\u9700\u5FEB\u901F\u4E86\u89E3\u672C\u6B21\u65B0\u589E\u529F\u80FD\uFF0C\u5B8C\u6210\u540E\u4E0D\u518D\u5F39\u51FA\u3002" : "\u9996\u6B21\u8FDB\u5165\u5B8C\u6574\u5F15\u5BFC\uFF1A\u8BF7\u5B8C\u6574\u6D4F\u89C8\u81F3\u6700\u540E\u4E00\u9875\uFF0C\u5B8C\u6210\u540E\u540E\u7EED\u4E0D\u518D\u91CD\u590D\u5F39\u51FA\u3002";
    document.getElementById("tovi-tour-skip").classList.toggle("hidden", !reviewMode);
    document.getElementById("tovi-tour-close").classList.toggle("hidden", !reviewMode);
    const prevBtn = document.getElementById("tovi-tour-prev");
    prevBtn.disabled = activeIdx === 0;
    prevBtn.style.opacity = activeIdx === 0 ? "0.45" : "1";
    const nextBtn = document.getElementById("tovi-tour-next");
    nextBtn.textContent = isLast ? reviewMode ? "\u5B8C\u6210\u5E76\u9000\u51FA" : "\u6211\u5DF2\u4E86\u89E3\uFF0C\u5F00\u59CB\u4F7F\u7528" : "\u4E0B\u4E00\u6B65";
    const target = step.placement === "center" ? null : pickVisible(step.selectors || []);
    if (target && typeof target.scrollIntoView === "function") {
      try {
        target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      } catch (_) {
      }
    }
    requestAnimationFrame(positionCardAndSpotlight);
    setTimeout(positionCardAndSpotlight, 120);
  }
  function start(isReview) {
    ensureDom();
    reviewMode = Boolean(isReview);
    const completedLegacy = !reviewMode && localStorage.getItem(LEGACY_DONE_KEY) === "1" && localStorage.getItem(DONE_KEY) !== "1";
    deltaMode = completedLegacy;
    activeSteps = deltaMode ? STEPS.filter((s) => Number(s.ver || 1) >= 2) : STEPS;
    if (!activeSteps.length) activeSteps = STEPS;
    active = true;
    overlay.classList.remove("hidden");
    let startAt = 0;
    if (!reviewMode) {
      try {
        const saved = parseInt(localStorage.getItem(STEP_KEY) || "0", 10);
        if (!isNaN(saved) && saved >= 0 && saved < activeSteps.length) startAt = saved;
      } catch (_) {
      }
    }
    renderStep(startAt);
  }
  function closeTour() {
    active = false;
    if (overlay) overlay.classList.add("hidden");
  }
  function finishTour() {
    if (!reviewMode) {
      try {
        localStorage.setItem(LEGACY_DONE_KEY, "1");
        localStorage.setItem(DONE_KEY, "1");
        localStorage.setItem(STEP_KEY, String(activeSteps.length - 1));
      } catch (_) {
      }
    }
    closeTour();
  }
  function maybeAutoStartMandatory() {
    if (active) return;
    try {
      if (localStorage.getItem(DONE_KEY) === "1") return;
    } catch (_) {
      return;
    }
    const shell = document.getElementById("app-shell");
    if (!shell || shell.classList.contains("hidden")) return;
    const guestSb = document.getElementById("sb-guest-banner");
    if (guestSb && !guestSb.classList.contains("hidden")) return;
    setTimeout(() => {
      const g2 = document.getElementById("sb-guest-banner");
      if (g2 && !g2.classList.contains("hidden")) return;
      if (!active && shell && !shell.classList.contains("hidden")) {
        start(false);
      }
    }, 450);
  }
  function bootWebTour() {
    const shell = document.getElementById("app-shell");
    if (shell) {
      const obs = new MutationObserver(() => maybeAutoStartMandatory());
      obs.observe(shell, { attributes: true, attributeFilter: ["class"] });
      maybeAutoStartMandatory();
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootWebTour);
  } else {
    bootWebTour();
  }
  window.ToviWebTour = {
    start,
    close: closeTour,
    stepsCount: STEPS.length,
    isDone: () => {
      try {
        return localStorage.getItem(DONE_KEY) === "1";
      } catch (_) {
        return false;
      }
    }
  };
})();
