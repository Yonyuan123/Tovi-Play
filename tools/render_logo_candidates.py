#!/usr/bin/env python3
"""
Generate 4 distinct brand LOGO candidates (SVG + 1440x820 HTML showcase board)
for Tovi 个性主题商店.
"""
import os

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "logo_candidates")

LOGO_A = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="2" y="2" width="124" height="124" rx="28" fill="#F8F6F1" stroke="#E2DCD1" stroke-width="2"/>
  <!-- Bauhaus modular T crossbar (4 crisp theme swatch blocks, no broken 'i' gap) -->
  <rect x="22" y="24" width="26" height="24" rx="7" fill="#E5484D"/>
  <rect x="52" y="24" width="24" height="24" rx="7" fill="#F59E0B"/>
  <rect x="80" y="24" width="26" height="24" rx="7" fill="#2563EB"/>
  <!-- Solid deep-ink architectural T stem -->
  <rect x="52" y="52" width="24" height="52" rx="8" fill="#18181B"/>
  <!-- Single emerald theme-chip dot on stem bottom-right for playful asymmetry -->
  <circle cx="93" cy="92" r="11" fill="#10B981"/>
</svg>"""

LOGO_B = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="0" y="0" width="128" height="128" rx="28" fill="#E8492A"/>
  <!-- Crisp white geometric T crossbar clipped cleanly at top-right fold diagonal -->
  <path d="M32 25 H78 L101 48 H32 A6 6 0 0 1 26 42 V31 A6 6 0 0 1 32 25 Z" fill="#FFFFFF"/>
  <!-- Solid white stem seamlessly joined -->
  <rect x="53" y="45" width="22" height="58" rx="6" fill="#FFFFFF"/>
  <!-- Subtle crisp fold-back skin layer triangle -->
  <path d="M78 25 V42 A6 6 0 0 0 84 48 H101 Z" fill="#FFD4C4"/>
  <!-- Clean circular counter echoing 'To' and theme-ring -->
  <circle cx="92" cy="88" r="10.5" stroke="#FFFFFF" stroke-width="6"/>
</svg>"""

LOGO_C = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="2" y="2" width="124" height="124" rx="28" fill="#FAF7F2" stroke="#E5DEC9" stroke-width="2"/>
  <rect x="9" y="9" width="110" height="110" rx="22" fill="#16171B"/>
  <text x="64" y="54" text-anchor="middle" fill="#FAF7F2"
        font-family="'Segoe UI', 'PingFang SC', 'Noto Sans SC', Arial, sans-serif"
        font-size="44" font-weight="800" letter-spacing="-1.5">To</text>
  <text x="38" y="100" text-anchor="middle" fill="#FAF7F2"
        font-family="'Segoe UI', 'PingFang SC', 'Noto Sans SC', Arial, sans-serif"
        font-size="40" font-weight="800" letter-spacing="-1">vi</text>
  <rect x="66" y="64" width="41" height="41" rx="9" fill="#E5383B"/>
  <text x="86.5" y="94" text-anchor="middle" fill="#FFFFFF"
        font-family="'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif"
        font-size="25" font-weight="800">题</text>
</svg>"""

LOGO_D = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="2" y="2" width="124" height="124" rx="28" fill="#EEF3FF" stroke="#D4E0FA" stroke-width="2"/>
  <!-- Fanned theme swatch cards -->
  <g transform="translate(66 64) rotate(14)">
    <rect x="-34" y="-38" width="76" height="62" rx="14" fill="#0F9D8A"/>
  </g>
  <g transform="translate(62 62) rotate(7)">
    <rect x="-36" y="-36" width="78" height="62" rx="14" fill="#F4B400"/>
  </g>
  <rect x="24" y="30" width="78" height="62" rx="14" fill="#F05D4E"/>
  <!-- Foreground deep-navy wordmark card -->
  <rect x="18" y="42" width="84" height="64" rx="15" fill="#131A29"/>
  <text x="60" y="79" text-anchor="middle" fill="#FFFFFF"
        font-family="'Segoe UI', 'PingFang SC', 'Noto Sans SC', Arial, sans-serif"
        font-size="28" font-weight="800" letter-spacing="-0.6">Tovi</text>
  <!-- 3 micro swatch dots echoing the theme deck -->
  <circle cx="48" cy="92" r="3.2" fill="#F05D4E"/>
  <circle cx="60" cy="92" r="3.2" fill="#F4B400"/>
  <circle cx="72" cy="92" r="3.2" fill="#0F9D8A"/>
</svg>"""

