"use strict";
const table = window.TABLE;
const strings = {
  "zh-CN": {
    help:"使用指南", sub:"7K BMS 差分难易度表", unit:"张差分", bundle:"下载全部", copyTable:"复制难易度表链接", list:"差分一览",
    level:"等级", name:"曲目 / 差分", type:"键型", notes:"物量", density:"密度分布", download:"下载", original:"原曲作品页", more:"差分详情", minutes:"时长",
    empty:"没有符合条件的差分", reset:"清除筛选", search:"搜索曲名、差分、作者", all:"全部键型", date:"更新", close:"关闭", copied:"难易度表链接已复制", hash:"MD5 已复制",
    note:"点击曲目查看本体链接与详细数据。差分仅含谱面，需另备原曲包。", error:"请手动复制下方链接", sort:"排序",
    guide:[["01　获取原曲","点开曲目，访问原曲作品页。已有对应原曲包的玩家可以跳过这一步。"],["02　安装差分","下载单张 .bme，或解压合集后分别将谱面放入对应原曲文件夹，与原谱及音源放在一起。重新扫描曲库。"],["03　导入难易度表","把下方地址粘贴到客户端的难易度表设置中并刷新。表等级按 V4.2 EASY 估计四舍五入，原谱面文件的标级可能不同。"]]
  },
  ja: {
    help:"使い方", sub:"7K BMS 差分難易度表", unit:"譜面", bundle:"一括ダウンロード", copyTable:"難易度表 URL をコピー", list:"差分一覧",
    level:"難度", name:"曲名 / 差分", type:"傾向", notes:"ノーツ", density:"密度推移", download:"入手", original:"楽曲本体のページ", more:"譜面の詳細", minutes:"長さ",
    empty:"条件に合う譜面がありません", reset:"リセット", search:"曲名、差分名、作者を検索", all:"全ての傾向", date:"更新", close:"閉じる", copied:"難易度表 URL をコピーしました", hash:"MD5 をコピーしました",
    note:"曲名を押すと本体リンクと詳細が表示されます。配布物は差分のみです。楽曲本体は別途ご用意ください。", error:"下の URL をコピーしてください", sort:"並べ替え",
    guide:[["01　楽曲本体を用意","曲名を開き、楽曲本体のページへ進みます。すでに本体がある場合は次へ進んでください。"],["02　差分を追加","個別の .bme をダウンロードするか、一括 ZIP を展開します。各差分を対応する楽曲フォルダに入れて再スキャンしてください。"],["03　難易度表を導入","下の URL をプレイヤーの難易度表設定に追加し、更新してください。表の難易度は V4.2 EASY の推定値を四捨五入したもので、譜面ファイルのレベルとは異なる場合があります。"]]
  },
  en: {
    help:"Guide", sub:"7K BMS difficulty table", unit:"charts", bundle:"Download all", copyTable:"Copy table URL", list:"Charts",
    level:"Level", name:"Song / Chart", type:"Patterns", notes:"Notes", density:"Density", download:"Get chart", original:"Original song page", more:"Chart details", minutes:"Length",
    empty:"No charts match", reset:"Clear filters", search:"Search songs, charts, artists", all:"All patterns", date:"Updated", close:"Close", copied:"Table URL copied", hash:"MD5 copied",
    note:"Select a song for its original package link and stats. Downloads include charts only. The original song assets are required.", error:"Copy the link below manually", sort:"Sort",
    guide:[["01　Get the song","Open a row to find the original song page. Skip this if you already have its BMS package."],["02　Install the chart","Download a .bme file or extract the full ZIP. Place each chart in the matching song folder beside the original chart and audio, then rescan."],["03　Import the table","Add the URL below to your client’s difficulty table settings and refresh. Levels round the V4.2 EASY estimate to the nearest integer and may differ from the original file’s level."]]
  }
};
const $ = id => document.getElementById(id);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const art = {
  "RomanDenno_BitRunner-.bme":[0,"#77cdff"],
  "Twilight_ZureTasogare.bme":[1,"#bfa0ff"],
  "kourou_HiNoAya.bme":[2,"#ff918d"],
  "RomanDenno_BitRunner.bme":[3,"#baf569"]
};
let lang = "zh-CN";
try { lang = localStorage.getItem("aibms.locale") || (/^ja/i.test(navigator.language)?"ja":"zh-CN"); } catch {}
if (!Object.hasOwn(strings,lang)) lang = "zh-CN";
let t, key = "level", direction = 1, timer;
const opened = new Set();
const patterns = [...new Set(table.charts.flatMap(c=>c.patterns))].sort();
const maximum = Math.max(...table.charts.map(c=>Math.max(...c.histogram)*44/c.duration));
const normalized = str => str.normalize("NFKC").toLowerCase().trim();
const pad = v=>String(v).padStart(2,"0");
const asTime = s=>Math.floor(s/60)+":"+pad(s%60);
const displayName = c=>table.symbol+c.level+" "+c.title;

