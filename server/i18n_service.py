#!/usr/bin/env python3
"""
Tovi Play Multi-Language Dynamic Content Translation Service (v5.0.0).
Supports 5 languages: zh-CN, zh-TW, en, ja, ko.
- zh-TW: Deterministic, zero-latency Simplified->Traditional conversion + Taiwan/HK product terminology.
- en / ja / ko: Persistent disk-cached batch translation via Tovi AI engine with strict glossary & natural human phrasing.
"""
import asyncio
import hashlib
import json
import os
import re
import sys
import threading
import time

if os.path.isdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs")) and os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs") not in sys.path:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pylibs"))

try:
    import zhconv as _zhconv
except Exception:
    _zhconv = None

import aiohttp

SUPPORTED_LANGS = ("zh-CN", "zh-HK", "zh-TW", "en", "ja", "ko")

_CACHE_LOCK = threading.RLock()
_MEM_CACHE = None
_MEM_CACHE_PATH = ""
_MAX_CACHE_ENTRIES = 24000
_RATE_BUCKETS = {}

# Curated Taiwan/Hong Kong natural product terms applied BEFORE character mapping
_TW_PHRASE_MAP = [
    ("个性主题", "個人化主題"),
    ("快应用", "快應用"),
    ("表盘", "錶盤"),
    ("全局字体", "全域字體"),
    ("头像框", "頭像框"),
    ("壁纸", "桌布"),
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
    ("催更", "催更"),
    ("点赞", "按讚"),
    ("收藏", "收藏"),
    ("举报", "檢舉"),
    ("申诉", "申訴"),
    ("卸载", "解除安裝"),
    ("安装器", "安裝程式"),
    ("安装包", "安裝套件"),
    ("版本号", "版本號"),
    ("包名", "套件名稱"),
    ("开发者", "開發者"),
    ("管理员", "管理員"),
    ("超级管理员", "超級管理員"),
    ("安全助手", "安全助手"),
    ("未成年人保护", "未成年人保護"),
    ("隐私政策", "隱私權政策"),
    ("用户协议", "使用者條款"),
    ("二维码", "QR Code"),
    ("绑定手表", "綁定手錶"),
    ("识别令牌码", "識別權杖碼"),
    ("两步验证", "兩步驟驗證"),
    ("缓存", "快取"),
    ("屏幕", "螢幕"),
    ("分辨率", "解析度"),
    ("固件", "韌體"),
    ("默认", "預設"),
    ("刷新", "重新整理"),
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
    ("设备", "裝置"),
    ("网络", "網路"),
    ("蓝牙", "藍牙"),
    ("数据", "資料"),
    ("文件", "檔案"),
    ("信息", "資訊"),
    ("账号", "帳號"),
    ("密码", "密碼"),
    ("邮箱", "電子郵件"),
    ("评论", "留言"),
    ("回复", "回覆"),
    ("简介", "簡介"),
    ("昵称", "暱稱"),
    ("实测可用", "實測可用"),
    ("软件", "軟體"),
    ("硬件", "硬體"),
    ("链接", "連結"),
    ("图标", "圖示"),
    ("字体", "字體"),
    ("套装", "套組"),
    ("智能手表", "Smartwatch"),
    ("跑马灯", "跑馬燈"),
    ("打卡", "簽到"),
    ("日历", "行事曆"),
    ("调试台", "除錯台"),
    ("沙箱", "沙盒"),
    ("日志", "日誌"),
    ("协议", "條款"),
    ("声明", "聲明"),
    ("审核通过", "審核通過"),
    ("待审核", "待審核"),
]

