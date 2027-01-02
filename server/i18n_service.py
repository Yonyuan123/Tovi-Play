#!/usr/bin/env python3
"""
Tovi Play Full-Server 12-Language Dynamic Translation Service (v6.0.0).
- 12 Languages:
  * Core 6 (pre-warmed): zh-CN, zh-HK, zh-TW, en, ja, ko
  * Extended 6 (on-demand + persistent): es, fr, de, ru, th, vi
- Storage: SQLite WAL (storage/i18n_cache.db) + bounded in-memory LRU + automatic migration from legacy i18n_cache.json.
- Overrides: Manual admin glossary overrides take highest precedence over AI cache and never get purged.
- Zero-blocking middleware helper: translate_json_payload() returns cached hits in <1ms, enforces a tight
  in-flight budget (default 2.2s) for uncached strings, and offloads remaining items to a low-priority background queue.
"""
import asyncio
import hashlib
import json
import os
import re
import sqlite3
import sys
import threading
import time
from collections import OrderedDict

if os.path.isdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs")) and os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs") not in sys.path:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs"))

try:
    import zhconv as _zhconv
except Exception:
    _zhconv = None

import aiohttp

LANG_REGISTRY = [
    {"code": "zh-CN", "label": "简体中文", "short": "简中", "group": "core", "native": "简体中文"},
    {"code": "zh-HK", "label": "繁體中文（香港）", "short": "繁港", "group": "core", "native": "繁體中文（香港）"},
    {"code": "zh-TW", "label": "繁體中文（台灣）", "short": "繁台", "group": "core", "native": "繁體中文（台灣）"},
    {"code": "en", "label": "English", "short": "EN", "group": "core", "native": "English"},
    {"code": "ja", "label": "日本語", "short": "日本語", "group": "core", "native": "日本語"},
    {"code": "ko", "label": "한국어", "short": "한국어", "group": "core", "native": "한국어"},
    {"code": "es", "label": "Español", "short": "ES", "group": "ext", "native": "Español"},
    {"code": "fr", "label": "Français", "short": "FR", "group": "ext", "native": "Français"},
    {"code": "de", "label": "Deutsch", "short": "DE", "group": "ext", "native": "Deutsch"},
    {"code": "ru", "label": "Русский", "short": "RU", "group": "ext", "native": "Русский"},
    {"code": "th", "label": "ภาษาไทย", "short": "TH", "group": "ext", "native": "ภาษาไทย"},
    {"code": "vi", "label": "Tiếng Việt", "short": "VI", "group": "ext", "native": "Tiếng Việt"},
]

SUPPORTED_LANGS = tuple(x["code"] for x in LANG_REGISTRY)
CORE_LLM_LANGS = ("en", "ja", "ko")

_LANG_NAMES = {
    "en": "natural, idiomatic American English",
    "ja": "natural, polished Japanese (日本語)",
    "ko": "natural, idiomatic Korean (한국어)",
    "zh-HK": "natural Hong Kong Traditional Chinese (香港繁體中文)",
    "zh-TW": "natural Taiwan Traditional Chinese (台灣繁體中文)",
    "es": "natural, idiomatic Spanish (Español)",
    "fr": "natural, idiomatic French (Français)",
    "de": "natural, idiomatic German (Deutsch)",
    "ru": "natural, idiomatic Russian (Русский)",
    "th": "natural, polite Thai (ภาษาไทย)",
    "vi": "natural, idiomatic Vietnamese (Tiếng Việt)",
}

# Curated Traditional Chinese phrase tables — split cleanly between Hong Kong & Taiwan conventions
_COMMON_TRAD_PHRASES = [
    ("个性主题", "個人化主題"),
    ("快应用", "快應用"),
    ("表盘", "錶盤"),
    ("全局字体", "全域字體"),
    ("头像框", "頭像框"),
    ("个人中心背景", "個人中心背景"),
    ("创作工坊", "創作工坊"),
    ("热度榜", "熱度榜"),
    ("消息中心", "訊息中心"),
    ("设置中心", "設定中心"),
    ("创作者面板", "創作者儀表板"),
    ("应用大厅", "應用大廳"),
    ("主题大厅", "主題大廳"),
    ("手表端", "手錶端"),
    ("网页端", "網頁端"),
    ("官方精选", "官方精選"),
    ("社区过检", "社群已審核"),
    ("私有推送", "私人推送"),
    ("立即推送", "立即推送"),
    ("下载量", "下載次數"),
    ("暂无评分", "尚無評分"),
    ("综合评分", "綜合評分"),
    ("点赞", "按讚"),
    ("收藏", "收藏"),
    ("举报", "檢舉"),
    ("申诉", "申訴"),
    ("安装包", "安裝套件"),
    ("版本号", "版本號"),
    ("开发者", "開發者"),
    ("管理员", "管理員"),
    ("超级管理员", "超級管理員"),
    ("安全助手", "安全助手"),
    ("未成年人保护", "未成年人保護"),
    ("用户协议", "使用者條款"),
    ("二维码", "QR Code"),
    ("绑定手表", "綁定手錶"),
    ("两步验证", "兩步驟驗證"),
    ("固件", "韌體"),
    ("确认", "確認"),
    ("取消", "取消"),
    ("提交", "送出"),
    ("登录", "登入"),
    ("退出登录", "登出"),
    ("注册", "註冊"),
    ("上传", "上傳"),
    ("下载", "下載"),
    ("搜索", "搜尋"),
    ("筛选", "篩選"),
    ("排序", "排序"),
    ("预览", "預覽"),
    ("编辑", "編輯"),
    ("删除", "刪除"),
    ("恢复", "復原"),
    ("反馈", "回饋"),
    ("教程", "教學"),
    ("关于", "關於"),
    ("蓝牙", "藍牙"),
    ("账号", "帳號"),
    ("密码", "密碼"),
    ("评论", "留言"),
    ("回复", "回覆"),
    ("简介", "簡介"),
    ("昵称", "暱稱"),
    ("实测可用", "實測可用"),
    ("链接", "連結"),
    ("图标", "圖示"),
    ("字体", "字體"),
    ("套装", "套組"),
    ("跑马灯", "跑馬燈"),
    ("打卡", "簽到"),
    ("日历", "行事曆"),
    ("沙箱", "沙盒"),
    ("日志", "日誌"),
    ("协议", "條款"),
    ("声明", "聲明"),
    ("审核通过", "審核通過"),
    ("待审核", "待審核"),
]

_HK_PHRASE_MAP = [
    ("软件", "軟件"),
    ("硬件", "硬件"),
    ("网络", "網絡"),
    ("服务器", "伺服器"),
    ("缓存", "快取"),
    ("屏幕", "熒幕"),
    ("分辨率", "解像度"),
    ("默认", "預設"),
    ("刷新", "重新整理"),
    ("卸载", "解除安裝"),
    ("安装器", "安裝程式"),
    ("包名", "套件名稱"),
    ("壁纸", "牆紙"),
    ("隐私政策", "私隱政策"),
    ("设备", "裝置"),
    ("数据", "數據"),
    ("文件", "檔案"),
    ("信息", "資訊"),
    ("邮箱", "電郵"),
    ("调试台", "除錯台"),
    ("智能手表", "智能手錶"),
    ("识别令牌码", "識別令牌碼"),
] + _COMMON_TRAD_PHRASES

_TW_PHRASE_MAP = [
    ("软件", "軟體"),
    ("硬件", "硬體"),
    ("网络", "網路"),
    ("服务器", "伺服器"),
    ("缓存", "快取"),
    ("屏幕", "螢幕"),
    ("分辨率", "解析度"),
    ("默认", "預設"),
    ("刷新", "重新整理"),
    ("卸载", "解除安裝"),
    ("安装器", "安裝程式"),
    ("包名", "套件名稱"),
    ("壁纸", "桌布"),
    ("隐私政策", "隱私權政策"),
    ("设备", "裝置"),
    ("数据", "資料"),
    ("文件", "檔案"),
    ("信息", "資訊"),
    ("邮箱", "電子郵件"),
    ("调试台", "除錯台"),
    ("智能手表", "智慧手錶"),
    ("识别令牌码", "識別權杖碼"),
] + _COMMON_TRAD_PHRASES

