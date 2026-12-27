# AI発狂研究所 · Λ 7K

[简体中文](README.zh-CN.md) · [Browse charts](https://keiz2924.github.io/ai-bms-lab/) · [Download all seven charts](https://keiz2924.github.io/ai-bms-lab/AI-BMS-Lab-7K.zip)

Add `https://keiz2924.github.io/ai-bms-lab/` to your BMS player's difficulty table settings and refresh. Importing the table adds the song list. To play, install the charts separately.

## Install the charts

1. Follow the **Song** link in the table to find the original release. You need the matching BMS song package, including its audio and images.
2. Download a single chart or extract the collection ZIP. It contains only the seven `.bme` files by `obj.AI発狂研究所`.
3. Put each chart next to its original BMS file and rescan your library. Both Bit Runner versions belong in the same folder.

| Level | Song · Artist | Chart |
| --- | --- | --- |
| Λ8 | 透明すぎた僕らの夏は。 · Setca. feat. 音崎リタ mov:tolz | [陽炎](https://keiz2924.github.io/ai-bms-lab/downloads/Toumei_Kagerou.bme) |
| Λ9 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner-](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner-.bme) |
| Λ10 | Twilight · Alicia* | [ズレタソガレ](https://keiz2924.github.io/ai-bms-lab/downloads/Twilight%5BZureTasogare%5D.bme) |
| Λ11 | その斯くも美しき紅に · 天音 | [緋の綾](https://keiz2924.github.io/ai-bms-lab/downloads/kourou_HiNoAya.bme) |
| Λ11 | キミを守る剣 · 髭姫 feat.しゆ · LYRICS：茜 BGI：アカツキユウ | [誓約](https://keiz2924.github.io/ai-bms-lab/downloads/KimiWoMamoruTsurugi_Seiyaku.bme) |
| Λ12 | Start over agaIn (BMS Edit) · Sakamiya feat.一花 · img:ttv | [7Key/Phantasm?](https://keiz2924.github.io/ai-bms-lab/downloads/Start_over_agaIn_PHANTASM.bme) |
| Λ12 | □浪漫 電脳 進行形！□ · 暮狛 | [Bit Runner](https://keiz2924.github.io/ai-bms-lab/downloads/RomanDenno_BitRunner.bme) |

For **キミを守る剣**, install the 7K chart in the original PMS song folder. The table uses the included EX chart to identify the song package.

The AI BMS Lab website uses English controls. The imported table keeps the name **AI発狂研究所**. The **Artist / Subartist** column shows both credits in full. Search for either name or the complete credit line. The table data preserves `artist` and `subartist` separately.

Λ is the level assigned in this table. Select a chart title to see the original `#PLAYLEVEL`, `#DIFFICULTY`, `#RANK`, genre, filename and MD5. The note count includes scratches. The downloadable files keep their original bytes.

## Maintain the table

Use the installed filename exactly, including its case, spaces and brackets. The site encodes special characters in URLs only. Both the individual download and the ZIP keep the installed name.

The page points to [header.json](header.json), which points to [data.json](data.json). Each entry identifies the distributed chart by `md5` and `sha256`, a reference chart in the matching original release by `org_md5`, and the direct chart download by `url_diff`.

For an approved release, place the unchanged chart in `downloads/`. Record the table level, filename, chart MD5, reference MD5 and song page in [catalog.json](catalog.json), then update the date in [site.json](site.json). Run the following with the Python 3.11+ standard library. The builder supports this collection's constant-BPM 7K tap charts. Extend the parser before adding other formats.

```sh
python build.py
python build.py --check
```

The build checks CP932, chart identity and note timing, then produces both table files, the site's data and the ZIP. Keep the binary file rules in [.gitattributes](.gitattributes) to preserve chart hashes.
