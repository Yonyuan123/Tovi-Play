// Tovi Play Watch Native Image Viewer (Official XTC Firmware <swiper> + <scale-image> Engine — Hardware Double-Tap Zoom, Free Pan & Smooth Swipe)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var bridge = toviRequire("xtcBridge");
  var cache = toviRequire("cache");

  function nativeMod(name) {
    try {
      var m = $app_require$("@app-module/" + name);
      return m && m.default ? m.default : m;
    } catch (e) {
      return null;
    }
  }

  var reqMod = nativeMod("system.request");
  var xtcMod = nativeMod("system.xtc");
  var mediaMod = nativeMod("system.media");

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // Native C++ <swiper> + <scale-image> (exact pattern from official com.xtc.moment / album firmware apps)
        {
          type: "stack",
          attr: {},
          classList: ["rootStack"],
          children: [
            {
              type: "swiper",
              attr: { index: function () { return this.idx; }, loop: false, indicator: false },
              classList: ["fullSwiper"],
              events: { change: function (e) { this.onSwiperChange(e); } },
              children: [
                {
                  type: "stack",
                  attr: {},
                  classList: ["slideBox"],
                  repeat: { exp: function () { return this.images; }, value: "photo" },
                  children: [
                    {
                      type: "scale-image",
                      attr: { src: function () { return this.photo; } },
                      classList: ["scaleImg"]
                    }
                  ]
                }
              ]
            },
            // Clean floating top controls (Back + Save to Album — pure PNG icons, zero text symbols)
            {
              type: "div",
              attr: {},
              classList: ["topFloat"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["floatBtn"],
                  events: { click: function () { bridge.navBack(); } },
                  children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["pillBadge"],
                  children: [
                    { type: "text", attr: { value: function () { return (this.idx + 1) + "/" + this.total; } }, classList: ["pillTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["floatBtn"],
                  events: { click: function () { this.saveToAlbum(); } },
                  children: [{ type: "image", attr: { src: "/common/img/ic/download.png" }, classList: ["ic18"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": {
        width: "240px",
        height: "240px",
        backgroundColor: "#000000"
      },
      ".rootStack": {
        width: "240px",
        height: "240px",
        backgroundColor: "#000000"
      },
      ".fullSwiper": {
        width: "240px",
        height: "240px",
        backgroundColor: "#000000"
      },
      ".slideBox": {
        width: "240px",
        height: "240px",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#000000"
      },
      ".scaleImg": {
        width: "240px",
        height: "240px",
        objectFit: "contain"
      },
      ".topFloat": {
        position: "absolute",
        left: "0px",
        top: "4px",
        width: "240px",
        height: "34px",
        paddingLeft: "8px",
        paddingRight: "8px",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center"
      },
      ".floatBtn": {
        width: "32px",
        height: "32px",
        borderRadius: "16px",
        backgroundColor: "rgba(18, 22, 30, 0.72)",
        justifyContent: "center",
        alignItems: "center"
      },
      ".ic18": { width: "18px", height: "18px" },
      ".pillBadge": {
        height: "24px",
        paddingLeft: "10px",
        paddingRight: "10px",
        borderRadius: "12px",
        backgroundColor: "rgba(18, 22, 30, 0.72)",
        justifyContent: "center",
        alignItems: "center"
      },
      ".pillTxt": {
        fontSize: "13px",
        fontWeight: "bold",
        color: "#FFFFFF"
      },
      "@MEDIA": [
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".rootStack": { height: "270px" },
          ".fullSwiper": { height: "270px" },
          ".slideBox": { height: "270px" },
          ".scaleImg": { height: "270px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".rootStack": { height: "214px" },
          ".fullSwiper": { height: "214px" },
          ".slideBox": { height: "214px" },
          ".scaleImg": { height: "214px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".rootStack": { height: "320px" },
          ".fullSwiper": { height: "320px" },
          ".slideBox": { height: "320px" },
          ".scaleImg": { height: "320px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".rootStack": { height: "360px" },
          ".fullSwiper": { height: "360px" },
          ".slideBox": { height: "360px" },
          ".scaleImg": { height: "360px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          title: "图片预览",
          images: ["/common/img/icon.png"],
          idx: 0,
          total: 1,
          saving: false
        };
      },
      onInit: function (params) {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var pend = (def && def._previewPending) ? def._previewPending : null;
        if (def && def._previewPending) def._previewPending = null;
        var p = pend || bridge.readRouteParams(this, params, "preview", ["title", "idx", "imagesJson", "imgUrl"]);
        if (p.title) this.title = String(p.title);
        var arr = [];
        if (p.imagesJson) {
          try {
            var parsed = JSON.parse(String(p.imagesJson));
            if (parsed && parsed.length) arr = parsed;
          } catch (e) {}
        }
        if (!arr.length && p.imgUrl) arr = [String(p.imgUrl)];
        if (!arr.length) arr = ["/common/img/icon.png"];
        this.images = arr.slice(0, 10);
        this.total = this.images.length;
        var initIdx = parseInt(p.idx, 10) || 0;
        if (initIdx < 0 || initIdx >= this.total) initIdx = 0;
        this.idx = initIdx;
        // Disable right-swipe-quit so native <swiper> & <scale-image> pan/swipe freely without accidental back-exit
        bridge.setSwipeBack(false);
      },
      onDestroy: function () {
        bridge.setSwipeBack(true);
      },
      onSwiperChange: function (e) {
        if (e && e.index !== undefined) {
          this.idx = Number(e.index) || 0;
        }
      },
      saveToAlbum: function () {
        var self = this;
        if (self.saving) { bridge.toast("正在保存..."); return; }
        var u = String(self.images[self.idx] || "");
        if (!u || u.indexOf("/common/") === 0) {
          bridge.toast("当前为内置默认图");
          return;
        }
        var saver = (xtcMod && xtcMod.saveToAlbum) ? xtcMod : ((mediaMod && mediaMod.saveToAlbum) ? mediaMod : null);
        if (!saver) {
          bridge.toast("本机型暂不支持保存到相册");
          return;
        }
        // Local file from File Workbench (D:/..., internal://..., file://...) -> save directly to Watch Album
        if (u.indexOf("http") !== 0) {
          self.saving = true;
          bridge.toast("正在保存到相册...");
          try {
            saver.saveToAlbum({
              uri: u,
              type: "image",
              success: function () { self.saving = false; bridge.toast("已保存到手表相册"); },
              fail: function () { self.saving = false; bridge.toast("保存到相册失败(可能格式不受固件支持)"); }
            });
          } catch (eLoc) {
            self.saving = false;
            bridge.toast("相册接口异常");
          }
          return;
        }
        if (!reqMod || !reqMod.download) {
          bridge.toast("本机型暂不支持下载保存");
          return;
        }
        self.saving = true;
        bridge.toast("正在转码并保存到相册...");
        // Always route through /api/v1/album-jpg so W317 SaveToAlbumImpl gets a strict 240x240 Baseline Annex-K JPEG
        // (eliminates PNG-in-JPG top-left squish & hardware decoder black screen on tap!)
        var apiOrigin = (cache && cache.DEFAULT_API_BASE) ? cache.DEFAULT_API_BASE : "https://play.example.com";
        var dlUrl = u.indexOf("/api/v1/album-jpg") >= 0 ? u : (apiOrigin + "/api/v1/album-jpg?src=" + encodeURIComponent(u));
        var localUri = "internal://cache/tovi_prev_" + Date.now() + ".jpg";
        reqMod.download({
          url: dlUrl,
          filename: localUri,
          success: function (dres) {
            var tok = dres && dres.token;
            function doSave(uri) {
              try {
                saver.saveToAlbum({
                  uri: uri,
                  type: "image",
                  success: function () {
                    self.saving = false;
                    bridge.toast("已保存到手表相册");
                  },
                  fail: function () {
                    self.saving = false;
                    bridge.toast("保存到相册失败");
                  }
                });
              } catch (e) {
                self.saving = false;
                bridge.toast("相册接口异常");
              }
            }
            if (tok && reqMod.onDownloadComplete) {
              reqMod.onDownloadComplete({
                token: tok,
                success: function (cres) { doSave((cres && cres.uri) || localUri); },
                fail: function () { self.saving = false; bridge.toast("下载图片失败"); }
              });
            } else {
              doSave(localUri);
            }
          },
          fail: function () {
            self.saving = false;
            bridge.toast("下载图片失败");
          }
        });
      }
    }
  };
};