# High-frequency Simplified -> Traditional single-character fallback map
_S2T_SRC = (
    "爱碍安按案暗摆办帮绑报备贝辈本笔毕闭边编变标表别宾滨并拨补布步财采彩参残仓藏操册侧层产长场厂畅车彻尘陈衬称成诚承程吃迟持尺冲虫宠抽仇筹绸丑出初除厨储处触川传船创春词辞磁雌次聪从丛粗促窜催错达答打大带贷待单担胆弹当党挡档导岛倒祷到盗道得德灯登等邓敌涤底抵地递第点电店垫淀殿调掉吊叠订钉顶定东冬懂动冻栋斗读独堵赌杜度渡端短断段锻堆队对顿盾多夺躲额恶饿儿尔耳二发罚阀法帆番翻凡烦繁反返犯泛饭范方防妨仿访放飞非肥废费分纷坟粉奋份愤丰风枫封疯峰锋缝讽凤奉佛否夫肤伏扶服浮符幅福抚府辅腐父付妇负附复赴副富腹覆该改概盖干甘杆肝赶敢感刚钢纲岗港杠高稿告哥歌革格隔个各给根跟更耕工功攻供宫恭贡共沟狗构购够估姑孤古谷股骨鼓固故顾瓜刮挂乖拐怪关观官冠馆管贯惯广归龟规闺硅轨鬼柜贵桂滚锅国果过哈孩海害含寒韩喊汉汗旱航豪毫好号浩耗喝合何和河核荷盒贺黑痕很狠恨恒横衡轰哄红宏洪鸿虹候后呼忽胡壶湖糊虎护户互花华滑画划化话怀坏欢还环缓换唤患荒慌皇黄晃谎灰挥辉恢复回毁悔汇会绘贿婚浑魂混活火伙或货获祸击机鸡积基绩激及吉级即极急疾集籍几己挤脊计记纪技际剂季继寄加夹佳家嘉假价架驾嫁监坚尖间艰兼肩监检简碱剪见件建健剑荐践鉴键箭江姜将浆僵讲奖桨降交郊娇浇骄胶焦椒角脚搅缴叫轿较教阶皆接揭街节劫杰洁结捷截竭姐解介界借戒届进近劲尽禁京经惊晶睛精井景警净径竞境镜静纠究久酒旧救就居拘狙驹菊局橘举矩句巨拒具俱剧据距锯聚捐卷倦绢决绝觉掘军君均菌俊卡开凯刊勘砍看康慷抗考烤靠科颗壳咳可克刻客课肯恳坑空孔控口扣枯哭苦库裤夸垮跨块快宽款狂况矿框亏盔窥葵魁愧馈溃昆困扩括阔垃拉啦喇腊蜡辣来赖兰拦栏蓝篮览懒烂滥郎狼廊朗浪捞劳牢老乐雷垒泪类累冷厘梨离璃黎礼李里理力历厉立丽利励例隶粒连怜帘莲联廉脸练炼恋链良凉梁粮两亮谅辆量聊辽疗僚了料列烈裂猎邻林临淋磷灵龄凌铃陵领岭令另溜刘流留硫柳六龙笼聋隆垄拢楼漏露卢炉芦鲁陆录鹿禄路赂露驴旅铝履律虑率绿氯滤乱掠略轮伦论罗萝逻螺裸洛络落妈麻马码玛骂吗嘛买迈麦卖脉瞒蛮满漫忙芒盲茫猫毛矛茅茂冒贸帽貌么没枚眉梅媒煤每美妹魅门闷们萌盟猛蒙梦弥迷谜米密秘蜜眠绵棉免勉面苗描秒妙庙灭民敏名明鸣命摸模膜磨魔抹末莫墨默谋某木目牧墓幕慕穆拿哪内那纳娜乃奶耐男南难囊恼脑闹呢嫩能泥尼拟你逆匿溺年念娘酿鸟尿捏您宁凝牛扭纽农浓弄奴努怒女暖挪诺哦欧偶爬怕拍排牌派攀盘判叛盼庞旁胖抛炮跑泡赔陪配佩喷盆膨捧碰批披劈皮疲脾匹辟屁篇偏片骗飘漂票拼贫频品聘乒平评凭苹屏瓶坡泼颇婆破迫魄扑铺葡蒲朴浦普谱七妻栖戚期欺漆齐其奇歧祈棋旗企启起气弃汽泣契器恰洽千迁牵铅谦签前钱钳潜浅遣欠歉枪腔强墙抢悄敲乔桥瞧巧切茄窃亲侵钦芹琴禽勤青轻倾清情晴庆穷秋丘球求区曲驱屈躯趋取娶去趣圈全权泉拳犬劝券缺却确鹊群燃染让饶扰绕惹热人仁忍认任刃韧扔仍日荣绒容融溶熔柔肉如儒乳辱入软锐瑞润若弱撒洒萨塞赛三伞散桑嗓丧扫嫂色森僧杀沙纱傻啥筛晒山删衫闪陕扇善伤商赏上尚烧稍梢少哨绍舍设社射涉摄申伸身深神审婶肾慎渗声生牲胜圣绳省剩盛失师诗施狮湿十石时识实拾食蚀史使始驶士氏世市示式事侍势视试饰室逝释适收手守首寿受兽售授瘦书殊梳舒疏输叔熟暑署属鼠术束述树竖数刷耍衰摔甩帅率栓双霜爽谁水税睡顺说硕丝司私思斯撕死四寺似饲松耸宋诵送搜艘苏俗诉肃素速宿塑酸蒜算虽随岁碎穗孙损笋缩所索锁他它她塌塔踏台抬太态泰贪摊滩坛谈痰坦毯叹炭探汤唐堂糖躺烫掏逃桃陶淘讨套特腾疼梯踢提题蹄体替天添田甜填挑条跳贴铁厅听亭庭停挺艇通同铜童统桶筒痛偷头投透突图徒涂途屠土吐兔团推腿退吞屯托拖脱妥拓驼妥挖哇蛙娃瓦袜歪外弯湾丸完玩顽挽晚碗万汪亡王网往忘旺望危威微为违围唯惟维伟伪尾纬委萎卫未位味畏胃喂慰温文纹闻稳问翁窝我沃卧握乌污屋无吴梧武五午舞伍侮务物误悟雾西吸希昔析息悉惜稀溪膝习席袭媳洗喜戏系细隙虾瞎峡狭下吓夏厦仙先纤掀鲜闲弦贤咸衔嫌显险现县限线宪陷馅羡献乡相香箱湘详祥想向象像项橡削消宵销小晓孝效校笑啸些歇鞋协斜胁谐携写泄泻卸屑械谢欣辛新薪心信兴星腥刑行形型醒姓幸性凶兄胸雄熊休修羞朽秀袖绣锈须虚需许序叙畜绪续絮婿宣悬旋选癣炫学穴雪血寻巡询循训讯迅逊压鸦鸭牙芽崖哑雅亚咽烟淹延严言岩沿炎研盐颜掩眼演厌宴艳验焰雁燕央扬羊阳杨洋仰养氧样腰邀摇遥窑谣咬药要耀爷也冶野业叶页夜液一衣医依仪宜姨移遗疑乙已以蚁椅义亿忆艺议亦异役译易疫益谊逸意毅翼因阴音姻银引饮隐印英樱鹰迎盈营蝇赢影映硬佣拥庸永咏泳勇涌用优忧幽悠尤由邮犹油游友有又右幼诱于予余鱼娱渔愉愚与宇羽雨语玉育郁狱浴预域欲喻寓御裕遇愈誉冤元员园原圆援源缘远院愿约月岳悦阅跃越云匀允运晕韵孕杂灾栽宰载再在咱暂赞脏葬遭糟早枣澡燥躁灶造噪责择则泽贼怎增憎赠渣扎眨炸摘宅窄债寨沾粘展占战站张章涨掌丈仗帐账胀障招找召兆照罩遮折哲者这浙珍真诊枕阵振镇震争征挣睁整正证郑政症之支汁芝枝知织肢脂只职植殖止纸指址旨志至制质治致秩智置中忠终钟肿种仲众重州舟周洲粥轴昼骤珠株诸猪竹烛逐主煮嘱住助注驻柱祝著筑抓爪专砖转赚庄装妆壮状撞追准捉桌着啄资姿滋紫子字自宗综总纵走奏租足族阻组祖钻嘴最罪醉尊遵昨左作坐座做"
)
_S2T_DST = (
    "愛礙安按案暗擺辦幫綁報備貝輩本筆畢閉邊編變標表別賓濱並撥補布步財採彩參殘倉藏操冊側層產長場廠暢車徹塵陳襯稱成誠承程吃遲持尺衝蟲寵抽仇籌綢醜出初除廚儲處觸川傳船創春詞辭磁雌次聰從叢粗促竄催錯達答打大帶貸待單擔膽彈當黨擋檔導島倒禱到盜道得德燈登等鄧敵滌底抵地遞第點電店墊澱殿調掉吊疊訂釘頂定東冬懂動凍棟鬥讀獨堵賭杜度渡端短斷段鍛堆隊對頓盾多奪躲額惡餓兒爾耳二發罰閥法帆番翻凡煩繁反返犯泛飯範方防妨仿訪放飛非肥廢費分紛墳粉奮份憤豐風楓封瘋峰鋒縫諷鳳奉佛否夫膚伏扶服浮符幅福撫府輔腐父付婦負附復赴副富腹覆該改概蓋幹甘杆肝趕敢感剛鋼綱崗港槓高稿告哥歌革格隔個各給根跟更耕工功攻供宮恭貢共溝狗構購夠估姑孤古谷股骨鼓固故顧瓜刮掛乖拐怪關觀官冠館管貫慣廣歸龜規閨矽軌鬼櫃貴桂滾鍋國果過哈孩海害含寒韓喊漢汗旱航豪毫好號浩耗喝合何和河核荷盒賀黑痕很狠恨恆橫衡轟哄紅宏洪鴻虹候後呼忽胡壺湖糊虎護戶互花華滑畫劃化話懷壞歡還環緩換喚患荒慌皇黃晃謊灰揮輝恢復回毀悔匯會繪賄婚渾魂混活火夥或貨獲禍擊機雞積基績激及吉級即極急疾集籍幾己擠脊計記紀技際劑季繼寄加夾佳家嘉假價架駕嫁監堅尖間艱兼肩監檢簡鹼剪見件建健劍薦踐鑑鍵箭江薑將漿僵講獎槳降交郊嬌澆驕膠焦椒角腳攪繳叫轎較教階皆接揭街節劫傑潔結捷截竭姐解介界借戒屆進近勁盡禁京經驚晶睛精井景警淨徑競境鏡靜糾究久酒舊救就居拘狙駒菊局橘舉矩句巨拒具俱劇據距鋸聚捐卷倦絹決絕覺掘軍君均菌俊卡開凱刊勘砍看康慷抗考烤靠科顆殼咳可克刻客課肯懇坑空孔控口扣枯哭苦庫褲誇垮跨塊快寬款狂況礦框虧盔窺葵魁愧饋潰昆困擴括闊垃拉啦喇臘蠟辣來賴蘭攔欄藍籃覽懶爛濫郎狼廊朗浪撈勞牢老樂雷壘淚類累冷厘梨離璃黎禮李里理力歷厲立麗利勵例隸粒連憐簾蓮聯廉臉練煉戀鏈良涼梁糧兩亮諒輛量聊遼療僚了料列烈裂獵鄰林臨淋磷靈齡凌鈴陵領嶺令另溜劉流留硫柳六龍籠聾隆壟攏樓漏露盧爐蘆魯陸錄鹿祿路賂露驢旅鋁履律慮率綠氯濾亂掠略輪倫論羅蘿邏螺裸洛絡落媽麻馬碼瑪罵嗎嘛買邁麥賣脈瞞蠻滿漫忙芒盲茫貓毛矛茅茂冒貿帽貌麼沒枚眉梅媒煤每美妹魅門悶們萌盟猛蒙夢彌迷謎米密秘蜜眠綿棉免勉面苗描秒妙廟滅民敏名明鳴命摸模膜磨魔抹末莫墨默謀某木目牧墓幕慕穆拿哪內那納娜乃奶耐男南難囊惱腦鬧呢嫩能泥尼擬你逆匿溺年念娘釀鳥尿捏您寧凝牛扭紐農濃弄奴努怒女暖挪諾哦歐偶爬怕拍排牌派攀盤判叛盼龐旁胖拋炮跑泡賠陪配佩噴盆膨捧碰批披劈皮疲脾匹辟屁篇偏片騙飄漂票拼貧頻品聘乒平評憑蘋屏瓶坡潑頗婆破迫魄撲鋪葡蒲朴浦普譜七妻棲戚期欺漆齊其奇歧祈棋旗企啟起氣棄汽泣契器恰洽千遷牽鉛謙簽前錢鉗潛淺遣欠歉槍腔強牆搶悄敲喬橋瞧巧切茄竊親侵欽芹琴禽勤青輕傾清情晴慶窮秋丘球求區曲驅屈軀趨取娶去趣圈全權泉拳犬勸券缺卻確鵲群燃染讓饒擾繞惹熱人仁忍認任刃韌扔仍日榮絨容融溶熔柔肉如儒乳辱入軟銳瑞潤若弱撒灑薩塞賽三傘散桑嗓喪掃嫂色森僧殺沙紗傻啥篩曬山刪衫閃陝扇善傷商賞上尚燒稍梢少哨紹舍設社射涉攝申伸身深神審嬸腎慎滲聲生牲勝聖繩省剩盛失師詩施獅濕十石時識實拾食蝕史使始駛士氏世市示式事侍勢視試飾室逝釋適收手守首壽受獸售授瘦書殊梳舒疏輸叔熟暑署屬鼠術束述樹豎數刷耍衰摔甩帥率栓雙霜爽誰水稅睡順說碩絲司私思斯撕死四寺似飼松聳宋誦送搜艘蘇俗訴肅素速宿塑酸蒜算雖隨歲碎穗孫損筍縮所索鎖他它她塌塔踏台抬太態泰貪攤灘壇談痰坦毯嘆炭探湯唐堂糖躺燙掏逃桃陶淘討套特騰疼梯踢提題蹄體替天添田甜填挑條跳貼鐵廳聽亭庭停挺艇通同銅童統桶筒痛偷頭投透突圖徒塗途屠土吐兔團推腿退吞屯托拖脫妥拓駝妥挖哇蛙娃瓦襪歪外彎灣丸完玩頑挽晚碗萬汪亡王網往忘旺望危威微為違圍唯惟維偉偽尾緯委萎衛未位味畏胃餵慰溫文紋聞穩問翁窩我沃臥握烏污屋無吳梧武五午舞伍侮務物誤悟霧西吸希昔析息悉惜稀溪膝習席襲媳洗喜戲系細隙蝦瞎峽狹下嚇夏廈仙先纖掀鮮閒弦賢咸銜嫌顯險現縣限線憲陷餡羨獻鄉相香箱湘詳祥想向象像項橡削消宵銷小曉孝效校笑嘯些歇鞋協斜脅諧攜寫泄瀉卸屑械謝欣辛新薪心信興星腥刑行形型醒姓幸性凶兄胸雄熊休修羞朽秀袖繡鏽須虛需許序敘畜緒續絮婿宣懸旋選癬炫學穴雪血尋巡詢循訓訊迅遜壓鴉鴨牙芽崖啞雅亞咽煙淹延嚴言岩沿炎研鹽顏掩眼演厭宴豔驗焰雁燕央揚羊陽楊洋仰養氧樣腰邀搖遙窯謠咬藥要耀爺也冶野業葉頁夜液一衣醫依儀宜姨移遺疑乙已以蟻椅義億憶藝議亦異役譯易疫益誼逸意毅翼因陰音姻銀引飲隱印英櫻鷹迎盈營蠅贏影映硬傭擁庸永詠泳勇湧用優憂幽悠尤由郵猶油遊友有又右幼誘於予餘魚娛漁愉愚與宇羽雨語玉育鬱獄浴預域欲喻寓御裕遇愈譽冤元員園原圓援源緣遠院願約月岳悅閱躍越雲勻允運暈韻孕雜災栽宰載再在咱暫讚髒葬遭糟早棗澡燥躁灶造噪責擇則澤賊怎增憎贈渣紮眨炸摘宅窄債寨沾黏展占戰站張章漲掌丈仗帳賬脹障招找召兆照罩遮折哲者這浙珍真診枕陣振鎮震爭征掙睜整正證鄭政症之支汁芝枝知織肢脂只職植殖止紙指址旨志至制質治致秩智置中忠終鐘腫種仲眾重州舟周洲粥軸晝驟珠株諸豬竹燭逐主煮囑住助注駐柱祝著築抓爪專磚轉賺莊裝妝壯狀撞追準捉桌著啄資姿滋紫子字自宗綜總縱走奏租足族阻組祖鑽嘴最罪醉尊遵昨左作坐座做"
)
_S2T_CHAR_MAP = str.maketrans(_S2T_SRC, _S2T_DST) if len(_S2T_SRC) == len(_S2T_DST) else {}

