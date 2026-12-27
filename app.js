"use strict";

const table = window.TABLE;
const strings = {
  "zh-CN": {
    sub:"BMS 差分难易度表 · 仅提供谱面，需另备原曲包。", help:"使用指南", copyTable:"复制难易度表链接", bundle:"打包下载", copy:"复制",
    level:"等级", name:"曲目 / 差分", artist:"曲师", notes:"物量", scratch:"皿", download:"下载", original:"原曲", chart:"差分", more:"谱面详情",
    empty:"没有符合条件的差分", reset:"重置", search:"曲名、差分、曲师或 MD5", all:"全部等级", unit:"张差分", date:"更新", close:"关闭",
    copied:"难易度表链接已复制", hash:"MD5 已复制", manual:"请手动复制选中的 MD5", error:"请手动复制选中的链接",
    note:"点击曲名查看谱面信息和 MD5。",
    guide:[
      ["准备原曲","点击「原曲」进入作品页。已有对应原曲包的玩家可以跳过这一步。"],
      ["安装差分","点击「差分」下载单张 .bme，或解压合集 ZIP。把每张差分放进对应的原曲文件夹，再重新扫描曲库。"],
      ["导入难易度表","把下方地址添加到客户端的难易度表设置中并刷新。Λ 是本表等级，谱面文件中的 #PLAYLEVEL 另行保留。"]
    ]
  },
  ja: {
    sub:"BMS 差分難易度表 · 配布は譜面のみです。楽曲本体は別途ご用意ください。", help:"使い方", copyTable:"難易度表 URL をコピー", bundle:"一括", copy:"コピー",
    level:"難度", name:"曲名 / 差分", artist:"アーティスト", notes:"ノーツ", scratch:"皿", download:"ダウンロード", original:"本体", chart:"差分", more:"譜面情報",
    empty:"該当する譜面がありません", reset:"リセット", search:"曲名、差分名、アーティスト、MD5", all:"全難度", unit:"譜面", date:"更新", close:"閉じる",
    copied:"難易度表 URL をコピーしました", hash:"MD5 をコピーしました", manual:"選択した MD5 をコピーしてください", error:"選択した URL をコピーしてください",
    note:"曲名を押すと譜面情報と MD5 が表示されます。",
    guide:[
      ["楽曲本体を用意","「本体」から作品ページを開きます。すでに楽曲本体がある場合は次へ進んでください。"],
      ["差分を追加","「差分」から .bme をダウンロードするか、一括 ZIP を展開します。各譜面を対応する楽曲フォルダに入れて、再スキャンしてください。"],
      ["難易度表を導入","下の URL をプレイヤーの難易度表設定に追加して更新してください。Λ はこの表の難易度です。譜面の #PLAYLEVEL はそのままです。"]
    ]
  },
  en: {
    sub:"BMS difficulty table · Charts only. The original song packages are required.", help:"Guide", copyTable:"Copy table URL", bundle:"Download all", copy:"Copy",
    level:"Level", name:"Song / Chart", artist:"Artist", notes:"Notes", scratch:"SCR", download:"Download", original:"Song", chart:"Chart", more:"Chart details",
    empty:"No matching charts", reset:"Reset", search:"Title, chart, artist or MD5", all:"All levels", unit:"charts", date:"Updated", close:"Close",
    copied:"Table URL copied", hash:"MD5 copied", manual:"Copy the selected MD5 manually", error:"Copy the selected URL manually",
    note:"Select a title for chart details and MD5.",
    guide:[
      ["Get the song","Open the Song link for the original release. Skip this step if you already have the matching BMS package."],
      ["Install the chart","Select Chart to download one .bme, or extract the ZIP. Place each chart in the matching song folder and rescan your library."],
      ["Import the table","Add the URL below to the difficulty table settings in your BMS player and refresh. Λ is the table level. The chart keeps its own #PLAYLEVEL."]
    ]
  }
};
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const normalized = str => str.normalize("NFKC").toLowerCase().trim();
const opened = new Set();
const levels = [...new Set(table.charts.map(c => c.level))];
let lang = "zh-CN";
try { lang = localStorage.getItem("aibms.locale") || (/^ja/i.test(navigator.language)?"ja":"zh-CN"); } catch {}
if (!Object.hasOwn(strings,lang)) lang = "zh-CN";
let t, key = "level", direction = 1, selected = "", timer;

