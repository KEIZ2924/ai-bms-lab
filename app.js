"use strict";

const table = window.TABLE;
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const normalized = str => str.normalize("NFKC").toLowerCase().trim();
const credits = chart => [chart.artist, chart.subartist].filter(Boolean).join(" / ");
const levels = [...new Set(table.charts.map(c => c.level))];
let key = "level", direction = 1, selected = "", timer;

const expanded = new Set();
const icons = {
  density: '<path d="M3 17v-5M7.5 17V7M12 17V3M16.5 17V9M21 17v-7" stroke-width="2.5"/>',
  external: '<path d="M14 3h7v7M21 3 11 13M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';

function makeRow(c) {
  const inGenre = c.title === c.song;
  const marker = inGenre ? "-" + c.diff + "-" : c.title.slice(c.song.length + 1);
  const label = esc(table.symbol + c.level + " " + c.title + (inGenre ? " " + marker : ""));
  const download = esc(c.download || c.file);
  const action = c.download ? "Download chart and extra audio" : "Download chart";
  const suffix = ' <span class="variant">' + esc(marker) + '</span>';
  const title = '<span lang="ja" class="song-text">' + esc(c.song) + (inGenre ? "" : suffix) + '</span>';
  const genre = inGenre ? esc(c.genre.slice(0, -marker.length - 1)) + suffix : esc(c.genre);
  const toggle = window.densityView?.has(c.md5) ?
    `<button class="density-toggle" type="button" data-chart="${c.md5}" aria-label="Density · ${label}" aria-controls="density-${c.md5}" aria-expanded="false">
       ${icon("density")}${title}
     </button>` : title;
  return `<tbody class="row">
    <tr class="entry">
      <td class="lv">${esc(table.symbol+c.level)}</td>
      <th scope="row" class="track">${toggle}</th>
      <td lang="ja" class="credits">${esc(credits(c))}</td>
      <td lang="ja" class="genre-name">${genre}</td>
      <td class="chart-date"><time datetime="${esc(c.updated)}">${esc(c.updated)}</time></td>
      <td class="grab">
        <div class="file-actions">
          <a class="original" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open song page · ${esc(c.song)}" title="Open song page">${icon("external")}Song</a>
          <a class="get" href="${esc(c.link)}" download="${download}" aria-label="${action} · ${label}" title="${download}">${icon("download")}${c.download ? "ZIP" : "Chart"}</a>
        </div>
      </td>
    </tr>
    <tr id="density-${c.md5}" class="density-row" hidden>
      <td colspan="6"></td>
    </tr>
  </tbody>`;
}

function showDensity(button, open) {
  const key = button.dataset.chart;
  const row = $(button.getAttribute("aria-controls"));
  row.hidden = !open;
  button.setAttribute("aria-expanded",String(open));
  if (open) {
    expanded.add(key);
    window.densityView.draw(row.cells[0],key);
  } else {
    expanded.delete(key);
    window.densityView.remove(row.cells[0]);
  }
}

$("rows").addEventListener("click",event=>{
  const button=event.target.closest(".density-toggle");
  if (button) showDensity(button,!expanded.has(button.dataset.chart));
});

function render() {
  const term = normalized($("query").value);
  const rows = table.charts.filter(c => (!selected || c.level === selected) &&
    normalized([c.title,credits(c),c.genre,c.updated,c.file,c.md5,table.symbol+c.level].join(" ")).includes(term));
  const compare = (a,b) => {
    if (key === "artist") return credits(a).localeCompare(credits(b),"ja");
    if (key === "genre") return a.genre.localeCompare(b.genre,"ja");
    if (key === "song") return a.song.localeCompare(b.song,"ja");
    if (key === "updated") return a.updated.localeCompare(b.updated);
    return Number(a[key])-Number(b[key]);
  };
  rows.sort((a,b) => direction * compare(a,b));
  $("count").textContent = rows.length+" / "+table.charts.length+" charts";
  $("empty").hidden = rows.length !== 0;
  window.densityView?.clear();
  for (const group of Array.from($("rows").tBodies)) group.remove();
  $("rows").insertAdjacentHTML("beforeend",rows.map(makeRow).join(""));
  for (const button of $("rows").querySelectorAll(".density-toggle")) {
    if (expanded.has(button.dataset.chart)) showDensity(button,true);
  }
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
  expanded.clear();
  selected="";
  key="level";
  direction=1;
  $("query").value="";
  render();
  $("query").focus();
};
for(const b of document.querySelectorAll("[data-sort]"))b.onclick=()=>{
  direction = key === b.dataset.sort ? -direction : (b.dataset.sort === "updated" ? -1 : 1);
  key=b.dataset.sort;
  render();
};
$("date").textContent = "Table updated " + table.updated;
$("levels").innerHTML = ["", ...levels].map(n =>
  `<button data-level="${n}">${n ? esc(table.symbol + n) : "All levels"}</button>`
).join("");
render();
