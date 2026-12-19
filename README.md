# 晋唐舆图 · V2

[在线浏览](https://yixinf.github.io/jin-tang-atlas/) · [下载离线版](https://github.com/YixiNf/jin-tang-atlas/releases/latest) · [V2 更新说明](releases/v2.md) · [历次发布](https://github.com/YixiNf/jin-tang-atlas/releases)

从西晋平吴到唐平朔方，按月看山河易主。网页版按需读取音乐。下载发布页的单个 HTML 文件即可离线看图、听乐，查看史籍原文时需要联网。

## 人物画卷

从司马炎举杯怀念羊祜，到梁师都困守朔方，全卷收录 75 人。打开「大事年表」点「人物画卷」，或点地图卡片里的彩色头像。左右键翻画，点小传下的史事回到地图。未单独绘制的君主沿用六种冠服剪影。

[按年查画](docs/portraits.md) · [绘图提示词与取材](docs/portrait-prompts.md) · [十二篇局势](https://yixinf.github.io/jin-tang-atlas/#scenes)

打开「局势」选择篇目，点「全部节点」查看史事、行军路线和史料。点大事卡里的人物可翻阅画卷。

## 读图

- 地图起于 280 年三月，止于 628 年四月。长轴定位时代，下方短尺每格一月。点年月选年、月和闰月，并列查看当时不同政权的纪年。
- 空格播放或暂停，左右键逐月前后移动，按住 Shift 跨年。Home 和 End 到起点和终点。通史按所选倍率匀速播放，0.25×、0.5×、1×、2×、4× 分别每秒推进 1.5、3、6、12、24 个月。默认 1×，单独看通史约需 12 分钟。同月发生的多件大事可在年表中逐条查看。
- 人物旁列庙号与当月纪年。点剪影或「诸政权」看当月君主，点年月并排对照各朝。年表可搜「晋世祖」「晋武帝」「司马炎」「太康三年」跳到相应月份，也可用「拓跋宏」或「元宏」找到同一幅画像。
- 拖动地图，滚轮或双指缩放。点地块看州郡、附近城镇及历次易手，点沿革里的任一时点回看地图。年表也可查地名、曾用名和事件。
- 「局势」收录 12 篇战役与政局，按史载次序细分为 143 个节点。看「全部节点」可查 96 条路线的时间和途经地点。军旗朝上，箭头指示行军方向。
- [政权色卡](https://yixinf.github.io/jin-tang-atlas/#palette)按沿革选色，同期相邻政权尽量拉开色差。粗线分政权，米金细线分内部区域。地图上有地形和透明叠色，色卡展示的是底色。颜色不代表各朝服色。

## 局势与配乐

入场时音乐默认开启，蒙层只高亮右上角的音符。点音符可直接静音，点其他位置收起蒙层。按播放后地图和音乐一起开始。

通史默认自动进入局势，结束后接回通史。可在「局势」目录关闭自动进入，也可从目录单独选篇。以 1× 从头看完通史和 12 篇局势约需 28 分钟，只看通史约需 12 分钟。

镜头跟随战局移动，点时间轴或按左右键逐幕查看，长篇可横向滚动。玉壁与玄武门的局部示意可折叠，展示攻守过程，方位与距离不按比例。

[八王之乱](https://yixinf.github.io/jin-tang-atlas/?scene=bawang&beat=5)按阵营给驻地、军旗和行军路线设色，点地图上方的王号可暂停并定位。虚线标出争夺要地的大致范围，州郡仍属西晋。旧路线保留方向，历次将领和年月可在「全部节点」中查看。各王驻地与调兵见[《资治通鉴》卷八十三](https://zh.wikisource.org/zh-hans/資治通鑑/卷083)与[卷八十五](https://zh.wikisource.org/zh-hans/資治通鑑/卷085)等。

局势按每幕的阅读时间播放，独立于通史的每秒月数。下表的时长按一倍速估算，含约两秒开场。链接中的 `beat` 从 1 开始计数。

点右上角的音符可随时开关配乐。暂停读图时音乐也暂停，继续播放时从原处接上。调倍速不改变音乐速度。通史按顺序循环《Dynasty》《The Calm Before the Storm》《Division》《Bitter Winds》《Three Kingdoms》《Mandate of Heaven》。进局势时记下通史曲目和进度，回到通史时续播。

自动连播时，01 与 02、09 与 10、11 与 12 各自共用一首曲子，篇间短暂压低音量。《六镇兵反》在《敕勒川》的相似乐句间复现中段，《唱罢阴山敕勒歌》留出尾声。北伐篇依具体史事换段，跳到相应节点后按播放即可听到该段。

| 篇目 | 年代 | 节点 | 约时长 | 配乐 |
| --- | --- | ---: | ---: | --- |
| [01 八王之乱](https://yixinf.github.io/jin-tang-atlas/?scene=bawang) | 290—306 | 12 | 1分27秒 | 悲笳 |
| [02 永嘉之祸](https://yixinf.github.io/jin-tang-atlas/?scene=yongjia) | 304—311 | 12 | 1分26秒 | 悲笳 |
| [03 祖逖北伐](https://yixinf.github.io/jin-tang-atlas/?scene=zuti) | 313—321 | 11 | 1分24秒 | 汉风 → 卧虎藏龙（建康另派统帅） |
| [04 桓温北望](https://yixinf.github.io/jin-tang-atlas/?scene=huanwen) | 354—365 | 12 | 1分26秒 | 敬属春山 → 卧虎藏龙（五百人留守洛阳） |
| [05 淝水决战](https://yixinf.github.io/jin-tang-atlas/?scene=feishui) | 383 | 10 | 1分12秒 | 草原残梦 |
| [06 淝水之后](https://yixinf.github.io/jin-tang-atlas/?scene=houqin) | 384—385 | 12 | 1分28秒 | 广府春秋 |
| [07 刘裕北伐](https://yixinf.github.io/jin-tang-atlas/?scene=guanzhong) | 416—417 | 11 | 1分17秒 | 汉风（后段） |
| [08 元嘉草草](https://yixinf.github.io/jin-tang-atlas/?scene=guabu) | 450—451 | 13 | 1分37秒 | 汉风 → 卧虎藏龙（滑台溃退，魏军北撤时转入尾声） |
| [09 六镇兵反](https://yixinf.github.io/jin-tang-atlas/?scene=luoyang) | 524—529 | 18 | 2分16秒 | 敕勒川 |
| [10 唱罢阴山敕勒歌](https://yixinf.github.io/jin-tang-atlas/?scene=yubi) | 546 | 10 | 1分17秒 | 敕勒川 |
| [11 晋阳起兵](https://yixinf.github.io/jin-tang-atlas/?scene=jinyang) | 617—618 | 11 | 1分21秒 | Xian |
| [12 玄武门与渭水](https://yixinf.github.io/jin-tang-atlas/?scene=xuanwu) | 626 | 11 | 1分20秒 | Xian |

## 试读

| 入口 | 可以观察的变化 |
| --- | --- |
| [350 年闰二月](https://yixinf.github.io/jin-tang-atlas/?year=350&month=2&leap=1) | 邺城为冉魏，襄国仍属后赵。点襄国查看随后两次易手。 |
| [383 年十月 · 江淮](https://yixinf.github.io/jin-tang-atlas/?year=383&month=10&view=江淮) | 向右走一格，比较淝水之战前后寿阳的归属。 |
| [389 年五月](https://yixinf.github.io/jin-tang-atlas/?year=389&month=5) | 前秦用青碧，后秦用紫红。 |
| [505 年正月](https://yixinf.github.io/jin-tang-atlas/?year=505&month=1) | 汉中降魏。点年月并读梁天监四年正月与北魏正始元年闰十二月。 |
| [白袍入洛](https://yixinf.github.io/jin-tang-atlas/?scene=luoyang&beat=14) | 同月的荥阳、虎牢、洛阳分步展开，可左右逐个查看。 |
| [535 年正月](https://yixinf.github.io/jin-tang-atlas/?year=535&month=1) | 对照梁、东魏和西魏的三方设色。 |
| [628 年四月](https://yixinf.github.io/jin-tang-atlas/?year=628&month=4) | 唐廷平朔方，查看贞观初年十道。 |

## 年月、州郡与史料

通史按晋、南朝及隋唐的传统月序编排，共 4,306 个月，其中 128 个闰月。非公历月份。南北置闰不同的月份在日历中并列，月初相差一两天的情况不作逐日换算。能核对干支日的史事会另标日期。只有年份的记录年末汇示，注明月份未详。通史呈现月内结果，局势可展开月内变化。《八王之乱》讲至 306 年，《永嘉之祸》从 304 年五部起兵回看同一时期的另一条线。

- 州郡主要参考《中国历史地图集》第三、四册和正史地理志。开场以太康二年的十九州为参照。详见[《晋书》地理志](https://zh.wikisource.org/zh-hans/晉書/卷014)、[《宋书》州郡志](https://zh.wikisource.org/zh-hans/宋書/卷37)、[《魏书》地形志](https://zh.wikisource.org/zh-hans/魏書/卷106上)、[《隋书》地理志](https://zh.wikisource.org/zh-hans/隋書/卷29)与[《旧唐书》地理志](https://zh.wikisource.org/zh-hans/舊唐書_(維基文庫點校本)/卷38)。江州、郢州等地名沿革参照复旦大学历史地名资料中的[江州](https://tgaz.fudan.edu.cn/tgaz/placename/hvd_30121)与[郢州](https://tgaz.fudan.edu.cn/tgaz/placename/hvd_30268)。
- 249 条大事均设出处。纪事与交接主要据[《资治通鉴》卷八十一](https://zh.wikisource.org/zh-hans/資治通鑑/卷081)至[卷一九二](https://zh.wikisource.org/zh-hans/資治通鑑/卷192)。冉闵建魏的闰月参[《晋书斠注》卷八](https://zh.wikisource.org/zh-hans/晉書斠注/卷008)，汉中交接参[《魏书》卷八](https://zh.wikisource.org/zh-hans/魏書/卷8)和[《梁书》卷三](https://zh.wikisource.org/zh-hans/梁書/卷03)，元颢入洛参[《资治通鉴》卷一五三](https://zh.wikisource.org/zh-hans/資治通鑑/卷153)。
- 隋迁都大兴后，城址移至汉长安东南，唐初继续沿用。见[《资治通鉴》卷一七五](https://zh.wikisource.org/zh-hans/資治通鑑/卷175)和[《中国城市历史地理》隋唐长安城](https://szzy.7lue.cn/read/2bb97d12ff26c0d2e5a6ae52d2a082d2/deb1a5c61a22973d3978f17a2f45f6b1.md)。
- 月序和纪年参照[历史历表](https://ytliu0.github.io/ChineseCalendar/index_simp.html)、[南北朝朔闰异同表](https://ytliu0.github.io/ChineseCalendar/NorthSouth_calendars_simp.html)和[中国历史纪年表](https://ytliu0.github.io/ChineseCalendar/era_names_simp.html)。
- 即位和改元分开记录。李世民在武德九年八月即位，次年正月改元贞观，见[《新唐书》太宗本纪](https://zh.wikisource.org/zh-hans/新唐書/卷002)。同月改元按通史月末显示，局势按事件先后显示，如[元颢入洛](https://zh.wikisource.org/zh-hans/資治通鑑/卷153)与[晋阳之战](https://zh.wikisource.org/zh-hans/資治通鑑/卷172)。
- 庙号与通称分列。庙号采史书定称，未见确证的不补。晋明帝用[《晋书》所载的肃祖](https://zh.wikisource.org/zh-hans/晉書/卷006)，杨广采用[洛阳隋廷所上的世祖](https://zh.wikisource.org/zh-hans/資治通鑑/卷185)。称王者如有庙号也据实列出，保留王号。
- 图中以 134 个区域概括主要控制范围，辅以周边政权轮廓。标为“代表州”“代表郡”的地块合并了若干辖地，标为“地域”的只指地理范围。侨置和遥领的名号不重复设色。贞观十道表示地理和巡察范围。山河边界、部队路径与控制面均按小比例尺示意，军队路过一地不会自动使它换色。

## 维护

日常更新只需 Python 3 和工程内已有的素材。下列命令生成网页版 `index.html` 和内含完整音乐的 `jin-tang-atlas-offline.html`。网页部署时一并保留 `assets/music/`，离线单页随发布自动生成，无需提交。

```sh
python3 tools/build.py
```

| 文件 | 用途 |
| --- | --- |
| [events.txt](data/events.txt)、[transfers.txt](data/transfers.txt) | 大事及分区易手。350.02r 表示闰二月。仅写年份的交接按年末概括。 |
| [courts.txt](data/courts.txt)、[reigns.txt](data/reigns.txt) | 政权色值、剪影、治所和人物。姓名后可接「/通称/庙号」。纪年独立于即位，非年号的君主纪年以 `~` 标记。 |
| [portraits.txt](data/portraits.txt)、[立绘](assets/portraits/) | 姓名、别名、头像取景、关联大事、题画、小传与出处。构建时把每幅画嵌入单页一次。 |
| [intercalation.txt](data/intercalation.txt)、[history.js](src/history.js) | 闰月、异历对照、地名和分期规则。 |
| [divisions.txt](data/divisions.txt)、[places.txt](data/places.txt) | 州郡对照、地点、曾用名和所属区域。城址迁移用 `年.月@经度,纬度` 表示。 |
| [chapters.js](src/chapters.js) | 局势节点、路线和月内中间状态。 |
| [sketches.js](src/sketches.js) | 玉壁攻守与太极宫内的逐幕示意。 |
| [music.txt](data/music.txt)、[音频](assets/music/)、[sound.js](src/sound.js) | 曲目、原录音响度与起止秒数，按局势和节点控制淡入淡出及循环。 |
| [cartography.js](src/cartography.js)、[interface.js](src/interface.js) | 地图绘制、气泡、播放和界面。 |

调整地块或城镇坐标后，先用装有 Shapely 2 与 pyproj 的 Python 运行 `python3 tools/regions.py`，再构建单页。常规构建直接使用现有的地形、区域、字体和插画，无需下载。

## 发布和回滚

打开 [发布晋唐舆图](https://github.com/YixiNf/jin-tang-atlas/actions/workflows/deploy.yml)，点 **Run workflow**，分支选 `main`。日常推送不改变线上版本。

- **发布新版**　把源码和重新生成的 `index.html` 一起提交到 `main`。填写新版本号（如 `v2`），选「全部发布」，勾选「创建新标签」。如有对应的 `releases/v2.md`，工作流会用它作为版本说明。
- **使用已有标签**　填写[已有版本号](https://github.com/YixiNf/jin-tang-atlas/tags)，按需选「全部发布」「GitHub Pages」或「GitHub Release」。已发布的附件会重新核对，原版本保留。
- **回滚网页**　选「GitHub Pages」，填写旧标签，直接运行。源码和历史发布保持原样。

[线上版本记录](https://yixinf.github.io/jin-tang-atlas/version.json)列出版本号、提交及首页的文件校验值。按需加载音乐的版本另列离线文件校验值。

## 素材来源

- 地形和水陆底图取自 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 的公共领域数据，对黄河、淮河、湖泊和海岸作过简化与校绘。周边政权轮廓部分来自 James Bennett 等人的 [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria)，经过筛选、裁剪、投影、简化及时间调整，依[署名 4.0 国际许可](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)使用。
- 字体节选自 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 与 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，分别附有[题字字体许可](assets/brush-OFL.txt)和[正文字体许可](assets/song-OFL.txt)。人物与画卷为生成插画。
- 14 首配乐随离线页面打包。曲名和录音信息沿用提供的文件名，包括马友友的《卧虎藏龙》和 Antti Martikainen 的《Xian》。
- 如需从原始数据重做素材，`tools/terrain.py` 接受含 land-full.zip、lakes.zip、rivers.zip、SR_HR.tif 和 clio.zip 的目录，需 NumPy、SciPy、Shapely 2、pyproj、pyshp、rasterio 和 Pillow。`tools/fonts.py` 接受含 brush.ttf 和 song.ttf 的目录，需 fontTools 与 Brotli。两步都只在更换底图或字库时使用。
