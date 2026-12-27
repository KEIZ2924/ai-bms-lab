# AI発狂研究所 · Λ 7K

[English](README.md) · [浏览难易度表](https://keiz2924.github.io/ai-bms-lab/) · [打包下载 7 张差分](https://keiz2924.github.io/ai-bms-lab/AI-BMS-Lab-7K.zip)

把 `https://keiz2924.github.io/ai-bms-lab/` 添加到 BMS 客户端的难易度表设置中并刷新。导入难易度表会添加曲目列表，游玩前还需要单独安装差分。

## 安装差分

1. 点击表中的 **Song** 链接，找到原曲作品页。请准备好对应的 BMS 原曲包，包括音源与图片。
2. 下载单张差分，或解压合集 ZIP。压缩包里只有 `obj.AI発狂研究所` 的 7 个 `.bme` 文件。
3. 将差分与对应的原谱放进同一文件夹，重新扫描曲库。两个 Bit Runner 版本共用一个原曲文件夹。

| 等级 | 曲名 · 作者 | 差分 |
| --- | --- | --- |
| Λ8 | 透明すぎた僕らの夏は。 · Setca. feat. 音崎リタ mov:tolz | [陽炎](https://keiz2924.github.io/ai-bms-lab/downloads/Toumei_Kagerou.bme) |
| Λ9 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner-](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner-.bme) |
| Λ10 | Twilight · Alicia* | [ズレタソガレ](https://keiz2924.github.io/ai-bms-lab/downloads/Twilight%5BZureTasogare%5D.bme) |
| Λ11 | その斯くも美しき紅に · 天音 | [緋の綾](https://keiz2924.github.io/ai-bms-lab/downloads/kourou_HiNoAya.bme) |
| Λ11 | キミを守る剣 · 髭姫 feat.しゆ · LYRICS：茜 BGI：アカツキユウ | [誓約](https://keiz2924.github.io/ai-bms-lab/downloads/KimiWoMamoruTsurugi_Seiyaku.bme) |
| Λ12 | Start over agaIn (BMS Edit) · Sakamiya feat.一花 · img:ttv | [7Key/Phantasm?](https://keiz2924.github.io/ai-bms-lab/downloads/Start_over_agaIn_PHANTASM.bme) |
| Λ12 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner.bme) |

**《キミを守る剣》** 的 7K 差分直接放入 PMS 原曲包即可。表格使用原包内的 EX 谱面识别曲目。

AI BMS Lab 网页使用英文界面，导入客户端的表名保留 **AI発狂研究所**。**Artist / Subartist** 一列完整显示两项署名。可搜索其中任一名字或整行署名。表数据中分别保留 `artist` 和 `subartist` 两个字段。

Λ 表示本表收录等级。点击曲名可查看原文件的 `#PLAYLEVEL`、`#DIFFICULTY`、`#RANK`、曲风、文件名和 MD5。物量包含皿。下载文件与发布原件逐字节一致。

## 维护难易度表

文件名以曲库中的定稿为准，保留大小写、空格和方括号。特殊字符只在网址中编码，单张下载和 ZIP 内的文件名都与曲库一致。

首页指向 [header.json](header.json)，表头再指向 [data.json](data.json)。每条记录的 `md5` 与 `sha256` 标识发布的差分，`org_md5` 标识对应原曲包中的参考原谱，`url_diff` 是差分直链。

确认发布后，将原样保留的差分放在 `downloads/`。在 [catalog.json](catalog.json) 中记录表等级、文件名、差分 MD5、参考原谱 MD5 和原曲链接，再更新 [site.json](site.json) 的日期。以下命令仅需 Python 3.11 或更高版本的标准库。构建脚本支持本合集的恒定 BPM、无长音 7K 谱面。收录其他格式前请先扩展解析器。

```sh
python build.py
python build.py --check
```

构建时会检查 CP932 编码、谱面标识与按键时点，生成两份表文件、网页数据和合集 ZIP。请保留 [.gitattributes](.gitattributes) 中的二进制文件规则，避免改变谱面哈希。