# Core UI strings & common system errors pre-loaded via /api/v1/i18n/ui-pack & pre-warmed for core languages
CORE_UI_STRINGS = [
    "Tovi Play · 智能手表应用与主题商店",
    "Tovi Play · 智能手表主题与 RPK 应用商店",
    "Tovi Play 安全管理后台",
    "发现", "应用", "主题", "排行榜", "排行", "创作中心", "创作", "大厅", "热度榜",
    "创作工坊", "渲染调试", "上传校验", "数据面板", "消息", "认证申请", "个人中心", "设置", "加手表",
    "搜索应用、主题、作者…", "绑定手表 / 授权登录", "绑定 / 登录手表", "手表令牌", "账号密码", "扫码绑定",
    "向手表发送登录确认", "密码登录", "开启摄像头扫码", "系统相机拍照扫码", "从相册选择二维码图片识别",
    "验证并登录", "未登录访客", "编辑精选 · 热门快应用", "探索手表 RPK 生态", "视觉美学 · 精选表盘与字体",
    "定制你的专属腕间风格", "创作者工作台与手表闪传", "开放平台", "实时热门榜单", "完整榜单",
    "热门 RPK 快应用", "最新上架快应用", "热门个性主题", "编辑推荐", "更多", "查看", "浏览", "进入",
    "查看详情", "立即推送", "下载安装包", "点赞", "收藏", "催更", "分享", "举报", "申诉",
    "评论", "回复", "发表评论", "暂无评论", "加载更多", "已全部加载", "刷新数据", "关闭", "取消", "确认", "提交", "保存",
    "显示原文", "恢复译文", "正在翻译...", "切回经典旧版 (v1)", "切换新版官网 (v2)",
    "表盘", "图标", "字体", "头像框", "气泡", "壁纸", "个人中心背景", "整套主题", "DIY作品", "快应用",
    "全部", "全部应用", "装机必备", "实用工具", "游戏休闲", "影音娱乐", "社交资讯", "学习效率", "系统增强", "我的收藏",
    "默认排序", "最新发布", "最多下载", "最高评分", "全部价格", "免费", "积分兑换",
    "安全运营总览", "作品治理", "应用与AI", "举报申诉", "官方发布", "用户社区", "安全设置", "全服翻译",
    "请先绑定手表并登录", "安全会话已失效，请重新验证", "网络连接失败，请稍后重试", "上传成功", "上传失败",
    "操作成功", "参数错误", "权限不足", "请求过于频繁，请稍后再试", "内容未通过安全审核",
]

