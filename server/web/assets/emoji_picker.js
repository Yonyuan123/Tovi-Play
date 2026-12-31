// Tovi Play Web Google Noto Emoji Picker (inserts standard Unicode Emoji; users may also type any OS emoji freely)
(function () {
  const EMOJI_LIST = [{"ch": "😀", "label": "大笑", "src": "/assets/emoji/e00.png"}, {"ch": "😄", "label": "开心", "src": "/assets/emoji/e01.png"}, {"ch": "😁", "label": "嘻嘻", "src": "/assets/emoji/e02.png"}, {"ch": "😂", "label": "笑哭", "src": "/assets/emoji/e03.png"}, {"ch": "🤣", "label": "笑翻", "src": "/assets/emoji/e04.png"}, {"ch": "😊", "label": "微笑", "src": "/assets/emoji/e05.png"}, {"ch": "😇", "label": "天使", "src": "/assets/emoji/e06.png"}, {"ch": "😉", "label": "眨眼", "src": "/assets/emoji/e07.png"}, {"ch": "😍", "label": "花痴", "src": "/assets/emoji/e08.png"}, {"ch": "🥰", "label": "喜爱", "src": "/assets/emoji/e09.png"}, {"ch": "😘", "label": "飞吻", "src": "/assets/emoji/e10.png"}, {"ch": "😋", "label": "美味", "src": "/assets/emoji/e11.png"}, {"ch": "😜", "label": "调皮", "src": "/assets/emoji/e12.png"}, {"ch": "🤪", "label": "滑稽", "src": "/assets/emoji/e13.png"}, {"ch": "😎", "label": "酷", "src": "/assets/emoji/e14.png"}, {"ch": "🤩", "label": "星星眼", "src": "/assets/emoji/e15.png"}, {"ch": "🥳", "label": "庆祝", "src": "/assets/emoji/e16.png"}, {"ch": "😏", "label": "得意", "src": "/assets/emoji/e17.png"}, {"ch": "🤔", "label": "思考", "src": "/assets/emoji/e18.png"}, {"ch": "🤨", "label": "疑惑", "src": "/assets/emoji/e19.png"}, {"ch": "😐", "label": "无语", "src": "/assets/emoji/e20.png"}, {"ch": "🙄", "label": "翻白眼", "src": "/assets/emoji/e21.png"}, {"ch": "😌", "label": "安心", "src": "/assets/emoji/e22.png"}, {"ch": "😴", "label": "困了", "src": "/assets/emoji/e23.png"}, {"ch": "😷", "label": "口罩", "src": "/assets/emoji/e24.png"}, {"ch": "🤒", "label": "发烧", "src": "/assets/emoji/e25.png"}, {"ch": "🤯", "label": "震撼", "src": "/assets/emoji/e26.png"}, {"ch": "😳", "label": "脸红", "src": "/assets/emoji/e27.png"}, {"ch": "🥺", "label": "恳求", "src": "/assets/emoji/e28.png"}, {"ch": "😢", "label": "流泪", "src": "/assets/emoji/e29.png"}, {"ch": "😭", "label": "大哭", "src": "/assets/emoji/e30.png"}, {"ch": "😱", "label": "尖叫", "src": "/assets/emoji/e31.png"}, {"ch": "😡", "label": "生气", "src": "/assets/emoji/e32.png"}, {"ch": "🤬", "label": "怒骂", "src": "/assets/emoji/e33.png"}, {"ch": "😈", "label": "小恶魔", "src": "/assets/emoji/e34.png"}, {"ch": "👻", "label": "幽灵", "src": "/assets/emoji/e35.png"}, {"ch": "💀", "label": "骷髅", "src": "/assets/emoji/e36.png"}, {"ch": "💩", "label": "便便", "src": "/assets/emoji/e37.png"}, {"ch": "👍", "label": "点赞", "src": "/assets/emoji/e38.png"}, {"ch": "👎", "label": "踩", "src": "/assets/emoji/e39.png"}, {"ch": "👏", "label": "鼓掌", "src": "/assets/emoji/e40.png"}, {"ch": "🙏", "label": "感谢", "src": "/assets/emoji/e41.png"}, {"ch": "💪", "label": "加油", "src": "/assets/emoji/e42.png"}, {"ch": "👌", "label": "OK", "src": "/assets/emoji/e43.png"}, {"ch": "✌️", "label": "耶", "src": "/assets/emoji/e44.png"}, {"ch": "🤝", "label": "握手", "src": "/assets/emoji/e45.png"}, {"ch": "❤️", "label": "红心", "src": "/assets/emoji/e46.png"}, {"ch": "💔", "label": "心碎", "src": "/assets/emoji/e47.png"}, {"ch": "🔥", "label": "火热", "src": "/assets/emoji/e48.png"}, {"ch": "✨", "label": "闪耀", "src": "/assets/emoji/e49.png"}, {"ch": "💯", "label": "满分", "src": "/assets/emoji/e50.png"}, {"ch": "🎉", "label": "拉花", "src": "/assets/emoji/e51.png"}, {"ch": "🏆", "label": "奖杯", "src": "/assets/emoji/e52.png"}, {"ch": "🎮", "label": "游戏", "src": "/assets/emoji/e53.png"}, {"ch": "🎵", "label": "音乐", "src": "/assets/emoji/e54.png"}, {"ch": "⌚", "label": "手表", "src": "/assets/emoji/e55.png"}, {"ch": "🥹", "label": "感动", "src": "/assets/emoji/e56.png"}, {"ch": "🤗", "label": "抱抱", "src": "/assets/emoji/e57.png"}, {"ch": "🫣", "label": "偷看", "src": "/assets/emoji/e58.png"}, {"ch": "🫡", "label": "敬礼", "src": "/assets/emoji/e59.png"}, {"ch": "🫠", "label": "融化", "src": "/assets/emoji/e60.png"}, {"ch": "🤫", "label": "嘘", "src": "/assets/emoji/e61.png"}, {"ch": "🤭", "label": "捂嘴笑", "src": "/assets/emoji/e62.png"}, {"ch": "🤤", "label": "流口水", "src": "/assets/emoji/e63.png"}, {"ch": "🥵", "label": "好热", "src": "/assets/emoji/e64.png"}, {"ch": "🥶", "label": "好冷", "src": "/assets/emoji/e65.png"}, {"ch": "🥱", "label": "哈欠", "src": "/assets/emoji/e66.png"}, {"ch": "😤", "label": "傲娇", "src": "/assets/emoji/e67.png"}, {"ch": "🤡", "label": "小丑", "src": "/assets/emoji/e68.png"}, {"ch": "🤖", "label": "机器人", "src": "/assets/emoji/e69.png"}, {"ch": "👾", "label": "像素怪", "src": "/assets/emoji/e70.png"}, {"ch": "👋", "label": "挥手", "src": "/assets/emoji/e71.png"}, {"ch": "🙌", "label": "举双手", "src": "/assets/emoji/e72.png"}, {"ch": "🫶", "label": "比心", "src": "/assets/emoji/e73.png"}, {"ch": "🤞", "label": "好运", "src": "/assets/emoji/e74.png"}, {"ch": "🤙", "label": "666手势", "src": "/assets/emoji/e75.png"}, {"ch": "👀", "label": "围观", "src": "/assets/emoji/e76.png"}, {"ch": "👑", "label": "皇冠", "src": "/assets/emoji/e77.png"}, {"ch": "💎", "label": "钻石", "src": "/assets/emoji/e78.png"}, {"ch": "🐱", "label": "猫猫", "src": "/assets/emoji/e79.png"}, {"ch": "🐶", "label": "狗狗", "src": "/assets/emoji/e80.png"}, {"ch": "🐼", "label": "熊猫", "src": "/assets/emoji/e81.png"}, {"ch": "🦊", "label": "小狐狸", "src": "/assets/emoji/e82.png"}, {"ch": "🐸", "label": "青蛙", "src": "/assets/emoji/e83.png"}, {"ch": "🐧", "label": "企鹅", "src": "/assets/emoji/e84.png"}, {"ch": "🌸", "label": "樱花", "src": "/assets/emoji/e85.png"}, {"ch": "🌈", "label": "彩虹", "src": "/assets/emoji/e86.png"}, {"ch": "☀️", "label": "太阳", "src": "/assets/emoji/e87.png"}, {"ch": "🌙", "label": "月亮", "src": "/assets/emoji/e88.png"}, {"ch": "⭐", "label": "星星", "src": "/assets/emoji/e89.png"}, {"ch": "⚡", "label": "闪电", "src": "/assets/emoji/e90.png"}, {"ch": "❄️", "label": "雪花", "src": "/assets/emoji/e91.png"}, {"ch": "🍉", "label": "西瓜", "src": "/assets/emoji/e92.png"}, {"ch": "🍰", "label": "蛋糕", "src": "/assets/emoji/e93.png"}, {"ch": "🧋", "label": "奶茶", "src": "/assets/emoji/e94.png"}, {"ch": "🚀", "label": "火箭", "src": "/assets/emoji/e95.png"}, {"ch": "🎁", "label": "礼物", "src": "/assets/emoji/e96.png"}, {"ch": "💡", "label": "灵感", "src": "/assets/emoji/e97.png"}, {"ch": "🎧", "label": "耳机", "src": "/assets/emoji/e98.png"}, {"ch": "🎨", "label": "绘画", "src": "/assets/emoji/e99.png"}];
  let activePop = null;
  function closePop() {
    if (activePop) { activePop.remove(); activePop = null; }
  }
  function insertAtCursor(el, str) {
    if (!el) return;
    const cur = String(el.value || '');
    const inp = el.shadowRoot ? el.shadowRoot.querySelector('input,textarea') : el;
    const start = (inp && typeof inp.selectionStart === 'number') ? inp.selectionStart : cur.length;
    const end = (inp && typeof inp.selectionEnd === 'number') ? inp.selectionEnd : cur.length;
    el.value = cur.slice(0, start) + str + cur.slice(end);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    try { el.focus(); } catch (e) {}
  }
  function openPicker(anchorBtn, targetInput) {
    if (activePop && activePop._anchor === anchorBtn) { closePop(); return; }
    closePop();
    const pop = document.createElement('div');
    pop.className = 'tovi-emoji-pop';
    pop._anchor = anchorBtn;
    pop.innerHTML = `<div class='tovi-emoji-pop-hdr'><span>Google Noto 表情（点击插入，亦可用系统输入法输入任意表情）</span><button type='button' class='tovi-emoji-pop-x'>×</button></div>` +
      `<div class='tovi-emoji-grid'>` + EMOJI_LIST.map((e, i) => `<button type='button' class='tovi-emoji-item' data-idx='${i}' title='${e.label}'><img src='${e.src}' alt='${e.ch}' loading='lazy' /></button>`).join('') + `</div>`;
    document.body.appendChild(pop);
    const rect = anchorBtn.getBoundingClientRect();
    const pw = Math.min(336, window.innerWidth - 20);
    pop.style.width = pw + 'px';
    const topbarEl = document.getElementById('tovi-topbar');
    const topbarH = topbarEl ? Math.ceil(topbarEl.getBoundingClientRect().bottom) : 64;
    const bottomReserve = window.innerWidth <= 900 ? 74 : 16;
    let left = Math.max(10, Math.min(rect.left, window.innerWidth - pw - 10));
    let top = rect.top - 252;
    if (top < topbarH + 8) top = rect.bottom + 8;
    top = Math.max(topbarH + 8, Math.min(top, window.innerHeight - 252 - bottomReserve));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.querySelector('.tovi-emoji-pop-x').onclick = closePop;
    pop.querySelectorAll('.tovi-emoji-item').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const item = EMOJI_LIST[Number(btn.dataset.idx)];
        if (item) insertAtCursor(targetInput, item.ch);
      };
    });
    activePop = pop;
  }
  document.addEventListener('click', (ev) => {
    if (activePop && !activePop.contains(ev.target) && ev.target !== activePop._anchor && !activePop._anchor.contains(ev.target)) {
      closePop();
    }
  });
  window.ToviEmoji = { list: EMOJI_LIST, openPicker: openPicker, close: closePop };
})();