function makeRow(c) {
  const [index,color] = art[c.file] || [0,"#c1fa56"];
  const open = opened.has(c.md5);
  const label = esc(displayName(c));
  const bars = c.histogram.map(n=>'<i style="height:'+Math.max(4,Math.round(100*n*44/c.duration/maximum))+'%"></i>').join("");
  const detail = [["EASY",c.easy],["HARD",c.hard],["BPM",c.bpm],[t.notes,c.notes],["SCR",c.scratch],[t.minutes,asTime(c.duration)],["RANK",c.rank],["TOTAL",c.total]];
  return `<article class="row ${open?"open":""}" data-id="${c.md5}" style="--accent:${color}">
    <div class="entry grid">
      <div class="lv"><b>${table.symbol}</b>${c.level}</div>
      <button class="song" aria-label="${t.more} · ${label}" aria-expanded="${open}" aria-controls="info-${c.md5}">
        <span class="cover" style="background-image:url(covers.svg);background-size:400% 100%;background-position:${index*100/3}% center" aria-hidden="true"></span>
        <span class="song-text"><span class="song-name" lang="ja">${esc(c.song)} <span class="diff">[${esc(c.diff)}]</span></span>
        <span class="artist">${esc(c.artist)}<span class="mobile-meta"> · ${c.bpm} BPM · ${c.notes}</span></span></span>
      </button>
      <div class="tags">${c.patterns.map(a=>"<span>"+esc(a)+"</span>").join("")}</div>
      <span class="num">${c.bpm}</span><span class="num">${c.notes.toLocaleString("en-US")}</span>
      <div class="bars" role="img" aria-label="${t.density} · ${asTime(c.duration)}" title="${asTime(c.duration)}">${bars}</div>
      <div class="grab">
        <a class="get" href="downloads/${c.file}" download="${c.file}" aria-label="${t.download} ${label}" title="${c.file}">${icon("down")}<span>${t.download}</span></a>
        <button class="toggle" aria-label="${t.more} · ${label}" aria-expanded="${open}" aria-controls="info-${c.md5}">${icon("chevron")}</button>
      </div>
    </div>
    <div class="details" id="info-${c.md5}" ${open?"":"hidden"}>
      <div class="stats">${detail.map(([k,v])=>"<span><small>"+k+"</small>"+v+"</span>").join("")}</div>
      <div class="detail-links"><a target="_blank" rel="noopener noreferrer" href="${esc(c.url)}">${t.original} ${icon("external")}</a>
      <button class="hash" title="MD5">MD5 · <span>${c.md5}</span> ${icon("copy")}</button></div>
    </div>
  </article>`;
}
function render() {
  const term = normalized($("query").value), filter = $("patterns").value;
  $("filterText").textContent = filter || t.all;
  const rows = table.charts.filter(c=>normalized([c.title,c.song,c.diff,c.artist,c.charter,c.file,c.md5,table.symbol+c.level,...c.patterns].join(" ")).includes(term) && (!filter || c.patterns.includes(filter)));
  rows.sort((a,b)=>direction*(key==="song"?a.title.localeCompare(b.title,"ja"):Number(a[key])-Number(b[key])));
  $("count").textContent = rows.length;
  $("empty").hidden = rows.length!==0;
  $("rows").innerHTML = rows.map(makeRow).join("");
  for(const button of document.querySelectorAll("[data-sort]")){
    const active = key===button.dataset.sort;
    button.classList.toggle("active",active);
    button.setAttribute("aria-label",t.sort+" · "+button.textContent.trim()+(active?(direction===1?" ↑":" ↓"):""));
    button.querySelector("svg")?.remove();
    if(active)button.insertAdjacentHTML("beforeend",'<svg viewBox="0 0 20 20" style="transform:rotate('+(direction===1?0:180)+'deg)"><path d="M10 17V3m-5 5 5-5 5 5"/></svg>');
  }
}
function translate() {
  t = strings[lang];
  document.documentElement.lang=lang;
  $("langs").value=lang;
  $("language").textContent=$("langs").selectedOptions[0].textContent;
  for(const item of document.querySelectorAll("[data-i]"))item.textContent=t[item.dataset.i];
  $("subtitle").innerHTML=esc(t.sub)+'<span class="band"> · '+esc(table.symbol+table.charts[0].level+"–"+table.symbol+table.charts.at(-1).level)+'</span>';
  $("note").textContent=t.note;
  $("date").textContent=t.date+"  "+table.updated.replaceAll("-",".");
  $("query").placeholder=t.search;
  $("query").setAttribute("aria-label",t.search);
  $("patterns").setAttribute("aria-label",t.type);
  $("copyAgain").setAttribute("aria-label",t.copyTable);
  $("closeInfo").setAttribute("aria-label",t.close);
  const old=$("patterns").value;
  $("patterns").replaceChildren(new Option(t.all,""),...patterns.map(s=>new Option(s,s)));
  $("patterns").value=old;
  $("steps").innerHTML=t.guide.map(([heading,p])=>"<h3>"+esc(heading)+"</h3><p>"+esc(p)+"</p>").join("");
  render();
}
function notify(message) {
  clearTimeout(timer);
  const toast=$("toast");
  ($("info").open?$("info"):document.body).append(toast);
  toast.textContent=message;
  timer=setTimeout(()=>toast.textContent="",2300);
}
async function copy(value, message, hashText) {
  try{
    await navigator.clipboard.writeText(value);
    notify(message);
  }catch{
    if(hashText){
      const selection=window.getSelection();
      selection.selectAllChildren(hashText);
      notify({en:"Copy the selected MD5 manually",ja:"選択した MD5 をコピーしてください","zh-CN":"请手动复制选中的 MD5"}[lang]);
      return;
    }
    if(!$("info").open)$("info").showModal();
    $("address").select();
    notify(t.error);
  }
}
$("address").value=table.origin;
$("copyTable").onclick=()=>copy(table.origin,t.copied);
$("copyAgain").onclick=$("copyTable").onclick;
$("instructions").onclick=()=>{ $("address").value=table.origin; $("info").showModal(); };
$("closeInfo").onclick=()=>$("info").close();
$("info").addEventListener("click",e=>{if(e.target===$("info")){
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
}});
$("rows").onclick=e=>{
  const row=e.target.closest(".row");
  if(!row||e.target.closest("a"))return;
  const id=row.dataset.id;
  if(e.target.closest(".hash")){copy(id,t.hash,row.querySelector(".hash span"));return;}
  if(!e.target.closest(".entry"))return;
  const open=row.classList.toggle("open");
  if(open)opened.add(id);else opened.delete(id);
  row.querySelector(".details").hidden=!open;
  row.querySelectorAll("[aria-expanded]").forEach(button=>button.setAttribute("aria-expanded",String(open)));
};
$("query").oninput=render;
$("patterns").onchange=render;
$("reset").onclick=()=>{$("patterns").value="";$("query").value="";render();$("query").focus();};
$("langs").onchange=()=>{lang=$("langs").value;try{localStorage.setItem("aibms.locale",lang);}catch{} translate();};
for(const b of document.querySelectorAll("[data-sort]"))b.onclick=()=>{
  direction=key===b.dataset.sort?-direction:1;
  key=b.dataset.sort;
  render();
};
translate();
