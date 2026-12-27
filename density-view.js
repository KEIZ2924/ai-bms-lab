"use strict";

// Everything needed by a preview is bundled with the site. No chart or song download is required.
window.densityView = (() => {
  const {colors, charts} = window.CHART_DENSITY || {colors:{},charts:{}};
  const observers = new Map();
  const second = 1_000_000;
  const clock = t => [Math.floor(t/60), Math.floor(t%60)].map(n=>String(n).padStart(2,"0")).join(":");
  const total = bin => bin[0] + bin[1];

  function node(tag, className, text) {
    const e = document.createElement(tag);
    e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function svgItem(parent, name, attributes, text) {
    const item = document.createElementNS("http://www.w3.org/2000/svg",name);
    for (const [key,value] of Object.entries(attributes)) item.setAttribute(key,value);
    if (text !== undefined) item.textContent = text;
    parent.append(item);
    return item;
  }

  // Keep both parts of the same busiest second when several seconds share one column.
  function columns(bins, width) {
    const count = Math.min(bins.length, Math.max(1,Math.floor(width/2)));
    const boundary = n => Math.floor(n*bins.length/count);
    return Array.from({length:count}, (_,i) => {
      const start = boundary(i), end = boundary(i+1);
      let at = start;
      for (let j=start+1; j<end; j++) {
        if (total(bins[j])>total(bins[at])) at=j;
      }
      return {start,end,at};
    });
  }

  function draw(cell, key) {
    const {duration,bins,sections,bursts,speeds,focus} = charts[key];
    const seconds = duration/second;
    const peak = Math.max(...bins.map(total));
    const title = cell.closest("tbody").querySelector(".song-text").textContent;
    const plot = node("div","density-plot");
    const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
    const partAt = t => Math.max(0, sections.findLastIndex(row=>row[0]<=t*second));
    const minimum = Math.min(seconds,Math.max(3,seconds*.04));
    let left = focus/second, right = seconds;
    let cursor = (left+right)/2;
    const nearest = sections.map(s=>s[0]/second).filter(t=>t>=left && t<right);
    if (nearest.length) cursor = nearest.reduce((v,t)=>Math.abs(t-cursor)<Math.abs(v-cursor)?t:v);
    let index = Math.floor(cursor), drag = null, bars = [], update = ()=>{};
    plot.tabIndex = 0;
    plot.setAttribute("role","slider");
    plot.setAttribute("aria-label",title+" · Density by second");
    plot.setAttribute("aria-valuemin",0);
    plot.setAttribute("aria-valuemax",bins.length-1);
    const svg = svgItem(plot,"svg",{"aria-hidden":"true",preserveAspectRatio:"none"});
    const marker = node("span","density-marker");
    const tip = node("div","density-tip");
    tip.setAttribute("aria-hidden","true");
    plot.append(marker,tip);
    cell.replaceChildren(plot);

    function hide() {
      tip.hidden = marker.hidden = true;
    }

    function highlight(i, visible=true, t=i) {
      index = clamp(i,0,bins.length-1);
      const [keys,scratch] = bins[index];
      const [,family,subtype] = sections[partAt(t)];
      const headline = clock(index)+" · "+(keys+scratch)+" KPS";
      const detail = keys+" keys + "+scratch+" SCR";
      plot.setAttribute("aria-valuenow",index);
      plot.setAttribute("aria-valuetext",headline+", "+detail+", "+subtype);
      if (!visible) { hide(); return; }
      const position = (index+Math.min(seconds,index+1))/2/seconds;
      marker.style.left = position*100+"%";
      const category = node("span","",subtype);
      category.style.color = colors[family];
      tip.replaceChildren(node("strong","",headline),node("span","",detail),category);
      marker.hidden = tip.hidden = false;
      const edge = plot.clientWidth - tip.offsetWidth;
      const x = plot.clientWidth * position;
      tip.style.left = clamp(x+12>edge ? x-tip.offsetWidth-10 : x+10,0,Math.max(0,edge))+"px";
    }

    function paint() {
      const width = plot.clientWidth, height = plot.clientHeight;
      if (!width || !height) return;
      const baseline = height-30;
      const usable = baseline-Math.max(10,Math.ceil(baseline*.09));
      const x = s => Math.round(Math.min(seconds,s)/seconds*width);
      const y = count => count ? Math.max(1,Math.round(usable*count/peak)) : 0;
      svg.setAttribute("viewBox","0 0 "+width+" "+height);
      svg.replaceChildren();
      const rect = (xx,yy,w,h,fill,cls,parent=svg) =>
        svgItem(parent,"rect",{x:xx,y:yy,width:w,height:h,fill,class:cls});
      for (let n=1; n<=4; n++) {
        const h = baseline-y(peak*n/4)-1;
        svgItem(svg,"line",{x1:0,x2:width,y1:h,y2:h,stroke:n===4?"#a3b6d455":"#a3b6d422","stroke-dasharray":"3 4"});
      }
      rect(0,baseline,width,1,"#2d3640","axis");
      bars = columns(bins,width);
      const compact = width/bars.length<3.5;
      for (const bar of bars) {
        const {start,end,at} = bar;
        const [keys,scratch] = bins[at];
        if (!keys && !scratch) continue;
        const group = svgItem(svg,"g",{class:"density-column"});
        bar.element = group;
        const xx = x(start), span = Math.max(1,x(end)-xx-(compact?0:1));
        const full = Math.max(y(keys+scratch),keys && scratch ? 2 : 1);
        const red = Math.min(y(scratch),full-(keys?1:0));
        if (scratch) rect(xx,baseline-red,span,red,"#eb4e60","scratch-bar",group);
        if (keys) {
          rect(xx,baseline-full,span,full-red,"#cccccc","key-bar",group);
          if (full-red>=2) rect(xx,baseline-full,span,1,"#f8fcff","key-cap",group);
        }
        if (compact && span>1) rect(xx,baseline-full,1,full,"#0d101444","divider",group);
      }

      // The viewer exports offsets relative to the tempo lasting the longest.
      let previous;
      const stroke = baseline>=80 ? 2 : 1;
      for (const [start,end,ink,offset] of speeds) {
        const xx=x(start/second), span=Math.max(1,x(end/second)-xx);
        const h=offset===null ? baseline-2 : Math.round((baseline-1)/2-offset*(baseline-9)/6);
        if (previous!==undefined && h!==previous)
          rect(xx,Math.min(h,previous),1,Math.abs(h-previous)+1,"#607086b4","tempo-step");
        rect(xx,h-1,span,stroke+2,"#11151bb4","tempo-edge");
        rect(xx,h,span,stroke,ink,"tempo-line");
        previous=h;
      }

      // Coalesce only the painted strip. Hover and selection keep the true section boundaries.
      for (let i=0; i<sections.length;) {
        const a=x(sections[i][0]/second),ink=colors[sections[i][1]];
        do { i++; } while (i<sections.length && colors[sections[i][1]]===ink);
        const b=x((sections[i]?.[0] ?? duration)/second);
        rect(a,baseline+3,Math.max(1,b-a-1),8,ink,"section-band");
      }
      const active = [baseline+3,baseline+10].map(h=>rect(0,h,1,1,"white","active-band"));
      for (const [a,b] of bursts) {
        rect(x(a/second),0,Math.max(3,x(b/second)-x(a/second)),3,colors.Burst,"burst-mark");
      }
      const ticks = Math.max(2,Math.floor(width/95));
      for (let i=0; i<=ticks; i++) {
        const t = seconds*i/ticks;
        svgItem(svg,"text",{x:x(t),y:height-3,"text-anchor":i===0?"start":i===ticks?"end":"middle"},clock(t));
      }
      const outline = svgItem(svg,"rect",{y:1,height:baseline,stroke:"#93f6d6","stroke-width":1.3,
        fill:"#7adac012",class:"focus-window"});
      const grips = [0,1].map(()=>[
        rect(0,baseline/2-8,5,17,"#93f6d6","window-grip"),
        rect(0,baseline/2-5,1,11,"#1b443c","grip-line")
      ]);
      update = () => {
        const l=x(left),r=x(right),part=partAt(cursor);
        outline.setAttribute("x",l);
        outline.setAttribute("width",r-l);
        for (const bar of bars) {
          if (bar.element) bar.element.classList.toggle("dimmed",bar.end<=left || bar.start>=right);
        }
        const a=x(sections[part][0]/second),b=x((sections[part+1]?.[0]??duration)/second);
        for (const edge of active) {
          edge.setAttribute("x",a);
          edge.setAttribute("width",Math.max(1,b-a-1));
        }
        for (const [side,pos] of [l,r].entries()) {
          grips[side][0].setAttribute("x",pos-2);
          grips[side][1].setAttribute("x",pos);
        }
      };
      update();
      highlight(index,false,cursor);
    }

    function timeAt(event) {
      const box=plot.getBoundingClientRect();
      return clamp((event.clientX-box.left)*seconds/box.width,0,seconds);
    }
    function edgeAt(t) {
      const margin=Math.min((right-left)/3,seconds*10/plot.getBoundingClientRect().width);
      if (Math.abs(t-left)<=margin) return "left";
      if (Math.abs(t-right)<=margin) return "right";
      return t>=left && t<=right ? "window" : "jump";
    }
    function moveTo(from, span) {
      left=clamp(from,0,seconds-span);
      right=left+span;
    }
    function point(t) {
      const bar = bars.find(v=>t<v.end) || bars.at(-1);
      if (bar) highlight(bar.at,true,t);
    }
    plot.onpointerdown = event => {
      if (event.button!==0 || !event.isPrimary) return;
      const t=timeAt(event);
      const mode=edgeAt(t);
      if (mode==="jump") moveTo(t-(right-left)/2,right-left);
      drag={mode,start:t,left,right,id:event.pointerId};
      plot.setPointerCapture(event.pointerId);
      cursor=clamp(t,left,right);
      update();
      point(t);
    };
    plot.onpointermove = event => {
      const t=timeAt(event);
      if (!drag) {
        const mode=edgeAt(t);
        plot.style.cursor=mode==="window"?"grab":mode==="jump"?"crosshair":"ew-resize";
        point(t);
        return;
      }
      if (drag.id!==event.pointerId) return;
      const delta=t-drag.start;
      if (drag.mode==="left") left=clamp(drag.left+delta,0,right-minimum);
      else if (drag.mode==="right") right=clamp(drag.right+delta,left+minimum,seconds);
      else moveTo(drag.left+delta,drag.right-drag.left);
      cursor=clamp(t,left,right);
      update();
      hide();
    };
    plot.onpointerup = event => {
      if (drag?.id!==event.pointerId) return;
      const t=timeAt(event);
      const tap=Math.abs(t-drag.start)<seconds*4/plot.getBoundingClientRect().width;
      drag=null;
      if (tap) point(t);
      if (plot.hasPointerCapture(event.pointerId)) plot.releasePointerCapture(event.pointerId);
    };
    plot.onpointerleave = event => { if (!drag && event.pointerType!=="touch") hide(); };
    plot.onpointercancel = plot.onblur = () => {drag=null; hide();};
    plot.onfocus = () => highlight(index,true,cursor);
    plot.onkeydown = event => {
      const jump = {ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,
                    PageUp:index+10,PageDown:index-10,Home:0,End:bins.length-1}[event.key];
      if (event.key==="Escape") { hide(); return; }
      if (jump===undefined) return;
      event.preventDefault();
      cursor=clamp(jump,0,bins.length-1);
      if (cursor<left || cursor>=right) moveTo(cursor-(right-left)/2,right-left);
      update();
      highlight(cursor);
    };
    hide();
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(plot);
    observers.set(cell,observer);
  }

  function remove(cell) {
    observers.get(cell)?.disconnect();
    observers.delete(cell);
    cell.replaceChildren();
  }

  function clear() {
    for (const watcher of observers.values()) watcher.disconnect();
    observers.clear();
  }
  return {draw,remove,clear,has:key=>Object.hasOwn(charts,key)};
})();