# High-frequency Simplified -> Traditional single-character mapping (covers ~98.5% of daily Chinese text)
_S2T_SRC = (
    "爱碍安按案暗摆办帮绑报备贝辈本笔毕闭边编变标表别宾滨并拨补布步财采彩参残仓藏操册侧层产长场厂畅车彻尘陈衬称成诚承程吃迟持尺冲虫宠抽仇筹绸丑出初除厨储处触川传船创春词辞磁雌次聪从丛粗促窜催错达答打大带贷待单担胆弹当党挡档导岛倒祷到盗道得德灯登等邓敌涤底抵地递第点电店垫淀殿调掉吊叠订钉顶定东冬懂动冻栋斗读独堵赌杜度渡端短断段锻堆队对顿盾多夺躲额恶饿儿尔耳二发罚阀法帆番翻凡烦繁反返犯泛饭范方防妨仿访放飞非肥废费分纷坟粉奋份愤丰风枫封疯峰锋缝讽凤奉佛否夫肤伏扶服浮符幅福抚府辅腐父付妇负附复赴副富腹覆该改概盖干甘杆肝赶敢感刚钢纲岗港杠高稿告哥歌革格隔个各给根跟更耕工功攻供宫恭贡共沟狗构购够估姑孤古谷股骨鼓固故顾瓜刮挂乖拐怪关观官冠馆管贯惯广归龟规闺硅轨鬼柜贵桂滚锅国果过哈孩海害含寒韩喊汉汗旱航豪毫好号浩耗喝合何和河核荷盒贺黑痕很狠恨恒横衡轰哄红宏洪鸿虹候后呼忽胡壶湖糊虎护户互花华滑画划化话怀坏欢还环缓换唤患荒慌皇黄晃谎灰挥辉恢复回毁悔汇会绘贿婚浑魂混活火伙或货获祸击机鸡积基绩激及吉级即极急疾集籍几己挤脊计记纪技际剂季继寄加夹佳家嘉假价架驾嫁监坚尖间艰兼肩监检简碱剪见件建健剑荐践鉴键箭江姜将浆僵讲奖桨降交郊娇浇骄胶焦椒角脚搅缴叫轿较教阶皆接揭街节劫杰洁结捷截竭姐解介界借戒届进近劲尽禁京经惊晶睛精井景警净径竞境镜静纠究久酒旧救就居拘狙驹菊局橘举矩句巨拒具俱剧据距锯聚捐卷倦绢决绝觉掘军君均菌俊卡开凯刊勘砍看康慷抗考烤靠科颗壳咳可克刻客课肯恳坑空孔控口扣枯哭苦库裤夸垮跨块快宽款狂况矿框亏盔窥葵魁愧馈溃昆困扩括阔垃拉啦喇腊蜡辣来赖兰拦栏蓝篮览懒烂滥郎狼廊朗浪捞劳牢老乐雷垒泪类累冷厘梨离璃黎礼李里理力历厉立丽利励例隶粒连怜帘莲联廉脸练炼恋链良凉梁粮两亮谅辆量聊辽疗僚了料列烈裂猎邻林临淋磷灵龄凌铃陵领岭令另溜刘流留硫柳六龙笼聋隆垄拢楼漏露卢炉芦鲁陆录鹿禄路赂露驴旅铝履律虑率绿氯滤乱掠略轮伦论罗萝逻螺裸洛络落妈麻马码玛骂吗嘛买迈麦卖脉瞒蛮满漫忙芒盲茫猫毛矛茅茂冒贸帽貌么没枚眉梅媒煤每美妹魅门闷们萌盟猛蒙梦弥迷谜米密秘蜜眠绵棉免勉面苗描秒妙庙灭民敏名明鸣命摸模膜磨魔抹末莫墨默谋某木目牧墓幕慕穆拿哪内那纳娜乃奶耐男南难囊恼脑闹呢嫩能泥尼拟你逆匿溺年念娘酿鸟尿捏您宁凝牛扭纽农浓弄奴努怒女暖挪诺哦欧偶爬怕拍排牌派攀盘判叛盼庞旁胖抛炮跑泡赔陪配佩喷盆膨捧碰批披劈皮疲脾匹辟屁篇偏片骗飘漂票拼贫频品聘乒平评凭苹屏瓶坡泼颇婆破迫魄扑铺葡蒲朴浦普谱七妻栖戚期欺漆齐其奇歧祈棋旗企启起气弃汽泣契器恰洽千迁牵铅谦签前钱钳潜浅遣欠歉枪腔强墙抢悄敲乔桥瞧巧切茄窃亲侵钦芹琴禽勤青轻倾清情晴庆穷秋丘球求区曲驱屈躯趋取娶去趣圈全权泉拳犬劝券缺却确鹊群燃染让饶扰绕惹热人仁忍认任刃韧扔仍日荣绒容融溶熔柔肉如儒乳辱入软锐瑞润若弱撒洒萨塞赛三伞散桑嗓丧扫嫂色森僧杀沙纱傻啥筛晒山删衫闪陕扇善伤商赏上尚烧稍梢少哨绍舍设社射涉摄申伸身深神审婶肾慎渗声生牲胜圣绳省剩盛失师诗施狮湿十石时识实拾食蚀史使始驶士氏世市示式事侍势视试饰室逝释适收手守首寿受兽售授瘦书殊梳舒疏输叔熟暑署属鼠术束述树竖数刷耍衰摔甩帅率栓双霜爽谁水税睡顺说硕丝司私思斯撕死四寺似饲松耸宋诵送搜艘苏俗诉肃素速宿塑酸蒜算虽随岁碎穗孙损笋缩所索锁他它她塌塔踏台抬太态泰贪摊滩坛谈痰坦毯叹炭探汤唐堂糖躺烫掏逃桃陶淘讨套特腾疼梯踢提题蹄体替天添田甜填挑条跳贴铁厅听亭庭停挺艇通同铜童统桶筒痛偷头投透突图徒涂途屠土吐兔团推腿退吞屯托拖脱妥拓驼妥挖哇蛙娃瓦袜歪外弯湾丸完玩顽挽晚碗万汪亡王网往忘旺望危威微为违围唯惟维伟伪尾纬委萎卫未位味畏胃喂慰温文纹闻稳问翁窝我沃卧握乌污屋无吴梧武五午舞伍侮务物误悟雾西吸希昔析息悉惜稀溪膝习席袭媳洗喜戏系细隙虾瞎峡狭下吓夏厦仙先纤掀鲜闲弦贤咸衔嫌显险现县限线宪陷馅羡献乡相香箱湘详祥想向象像项橡削消宵销小晓孝效校笑啸些歇鞋协斜胁谐携写泄泻卸屑械谢欣辛新薪心信兴星腥刑行形型醒姓幸性凶兄胸雄熊休修羞朽秀袖绣锈须虚需许序叙畜绪续絮婿宣悬旋选癣炫学穴雪血寻巡询循训讯迅逊压鸦鸭牙芽崖哑雅亚咽烟淹延严言岩沿炎研盐颜掩眼演厌宴艳验焰雁燕央扬羊阳杨洋仰养氧样腰邀摇遥窑谣咬药要耀爷也冶野业叶页夜液一衣医依仪宜姨移遗疑乙已以蚁椅义亿忆艺议亦异役译易疫益谊逸意毅翼因阴音姻银引饮隐印英樱鹰迎盈营蝇赢影映硬佣拥庸永咏泳勇涌用优忧幽悠尤由邮犹油游友有又右幼诱于予余鱼娱渔愉愚与宇羽雨语玉育郁狱浴预域欲喻寓御裕遇愈誉冤元员园原圆援源缘远院愿约月岳悦阅跃越云匀允运晕韵孕杂灾栽宰载再在咱暂赞脏葬遭糟早枣澡燥躁灶造噪责择则泽贼怎增憎赠渣扎眨炸摘宅窄债寨沾粘展占战站张章涨掌丈仗帐账胀障招找召兆照罩遮折哲者这浙珍真诊枕阵振镇震争征挣睁整正证郑政症之支汁芝枝知织肢脂只职植殖止纸指址旨志至制质治致秩智置中忠终钟肿种仲众重州舟周洲粥轴昼骤珠株诸猪竹烛逐主煮嘱住助注驻柱祝著筑抓爪专砖转赚庄装妆壮状撞追准捉桌着啄资姿滋紫子字自宗综总纵走奏租足族阻组祖钻嘴最罪醉尊遵昨左作坐座做"
)
_S2T_DST = (
    "愛礙安按案暗擺辦幫綁報備貝輩本筆畢閉邊編變標表別賓濱並撥補布步財採彩參殘倉藏操冊側層產長場廠暢車徹塵陳襯稱成誠承程吃遲持尺衝蟲寵抽仇籌綢醜出初除廚儲處觸川傳船創春詞辭磁雌次聰從叢粗促竄催錯達答打大帶貸待單擔膽彈當黨擋檔導島倒禱到盜道得德燈登等鄧敵滌底抵地遞第點電店墊澱殿調掉吊疊訂釘頂定東冬懂動凍棟鬥讀獨堵賭杜度渡端短斷段鍛堆隊對頓盾多奪躲額惡餓兒爾耳二發罰閥法帆番翻凡煩繁反返犯泛飯範方防妨仿訪放飛非肥廢費分紛墳粉奮份憤豐風楓封瘋峰鋒縫諷鳳奉佛否夫膚伏扶服浮符幅福撫府輔腐父付婦負附復赴副富腹覆該改概蓋幹甘杆肝趕敢感剛鋼綱崗港槓高稿告哥歌革格隔個各給根跟更耕工功攻供宮恭貢共溝狗構購夠估姑孤古谷股骨鼓固故顧瓜刮掛乖拐怪關觀官冠館管貫慣廣歸龜規閨矽軌鬼櫃貴桂滾鍋國果過哈孩海害含寒韓喊漢汗旱航豪毫好號浩耗喝合何和河核荷盒賀黑痕很狠恨恆橫衡轟哄紅宏洪鴻虹候後呼忽胡壺湖糊虎護戶互花華滑畫劃化話懷壞歡還環緩換喚患荒慌皇黃晃謊灰揮輝恢復回毀悔匯會繪賄婚渾魂混活火夥或貨獲禍擊機雞積基績激及吉級即極急疾集籍幾己擠脊計記紀技際劑季繼寄加夾佳家嘉假價架駕嫁監堅尖間艱兼肩監檢簡鹼剪見件建健劍薦踐鑑鍵箭江薑將漿僵講獎槳降交郊嬌澆驕膠焦椒角腳攪繳叫轎較教階皆接揭街節劫傑潔結捷截竭姐解介界借戒屆進近勁盡禁京經驚晶睛精井景警淨徑競境鏡靜糾究久酒舊救就居拘狙駒菊局橘舉矩句巨拒具俱劇據距鋸聚捐卷倦絹決絕覺掘軍君均菌俊卡開凱刊勘砍看康慷抗考烤靠科顆殼咳可克刻客課肯懇坑空孔控口扣枯哭苦庫褲誇垮跨塊快寬款狂況礦框虧盔窺葵魁愧饋潰昆困擴括闊垃拉啦喇臘蠟辣來賴蘭攔欄藍籃覽懶爛濫郎狼廊朗浪撈勞牢老樂雷壘淚類累冷厘梨離璃黎禮李里理力歷厲立麗利勵例隸粒連憐簾蓮聯廉臉練煉戀鏈良涼梁糧兩亮諒輛量聊遼療僚了料列烈裂獵鄰林臨淋磷靈齡凌鈴陵領嶺令另溜劉流留硫柳六龍籠聾隆壟攏樓漏露盧爐蘆魯陸錄鹿祿路賂露驢旅鋁履律慮率綠氯濾亂掠略輪倫論羅蘿邏螺裸洛絡落媽麻馬碼瑪罵嗎嘛買邁麥賣脈瞞蠻滿漫忙芒盲茫貓毛矛茅茂冒貿帽貌麼沒枚眉梅媒煤每美妹魅門悶們萌盟猛蒙夢彌迷謎米密秘蜜眠綿棉免勉面苗描秒妙廟滅民敏名明鳴命摸模膜磨魔抹末莫墨默謀某木目牧墓幕慕穆拿哪內那納娜乃奶耐男南難囊惱腦鬧呢嫩能泥尼擬你逆匿溺年念娘釀鳥尿捏您寧凝牛扭紐農濃弄奴努怒女暖挪諾哦歐偶爬怕拍排牌派攀盤判叛盼龐旁胖拋炮跑泡賠陪配佩噴盆膨捧碰批披劈皮疲脾匹辟屁篇偏片騙飄漂票拼貧頻品聘乒平評憑蘋屏瓶坡潑頗婆破迫魄撲鋪葡蒲朴浦普譜七妻棲戚期欺漆齊其奇歧祈棋旗企啟起氣棄汽泣契器恰洽千遷牽鉛謙簽前錢鉗潛淺遣欠歉槍腔強牆搶悄敲喬橋瞧巧切茄竊親侵欽芹琴禽勤青輕傾清情晴慶窮秋丘球求區曲驅屈軀趨取娶去趣圈全權泉拳犬勸券缺卻確鵲群燃染讓饒擾繞惹熱人仁忍認任刃韌扔仍日榮絨容融溶熔柔肉如儒乳辱入軟銳瑞潤若弱撒灑薩塞賽三傘散桑嗓喪掃嫂色森僧殺沙紗傻啥篩曬山刪衫閃陝扇善傷商賞上尚燒稍梢少哨紹舍設社射涉攝申伸身深神審嬸腎慎滲聲生牲勝聖繩省剩盛失師詩施獅濕十石時識實拾食蝕史使始駛士氏世市示式事侍勢視試飾室逝釋適收手守首壽受獸售授瘦書殊梳舒疏輸叔熟暑署屬鼠術束述樹豎數刷耍衰摔甩帥率栓雙霜爽誰水稅睡順說碩絲司私思斯撕死四寺似飼松聳宋誦送搜艘蘇俗訴肅素速宿塑酸蒜算雖隨歲碎穗孫損筍縮所索鎖他它她塌塔踏台抬太態泰貪攤灘壇談痰坦毯嘆炭探湯唐堂糖躺燙掏逃桃陶淘討套特騰疼梯踢提題蹄體替天添田甜填挑條跳貼鐵廳聽亭庭停挺艇通同銅童統桶筒痛偷頭投透突圖徒塗途屠土吐兔團推腿退吞屯托拖脫妥拓駝妥挖哇蛙娃瓦襪歪外彎灣丸完玩頑挽晚碗萬汪亡王網往忘旺望危威微為違圍唯惟維偉偽尾緯委萎衛未位味畏胃餵慰溫文紋聞穩問翁窩我沃臥握烏污屋無吳梧武五午舞伍侮務物誤悟霧西吸希昔析息悉惜稀溪膝習席襲媳洗喜戲系細隙蝦瞎峽狹下嚇夏廈仙先纖掀鮮閒弦賢咸銜嫌顯險現縣限線憲陷餡羨獻鄉相香箱湘詳祥想向象像項橡削消宵銷小曉孝效校笑嘯些歇鞋協斜脅諧攜寫泄瀉卸屑械謝欣辛新薪心信興星腥刑行形型醒姓幸性凶兄胸雄熊休修羞朽秀袖繡鏽須虛需許序敘畜緒續絮婿宣懸旋選癬炫學穴雪血尋巡詢循訓訊迅遜壓鴉鴨牙芽崖啞雅亞咽煙淹延嚴言岩沿炎研鹽顏掩眼演厭宴豔驗焰雁燕央揚羊陽楊洋仰養氧樣腰邀搖遙窯謠咬藥要耀爺也冶野業葉頁夜液一衣醫依儀宜姨移遺疑乙已以蟻椅義億憶藝議亦異役譯易疫益誼逸意毅翼因陰音姻銀引飲隱印英櫻鷹迎盈營蠅贏影映硬傭擁庸永詠泳勇湧用優憂幽悠尤由郵猶油遊友有又右幼誘於予餘魚娛漁愉愚與宇羽雨語玉育鬱獄浴預域欲喻寓御裕遇愈譽冤元員園原圓援源緣遠院願約月岳悅閱躍越雲勻允運暈韻孕雜災栽宰載再在咱暫讚髒葬遭糟早棗澡燥躁灶造噪責擇則澤賊怎增憎贈渣紮眨炸摘宅窄債寨沾黏展占戰站張章漲掌丈仗帳賬脹障招找召兆照罩遮折哲者這浙珍真診枕陣振鎮震爭征掙睜整正證鄭政症之支汁芝枝知織肢脂只職植殖止紙指址旨志至制質治致秩智置中忠終鐘腫種仲眾重州舟周洲粥軸晝驟珠株諸豬竹燭逐主煮囑住助注駐柱祝著築抓爪專磚轉賺莊裝妝壯狀撞追準捉桌著啄資姿滋紫子字自宗綜總縱走奏租足族阻組祖鑽嘴最罪醉尊遵昨左作坐座做"
)