function makeRow(c) {
  const open = opened.has(c.md5);
  const label = esc(table.symbol + c.level + " " + c.title);
  return `<tbody class="row ${open?"open":""}" data-id="${c.md5}">
    <tr class="entry">
      <td class="lv">${esc(table.symbol+c.level)}</td>
      <th scope="row" class="track">
        <button class="song" aria-label="${t.more} · ${label}" aria-expanded="${open}" aria-controls="info-${c.md5}">
          <span class="toggle" aria-hidden="true"></span>
          <span lang="ja" class="song-text">${esc(c.song)} <span>[${esc(c.diff)}]</span></span>
        </button>
      </th>
      <td class="artist">${esc(c.artist)}</td>
      <td class="bpm">${c.bpm}</td>
      <td class="notes" data-label="${t.notes}">${c.notes.toLocaleString("en-US")}</td>
      <td class="scr" data-label="${t.scratch}">${c.scratch}</td>
      <td class="val">${c.total}</td>
      <td class="grab">
        <a class="original" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" aria-label="${t.original} · ${esc(c.song)}">${t.original} ↗</a>
        <a class="get" href="${esc(c.link)}" download="${esc(c.file)}" aria-label="${t.chart} · ${label}" title="${esc(c.file)}">${t.chart} ↓</a>
      </td>
    </tr>
    <tr class="details" id="info-${c.md5}" ${open?"":"hidden"}>
      <td colspan="8">
        <div class="stats">
          <span>${esc(c.genre)}</span><span>${esc(c.charter)}</span>
          <span>RANK <b>${c.rank}</b></span><span>PLAYLEVEL <b>${esc(c.playlevel)}</b></span>
          <span>DIFFICULTY <b>${esc(c.difficulty)}</b></span><span class="compact-total">TOTAL <b>${c.total}</b></span>
          <span>${esc(c.file)}</span>
          <button class="hash" title="${t.copy} MD5">MD5 <span>${c.md5}</span></button>
        </div>
      </td>
    </tr>
  </tbody>`;
}

function render() {
  const term = normalized($("query").value);
  const rows = table.charts.filter(c => (!selected || c.level === selected) &&
    normalized([c.title,c.artist,c.charter,c.genre,c.file,c.md5,table.symbol+c.level].join(" ")).includes(term));
  rows.sort((a,b) => direction * (key==="song"||key==="artist" ? a[key].localeCompare(b[key],"ja") : Number(a[key])-Number(b[key])));
  $("count").textContent = rows.length+" / "+table.charts.length+" "+t.unit;
  $("empty").hidden = rows.length !== 0;
  for (const group of Array.from($("rows").tBodies)) group.remove();
  $("rows").insertAdjacentHTML("beforeend",rows.map(makeRow).join(""));
  for (const button of document.querySelectorAll("[data-sort]")) {
    button.parentElement.setAttribute("aria-sort",key!==button.dataset.sort ? "none" : direction===1 ? "ascending" : "descending");
  }
  for (const button of $("levels").children) button.setAttribute("aria-pressed",String(selected===button.dataset.level));
}

function translate() {
  t = strings[lang];
  document.documentElement.lang=lang;
  $("langs").value=lang;
  for(const item of document.querySelectorAll("[data-i]")) item.textContent=t[item.dataset.i];
  $("date").textContent=t.date+" "+table.updated;
  $("query").placeholder=t.search;
  $("query").setAttribute("aria-label",t.search);
  $("levels").setAttribute("aria-label",t.level);
  $("levels").innerHTML=["",...levels].map(n=>`<button data-level="${n}">${n?esc(table.symbol+n):t.all}</button>`).join("");
  $("copyAgain").setAttribute("aria-label",t.copyTable);
  $("closeInfo").setAttribute("aria-label",t.close);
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
      notify(t.manual);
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
$("levels").onclick=e=>{
  const button=e.target.closest("button[data-level]");
  if(!button)return;
  selected=button.dataset.level;
  render();
};
$("reset").onclick=()=>{
  selected="";
  key="level";
  direction=1;
  $("query").value="";
  render();
  $("query").focus();
};
$("langs").onchange=()=>{lang=$("langs").value;try{localStorage.setItem("aibms.locale",lang);}catch{} translate();};
for(const b of document.querySelectorAll("[data-sort]"))b.onclick=()=>{
  direction=key===b.dataset.sort?-direction:1;
  key=b.dataset.sort;
  render();
};
translate();