# JSON payload transparent translation allowlist & strict blocklist
_TRANSLATABLE_KEYS = frozenset({
    "error", "message", "msg", "title", "name", "desc", "description", "changelog",
    "content", "body", "snippet", "reason", "detail", "summary", "label", "subtitle",
    "note", "takedownReason", "riskBanner", "compatNote", "iconCompatNote", "reply",
    "text", "headline", "banner", "tip", "warning", "hint", "clause", "heading",
    "categoryLabel", "rpkCategoryLabel", "badgeLabel", "statusLabel", "appealReason",
    "destroyReason", "reviewReason", "warn", "info", "verdictReason", "agreementTitle",
})
_TRANSLATABLE_LIST_KEYS = frozenset({
    "tags", "reasons", "clauses", "paragraphs", "highlights", "warnings", "tips", "suggestions",
})
_BLOCKED_KEYS = frozenset({
    "id", "appId", "itemId", "commentId", "token", "watchToken", "ownerToken", "authorToken",
    "sessionToken", "author", "workAuthor", "publisher", "nickname", "displayName", "username",
    "packageName", "versionName", "version", "sha256", "code", "diyCode", "inviteCode",
    "url", "resUrl", "resUrlFallback", "rpkUrl", "rpkFallbackUrl", "previewUrl", "thumbUrl",
    "iconUrl", "iconWatchUrl", "avatarUrl", "coverUrl", "albumImgUrl", "downloadUrl",
    "email", "qqEmail", "adminEmail", "status", "category", "rpkCategory", "store",
    "role", "action", "slug", "key", "hash", "file", "localFile", "localPath", "deviceId",
    "model", "firmware", "resolution", "createdAtText", "updatedAtText", "lang",
})

_LOCK = threading.RLock()
_DB_CONNS = {}  # db_path -> sqlite3.Connection
_MIGRATED_PATHS = set()
_MEM_LRU = OrderedDict()  # (lang, hash) -> dst
_OVR_MEM = {}  # (lang, hash) -> dst
_OVR_LOADED_PATH = ""
_MAX_LRU = 30000
_RATE_BUCKETS = {}
_METRICS = {"hits": 0, "misses": 0, "overrideHits": 0, "templateHits": 0, "coalescedHits": 0, "llmCalls": 0, "bgQueued": 0, "bgDone": 0}

_INFLIGHT_FUTURES = {}  # (lang, norm_key) -> asyncio.Future
_DYN_TOKEN_RE = re.compile(r"\d{4}-\d{1,2}-\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|v?\d+\.\d+(?:\.\d+)*|\d+(?:\.\d+)?%?")

def _extract_num_template(text):
    """For short UI strings containing dynamic counters/dates/versions, replace dynamic tokens with ⟪0⟫, ⟪1⟫
    so '共 12 条评论' and '共 98 条评论' share ONE single cached LLM translation!"""
    s = str(text or "")
    if len(s) > 120 or "\n" in s:
        return None, None
    slots = []
    def _rep(m):
        idx = len(slots)
        if idx >= 4:
            return m.group(0)
        slots.append(m.group(0))
        return f"⟪{idx}⟫"
    tpl = _DYN_TOKEN_RE.sub(_rep, s)
    if not slots or tpl == s or not re.search(r"[\u4e00-\u9fff]", tpl):
        return None, None
    return tpl, slots


def _restore_num_template(translated_tpl, slots):
    out = str(translated_tpl or "")
    for i, tok in enumerate(slots):
        ph = f"⟪{i}⟫"
        if ph not in out:
            return None
        out = out.replace(ph, tok, 1)
    return out

_BG_QUEUE = None
_BG_WORKER_TASK = None
_BG_PENDING_KEYS = set()

_PREWARM_STATUS = {
    "running": False,
    "startedAt": 0,
    "finishedAt": 0,
    "currentLang": "",
    "total": 0,
    "done": 0,
    "translated": 0,
    "cached": 0,
    "lastError": "",
}


def normalize_lang(raw):
    s = str(raw or "").strip()
    if not s:
        return "zh-CN"
    low = s.lower().replace("_", "-")
    if low in ("zh", "zh-cn", "zh-sg") or low.startswith("zh-hans"):
        return "zh-CN"
    if low in ("zh-tw", "zh-hant-tw") or low.startswith("zh-tw-"):
        return "zh-TW"
    if low in ("zh-hk", "zh-mo", "zh-hant") or low.startswith("zh-hant"):
        return "zh-HK"
    for code in SUPPORTED_LANGS:
        if low == code.lower() or low.startswith(code.lower() + "-"):
            return code
    return "zh-CN"


def _db_path(storage_dir):
    return os.path.join(storage_dir, "i18n_cache.db")


def _legacy_json_path(storage_dir):
    return os.path.join(storage_dir, "i18n_cache.json")


def _text_hash(lang, text):
    return hashlib.sha1(f"{lang}|{text}".encode("utf-8", errors="ignore")).hexdigest()[:20]


