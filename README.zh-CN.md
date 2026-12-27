# AI発狂研究所 · Λ 7K

[English](README.md) · [浏览难易度表](https://keiz2924.github.io/ai-bms-lab/) · [打包下载 4 张差分](https://keiz2924.github.io/ai-bms-lab/AI-BMS-Lab-7K.zip)

把 `https://keiz2924.github.io/ai-bms-lab/` 添加到 BMS 客户端的难易度表设置中并刷新。导入难易度表会添加曲目列表，游玩前还需要单独安装差分。

## 安装差分

1. 在网页上点开曲名，找到原曲作品页。请准备好对应的 BMS 原曲包，包括音源与图片。
2. 下载单张差分，或解压合集 ZIP。压缩包里只有 `obj.AI発狂研究所` 的 4 个 `.bme` 文件。
3. 将差分与对应的原谱放进同一文件夹，重新扫描曲库。两个 Bit Runner 版本共用一个原曲文件夹。

| 等级 | 曲名 · 作者 | 差分 |
| --- | --- | --- |
| Λ9 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner-](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner-.bme) |
| Λ10 | Twilight · Alicia* | [ズレタソガレ](https://keiz2924.github.io/ai-bms-lab/downloads/Twilight_ZureTasogare.bme) |
| Λ11 | その斯くも美しき紅に · 天音 | [緋の綾](https://keiz2924.github.io/ai-bms-lab/downloads/kourou_HiNoAya.bme) |
| Λ12 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner.bme) |

Λ 等级按 V4.2 EASY 估计值四舍五入，网页还会单独显示 HARD 估计值。两项均为本表的参考评级。已发布的谱面保留原有 `#PLAYLEVEL` 及文件哈希。

## 维护难易度表

首页指向 [header.json](header.json)，表头再指向 [data.json](data.json)。每条记录的 `md5` 与 `sha256` 标识发布的差分，`org_md5` 标识对应原曲包中的参考原谱，`url_diff` 是差分直链。

确认发布后，将原样保留的差分放在 `downloads/`，更新 [catalog.json](catalog.json) 和 [site.json](site.json)，再用 Python 3.11 或更高版本运行以下命令。构建脚本支持本合集的恒定 BPM、无长音 7K 谱面。收录其他格式前请先扩展解析器。

```sh
python build.py
python build.py --check
```

构建时会检查 CP932 编码、谱面标识与按键时点，生成两份表文件、网页数据和合集 ZIP。请保留 [.gitattributes](.gitattributes) 中的二进制文件规则，避免改变谱面哈希。
