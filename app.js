"use strict";

const table = window.TABLE;
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const normalized = str => str.normalize("NFKC").toLowerCase().trim();
const credits = chart => [chart.artist, chart.subartist].filter(Boolean).join(" / ");
const levels = [...new Set(table.charts.map(c => c.level))];
let key = "level", direction = 1, selected = "", timer;

function makeRow(c) {
  const label = esc(table.symbol + c.level + " " + c.title);
  return `<tbody class="row">
    <tr class="entry">
      <td class="lv">${esc(table.symbol+c.level)}</td>
      <th scope="row" class="track">
        <span lang="ja" class="song-text">${esc(c.song)} <span>[${esc(c.diff)}]</span></span>
      </th>
      <td class="credits">${esc(credits(c))}</td>
      <td class="bpm">${esc(c.bpmRange || c.bpm)}</td>
      <td class="notes" data-label="Notes">${c.notes.toLocaleString("en-US")}</td>
      <td class="scr" data-label="SCR">${c.scratch}</td>
      <td class="val" data-label="TOTAL">${c.total}</td>
      <td class="grab">
        <a class="original" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" aria-label="Song · ${esc(c.song)}">Song ↗</a>
        <a class="get" href="${esc(c.link)}" download="${esc(c.file)}" aria-label="Chart · ${label}" title="${esc(c.file)}">Chart ↓</a>
      </td>
    </tr>
  </tbody>`;
}

function render() {
  const term = normalized($("query").value);
  const rows = table.charts.filter(c => (!selected || c.level === selected) &&
    normalized([c.title,credits(c),c.genre,c.file,c.md5,table.symbol+c.level].join(" ")).includes(term));
  const compare = (a,b) => {
    if (key === "artist") return credits(a).localeCompare(credits(b),"ja");
    if (key === "song") return a.song.localeCompare(b.song,"ja");
    return Number(a[key])-Number(b[key]);
  };
  rows.sort((a,b) => direction * compare(a,b));
  $("count").textContent = rows.length+" / "+table.charts.length+" charts";
  $("empty").hidden = rows.length !== 0;
  for (const group of Array.from($("rows").tBodies)) group.remove();
  $("rows").insertAdjacentHTML("beforeend",rows.map(makeRow).join(""));
  for (const button of document.querySelectorAll("[data-sort]")) {
    button.parentElement.setAttribute("aria-sort",key!==button.dataset.sort ? "none" : direction===1 ? "ascending" : "descending");
  }
  for (const button of $("levels").children) button.setAttribute("aria-pressed",String(selected===button.dataset.level));
}

function notify(message) {
  clearTimeout(timer);
  const toast=$("toast");
  ($("info").open?$("info"):document.body).append(toast);
  toast.textContent=message;
  timer=setTimeout(()=>toast.textContent="",2300);
}
async function copy(value, message) {
  try{
    await navigator.clipboard.writeText(value);
    notify(message);
  }catch{
    if(!$("info").open)$("info").showModal();
    $("address").select();
    notify("Copy the selected URL manually");
  }
}
$("address").value=table.origin;
$("copyTable").onclick=()=>copy(table.origin,"Table URL copied");
$("copyAgain").onclick=$("copyTable").onclick;
$("instructions").onclick=()=>{ $("address").value=table.origin; $("info").showModal(); };
$("closeInfo").onclick=()=>$("info").close();
$("info").addEventListener("click",e=>{if(e.target===$("info")){
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
}});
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
for(const b of document.querySelectorAll("[data-sort]"))b.onclick=()=>{
  direction=key===b.dataset.sort?-direction:1;
  key=b.dataset.sort;
  render();
};
$("date").textContent = "Updated " + table.updated;
$("levels").innerHTML = ["", ...levels].map(n =>
  `<button data-level="${n}">${n ? esc(table.symbol + n) : "All levels"}</button>`
).join("");
render();