CANDIDATES = [
    {
        "id": "A",
        "title": "方案 A · 积木色块「模块主题徽章」",
        "desc": "以暖白底盘承托红/琥珀/蓝三色顶栏积木与墨黑「T」字立柱，右下方翠绿圆标点缀，象征表盘、字体、图标与壁纸自由拼搭。",
        "svg": LOGO_A,
        "pill_bg": "#EEF2FF",
        "pill_fg": "#1E40AF",
    },
    {
        "id": "B",
        "title": "方案 B · 朱红折角「换肤字标」",
        "desc": "高识别度朱红圆角底板配白色「T」字右上折角撕页感 + 右下角环形「o」呼应 To，主打一键换肤与桌面即视感。",
        "svg": LOGO_B,
        "pill_bg": "#FEECE8",
        "pill_fg": "#B92B14",
    },
    {
        "id": "C",
        "title": "方案 C · 纸墨印章「Tovi · 题」",
        "desc": "瑞士网格 2×2 潮牌字标，墨黑底块内将「To / vi」与朱红汉字印章「题」并置，86×86 手表图标也极其醒目。",
        "svg": LOGO_C,
        "pill_bg": "#F3F0EA",
        "pill_fg": "#1F2024",
    },
    {
        "id": "D",
        "title": "方案 D · 叠卡色板「MD3 主题卡片」",
        "desc": "柔和云雾底托起三层偏转主题色卡（翠绿/琥珀/珊瑚）与深海蓝 Tovi 主卡及三色圆点，清爽精致、富有层次。",
        "svg": LOGO_D,
        "pill_bg": "#E6F4EA",
        "pill_fg": "#0F766E",
    },
]

