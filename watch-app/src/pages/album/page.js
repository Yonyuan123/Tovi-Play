// Tovi Play Watch Official Album Picker (Single-Select for Avatar/PersonalBg & Multi-Select up to 10 for RPK Screenshots)
// Aligned 100% with Official personalcenter & QQRT4.0: system.space.openAlbumList / getNextAlbumList / getPreAlbumList / closeAlbumList
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var bridge = toviRequire("xtcBridge");

  var spaceMod = null;
  var mediaMod = null;
  try {
    var _sm = $app_require$("@app-module/system.space");
    spaceMod = _sm && _sm.default ? _sm.default : _sm;
  } catch (e0) {}
  try {
    var _mm = $app_require$("@app-module/system.media");
    mediaMod = _mm && _mm.default ? _mm.default : _mm;
  } catch (e) {}
  var albMod = (spaceMod && spaceMod.openAlbumList) ? spaceMod : mediaMod;

  var IMG_EXTS = ["jpg", "jpeg", "png", "bmp", "webp", "gif"];

  function isImageItem(item) {
    if (!item || !item.uri) return false;
    if (item.fileType === 1) return false; // video
    var u = String(item.uri);
    var dot = u.lastIndexOf(".");
    if (dot >= 0) {
      var ext = u.slice(dot + 1).toLowerCase();
      if (IMG_EXTS.indexOf(ext) < 0) return false;
    }
    if (item.name && String(item.name).indexOf("MOV") === 0) return false;
    return true;
  }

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
              events: { click: function () { this.cancelBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.titleTxt; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              shown: function () { return this.selected.length > 0; },
              classList: ["okBtn"],
              events: { click: function () { this.confirmPick(); } },
              children: [{ type: "text", attr: { value: function () { return "确定(" + this.selected.length + ")"; } }, classList: ["okTxt"] }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.selected.length === 0 && this.canTakePhoto; },
              classList: ["camBtn"],
              events: { click: function () { this.takePhotoNow(); } },
              children: [{ type: "text", attr: { value: "拍照" }, classList: ["okTxt"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.loading; },
          classList: ["loadBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return this.loading ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: "读取手表相册..." }, classList: ["loadTxt"] }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return !this.loading && this.rows.length === 0; },
          classList: ["loadBox"],
          children: [{ type: "text", attr: { value: function () { return this.errText || "相册暂无图片"; } }, classList: ["loadTxt"] }]
        },
        {
          type: "list",
          attr: {},
          shown: function () { return !this.loading && this.rows.length > 0; },
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "arow" },
              repeat: { exp: function () { return this.rows; }, value: "row", key: "key" },
              classList: ["rowItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pairRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["cell", this.row.c0.empty ? "cellEmpty" : (this.row.c0.selIdx > 0 ? "cellSel" : "cellNorm")]; },
                      events: { click: function () { this.toggleCell(this.row.c0); } },
                      children: [
                        {
                          type: "stack",
                          attr: {},
                          classList: ["cellStack"],
                          children: [
                            { type: "image", attr: { src: function () { return this.row.c0.thumb; } }, shown: function () { return !this.row.c0.empty; }, classList: ["thumb"] },
                            {
                              type: "div",
                              attr: {},
                              shown: function () { return this.row.c0.selIdx > 0; },
                              classList: ["selBadge"],
                              children: [{ type: "text", attr: { value: function () { return String(this.row.c0.selIdx); } }, classList: ["selBadgeTxt"] }]
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["cell", this.row.c1.empty ? "cellEmpty" : (this.row.c1.selIdx > 0 ? "cellSel" : "cellNorm")]; },
                      events: { click: function () { this.toggleCell(this.row.c1); } },
                      children: [
                        {
                          type: "stack",
                          attr: {},
                          classList: ["cellStack"],
                          children: [
                            { type: "image", attr: { src: function () { return this.row.c1.thumb; } }, shown: function () { return !this.row.c1.empty; }, classList: ["thumb"] },
                            {
                              type: "div",
                              attr: {},
                              shown: function () { return this.row.c1.selIdx > 0; },
                              classList: ["selBadge"],
                              children: [{ type: "text", attr: { value: function () { return String(this.row.c1.selIdx); } }, classList: ["selBadgeTxt"] }]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "pager" },
              classList: ["pagerItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pagerRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgBtn"],
                      events: { click: function () { this.prevPage(); } },
                      children: [{ type: "text", attr: { value: "上一页" }, classList: ["pgTxt"] }]
                    },
                    { type: "text", attr: { value: function () { return "第" + this.pageNo + "页"; } }, classList: ["pgLbl"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgBtn"],
                      events: { click: function () { this.nextPage(); } },
                      children: [{ type: "text", attr: { value: "下一页" }, classList: ["pgTxt"] }]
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
      ".ic18": { width: "16px", height: "16px" },
      ".hTitle": { fontSize: "17px", fontWeight: "bold", color: TS.C.text },
      ".okBtn": { height: "28px", paddingLeft: "8px", paddingRight: "8px", borderRadius: "14px", backgroundColor: TS.C.accent, alignItems: "center", justifyContent: "center" },
      ".camBtn": { height: "28px", paddingLeft: "8px", paddingRight: "8px", borderRadius: "14px", backgroundColor: "#14532D", alignItems: "center", justifyContent: "center" },
      ".okTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".loadBox": { width: "240px", height: "160px", flexDirection: "column", alignItems: "center", justifyContent: "center" },
      ".loadAnim": { width: "44px", height: "44px" },
      ".loadTxt": { fontSize: "14px", color: TS.C.sub, marginTop: "8px", textAlign: "center" },
      ".scroll": { width: "240px", height: "198px" },
      ".rowItem": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "8px" },
      ".pairRow": { width: "224px", flexDirection: "row", justifyContent: "space-between" },
      ".cell": { width: "108px", height: "108px", borderRadius: "12px", borderWidth: "2px", alignItems: "center", justifyContent: "center" },
      ".cellEmpty": { backgroundColor: "transparent", borderColor: "transparent" },
      ".cellNorm": { backgroundColor: TS.C.surface, borderColor: TS.C.surface2 },
      ".cellSel": { backgroundColor: TS.C.surface, borderColor: TS.C.accent },
      ".cellStack": { width: "102px", height: "102px", borderRadius: "10px" },
      ".thumb": { width: "102px", height: "102px", borderRadius: "10px" },
      ".selBadge": { marginLeft: "74px", marginTop: "4px", width: "24px", height: "24px", borderRadius: "12px", backgroundColor: TS.C.accent, alignItems: "center", justifyContent: "center" },
      ".selBadgeTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".pagerItem": { width: "240px", justifyContent: "center", alignItems: "center", marginTop: "6px", marginBottom: "14px" },
      ".pagerRow": { width: "224px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".pgBtn": { width: "68px", height: "30px", borderRadius: "15px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".pgTxt": { fontSize: "13px", color: TS.C.text },
      ".pgLbl": { fontSize: "13px", color: TS.C.sub },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" } }
      ]
    },
    vm: {
      protected: {
        mode: "single",
        maxCount: "1",
        title: ""
      },
      data: function () {
        return {
          loading: true,
          loadingImgs: [],
          errText: "",
          titleTxt: "选择图片",
          canTakePhoto: false,
          pageNo: 0,
          isLast: false,
          busy: false,
          confirmed: false,
          rawItems: [],
          rows: [],
          selected: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var p = bridge.readRouteParams(this, params, "album", ["mode", "maxCount", "title"]);
        if (p.mode) this.mode = String(p.mode);
        if (p.maxCount) this.maxCount = String(p.maxCount);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        this.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        this.canTakePhoto = !!(mediaMod && mediaMod.takePhoto);
        var maxN = Math.max(1, Math.min(10, Number(this.maxCount || 1)));
        var customTitle = String(p.title || this.title || "").replace(/^\s+|\s+$/g, "");
        this.titleTxt = customTitle || (this.mode === "multi" ? ("选图(最多" + maxN + "张)") : (this.mode === "pbg" ? "选择背景图" : "选择头像"));
        this.openAlbum();
      },
      onDestroy: function () {
        this.closeAlbum();
      },
      closeAlbum: function () {
        try { if (albMod && albMod.closeAlbumList) albMod.closeAlbumList({}); } catch (e) {}
      },
      takePhotoNow: function () {
        var self = this;
        if (!mediaMod || !mediaMod.takePhoto) {
          bridge.toast("当前固件不支持拍照接口");
          return;
        }
        var t0 = Date.now();
        try {
          mediaMod.takePhoto({
            cancelText: "取消",
            okText: "完成",
            success: function (res) {
              var u = res && (res.uri || res.path || res.filePath) ? String(res.uri || res.path || res.filePath) : "";
              if (!u) {
                bridge.toast("未获取到拍照图片路径");
                return;
              }
              self.selected = [u];
              self.confirmPick();
            },
            fail: function (err, code) {
              if (Date.now() - t0 < 500) {
                bridge.toast("相机权限受限(" + String(code || err || "未授权") + ")，请在手表权限开启拍照");
              } else {
                bridge.toast("已取消拍照");
              }
            }
          });
        } catch (e) {
          bridge.toast("调起相机异常");
        }
      },
      openAlbum: function () {
        var self = this;
        if (!albMod || !albMod.openAlbumList) {
          self.loading = false;
          self.errText = "当前手表系统不支持相册接口";
          return;
        }
        try {
          albMod.openAlbumList({
            success: function () { self.nextPage(); },
            fail: function (err, code) {
              self.loading = false;
              self.errText = "打开相册失败(" + String(code || err || "无权限") + ")，请在手表设置中允许访问媒体影音";
            }
          });
        } catch (e) {
          self.loading = false;
          self.errText = "相册调用异常";
        }
      },
      _rebuildRows: function () {
        var list = [];
        var i, it, j, idx;
        for (i = 0; i < this.rawItems.length; i++) {
          it = this.rawItems[i];
          idx = 0;
          for (j = 0; j < this.selected.length; j++) {
            if (this.selected[j] === it.uri) { idx = j + 1; break; }
          }
          list.push({ uri: it.uri, thumb: it.thumb, empty: false, selIdx: idx });
        }
        if (list.length % 2 === 1) list.push({ uri: "", thumb: "", empty: true, selIdx: 0 });
        var rows = [];
        for (i = 0; i < list.length; i += 2) {
          rows.push({ key: "r_" + this.pageNo + "_" + i, c0: list[i], c1: list[i + 1] });
        }
        this.rows = rows;
      },
      nextPage: function (hopCount) {
        var self = this;
        var hops = Number(hopCount || 0);
        if (self.busy || self.isLast) return;
        if (!albMod || !albMod.getNextAlbumList) { self.loading = false; return; }
        self.busy = true;
        try {
          albMod.getNextAlbumList({
            type: "all",
            success: function (res) {
              self.loading = false;
              self.busy = false;
              var raw = (res && res.list) ? res.list : [];
              var imgs = [];
              var i, x;
              for (i = 0; i < raw.length; i++) {
                x = raw[i];
                if (isImageItem(x)) {
                  imgs.push({ uri: String(x.uri), thumb: String(x.thumbnail || x.uri) });
                }
              }
              if (!imgs.length) {
                if (raw.length > 0 && hops < 8) {
                  self.nextPage(hops + 1);
                  return;
                }
                self.isLast = true;
                if (self.pageNo === 0) self.errText = "相册暂无可选图片";
                else bridge.toast("已是最后一页");
                return;
              }
              self.pageNo += 1;
              self.rawItems = imgs;
              self._rebuildRows();
            },
            fail: function (err, code) {
              self.loading = false;
              self.busy = false;
              if (self.pageNo === 0) self.errText = "读取相册失败(" + (code || "?") + ")";
            }
          });
        } catch (e) {
          self.loading = false;
          self.busy = false;
        }
      },
      prevPage: function () {
        var self = this;
        if (self.busy || self.pageNo <= 1 || !albMod || !albMod.getPreAlbumList) return;
        self.busy = true;
        try {
          albMod.getPreAlbumList({
            type: "all",
            success: function (res) {
              self.busy = false;
              self.isLast = false;
              self.pageNo -= 1;
              var raw = (res && res.list) ? res.list : [];
              var imgs = [];
              var i, x;
              for (i = 0; i < raw.length; i++) {
                x = raw[i];
                if (isImageItem(x)) imgs.push({ uri: String(x.uri), thumb: String(x.thumbnail || x.uri) });
              }
              self.rawItems = imgs;
              self._rebuildRows();
            },
            fail: function () { self.busy = false; }
          });
        } catch (e) {
          self.busy = false;
        }
      },
      toggleCell: function (cell) {
        if (this.confirmed || !cell || cell.empty || !cell.uri) return;
        var maxN = Math.max(1, Math.min(10, Number(this.maxCount || 1)));
        if (this.mode !== "multi") {
          this.selected = [cell.uri];
          this.confirmPick();
          return;
        }
        var next = this.selected.slice();
        var pos = next.indexOf(cell.uri);
        if (pos >= 0) {
          next.splice(pos, 1);
        } else {
          if (next.length >= maxN) {
            bridge.toast("最多选 " + maxN + " 张");
            return;
          }
          next.push(cell.uri);
        }
        this.selected = next;
        this._rebuildRows();
      },
      confirmPick: function () {
        if (this.confirmed) return;
        if (!this.selected || !this.selected.length) return;
        this.confirmed = true;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def.albumPickResult = {
            mode: this.mode,
            uris: this.selected.slice(),
            ts: Date.now()
          };
        }
        this.closeAlbum();
        bridge.navBack();
      },
      cancelBack: function () {
        this.closeAlbum();
        bridge.navBack();
      }
    }
  };
};
