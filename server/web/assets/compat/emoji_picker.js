(function() {
  const EMOJI_LIST = [{ "ch": "\u{1F600}", "label": "\u5927\u7B11", "src": "/assets/emoji/e00.png" }, { "ch": "\u{1F604}", "label": "\u5F00\u5FC3", "src": "/assets/emoji/e01.png" }, { "ch": "\u{1F601}", "label": "\u563B\u563B", "src": "/assets/emoji/e02.png" }, { "ch": "\u{1F602}", "label": "\u7B11\u54ED", "src": "/assets/emoji/e03.png" }, { "ch": "\u{1F923}", "label": "\u7B11\u7FFB", "src": "/assets/emoji/e04.png" }, { "ch": "\u{1F60A}", "label": "\u5FAE\u7B11", "src": "/assets/emoji/e05.png" }, { "ch": "\u{1F607}", "label": "\u5929\u4F7F", "src": "/assets/emoji/e06.png" }, { "ch": "\u{1F609}", "label": "\u7728\u773C", "src": "/assets/emoji/e07.png" }, { "ch": "\u{1F60D}", "label": "\u82B1\u75F4", "src": "/assets/emoji/e08.png" }, { "ch": "\u{1F970}", "label": "\u559C\u7231", "src": "/assets/emoji/e09.png" }, { "ch": "\u{1F618}", "label": "\u98DE\u543B", "src": "/assets/emoji/e10.png" }, { "ch": "\u{1F60B}", "label": "\u7F8E\u5473", "src": "/assets/emoji/e11.png" }, { "ch": "\u{1F61C}", "label": "\u8C03\u76AE", "src": "/assets/emoji/e12.png" }, { "ch": "\u{1F92A}", "label": "\u6ED1\u7A3D", "src": "/assets/emoji/e13.png" }, { "ch": "\u{1F60E}", "label": "\u9177", "src": "/assets/emoji/e14.png" }, { "ch": "\u{1F929}", "label": "\u661F\u661F\u773C", "src": "/assets/emoji/e15.png" }, { "ch": "\u{1F973}", "label": "\u5E86\u795D", "src": "/assets/emoji/e16.png" }, { "ch": "\u{1F60F}", "label": "\u5F97\u610F", "src": "/assets/emoji/e17.png" }, { "ch": "\u{1F914}", "label": "\u601D\u8003", "src": "/assets/emoji/e18.png" }, { "ch": "\u{1F928}", "label": "\u7591\u60D1", "src": "/assets/emoji/e19.png" }, { "ch": "\u{1F610}", "label": "\u65E0\u8BED", "src": "/assets/emoji/e20.png" }, { "ch": "\u{1F644}", "label": "\u7FFB\u767D\u773C", "src": "/assets/emoji/e21.png" }, { "ch": "\u{1F60C}", "label": "\u5B89\u5FC3", "src": "/assets/emoji/e22.png" }, { "ch": "\u{1F634}", "label": "\u56F0\u4E86", "src": "/assets/emoji/e23.png" }, { "ch": "\u{1F637}", "label": "\u53E3\u7F69", "src": "/assets/emoji/e24.png" }, { "ch": "\u{1F912}", "label": "\u53D1\u70E7", "src": "/assets/emoji/e25.png" }, { "ch": "\u{1F92F}", "label": "\u9707\u64BC", "src": "/assets/emoji/e26.png" }, { "ch": "\u{1F633}", "label": "\u8138\u7EA2", "src": "/assets/emoji/e27.png" }, { "ch": "\u{1F97A}", "label": "\u6073\u6C42", "src": "/assets/emoji/e28.png" }, { "ch": "\u{1F622}", "label": "\u6D41\u6CEA", "src": "/assets/emoji/e29.png" }, { "ch": "\u{1F62D}", "label": "\u5927\u54ED", "src": "/assets/emoji/e30.png" }, { "ch": "\u{1F631}", "label": "\u5C16\u53EB", "src": "/assets/emoji/e31.png" }, { "ch": "\u{1F621}", "label": "\u751F\u6C14", "src": "/assets/emoji/e32.png" }, { "ch": "\u{1F92C}", "label": "\u6012\u9A82", "src": "/assets/emoji/e33.png" }, { "ch": "\u{1F608}", "label": "\u5C0F\u6076\u9B54", "src": "/assets/emoji/e34.png" }, { "ch": "\u{1F47B}", "label": "\u5E7D\u7075", "src": "/assets/emoji/e35.png" }, { "ch": "\u{1F480}", "label": "\u9AB7\u9AC5", "src": "/assets/emoji/e36.png" }, { "ch": "\u{1F4A9}", "label": "\u4FBF\u4FBF", "src": "/assets/emoji/e37.png" }, { "ch": "\u{1F44D}", "label": "\u70B9\u8D5E", "src": "/assets/emoji/e38.png" }, { "ch": "\u{1F44E}", "label": "\u8E29", "src": "/assets/emoji/e39.png" }, { "ch": "\u{1F44F}", "label": "\u9F13\u638C", "src": "/assets/emoji/e40.png" }, { "ch": "\u{1F64F}", "label": "\u611F\u8C22", "src": "/assets/emoji/e41.png" }, { "ch": "\u{1F4AA}", "label": "\u52A0\u6CB9", "src": "/assets/emoji/e42.png" }, { "ch": "\u{1F44C}", "label": "OK", "src": "/assets/emoji/e43.png" }, { "ch": "\u270C\uFE0F", "label": "\u8036", "src": "/assets/emoji/e44.png" }, { "ch": "\u{1F91D}", "label": "\u63E1\u624B", "src": "/assets/emoji/e45.png" }, { "ch": "\u2764\uFE0F", "label": "\u7EA2\u5FC3", "src": "/assets/emoji/e46.png" }, { "ch": "\u{1F494}", "label": "\u5FC3\u788E", "src": "/assets/emoji/e47.png" }, { "ch": "\u{1F525}", "label": "\u706B\u70ED", "src": "/assets/emoji/e48.png" }, { "ch": "\u2728", "label": "\u95EA\u8000", "src": "/assets/emoji/e49.png" }, { "ch": "\u{1F4AF}", "label": "\u6EE1\u5206", "src": "/assets/emoji/e50.png" }, { "ch": "\u{1F389}", "label": "\u62C9\u82B1", "src": "/assets/emoji/e51.png" }, { "ch": "\u{1F3C6}", "label": "\u5956\u676F", "src": "/assets/emoji/e52.png" }, { "ch": "\u{1F3AE}", "label": "\u6E38\u620F", "src": "/assets/emoji/e53.png" }, { "ch": "\u{1F3B5}", "label": "\u97F3\u4E50", "src": "/assets/emoji/e54.png" }, { "ch": "\u231A", "label": "\u624B\u8868", "src": "/assets/emoji/e55.png" }, { "ch": "\u{1F979}", "label": "\u611F\u52A8", "src": "/assets/emoji/e56.png" }, { "ch": "\u{1F917}", "label": "\u62B1\u62B1", "src": "/assets/emoji/e57.png" }, { "ch": "\u{1FAE3}", "label": "\u5077\u770B", "src": "/assets/emoji/e58.png" }, { "ch": "\u{1FAE1}", "label": "\u656C\u793C", "src": "/assets/emoji/e59.png" }, { "ch": "\u{1FAE0}", "label": "\u878D\u5316", "src": "/assets/emoji/e60.png" }, { "ch": "\u{1F92B}", "label": "\u5618", "src": "/assets/emoji/e61.png" }, { "ch": "\u{1F92D}", "label": "\u6342\u5634\u7B11", "src": "/assets/emoji/e62.png" }, { "ch": "\u{1F924}", "label": "\u6D41\u53E3\u6C34", "src": "/assets/emoji/e63.png" }, { "ch": "\u{1F975}", "label": "\u597D\u70ED", "src": "/assets/emoji/e64.png" }, { "ch": "\u{1F976}", "label": "\u597D\u51B7", "src": "/assets/emoji/e65.png" }, { "ch": "\u{1F971}", "label": "\u54C8\u6B20", "src": "/assets/emoji/e66.png" }, { "ch": "\u{1F624}", "label": "\u50B2\u5A07", "src": "/assets/emoji/e67.png" }, { "ch": "\u{1F921}", "label": "\u5C0F\u4E11", "src": "/assets/emoji/e68.png" }, { "ch": "\u{1F916}", "label": "\u673A\u5668\u4EBA", "src": "/assets/emoji/e69.png" }, { "ch": "\u{1F47E}", "label": "\u50CF\u7D20\u602A", "src": "/assets/emoji/e70.png" }, { "ch": "\u{1F44B}", "label": "\u6325\u624B", "src": "/assets/emoji/e71.png" }, { "ch": "\u{1F64C}", "label": "\u4E3E\u53CC\u624B", "src": "/assets/emoji/e72.png" }, { "ch": "\u{1FAF6}", "label": "\u6BD4\u5FC3", "src": "/assets/emoji/e73.png" }, { "ch": "\u{1F91E}", "label": "\u597D\u8FD0", "src": "/assets/emoji/e74.png" }, { "ch": "\u{1F919}", "label": "666\u624B\u52BF", "src": "/assets/emoji/e75.png" }, { "ch": "\u{1F440}", "label": "\u56F4\u89C2", "src": "/assets/emoji/e76.png" }, { "ch": "\u{1F451}", "label": "\u7687\u51A0", "src": "/assets/emoji/e77.png" }, { "ch": "\u{1F48E}", "label": "\u94BB\u77F3", "src": "/assets/emoji/e78.png" }, { "ch": "\u{1F431}", "label": "\u732B\u732B", "src": "/assets/emoji/e79.png" }, { "ch": "\u{1F436}", "label": "\u72D7\u72D7", "src": "/assets/emoji/e80.png" }, { "ch": "\u{1F43C}", "label": "\u718A\u732B", "src": "/assets/emoji/e81.png" }, { "ch": "\u{1F98A}", "label": "\u5C0F\u72D0\u72F8", "src": "/assets/emoji/e82.png" }, { "ch": "\u{1F438}", "label": "\u9752\u86D9", "src": "/assets/emoji/e83.png" }, { "ch": "\u{1F427}", "label": "\u4F01\u9E45", "src": "/assets/emoji/e84.png" }, { "ch": "\u{1F338}", "label": "\u6A31\u82B1", "src": "/assets/emoji/e85.png" }, { "ch": "\u{1F308}", "label": "\u5F69\u8679", "src": "/assets/emoji/e86.png" }, { "ch": "\u2600\uFE0F", "label": "\u592A\u9633", "src": "/assets/emoji/e87.png" }, { "ch": "\u{1F319}", "label": "\u6708\u4EAE", "src": "/assets/emoji/e88.png" }, { "ch": "\u2B50", "label": "\u661F\u661F", "src": "/assets/emoji/e89.png" }, { "ch": "\u26A1", "label": "\u95EA\u7535", "src": "/assets/emoji/e90.png" }, { "ch": "\u2744\uFE0F", "label": "\u96EA\u82B1", "src": "/assets/emoji/e91.png" }, { "ch": "\u{1F349}", "label": "\u897F\u74DC", "src": "/assets/emoji/e92.png" }, { "ch": "\u{1F370}", "label": "\u86CB\u7CD5", "src": "/assets/emoji/e93.png" }, { "ch": "\u{1F9CB}", "label": "\u5976\u8336", "src": "/assets/emoji/e94.png" }, { "ch": "\u{1F680}", "label": "\u706B\u7BAD", "src": "/assets/emoji/e95.png" }, { "ch": "\u{1F381}", "label": "\u793C\u7269", "src": "/assets/emoji/e96.png" }, { "ch": "\u{1F4A1}", "label": "\u7075\u611F", "src": "/assets/emoji/e97.png" }, { "ch": "\u{1F3A7}", "label": "\u8033\u673A", "src": "/assets/emoji/e98.png" }, { "ch": "\u{1F3A8}", "label": "\u7ED8\u753B", "src": "/assets/emoji/e99.png" }];
  let activePop = null;
  function closePop() {
    if (activePop) {
      activePop.remove();
      activePop = null;
    }
  }
  function insertAtCursor(el, str) {
    if (!el) return;
    const cur = String(el.value || "");
    const inp = el.shadowRoot ? el.shadowRoot.querySelector("input,textarea") : el;
    const start = inp && typeof inp.selectionStart === "number" ? inp.selectionStart : cur.length;
    const end = inp && typeof inp.selectionEnd === "number" ? inp.selectionEnd : cur.length;
    el.value = cur.slice(0, start) + str + cur.slice(end);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    try {
      el.focus();
    } catch (e) {
    }
  }
  function openPicker(anchorBtn, targetInput) {
    if (activePop && activePop._anchor === anchorBtn) {
      closePop();
      return;
    }
    closePop();
    const pop = document.createElement("div");
    pop.className = "tovi-emoji-pop";
    pop._anchor = anchorBtn;
    pop.innerHTML = `<div class='tovi-emoji-pop-hdr'><span>Google Noto \u8868\u60C5\uFF08\u70B9\u51FB\u63D2\u5165\uFF0C\u4EA6\u53EF\u7528\u7CFB\u7EDF\u8F93\u5165\u6CD5\u8F93\u5165\u4EFB\u610F\u8868\u60C5\uFF09</span><button type='button' class='tovi-emoji-pop-x'>\xD7</button></div><div class='tovi-emoji-grid'>` + EMOJI_LIST.map((e, i) => `<button type='button' class='tovi-emoji-item' data-idx='${i}' title='${e.label}'><img src='${e.src}' alt='${e.ch}' loading='lazy' /></button>`).join("") + `</div>`;
    document.body.appendChild(pop);
    const rect = anchorBtn.getBoundingClientRect();
    const pw = Math.min(336, window.innerWidth - 20);
    pop.style.width = pw + "px";
    const topbarEl = document.getElementById("tovi-topbar");
    const topbarH = topbarEl ? Math.ceil(topbarEl.getBoundingClientRect().bottom) : 64;
    const bottomReserve = window.innerWidth <= 900 ? 74 : 16;
    let left = Math.max(10, Math.min(rect.left, window.innerWidth - pw - 10));
    let top = rect.top - 252;
    if (top < topbarH + 8) top = rect.bottom + 8;
    top = Math.max(topbarH + 8, Math.min(top, window.innerHeight - 252 - bottomReserve));
    pop.style.left = left + "px";
    pop.style.top = top + "px";
    pop.querySelector(".tovi-emoji-pop-x").onclick = closePop;
    pop.querySelectorAll(".tovi-emoji-item").forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const item = EMOJI_LIST[Number(btn.dataset.idx)];
        if (item) insertAtCursor(targetInput, item.ch);
      };
    });
    activePop = pop;
  }
  document.addEventListener("click", (ev) => {
    if (activePop && !activePop.contains(ev.target) && ev.target !== activePop._anchor && !activePop._anchor.contains(ev.target)) {
      closePop();
    }
  });
  window.ToviEmoji = { list: EMOJI_LIST, openPicker, close: closePop };
})();