HTML_TMPL = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>Tovi 个性主题商店 · LOGO 候选对比</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1440px;
    height: 820px;
    overflow: hidden;
    background: #F3F4F7;
    color: #18181B;
    font-family: "Noto Sans SC", "Microsoft YaHei", "Segoe UI", sans-serif;
  }}
  .page {{
    width: 1440px;
    height: 820px;
    padding: 26px 36px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }}
  .header {{
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 12px;
    border-bottom: 1px solid #E2E5EC;
  }}
  .header h1 {{
    font-size: 25px;
    font-weight: 800;
    letter-spacing: -0.3px;
    color: #111827;
  }}
  .header .sub {{
    font-size: 14px;
    color: #525866;
    font-weight: 500;
  }}
  .grid {{
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 18px;
  }}
  .card {{
    background: #FFFFFF;
    border-radius: 22px;
    border: 1px solid #E4E7EE;
    box-shadow: 0 4px 18px rgba(17, 24, 39, 0.04);
    padding: 20px 24px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 18px;
  }}
  .card-head {{
    display: flex;
    flex-direction: column;
    gap: 6px;
  }}
  .title-row {{
    display: flex;
    align-items: center;
    gap: 10px;
  }}
  .badge {{
    padding: 4px 11px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
  }}
  .card-title {{
    font-size: 18px;
    font-weight: 700;
    color: #111827;
  }}
  .card-desc {{
    font-size: 13px;
    color: #5A6270;
    line-height: 1.45;
  }}
  .showcase-row {{
    display: flex;
    align-items: center;
    gap: 22px;
  }}
  .icon-box {{
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }}
  .icon-label {{
    font-size: 11px;
    color: #6B7280;
    font-weight: 600;
  }}
  .lg-icon svg {{
    width: 128px;
    height: 128px;
    display: block;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.08));
  }}
  .watch-tile {{
    width: 130px;
    height: 130px;
    border-radius: 24px;
    background: #0E1014;
    border: 2px solid #232730;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }}
  .watch-tile svg {{
    width: 86px;
    height: 86px;
    display: block;
  }}
  .watch-cap {{
    font-size: 11px;
    color: #D1D5DB;
    font-weight: 600;
  }}
  .nav-stack {{
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }}
  .nav-bar {{
    height: 56px;
    border-radius: 14px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    gap: 10px;
  }}
  .nav-light {{
    background: #FFFFFF;
    border: 1px solid #E2E5EC;
    color: #18181B;
  }}
  .nav-dark {{
    background: #14171D;
    border: 1px solid #2A303C;
    color: #F4F6FA;
  }}
  .nav-bar svg {{
    width: 32px;
    height: 32px;
    flex-shrink: 0;
  }}
  .nav-brand {{
    display: flex;
    align-items: baseline;
    gap: 7px;
    white-space: nowrap;
  }}
  .nav-tovi {{
    font-size: 18px;
    font-weight: 800;
    letter-spacing: -0.2px;
  }}
  .nav-store {{
    font-size: 13px;
    font-weight: 600;
    opacity: 0.78;
  }}
  .nav-tag {{
    margin-left: auto;
    font-size: 10px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 6px;
    opacity: 0.65;
    border: 1px solid currentColor;
  }}
</style>
</head>
<body>
  <div class="page">
    <div class="header">
      <h1>Tovi 个性主题商店 · 统一品牌 LOGO 候选方案对比</h1>
      <div class="sub">手表桌面 86×86 实机尺寸 &nbsp;|&nbsp; 网页端浅色 / 深色顶栏联动锁标</div>
    </div>
    <div class="grid">
      {cards}
    </div>
  </div>
</body>
</html>
"""

CARD_TMPL = """
<div class="card">
  <div class="card-head">
    <div class="title-row">
      <span class="badge" style="background:{pill_bg};color:{pill_fg}">方案 {id}</span>
      <span class="card-title">{title_short}</span>
    </div>
    <p class="card-desc">{desc}</p>
  </div>

  <div class="showcase-row">
    <div class="icon-box">
      <div class="lg-icon">{svg}</div>
      <div class="icon-label">高清母版 128×128</div>
    </div>

    <div class="icon-box">
      <div class="watch-tile">
        {svg}
        <span class="watch-cap">Tovi商店</span>
      </div>
      <div class="icon-label">手表桌面 86×86</div>
    </div>

    <div class="nav-stack">
      <div class="nav-bar nav-light">
        {svg}
        <div class="nav-brand">
          <span class="nav-tovi">Tovi</span>
          <span class="nav-store">个性主题商店</span>
        </div>
        <span class="nav-tag">浅色顶栏</span>
      </div>
      <div class="nav-bar nav-dark">
        {svg}
        <div class="nav-brand">
          <span class="nav-tovi">Tovi</span>
          <span class="nav-store">个性主题商店</span>
        </div>
        <span class="nav-tag">深色顶栏</span>
      </div>
    </div>
  </div>
</div>
"""


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    cards_html = []
    for c in CANDIDATES:
        svg_path = os.path.join(OUT_DIR, f"logo_{c['id'].lower()}.svg")
        with open(svg_path, "w", encoding="utf-8") as fp:
            fp.write(c["svg"])
        title_short = c["title"].split("·", 1)[1].strip() if "·" in c["title"] else c["title"]
        cards_html.append(
            CARD_TMPL.format(
                id=c["id"],
                title_short=title_short,
                desc=c["desc"],
                svg=c["svg"],
                pill_bg=c["pill_bg"],
                pill_fg=c["pill_fg"],
            )
        )
    board_path = os.path.join(OUT_DIR, "logo_board.html")
    with open(board_path, "w", encoding="utf-8") as fp:
        fp.write(HTML_TMPL.format(cards="\n".join(cards_html)))
    print("Generated refined SVGs and board:", board_path)


if __name__ == "__main__":
    main()