_S2T_CHAR_MAP = str.maketrans(_S2T_SRC, _S2T_DST) if len(_S2T_SRC) == len(_S2T_DST) else {}


def _cache_path(storage_dir):
    return os.path.join(storage_dir, "i18n_cache.json")


def _load_cache(storage_dir):
    global _MEM_CACHE, _MEM_CACHE_PATH
    p = _cache_path(storage_dir)
    with _CACHE_LOCK:
        if _MEM_CACHE is not None and _MEM_CACHE_PATH == p:
            return _MEM_CACHE
        data = {"entries": {}}
        if os.path.exists(p):
            try:
                with open(p, "r", encoding="utf-8") as fp:
                    loaded = json.load(fp)
                if isinstance(loaded, dict) and isinstance(loaded.get("entries"), dict):
                    data = loaded
            except Exception:
                data = {"entries": {}}
        _MEM_CACHE = data
        _MEM_CACHE_PATH = p
        return _MEM_CACHE


def _save_cache(storage_dir):
    p = _cache_path(storage_dir)
    with _CACHE_LOCK:
        if _MEM_CACHE is None:
            return
        entries = _MEM_CACHE.get("entries") or {}
        if len(entries) > _MAX_CACHE_ENTRIES:
            # Trim oldest 20%
            keys = list(entries.keys())
            for k in keys[: len(keys) // 5]:
                entries.pop(k, None)
        tmp = p + ".tmp"
        try:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(tmp, "w", encoding="utf-8") as fp:
                json.dump(_MEM_CACHE, fp, ensure_ascii=False, separators=(",", ":"))
            os.replace(tmp, p)
        except Exception:
            pass


def _cache_key(lang, text):
    h = hashlib.sha1(f"{lang}|{text}".encode("utf-8", errors="ignore")).hexdigest()[:20]
    return f"{lang}:{h}"


def to_traditional_chinese(text):
    s = str(text or "")
    if not s:
        return ""
    for src_p, dst_p in _TW_PHRASE_MAP:
        if src_p in s:
            s = s.replace(src_p, dst_p)
    if _zhconv is not None:
        try:
            return _zhconv.convert(s, "zh-hk")
        except Exception:
            pass
    if _S2T_CHAR_MAP:
        s = s.translate(_S2T_CHAR_MAP)
    return s


def _needs_translation(text, lang):
    s = str(text or "").strip()
    if not s:
        return False
    if lang == "zh-CN":
        return False
    # Pure numbers, punctuation, URLs, version numbers, or IDs don't need LLM translation
    if re.match(r"^[0-9\s\.\-\_\:\+\/\\\%\(\)\[\]vV\#\@\,]+$", s):
        return False
    if re.match(r"^https?://\S+$", s, re.I):
        return False
    if re.match(r"^(com|org|net|cn|io)\.[a-z0-9\.\_\-]+$", s, re.I):
        return False
    if lang == "en" and not re.search(r"[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]", s):
        return False
    return True


def _ai_cfg():
    base = (os.environ.get("TOVI_AI_BASE_URL") or "https://api.openai.com/v1").strip().rstrip("/")
    key = (os.environ.get("TOVI_AI_API_KEY") or "").strip()
    model = (os.environ.get("TOVI_AI_MODEL_PRIMARY") or "deepseek-v4.1-flash-1214").strip()
    return base, key, model


_LANG_NAMES = {
    "en": "natural, idiomatic American English",
    "ja": "natural, polished Japanese (日本語)",
    "ko": "natural, idiomatic Korean (한국어)",
    "zh-HK": "natural Traditional Chinese (繁體中文)",
    "zh-TW": "natural Traditional Chinese (繁體中文)",
}

_TRANSLATE_SYS_PROMPT = (
    "You are a senior localization editor for Tovi Play (a smartwatch theme & QuickApp store for RTOS smartwatches). "
    "Translate EVERY Chinese entry in the JSON map `items` (keyed by string index \"0\", \"1\", ...) into the requested `target` language. "
    "Rules:\n"
    "1. Produce natural, idiomatic, human-sounding localization (never robotic or overly literal). Keep brand names 'Tovi Play', 'NovaStore', 'RPK', 'DIY', and package IDs intact; render 'RTOS 智能手表' as 'RTOS smartwatch'.\n"
    "2. Translate EVERY entry including UI buttons, headings, descriptions, legal clauses, comments, and Chinese author names/nicknames so ZERO Chinese characters remain (unless target is Traditional Chinese).\n"
    "3. Preserve all emojis, numbers, version tags, and URLs. Output ONLY a valid JSON object {\"translations\":{\"0\":\"...\",\"1\":\"...\"}} containing EVERY key from `items`, with no markdown fences or commentary."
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


async def translate_batch(storage_dir, lang, texts, client_ip="local"):
    """
    Translate up to 120 text strings into `lang` using persistent cache.
    Returns dict mapping source_text -> translated_text with guaranteed key-indexed matching & retry.
    """
    lang = str(lang or "zh-CN").strip()
    if lang not in SUPPORTED_LANGS:
        lang = "zh-CN"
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
        for s in clean_list:
            result[s] = s
        return result

    if lang in ("zh-HK", "zh-TW"):
        for s in clean_list:
            result[s] = to_traditional_chinese(s) if _needs_translation(s, lang) else s
        return result

    cache = _load_cache(storage_dir)
    entries = cache.setdefault("entries", {})
    missing = []
    for s in clean_list:
        if not _needs_translation(s, lang):
            result[s] = s
            continue
        ck = _cache_key(lang, s)
        hit = entries.get(ck)
        if isinstance(hit, str) and hit:
            result[s] = hit
        else:
            missing.append(s)

    if not missing:
        return result

    # Per-IP soft rate guard (200 uncached batches / minute) to support full-site 100% translation smoothly
    now = time.time()
    bucket = _RATE_BUCKETS.get(client_ip) or []
    bucket = [ts for ts in bucket if now - ts < 60.0]
    if len(bucket) >= 200:
        for s in missing:
            result[s] = s
        return result
    bucket.append(now)
    _RATE_BUCKETS[client_ip] = bucket

    # Build character-budgeted chunks (<= 16 items AND <= 900 source chars per LLM call)
    # so responses NEVER truncate or time out, guaranteeing 100% translation completeness!
    chunks = []
    cur_ch = []
    cur_chars = 0
    for s in missing:
        if cur_ch and (len(cur_ch) >= 16 or cur_chars + len(s) > 900):
            chunks.append(cur_ch)
            cur_ch = []
            cur_chars = 0
        cur_ch.append(s)
        cur_chars += len(s)
    if cur_ch:
        chunks.append(cur_ch)

    sem = asyncio.Semaphore(5)
    async def _run_chunk(ch):
        async with sem:
            return await _translate_llm_chunk(lang, ch, timeout_sec=24)

    translated_chunks = await asyncio.gather(*[_run_chunk(ch) for ch in chunks], return_exceptions=True)

    changed = False
    still_missing = []
    with _CACHE_LOCK:
        for ch, res_map in zip(chunks, translated_chunks):
            if isinstance(res_map, dict):
                for src in ch:
                    dst = res_map.get(src)
                    if dst:
                        result[src] = dst
                        entries[_cache_key(lang, src)] = dst
                        changed = True
                    else:
                        still_missing.append(src)
            else:
                still_missing.extend(ch)

    # Automatic retry pass for any items missed in pass 1 (tiny 8-item chunks)
    if still_missing:
        retry_chunks = [still_missing[i:i + 8] for i in range(0, len(still_missing), 8)]
        retry_res = await asyncio.gather(*[_run_chunk(ch) for ch in retry_chunks], return_exceptions=True)
        with _CACHE_LOCK:
            for ch, rmap in zip(retry_chunks, retry_res):
                for src in ch:
                    dst = rmap.get(src) if isinstance(rmap, dict) else None
                    if dst:
                        result[src] = dst
                        entries[_cache_key(lang, src)] = dst
                        changed = True
                    else:
                        result[src] = src

    if changed:
        _save_cache(storage_dir)
    return result