def _get_db(storage_dir):
    p = _db_path(storage_dir)
    with _LOCK:
        conn = _DB_CONNS.get(p)
        if conn is not None:
            return conn
        os.makedirs(os.path.dirname(p), exist_ok=True)
        conn = sqlite3.connect(p, timeout=15.0, check_same_thread=False)
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA synchronous=NORMAL")
        conn.execute("PRAGMA temp_store=MEMORY")
        conn.execute(
            "CREATE TABLE IF NOT EXISTS translations ("
            "lang TEXT NOT NULL, hash TEXT NOT NULL, src TEXT NOT NULL DEFAULT '', "
            "dst TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'llm', updated_at INTEGER NOT NULL DEFAULT 0, "
            "PRIMARY KEY(lang, hash))"
        )
        conn.execute(
            "CREATE TABLE IF NOT EXISTS overrides ("
            "lang TEXT NOT NULL, hash TEXT NOT NULL, src TEXT NOT NULL, "
            "dst TEXT NOT NULL, updated_by TEXT NOT NULL DEFAULT 'admin', updated_at INTEGER NOT NULL DEFAULT 0, "
            "PRIMARY KEY(lang, hash))"
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tr_lang ON translations(lang)")
        conn.commit()
        _DB_CONNS[p] = conn
        if p not in _MIGRATED_PATHS:
            _MIGRATED_PATHS.add(p)
            _migrate_legacy_json_locked(storage_dir, conn)
        _load_overrides_locked(p, conn)
        return conn


def _migrate_legacy_json_locked(storage_dir, conn):
    leg = _legacy_json_path(storage_dir)
    if not os.path.isfile(leg):
        return
    try:
        cnt = conn.execute("SELECT COUNT(*) FROM translations").fetchone()[0]
        if cnt > 0:
            return
        with open(leg, "r", encoding="utf-8") as fp:
            data = json.load(fp)
        entries = data.get("entries") if isinstance(data, dict) and isinstance(data.get("entries"), dict) else (data if isinstance(data, dict) else {})
        if not isinstance(entries, dict) or not entries:
            return
        now = int(time.time())
        rows = []
        for ck, dst in entries.items():
            if not isinstance(ck, str) or ":" not in ck or not isinstance(dst, str) or not dst:
                continue
            lang, h = ck.split(":", 1)
            lang = normalize_lang(lang)
            if lang == "zh-CN" or not h:
                continue
            rows.append((lang, h, "", dst, "migrated", now))
        if rows:
            conn.executemany(
                "INSERT OR IGNORE INTO translations(lang, hash, src, dst, source, updated_at) VALUES (?,?,?,?,?,?)",
                rows,
            )
            conn.commit()
    except Exception:
        pass


def _load_overrides_locked(db_path_str, conn):
    global _OVR_LOADED_PATH
    if _OVR_LOADED_PATH == db_path_str:
        return
    _OVR_MEM.clear()
    try:
        for lang, h, dst in conn.execute("SELECT lang, hash, dst FROM overrides"):
            _OVR_MEM[(lang, h)] = dst
        _OVR_LOADED_PATH = db_path_str
    except Exception:
        pass


def _lru_get(lang, h):
    k = (lang, h)
    val = _MEM_LRU.get(k)
    if val is not None:
        _MEM_LRU.move_to_end(k)
    return val


def _lru_put(lang, h, dst):
    k = (lang, h)
    _MEM_LRU[k] = dst
    _MEM_LRU.move_to_end(k)
    while len(_MEM_LRU) > _MAX_LRU:
        _MEM_LRU.popitem(last=False)


def _lookup_many(storage_dir, lang, texts):
    """Fast batch lookup: overrides -> memory LRU -> SQLite WAL. Returns (found_map, missing_list)."""
    conn = _get_db(storage_dir)
    found = {}
    need_db = []
    with _LOCK:
        for s in texts:
            h = _text_hash(lang, s)
            ov = _OVR_MEM.get((lang, h))
            if ov is not None:
                found[s] = ov
                _METRICS["overrideHits"] += 1
                continue
            mv = _lru_get(lang, h)
            if mv is not None:
                found[s] = mv
                _METRICS["hits"] += 1
                continue
            need_db.append((s, h))
        if need_db:
            # Query SQLite in chunks of 400 to stay well below SQLite variable limit
            db_map = {}
            for i in range(0, len(need_db), 400):
                chunk = need_db[i:i + 400]
                placeholders = ",".join("?" for _ in chunk)
                params = [lang] + [h for _, h in chunk]
                for h_row, dst_row in conn.execute(
                    f"SELECT hash, dst FROM translations WHERE lang=? AND hash IN ({placeholders})",
                    params,
                ):
                    db_map[h_row] = dst_row
            missing = []
            for s, h in need_db:
                dst = db_map.get(h)
                if dst:
                    found[s] = dst
                    _lru_put(lang, h, dst)
                    _METRICS["hits"] += 1
                else:
                    missing.append(s)
                    _METRICS["misses"] += 1
            return found, missing
    return found, []


def _store_many(storage_dir, lang, pairs, source="llm"):
    if not pairs:
        return
    conn = _get_db(storage_dir)
    now = int(time.time())
    rows = []
    with _LOCK:
        for src, dst in pairs.items():
            if not src or not dst:
                continue
            h = _text_hash(lang, src)
            _lru_put(lang, h, dst)
            rows.append((lang, h, src[:1600], dst[:2400], source, now))
        if rows:
            try:
                conn.executemany(
                    "INSERT OR REPLACE INTO translations(lang, hash, src, dst, source, updated_at) VALUES (?,?,?,?,?,?)",
                    rows,
                )
                conn.commit()
            except Exception:
                pass


def to_traditional_chinese(text, variant="zh-HK"):
    s = str(text or "")
    if not s:
        return ""
    phrases = _TW_PHRASE_MAP if variant == "zh-TW" else _HK_PHRASE_MAP
    for src_p, dst_p in phrases:
        if src_p in s:
            s = s.replace(src_p, dst_p)
    if _zhconv is not None:
        try:
            return _zhconv.convert(s, "zh-tw" if variant == "zh-TW" else "zh-hk")
        except Exception:
            pass
    if _S2T_CHAR_MAP:
        s = s.translate(_S2T_CHAR_MAP)
    return s


def _needs_translation(text, lang):
    s = str(text or "").strip()
    if not s or lang == "zh-CN":
        return False
    # Skip pure numbers, punctuation, version strings, URLs, package names, 8-char tokens, hex hashes
    if re.match(r"^[0-9\s\.\-\_\:\+\/\\\%\(\)\[\]vV\#\@\,]+$", s):
        return False
    if re.match(r"^https?://\S+$", s, re.I):
        return False
    if re.match(r"^(com|org|net|cn|io|top)\.[a-z0-9\.\_\-]+$", s, re.I):
        return False
    if re.match(r"^[A-Z0-9]{6,16}$", s):
        return False
    if re.match(r"^[a-f0-9]{16,64}$", s, re.I):
        return False
    # Only translate strings containing CJK characters (all source UI/UGC copy is Chinese-primary)
    if not re.search(r"[\u4e00-\u9fff]", s):
        return False
    return True


def _ai_cfg():
    base = (os.environ.get("TOVI_AI_BASE_URL") or "https://api.openai.com/v1").strip().rstrip("/")
    key = (os.environ.get("TOVI_AI_API_KEY") or "").strip()
    model = (os.environ.get("TOVI_AI_MODEL_PRIMARY") or "deepseek-v4.1-flash-1214").strip()
    return base, key, model


_TRANSLATE_SYS_PROMPT = (
    "You are a senior localization editor for Tovi Play (a smartwatch theme & QuickApp store for RTOS smartwatches). "
    "Translate EVERY entry in the JSON map `items` (keyed by string index \"0\", \"1\", ...) into the requested `target` language. "
    "Strict Rules:\n"
    "1. Produce natural, idiomatic, human-sounding localization (never robotic or overly literal).\n"
    "2. TERMINOLOGY LOCK — NEVER translate or alter these brand/technical tokens: 'Tovi Play', 'NovaStore', 'RPK', 'DIY', "
    "'Credit', 'RTOS', 'SFON', 'PNG', 'JPG', 'ZIP', '2FA', 'TOTP', 'GitHub', 'AGPL-3.0', package IDs (e.g. com.xxx.yyy), "
    "version numbers, file paths, code blocks, 8-character watch tokens, URLs, placeholders like ⟪0⟫ / ⟪1⟫, or emojis.\n"
    "3. Translate EVERY Chinese phrase in UI buttons, headings, descriptions, changelogs, legal clauses, comments, and error messages "
    "so ZERO Simplified Chinese characters remain (unless target is Traditional Chinese).\n"
    "4. Keep concise button/tab labels short so UI layouts stay clean.\n"
    "5. Output ONLY a valid JSON object {\"translations\":{\"0\":\"...\",\"1\":\"...\"}} containing EVERY key from `items`, with no markdown fences or commentary."
)


async def _translate_llm_chunk(lang, texts, timeout_sec=22):
    base, key, model = _ai_cfg()
    if not key or not texts:
        return {}
    indexed = {str(i): t for i, t in enumerate(texts)}
    payload = {
        "model": model,
        "temperature": 0.15,
        "max_tokens": min(3600, max(768, sum(len(t) for t in texts) * 3 + 384)),
        "messages": [
            {"role": "system", "content": _TRANSLATE_SYS_PROMPT},
            {
                "role": "user",
                "content": json.dumps(
                    {"target": _LANG_NAMES.get(lang, lang), "items": indexed},
                    ensure_ascii=False,
                ),
            },
        ],
    }
    headers = {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    out_map = {}
    _METRICS["llmCalls"] += 1
    try:
        timeout = aiohttp.ClientTimeout(total=timeout_sec)
        async with aiohttp.ClientSession(timeout=timeout) as sess:
            async with sess.post(f"{base}/chat/completions", json=payload, headers=headers) as resp:
                if resp.status != 200:
                    return {}
                data = await resp.json(content_type=None)
        content = (((data.get("choices") or [{}])[0]).get("message") or {}).get("content") or ""
        content = content.strip()
        if content.startswith("```"):
            content = re.sub(r"^```[a-zA-Z]*\s*", "", content)
            content = re.sub(r"\s*```$", "", content)
        m = re.search(r"\{[\s\S]*\}", content)
        if not m:
            return {}
        parsed = json.loads(m.group(0))
        tr_obj = parsed.get("translations")
        if isinstance(tr_obj, dict):
            for k, src in indexed.items():
                val = str(tr_obj.get(k) or "").strip()
                if val:
                    out_map[src] = val
        elif isinstance(tr_obj, list):
            for src, tr in zip(texts, tr_obj):
                val = str(tr or "").strip()
                if val:
                    out_map[src] = val
    except Exception:
        pass
    return out_map


def _ensure_bg_worker():
    global _BG_QUEUE, _BG_WORKER_TASK
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return None
    if _BG_QUEUE is None:
        _BG_QUEUE = asyncio.Queue(maxsize=400)
    if _BG_WORKER_TASK is None or _BG_WORKER_TASK.done():
        _BG_WORKER_TASK = loop.create_task(_bg_translate_worker())
    return _BG_QUEUE


async def _bg_translate_worker():
    while True:
        storage_dir, lang, batch = await _BG_QUEUE.get()
        try:
            await translate_batch(storage_dir, lang, batch, client_ip="bg_worker", allow_retry=False, max_conc=2)
            _METRICS["bgDone"] += len(batch)
        except Exception:
            pass
        finally:
            for s in batch:
                _BG_PENDING_KEYS.discard((lang, _text_hash(lang, s)))
            _BG_QUEUE.task_done()
            await asyncio.sleep(0.15)


def enqueue_background_translate(storage_dir, lang, texts):
    lang = normalize_lang(lang)
    if lang in ("zh-CN", "zh-HK", "zh-TW") or not texts:
        return 0
    q = _ensure_bg_worker()
    if q is None:
        return 0
    filtered = []
    for s in texts:
        s = str(s or "").strip()
        if not s or len(s) > 1600 or not _needs_translation(s, lang):
            continue
        k = (lang, _text_hash(lang, s))
        if k in _BG_PENDING_KEYS:
            continue
        _BG_PENDING_KEYS.add(k)
        filtered.append(s)
    if not filtered:
        return 0
    enqueued = 0
    for i in range(0, len(filtered), 16):
        chunk = filtered[i:i + 16]
        try:
            q.put_nowait((storage_dir, lang, chunk))
            enqueued += len(chunk)
        except asyncio.QueueFull:
            for s in chunk:
                _BG_PENDING_KEYS.discard((lang, _text_hash(lang, s)))
            break
    _METRICS["bgQueued"] += enqueued
    return enqueued


async def translate_batch(storage_dir, lang, texts, client_ip="local", budget_sec=None, allow_retry=True, max_conc=5):
    """
    Translate up to 120 strings into `lang` using overrides -> LRU -> SQLite WAL -> deterministic/LLM.
    If `budget_sec` is set (e.g. 2.2s for middleware), enforces a strict latency cap and offloads
    any timed-out items to the background queue so hot API routes never stall.
    """
    lang = normalize_lang(lang)
    clean_list = []
    seen = set()
    for t in (texts or [])[:120]:
        s = str(t or "")
        if not s or len(s) > 1600:
            continue
        if s not in seen:
            seen.add(s)
            clean_list.append(s)

    result = {}
    if lang == "zh-CN":
        return {s: s for s in clean_list}

    # Separate strings that need translation from pass-through identifiers/numbers
    translatable = []
    for s in clean_list:
        if not _needs_translation(s, lang):
            result[s] = s
        else:
            translatable.append(s)

    if not translatable:
        return result

    # Check manual overrides + cache first for ALL languages (including zh-HK / zh-TW overrides!)
    found, missing = _lookup_many(storage_dir, lang, translatable)
    result.update(found)
    if not missing:
        return result

    # Deterministic zero-latency Traditional Chinese (Hong Kong / Taiwan distinct terminology)
    if lang in ("zh-HK", "zh-TW"):
        for s in missing:
            result[s] = to_traditional_chinese(s, variant=lang)
        return result

    # Template deduplication for short dynamic-counter/date/version strings (e.g. "共 128 条评论" -> "共 ⟪0⟫ 条评论")
    # Reuses ONE cached LLM translation across infinite counter/date variations!
    tpl_map = {}  # orig -> (tpl, slots)
    tpl_needed = []
    still_raw = []
    for s in missing:
        tpl, slots = _extract_num_template(s)
        if tpl and slots:
            tpl_map[s] = (tpl, slots)
            tpl_needed.append(tpl)
        else:
            still_raw.append(s)
    if tpl_needed:
        tpl_found, _ = _lookup_many(storage_dir, lang, list(dict.fromkeys(tpl_needed)))
        new_missing = []
        for s in missing:
            if s in tpl_map:
                tpl, slots = tpl_map[s]
                tr_t = tpl_found.get(tpl)
                if tr_t:
                    restored = _restore_num_template(tr_t, slots)
                    if restored:
                        result[s] = restored
                        _METRICS["templateHits"] += 1
                        continue
            new_missing.append(s)
        missing = new_missing
        if not missing:
            return result

    # Per-IP soft rate guard (tighter 45 uncached batches/min for anonymous/web IPs to protect AI balance; cache hits remain unlimited!)
    if client_ip not in ("bg_worker", "prewarm", "middleware"):
        now = time.time()
        bucket = _RATE_BUCKETS.get(client_ip) or []
        bucket = [ts for ts in bucket if now - ts < 60.0]
        ip_limit = 60 if str(client_ip).startswith("auth:") else 45
        if len(bucket) >= ip_limit:
            for s in missing:
                result[s] = s
            return result
        bucket.append(now)
        _RATE_BUCKETS[client_ip] = bucket

    # Singleflight coalescing: wait on identical in-flight LLM translations instead of double-billing!
    loop = asyncio.get_running_loop()
    wait_futs = {}  # orig -> Future
    own_futs = {}   # canonical_text -> Future
    to_translate_canon = []  # canonical strings (either tpl or orig)
    orig_to_canon = {}
    for s in missing:
        canon = tpl_map[s][0] if s in tpl_map else s
        orig_to_canon[s] = canon
        ik = (lang, canon)
        existing_fut = _INFLIGHT_FUTURES.get(ik)
        if existing_fut is not None and not existing_fut.done():
            wait_futs[s] = existing_fut
            _METRICS["coalescedHits"] += 1
        elif canon not in own_futs:
            f = loop.create_future()
            _INFLIGHT_FUTURES[ik] = f
            own_futs[canon] = f
            to_translate_canon.append(canon)

    # If budget-constrained (middleware), cap inline translation to first 18 canonical items and offload the rest
    inline_canon = to_translate_canon
    overflow_canon = []
    if budget_sec is not None and len(to_translate_canon) > 18:
        inline_canon = to_translate_canon[:18]
        overflow_canon = to_translate_canon[18:]
        enqueue_background_translate(storage_dir, lang, overflow_canon)

    chunks = []
    cur_ch = []
    cur_chars = 0
    for s in inline_canon:
        if cur_ch and (len(cur_ch) >= 16 or cur_chars + len(s) > 900):
            chunks.append(cur_ch)
            cur_ch = []
            cur_chars = 0
        cur_ch.append(s)
        cur_chars += len(s)
    if cur_ch:
        chunks.append(cur_ch)

    sem = asyncio.Semaphore(max(1, int(max_conc)))
    chunk_timeout = max(2.0, float(budget_sec)) if budget_sec is not None else 24.0

    async def _run_chunk(ch):
        async with sem:
            return await _translate_llm_chunk(lang, ch, timeout_sec=chunk_timeout)

    async def _exec_all():
        tasks = [_run_chunk(ch) for ch in chunks]
        if wait_futs:
            tasks.append(asyncio.gather(*wait_futs.values(), return_exceptions=True))
        return await asyncio.gather(*tasks, return_exceptions=True)

    new_pairs = {}
    canon_results = {}
    try:
        if chunks or wait_futs:
            if budget_sec is not None:
                try:
                    all_res = await asyncio.wait_for(_exec_all(), timeout=float(budget_sec))
                except asyncio.TimeoutError:
                    if inline_canon:
                        enqueue_background_translate(storage_dir, lang, inline_canon)
                    all_res = []
            else:
                all_res = await _exec_all()
        else:
            all_res = []

        translated_chunks = all_res[:len(chunks)] if all_res else []
        still_missing = []
        for ch, res_map in zip(chunks, translated_chunks):
            if isinstance(res_map, dict):
                for src in ch:
                    dst = res_map.get(src)
                    if dst:
                        canon_results[src] = dst
                        new_pairs[src] = dst
                    else:
                        still_missing.append(src)
            else:
                still_missing.extend(ch)

        if still_missing and allow_retry and budget_sec is None:
            retry_chunks = [still_missing[i:i + 8] for i in range(0, len(still_missing), 8)]
            retry_res = await asyncio.gather(*[_run_chunk(ch) for ch in retry_chunks], return_exceptions=True)
            for ch, rmap in zip(retry_chunks, retry_res):
                for src in ch:
                    dst = rmap.get(src) if isinstance(rmap, dict) else None
                    if dst:
                        canon_results[src] = dst
                        new_pairs[src] = dst
        elif still_missing and budget_sec is not None:
            enqueue_background_translate(storage_dir, lang, still_missing)

        if new_pairs:
            _store_many(storage_dir, lang, new_pairs, source="llm")

        # Resolve own singleflight futures so waiting coroutines immediately get results
        for canon, fut in own_futs.items():
            if not fut.done():
                fut.set_result(canon_results.get(canon, ""))
            _INFLIGHT_FUTURES.pop((lang, canon), None)

        # Collect outputs for both own and coalesced items
        for s in missing:
            canon = orig_to_canon[s]
            tr_c = canon_results.get(canon)
            if not tr_c and s in wait_futs and wait_futs[s].done() and not wait_futs[s].cancelled():
                try:
                    tr_c = wait_futs[s].result()
                except Exception:
                    tr_c = ""
            if tr_c:
                if s in tpl_map:
                    restored = _restore_num_template(tr_c, tpl_map[s][1])
                    result[s] = restored if restored else s
                else:
                    result[s] = tr_c
            else:
                result.setdefault(s, s)
    finally:
        for canon, fut in own_futs.items():
            if not fut.done():
                fut.set_result("")
            _INFLIGHT_FUTURES.pop((lang, canon), None)

    return result


def _collect_json_strings(obj, out_set, parent_key="", depth=0):
    if depth > 12 or len(out_set) >= 120:
        return
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in _BLOCKED_KEYS:
                continue
            if isinstance(v, str):
                if k in _TRANSLATABLE_KEYS and 0 < len(v) <= 1600 and re.search(r"[\u4e00-\u9fff]", v):
                    out_set.add(v)
            elif isinstance(v, list):
                if k in _TRANSLATABLE_LIST_KEYS:
                    for item in v:
                        if isinstance(item, str) and 0 < len(item) <= 1600 and re.search(r"[\u4e00-\u9fff]", item):
                            out_set.add(item)
                        elif isinstance(item, (dict, list)):
                            _collect_json_strings(item, out_set, parent_key=k, depth=depth + 1)
                else:
                    _collect_json_strings(v, out_set, parent_key=k, depth=depth + 1)
            elif isinstance(v, dict):
                _collect_json_strings(v, out_set, parent_key=k, depth=depth + 1)
    elif isinstance(obj, list):
        for item in obj:
            if isinstance(item, (dict, list)):
                _collect_json_strings(item, out_set, parent_key=parent_key, depth=depth + 1)


def _apply_json_strings(obj, tr_map, parent_key="", depth=0):
    if depth > 12:
        return obj
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in _BLOCKED_KEYS:
                out[k] = v
            elif isinstance(v, str) and k in _TRANSLATABLE_KEYS:
                out[k] = tr_map.get(v, v)
            elif isinstance(v, list):
                if k in _TRANSLATABLE_LIST_KEYS:
                    out[k] = [
                        tr_map.get(item, item) if isinstance(item, str)
                        else (_apply_json_strings(item, tr_map, parent_key=k, depth=depth + 1) if isinstance(item, (dict, list)) else item)
                        for item in v
                    ]
                else:
                    out[k] = _apply_json_strings(v, tr_map, parent_key=k, depth=depth + 1)
            elif isinstance(v, dict):
                out[k] = _apply_json_strings(v, tr_map, parent_key=k, depth=depth + 1)
            else:
                out[k] = v
        return out
    if isinstance(obj, list):
        return [
            _apply_json_strings(item, tr_map, parent_key=parent_key, depth=depth + 1) if isinstance(item, (dict, list)) else item
            for item in obj
        ]
    return obj


async def translate_json_payload(storage_dir, lang, payload, budget_sec=2.2):
    """Transparently translate allowlisted user-facing fields inside a JSON response dict/list."""
    lang = normalize_lang(lang)
    if lang == "zh-CN" or not isinstance(payload, (dict, list)):
        return payload, False
    collected = set()
    _collect_json_strings(payload, collected)
    if not collected:
        return payload, False
    tr_map = await translate_batch(
        storage_dir,
        lang,
        list(collected),
        client_ip="middleware",
        budget_sec=budget_sec,
        allow_retry=False,
        max_conc=4,
    )
    if not tr_map:
        return payload, False
    return _apply_json_strings(payload, tr_map), True


def get_ui_pack(storage_dir, lang):
    """Return cached core UI translations + all manual overrides for instant client hydration."""
    lang = normalize_lang(lang)
    if lang == "zh-CN":
        return {"lang": "zh-CN", "entries": {}, "etag": "zh-CN-0"}
    entries = {}
    if lang in ("zh-HK", "zh-TW"):
        for s in CORE_UI_STRINGS:
            entries[s] = to_traditional_chinese(s, variant=lang)
    else:
        found, _ = _lookup_many(storage_dir, lang, CORE_UI_STRINGS)
        entries.update(found)
    # Always overlay ALL manual admin overrides for this language
    conn = _get_db(storage_dir)
    with _LOCK:
        try:
            for src, dst in conn.execute("SELECT src, dst FROM overrides WHERE lang=?", (lang,)):
                if src and dst:
                    entries[src] = dst
        except Exception:
            pass
    etag = hashlib.sha1(json.dumps(entries, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]
    return {"lang": lang, "entries": entries, "count": len(entries), "etag": f"{lang}-{etag}"}


# ---------- Admin Operations: Stats, Manual Overrides, Pre-warming, Purge ----------

def get_i18n_stats(storage_dir):
    conn = _get_db(storage_dir)
    by_lang = {x["code"]: {"code": x["code"], "label": x["label"], "group": x["group"], "cached": 0, "overrides": 0} for x in LANG_REGISTRY}
    total_cached = 0
    total_overrides = 0
    with _LOCK:
        try:
            for lang, cnt in conn.execute("SELECT lang, COUNT(*) FROM translations GROUP BY lang"):
                if lang in by_lang:
                    by_lang[lang]["cached"] = int(cnt)
                total_cached += int(cnt)
            for lang, cnt in conn.execute("SELECT lang, COUNT(*) FROM overrides GROUP BY lang"):
                if lang in by_lang:
                    by_lang[lang]["overrides"] = int(cnt)
                total_overrides += int(cnt)
        except Exception:
            pass
        db_bytes = os.path.getsize(_db_path(storage_dir)) if os.path.isfile(_db_path(storage_dir)) else 0
        hits = _METRICS["hits"] + _METRICS["overrideHits"]
        misses = _METRICS["misses"]
        hit_rate = round((hits / (hits + misses)) * 100.0, 1) if (hits + misses) > 0 else 100.0
    return {
        "langs": list(by_lang.values()),
        "totalCached": total_cached,
        "totalOverrides": total_overrides,
        "lruSize": len(_MEM_LRU),
        "dbBytes": db_bytes,
        "hitRatePct": hit_rate,
        "metrics": dict(_METRICS),
        "prewarm": dict(_PREWARM_STATUS),
    }


def list_overrides(storage_dir, lang="", q="", limit=200):
    conn = _get_db(storage_dir)
    lang_f = normalize_lang(lang) if lang else ""
    q_low = str(q or "").strip().lower()
    rows = []
    with _LOCK:
        sql = "SELECT lang, hash, src, dst, updated_by, updated_at FROM overrides"
        params = []
        if lang_f and lang_f != "zh-CN":
            sql += " WHERE lang=?"
            params.append(lang_f)
        sql += " ORDER BY updated_at DESC LIMIT ?"
        params.append(min(500, max(1, int(limit or 200))))
        for r_lang, r_hash, r_src, r_dst, r_by, r_ts in conn.execute(sql, params):
            if q_low and q_low not in r_src.lower() and q_low not in r_dst.lower():
                continue
            rows.append({
                "lang": r_lang,
                "hash": r_hash,
                "src": r_src,
                "dst": r_dst,
                "updatedBy": r_by,
                "updatedAt": int(r_ts or 0),
            })
    return rows


def upsert_override(storage_dir, lang, src, dst, updated_by="admin"):
    lang = normalize_lang(lang)
    src_s = str(src or "").strip()
    dst_s = str(dst or "").strip()
    if lang == "zh-CN":
        return False, "不能对简体中文源语言设置覆盖"
    if not src_s or not dst_s:
        return False, "原文与目标译文均不能为空"
    if len(src_s) > 1600 or len(dst_s) > 2400:
        return False, "单条词条长度超出限制"
    h = _text_hash(lang, src_s)
    now = int(time.time())
    conn = _get_db(storage_dir)
    with _LOCK:
        conn.execute(
            "INSERT OR REPLACE INTO overrides(lang, hash, src, dst, updated_by, updated_at) VALUES (?,?,?,?,?,?)",
            (lang, h, src_s, dst_s, str(updated_by or "admin")[:40], now),
        )
        conn.commit()
        _OVR_MEM[(lang, h)] = dst_s
    return True, {"lang": lang, "hash": h, "src": src_s, "dst": dst_s, "updatedBy": str(updated_by or "admin"), "updatedAt": now}


def delete_override(storage_dir, lang, hash_val):
    lang = normalize_lang(lang)
    h = str(hash_val or "").strip()
    if not h:
        return False
    conn = _get_db(storage_dir)
    with _LOCK:
        cur = conn.execute("DELETE FROM overrides WHERE lang=? AND hash=?", (lang, h))
        conn.commit()
        _OVR_MEM.pop((lang, h), None)
        return cur.rowcount > 0


def purge_translations(storage_dir, lang=""):
    conn = _get_db(storage_dir)
    lang_f = normalize_lang(lang) if lang else ""
    with _LOCK:
        if lang_f and lang_f != "zh-CN":
            cur = conn.execute("DELETE FROM translations WHERE lang=?", (lang_f,))
            conn.commit()
            for k in [k for k in _MEM_LRU.keys() if k[0] == lang_f]:
                _MEM_LRU.pop(k, None)
            return cur.rowcount
        cur = conn.execute("DELETE FROM translations")
        conn.commit()
        _MEM_LRU.clear()
        return cur.rowcount


def _collect_prewarm_corpus(storage_dir):
    """Collect core UI strings + active announcements + legal titles/clauses + top 40 works."""
    pool = []
    seen = set()

    def _add(txt):
        s = str(txt or "").strip()
        if s and len(s) <= 1200 and s not in seen and re.search(r"[\u4e00-\u9fff]", s):
            seen.add(s)
            pool.append(s)

    for s in CORE_UI_STRINGS:
        _add(s)

    # Legal docs (titles & clauses)
    try:
        import legal_docs
        for doc in (legal_docs.get_all_legal_docs() or {}).values():
            if not isinstance(doc, dict):
                continue
            _add(doc.get("title"))
            _add(doc.get("subtitle"))
            for sec in (doc.get("sections") or []):
                if isinstance(sec, dict):
                    _add(sec.get("heading") or sec.get("title"))
                    for cl in (sec.get("clauses") or sec.get("paragraphs") or []):
                        _add(cl)
    except Exception:
        pass

    # Active announcements
    try:
        ann_p = os.path.join(storage_dir, "announcements.json")
        if os.path.isfile(ann_p):
            with open(ann_p, "r", encoding="utf-8") as fp:
                ad = json.load(fp)
            for a in (ad.get("items") or ad.get("announcements") or [])[:15]:
                if isinstance(a, dict):
                    _add(a.get("title"))
                    _add(a.get("summary") or a.get("snippet"))
                    _add(a.get("content") or a.get("body"))
    except Exception:
        pass

    # Top 40 theme + community + RPK works (names & descriptions)
    for fn, limit in (("catalog.json", 20), ("community_index.json", 25)):
        try:
            fp_p = os.path.join(storage_dir, fn)
            if os.path.isfile(fp_p):
                with open(fp_p, "r", encoding="utf-8") as fp:
                    d = json.load(fp)
                items = d.get("items") if isinstance(d, dict) else d
                for it in (items or [])[:limit]:
                    if isinstance(it, dict) and it.get("visibility", "public") == "public":
                        _add(it.get("name") or it.get("title"))
                        _add(it.get("desc"))
        except Exception:
            pass

    try:
        rp = os.path.join(storage_dir, "rpk_catalog.json")
        if os.path.isfile(rp):
            with open(rp, "r", encoding="utf-8") as fp:
                rd = json.load(fp)
            apps = list((rd.get("apps") or {}).values()) if isinstance(rd, dict) else []
            for a in apps[:30]:
                if isinstance(a, dict) and a.get("status", "published") == "published":
                    _add(a.get("name"))
                    _add(a.get("desc"))
                    _add(a.get("changelog"))
    except Exception:
        pass

    return pool


async def prewarm_core_content(storage_dir, targets=None):
    """Low-priority background pre-warm for core LLM languages (en, ja, ko)."""
    if _PREWARM_STATUS["running"]:
        return False, "已有预热任务正在运行中"
    lang_list = [normalize_lang(l) for l in (targets or CORE_LLM_LANGS)]
    lang_list = [l for l in lang_list if l not in ("zh-CN", "zh-HK", "zh-TW")]
    if not lang_list:
        return False, "目标语种无需 LLM 预热（繁中港/台为本地毫秒级零延迟转换）"

    corpus = await asyncio.to_thread(_collect_prewarm_corpus, storage_dir)
    _PREWARM_STATUS.update({
        "running": True,
        "startedAt": int(time.time()),
        "finishedAt": 0,
        "currentLang": lang_list[0],
        "total": len(corpus) * len(lang_list),
        "done": 0,
        "translated": 0,
        "cached": 0,
        "lastError": "",
    })

    async def _runner():
        try:
            for lg in lang_list:
                _PREWARM_STATUS["currentLang"] = lg
                found, missing = _lookup_many(storage_dir, lg, corpus)
                _PREWARM_STATUS["cached"] += len(found)
                _PREWARM_STATUS["done"] += len(found)
                for i in range(0, len(missing), 16):
                    batch = missing[i:i + 16]
                    try:
                        res = await translate_batch(
                            storage_dir, lg, batch,
                            client_ip="prewarm", allow_retry=False, max_conc=2,
                        )
                        _PREWARM_STATUS["translated"] += sum(1 for s in batch if res.get(s) and res.get(s) != s)
                    except Exception as e:
                        _PREWARM_STATUS["lastError"] = str(e)[:120]
                    _PREWARM_STATUS["done"] += len(batch)
                    await asyncio.sleep(0.25)
        except Exception as e:
            _PREWARM_STATUS["lastError"] = str(e)[:160]
        finally:
            _PREWARM_STATUS["running"] = False
            _PREWARM_STATUS["finishedAt"] = int(time.time())
            _PREWARM_STATUS["currentLang"] = ""

    asyncio.create_task(_runner())
    return True, f"已启动后台低优先级预热（{', '.join(lang_list)}，共 {len(corpus)} 条源文案）"
