(() => {
  "use strict";

  const clock = SailingTimeline.clock;
  const profiles = {
    selachor: { glyph: 4, page: "selachor-(cn)" },
    ashvane: { glyph: 1, page: "ashvane-(ng)" },
    "the-gutter": { glyph: 7, page: "the-gutter-(ne)" },
    leviathan: { glyph: 6, page: "leviathan-(lg)" },
    tidehaven: { glyph: 5, page: "tidehaven-(nn)" },
    mistwhale: { glyph: 2, page: "mistwhale-(ln)" },
    cravix: { glyph: 3, page: "cravex-(le)" },
    aetheron: { glyph: 0, page: "aetheron-(cg)" }
  };
  const byId = id => document.getElementById(id);
  const { width, height, edges, ships } = window.ROYAL_ROUTES;
  const sea = byId("sea");
  const world = byId("world");
  const ink = byId("mapInk");
  const portals = MapPortals;
  const params=new URLSearchParams(location.search);
  let minZoom=1;
  const card = byId("details");
  const compactScreen = matchMedia("(max-width:640px) and (orientation:portrait)");
  const header = document.querySelector("header");
  const footer = document.querySelector("footer");
  const roster=byId("roster");
  const zoomTools=document.querySelector(".zoom");
  const mapOverlays = [header,footer,byId("markers"),card,roster,byId("seaNote"),byId("credit"),byId("skyClip"),ink];
  let overlayFade=0;
  const svg = (type, attrs) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = t => t*t*(3-2*t);
  const mod = (value, divisor) => (value % divisor + divisor) % divisor;
  const view = { zoom: minZoom, autoZoom: true, x: 0, y: 0, scale: 1, scaleY: 1, left: 0, top: 0 };
  let selected = null;
  let pinned = false;
  let focusMove = null;
  let focusFrame;
  let portalTransition=null;
  let zoomMotion=null, zoomFrame;
  let portalReturn=null,portalAim=null;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let hoverPoint = null;
  let elapsed = 0;
  let upper=0, lower=0;

  // All laps reference this one set of measured, directed SVG paths.
  for (const d of Object.values(edges)) {
    const path = svg("path", {d});
    byId("paths").append(path);
    const length = path.getTotalLength();
    const arrows = Math.round(length / 155);
    for (let i=0; i<arrows; i++) {
      const distance = length * (i + .5) / arrows;
      const p = path.getPointAtLength(distance);
      const q = path.getPointAtLength(distance+1);
      const angle = Math.atan2(q.y-p.y, q.x-p.x) * 180 / Math.PI;
      byId("paths").append(svg("path", {
        class:"direction", d:"M -5 -3.4 L 5 0 L -5 3.4 L -3 0 Z",
        transform: "translate("+p.x+" "+p.y+") rotate("+angle+")"
      }));
    }
  }
  Voyages.prepare(window.ROYAL_ROUTES);
  for (const ship of ships) Object.assign(ship, profiles[ship.id]);
  const environment=SeaConditions.create(clock,window.PACIFIC,window.CYCLONES);
  const simulation=Voyages.fleet(ships,environment);
  // The chart, bookmarks and event finder share one voyage history. Only
  // the drawing code reads the visibility switches below.
  const voyage=Object.freeze({weather:true,fish:true});
  const frameAt=days=>simulation.at(days,voyage);
  const showWeather=byId("showWeather"), showFish=byId("showFish");
  const percentage=n=>n===0 ? "0%" : Math.max(1,Math.round(n*100))+"%";
  const sourceDate=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  const dateLabel=iso=>sourceDate.format(new Date(iso));
  const layers=SeaView.create({environment,clock,svg,dateLabel,select:selectField,preview,view});
  function selectField(id) {
    const close=layers.active===id;
    dismiss();
    closeRoster();
    if (!close) {
      layers.choose(id);
      layers.draw(elapsed);
      if(layers.tracking && portals.active)transitionFocus();
    }
  }
  byId("closeNote").onclick=dismiss;
  function updateLayers() {
    byId("credit").hidden=byId("weatherInfo").hidden=!showWeather.checked;
    byId("fishInfo").hidden=!showFish.checked;
    const wasTracking=layers.tracking;
    layers.draw(elapsed);
    if(wasTracking && !layers.tracking)transitionFocus();
    if (ships[0].pos) placeMarkers();
  }
  for (const input of [showWeather,showFish]) input.onchange=updateLayers;
  byId("eventType").onchange=()=>{ byId("eventStatus").textContent=""; };

  function styleShip(element, ship) {
    const column = ship.glyph % 4;
    const row = Math.floor(ship.glyph / 4);
    const tint = {cravix:"#acb6c1",tidehaven:"#8aabff",aetheron:"#ca8eeb"}[ship.id] || ship.color;
    element.style.setProperty("--glyph", column*100/3+"% "+row*100+"%");
    element.style.setProperty("--route", ship.color);
    element.style.setProperty("--tint", tint);
  }
  const wikiBase="../../";
  function shipPage(ship) {
    return new URL(wikiBase+"factions/"+ship.page+".html",location.href).href;
  }
  // A marker remains a normal link for mouse and keyboard users. Touch
  // reveals its name before navigating, and a drag or pinch never opens it.
  let landmarkPress=null;
  const landmarkInfo=document.createElement("a");
  landmarkInfo.id="landmarkInfo";
  landmarkInfo.className="tools";
  landmarkInfo.target="_blank";
  landmarkInfo.rel="noopener";
  landmarkInfo.hidden=true;
  sea.append(landmarkInfo);
  function hideLandmark() {
    landmarkInfo.hidden=true;
    landmarkInfo.removeAttribute("href");
  }
  for (const link of document.querySelectorAll("a.landmark")) {
    link.href=wikiBase+"geography/"+link.getAttribute("href").split("/").pop();
    link.setAttribute("aria-label",link.textContent.trim()+" · Open wiki page in a new tab");
    link.addEventListener("click",event=>{
      if (event.detail===0) return;
      const press=landmarkPress;
      landmarkPress=null;
      if (press?.moved) { event.preventDefault(); return; }
      if (press?.touch && landmarkInfo.href!==link.href) {
        event.preventDefault();
        landmarkInfo.replaceChildren(link.firstElementChild.cloneNode(true));
        landmarkInfo.href=link.href;
        landmarkInfo.hidden=false;
      }
    });
  }
  for(const place of portals.places) {
    place.button.onclick=event=>{
      const moved=landmarkPress?.moved;
      landmarkPress=null;
      if(event.detail && moved)return;
      flyPortal(place,true,event.detail===0);
    };
    // Both Glasswater entrances share a single wiki link.
    const wiki=place.bar.querySelector("a");
    if(wiki.hasAttribute("href"))continue;
    wiki.href=wikiBase+"geography/"+(place.article||place.slug)+".html";
    wiki.addEventListener("click",event=>{
      if(event.detail && landmarkPress?.moved)event.preventDefault();
      landmarkPress=null;
    });
  }
  // The ice extends across almost the entire chart. At close zoom the middle
  // of that band can be off screen, so label the stretch under the pointer.
  const ice=byId("iceGiantTeeth");
  ice.addEventListener("pointerenter",event=>{
    if (event.pointerType!=="mouse") return;
    const box=ice.getBoundingClientRect();
    const padding=ice.firstElementChild.offsetWidth/2+10;
    const x=clamp(event.clientX,padding,sea.clientWidth-padding);
    const y=clamp(event.clientY-10,upper,lower-20);
    ice.style.setProperty("--ice-x",100*(x-box.left)/box.width+"%");
    ice.style.setProperty("--ice-y",100*(y-box.top)/box.height+"%");
  });
  // Keep the name in place through its fade-out. Keyboard focus uses the
  // default chart position instead of the last point the mouse crossed.
  ice.addEventListener("focus",()=>{
    if (!ice.matches(":focus-visible")) return;
    ice.style.removeProperty("--ice-x");
    ice.style.removeProperty("--ice-y");
  });
  document.addEventListener("pointerdown",event=>{
    if (!landmarkInfo.hidden && !event.target.closest("#landmarkInfo,.landmark")) hideLandmark();
  });
  function showRoute(ship) {
    const highlight = byId("highlight");
    const active = new Set(ship.pos.lap.edges);
    const diverted = ship.pos.detour;
    const alternate = new Set(diverted?.edges);
    const skipped = new Set(diverted?.skipped);
    const all = new Set(ship.laps.flatMap(lap => lap.edges));
    // Draw the diversion last, even if it's part of the ship's other lap.
    for (const key of alternate) { all.delete(key); all.add(key); }
    highlight.replaceChildren();
    styleShip(highlight, ship);
    const dark = ["cravix","tidehaven","aetheron"].includes(ship.id);
    highlight.style.setProperty("--halo", dark ? "#fffaea" : "#0a252d");
    for (const layer of ["halo","line"]) {
      for (const key of all) {
        const classes = layer + (alternate.has(key) ? " diversion" : skipped.has(key) ?
          " skipped" : active.has(key) ? "" : " alternate");
        highlight.append(svg("path", {d:edges[key], class:classes}));
      }
    }
  }

  function updateSpeed() {
    const p=selected.pos;
    const speed=percentage(p.rate);
    byId("pace").textContent=speed;
    card.style.setProperty("--pace",speed);
    card.classList.toggle("boosted",p.rate>=1.005);

    // Each percentage applies to the speed after the preceding effects.
    const list=byId("reasons");
    let count=0;
    function modifier(label,factor) {
      if (factor===1) return;
      let row=list.children[count++];
      if (!row) {
        row=document.createElement("li");
        row.append(document.createElement("span"),document.createElement("strong"));
        list.append(row);
      }
      const amount=Math.round(Math.abs(1-factor)*100);
      const value=(factor>1 ? "+" : "−")+(amount || "<1")+"%";
      row.classList.toggle("gain",factor>1);
      if (row.firstChild.textContent!==label) row.firstChild.textContent=label;
      if (row.lastChild.textContent!==value) row.lastChild.textContent=value;
    }
    if (p.zone.kind==="Calm") modifier("Calm water",p.zone.factor);
    if (p.zone.kind==="Kelp") modifier("Drifting kelp",p.zone.factor);
    const weather=p.weather;
    if (weather?.kind==="gale") modifier(weather.factor>1 ? "Gale · Tailwind" : "Gale · Headwind",weather.factor);
    else if (weather) modifier([weather.label,weather.name].filter(Boolean).join(" "),weather.factor);
    if (p.fishing) modifier("Fishing",p.free/(weather?.factor ?? 1));
    if (p.yieldTo) modifier((p.buffered ? "Easing behind " : "Yielding to ")+p.yieldTo,p.drive/p.free);
    while (list.children.length>count) list.lastChild.remove();
  }
  function locateCard() {
    if (!selected || pinned) return;
    const {sx,sy}=selected;
    if (compactScreen.matches) {
      card.style.left=card.style.top="";
      const above=sy>(upper+lower)/2;
      card.classList.toggle("above",above);
      // Leave the emblem clickable even when a long card needs to scroll.
      const room=(above ? sy-upper : lower-sy)-28;
      card.style.maxHeight=Math.max(80,Math.floor(room))+"px";
      return;
    }
    card.style.maxHeight="";
    const w=card.offsetWidth,h=card.offsetHeight;
    if (lower-upper<360) {
      card.style.left=(sx>sea.clientWidth/2 ? 10 : sea.clientWidth-w-10)+"px";
      card.style.top=Math.max(upper,(upper+lower-h)/2)+"px";
      return;
    }
    const options = [
      [sx+44, sy-h/2], [sx-w-44, sy-h/2], [sx-w/2, sy+52], [sx-w/2, sy-h-52],
      [sx-w/2, sy+92], [sx-w/2, sy-h-92], [sx-w-44, sy-h+20], [sx+44, sy-h+20],
      [sx-100-w,sy-h/2], [sx+100,sy-h/2], [sx-w-44,sy-30], [sx+44,sy-30],
      [sx-150-w,sy-h/2], [sx+150,sy-h/2], [sx-w-145,sy-30], [sx-w-145,sy-h+5]
    ];
    const positions = options.map(([left,top]) => {
      const x = clamp(left,12,sea.clientWidth-w-12);
      const y = clamp(top,upper,Math.max(upper,lower-h));
      let cost = Math.hypot(x-left,y-top) + Math.hypot(x+w/2-sx,y+h/2-sy)*.1;
      for (const ship of ships) {
        if (ship.sx>x-30 && ship.sx<x+w+30 && ship.sy>y-42 && ship.sy<y+h+30) {
          cost += ship === selected ? 10000 : (selected.pos.yieldTo===ship.name || selected.pos.detour?.leader===ship.name) ? 2000 : 500;
        }
      }
      for (const area of [showWeather.checked && selected.pos.weather,showFish.checked && selected.pos.haul?.school]) {
        if (!area) continue;
        const point=layers.symbolPoint(area);
        const {x:wx,y:wy}=portals.project(view.left+point.x*view.scale,view.top+point.y*view.scaleY);
        if (wx>x-25 && wx<x+w+25 && wy>y-25 && wy<y+h+25) cost+=2200;
      }
      return {x,y,cost};
    });
    const best = positions.sort((a,b) => a.cost-b.cost)[0];
    card.style.left = best.x+"px";
    card.style.top = best.y+"px";
  }
  let cardMotion=null;
  function clearCard() {
    if (cardMotion) {
      cardMotion.onfinish=null;
      cardMotion.cancel();
      cardMotion=null;
    }
    card.hidden=true;
    card.inert=overlayFade>.9;
    card.classList.remove("docked","departing","above");
  }
  function dockCard(origin) {
    card.style.left=card.style.top=card.style.maxHeight="";
    card.classList.add("docked");
    if (reduceMotion.matches) return;
    const box=card.getBoundingClientRect();
    // Touch and the fleet list have no hover preview. Start beside the
    // emblem in those cases, keeping the whole panel within the chart.
    const {sx,sy}=selected;
    const x=origin?.left ?? clamp(sx-box.width/2,box.left,sea.clientWidth-box.width-box.left);
    const y=origin?.top ?? clamp(sy>sea.clientHeight/2 ? sy-box.height-36 : sy+36,
      upper,Math.max(upper,lower-box.height));
    const dx=x-box.left,dy=y-box.top;
    // One quadratic arc in screen space. Bow downward for starts near the
    // header, where an upward arc would pass through the title.
    const cx=Math.min(sea.clientWidth-box.right,dx*.5+dy*.45);
    const cy=clamp(dy*.5+(dy<90?1:-1)*Math.min(145,dx*.38),0,Math.max(0,lower-box.bottom));
    const frames=Array.from({length:25},(_,i)=>{
      const t=i/24,k=1-t;
      const px=k*k*dx+2*k*t*cx,py=k*k*dy+2*k*t*cy;
      return {transform:"translate("+px+"px,"+py+"px)",opacity:Math.min(1,(origin?.opacity ?? 0)+t*4)};
    });
    cardMotion=card.animate(frames,{duration:640,easing:"cubic-bezier(.32,.02,.19,1)"});
  }
  function fadeCard() {
    // A click during docking must fade from the current point on the arc.
    const {transform,opacity}=getComputedStyle(card);
    cardMotion?.cancel();
    card.inert=true;
    card.classList.add("departing");
    cardMotion=card.animate([
      {transform,opacity},
      {transform:"translateX(-8px) "+(transform==="none"?"":transform),opacity:0}
    ],{delay:100,duration:150,easing:"ease-in",fill:"both"});
    cardMotion.onfinish=clearCard;
  }
  function transitionFocus() {
    // Run the ring and camera together. A quick change of selection
    // reverses the ring from its current size, even mid-transition.
    cancelAnimationFrame(focusFrame);
    const start=performance.now();
    const from=portals.open;
    function move(now) {
      const t=reduceMotion.matches ? 1 : clamp((now-start)/560,0,1);
      portalTransition=t<1 ? {from,progress:ease(t)} : null;
      fit(!pinned);
      if (!portals.active) portalTransition=null;
      if (focusMove || portalTransition) focusFrame=requestAnimationFrame(move);
    }
    move(start);
  }
  function dismiss({switching=false}={}) {
    const wasFollowing = pinned;
    const wasTracking=layers.tracking;
    if (layers.active) layers.choose(null);
    selected?.node.classList.remove("active");
    selected?.node.setAttribute("aria-pressed","false");
    selected = null;
    pinned = false;
    hoverPoint = null;
    sea.classList.remove("following");
    byId("highlight").replaceChildren();
    if (wasFollowing && !switching && !reduceMotion.matches) fadeCard();
    else if (switching || !card.classList.contains("departing")) clearCard();
    if (wasFollowing || wasTracking) {
      // Release the camera exactly where the ship and the player's zoom left it.
      stopZoom();
      focusMove=null;
      if (!switching) transitionFocus();
    }
  }
  function inspect(ship, pin, point) {
    if (selected === ship && (!pin || pinned)) {
      if (pin) closeRoster();
      return;
    }
    let origin;
    if (pin && selected===ship) {
      const {left,top}=card.getBoundingClientRect();
      origin={left,top,opacity:Number(getComputedStyle(card).opacity)};
    }
    dismiss({switching:true});
    closeRoster();
    pinned = pin;
    selected = ship;
    hoverPoint = point;
    ship.node.classList.add("active");
    ship.node.setAttribute("aria-pressed",String(pin));
    styleShip(card, ship);
    byId("banner").src = "assets/flags/"+ship.id+".webp";
    byId("banner").alt = ship.name + " flag";
    byId("shipName").textContent = ship.name;
    byId("wiki").href = shipPage(ship);
    byId("wiki").setAttribute("aria-label","Open wiki page for "+ship.name+" in a new tab");
    card.hidden = false;
    card.scrollTop = 0;
    updateSpeed();
    if (pin) {
      dockCard(origin);
      showRoute(ship);
      follow();
    } else locateCard();
  }
  function closeRoster() {
    roster.hidden=true;
    byId("fleet").setAttribute("aria-expanded","false");
  }
  byId("fleet").onclick = () => {
    if(!roster.hidden)return closeRoster();
    if(!pinned)dismiss();
    roster.hidden=false;
    byId("fleet").setAttribute("aria-expanded","true");
  };
  roster.querySelector("[data-close]").onclick=closeRoster;
  byId("closeCard").onclick = dismiss;

  // Trace both sides of a row of drops. Each narrowing neck meets the
  // circles tangentially, so the brass rim stays continuous until it breaks.
  const layerToggle=byId("layerToggle"), layerOptions=byId("layerOptions");
  const layerFluid=byId("layerFluid"), drops=[...layerOptions.children].reverse();
  const splitGap=54;
  function dropOutline(centers) {
    const r=23, arc=`A${r} ${r} 0 0 1 `;
    function rim(row,side) {
      let path="";
      for(let i=1;i<row.length;i++) {
        const x=row[i-1], next=row[i], gap=next-x;
        const a=gap*.31, h=Math.sqrt(r*r-a*a);
        const t=gap/splitGap, neck=r*(1-.6*t*t-.4*t**6);
        const run=(gap/2-a)*.48, rise=run*a/h, mid=x+gap/2;
        path+=arc+(x+a)+" "+(-side*h)+
          `C${x+a+run} ${-side*(h-rise)} ${mid-run} ${-side*neck} ${mid} ${-side*neck}`+
          `S${next-a-run} ${-side*(h-rise)} ${next-a} ${-side*h}`;
      }
      return path+arc+(row.at(-1)+side*r)+" 0";
    }
    let path="", row=[];
    for(const [i,x] of centers.entries()) {
      if(x!==centers[i-1])row.push(x);
      if(i+1<centers.length && x-centers[i+1]<splitGap)continue;
      path+="M"+(row[0]+r)+" 0"+rim(row,-1)+rim(row.reverse(),1)+"Z";
      row=[];
    }
    return path;
  }
  let spread=0, layerFrame;
  function drawDrops() {
    const centers=[0];
    drops.forEach((drop,i)=>{
      // Each gap opens a beat after its neighbour and springs back a little.
      const t=clamp((spread-i*.14)/.72,0,1);
      const gap=t<.76 ? 63*ease(t/.76) : 63-3*ease((t-.76)/.24);
      const x=centers[i]-gap;
      centers.push(x);
      drop.style.transform="translateX("+x/48*100+"%)";
      drop.style.opacity=ease(clamp((gap-32)/24,0,1));
      drop.classList.toggle("ready",gap>=splitGap);
    });
    layerFluid.setAttribute("d",dropOutline(centers));
  }
  function setLayerMenu(open) {
    if(layerToggle.getAttribute("aria-expanded")===String(open))return;
    layerToggle.setAttribute("aria-expanded",String(open));
    layerToggle.title=open?"Close map layers":"Open map layers";
    layerToggle.setAttribute("aria-label",layerToggle.title);
    layerOptions.hidden=false;
    layerOptions.inert=!open;
    if(ships[0].pos)placeMarkers();
    // Reverse in place, even if the button is pressed mid-split.
    cancelAnimationFrame(layerFrame);
    const target=Number(open);
    let previous=performance.now();
    function animate(now) {
      // A slow chart redraw must not skip the entire separation.
      const dt=clamp(now-previous,0,50);
      previous=now;
      spread=reduceMotion.matches ? target : clamp(spread+dt/(open?560:-410),0,1);
      drawDrops();
      if(spread!==target)layerFrame=requestAnimationFrame(animate);
      else layerOptions.hidden=!open;
    }
    animate(previous);
  }
  layerToggle.onclick=()=>setLayerMenu(layerOptions.inert);
  function closeOutsideLayers(event) {
    if(!layerOptions.inert && !layerToggle.parentElement.contains(event.target))setLayerMenu(false);
  }
  document.addEventListener("pointerdown",closeOutsideLayers);
  document.addEventListener("focusin",closeOutsideLayers);
  byId("current").onclick = () => {
    const hidden = sea.classList.toggle("no-current");
    byId("current").setAttribute("aria-pressed",String(!hidden));
  };
  const full = byId("full");
  if (!document.fullscreenEnabled) full.hidden = true;
  full.onclick = async () => {
    closeRoster();
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener("fullscreenchange", () => {
    full.title = document.fullscreenElement ? "Exit full screen" : "Full screen";
    full.setAttribute("aria-label",full.title);
  });

  for (const ship of ships) {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "marker";
    marker.dataset.ship = ship.id;
    marker.setAttribute("aria-label","Select "+ship.name+" and show route");
    marker.setAttribute("aria-controls","details");
    marker.setAttribute("aria-pressed","false");
    marker.innerHTML = '<span class="hull" aria-hidden="true"></span><span class="coin"><span class="sigil"></span></span><span class="tag"></span>';
    ship.node = marker;
    ship.tag = marker.querySelector(".tag");
    ship.tag.textContent = ship.name;
    styleShip(marker, ship);
    marker.onpointerenter = event => {
      if (event.pointerType === "mouse" && !zoomMotion && !pointers.size && roster.hidden) {
        if (!pinned && !layers.active) inspect(ship, false, {x:event.clientX,y:event.clientY});
      }
    };
    marker.onfocus = () => {
      if (marker.matches(":focus-visible") && !pinned && !layers.active) inspect(ship, false);
    };
    marker.onblur = event => {
      if (selected===ship && !pinned && !card.contains(event.relatedTarget) && !marker.matches(":hover")) dismiss();
    };
    marker.onclick = event => {
      if(event.detail && landmarkPress?.marker===marker && landmarkPress.moved) {
        landmarkPress=null;
        return;
      }
      inspect(ship, true);
      if (event.detail===0) byId("closeCard").focus({preventScroll:true});
    };
    byId("markers").append(marker);
    const entry = document.createElement("button");
    entry.className = "entry";
    entry.innerHTML = '<span class="sigil"></span><span></span><small></small>';
    entry.children[1].textContent = ship.name;
    styleShip(entry,ship);
    entry.onclick = () => inspect(ship,true);
    ship.pace = entry.lastElementChild;
    byId("fleetList").append(entry);
  }

  function follow() {
    stopZoom();
    sea.classList.add("following");
    view.autoZoom=false;
    // Include the vertical space reserved for the timeline in the overview.
    // Interpolate the ship's position on screen independently of magnification.
    focusMove={start:performance.now(),zoom:view.zoom,
      x:view.left+selected.pos.x*view.scale-sea.clientWidth/2,
      y:view.top+selected.pos.y*view.scaleY-sea.clientHeight/2};
    transitionFocus();
  }
  // Resolve crowded icons in screen space only. The voyage still uses
  // each ship's actual position.
  function placeMarkers() {
    const pinSize = ships[0].node.querySelector(".coin").offsetWidth;
    const minSpace = pinSize + 8;
    const margin = minSpace / 2;
    const inset=margin+5;
    const widthPx=sea.clientWidth;
    const bottom=sea.clientHeight-inset;
    const zoom=zoomTools.getBoundingClientRect();
    const nav=document.querySelector("nav").getBoundingClientRect();
    const logo=header.querySelector(".brand").getBoundingClientRect();
    // When the chart fills a narrow or wide window, keep a directional
    // marker at the edge. Selecting it brings the true position into view.
    function constrain(ship) {
      const x=clamp(ship.sx,inset,widthPx-inset);
      const roof=x>nav.left-margin || x<logo.right+margin ? upper-10 : 0;
      // The timeline floats above the sea. Ships sail underneath it all
      // the way to the window edge, without being lifted off their paths.
      ship.sy=clamp(ship.sy,roof+inset,bottom);
      const nearZoom=ship.sy>zoom.top-margin && ship.sy<zoom.bottom+margin;
      ship.sx=nearZoom ? Math.min(x,zoom.left-inset) : x;
    }
    for (const ship of ships) {
      const mapX=view.left+ship.pos.x*view.scale, mapY=view.top+ship.pos.y*view.scaleY;
      const point=portals.project(mapX,mapY);
      ship.sx=point.x;
      ship.sy=point.y;
      const {sx,sy}=ship;
      constrain(ship);
      ship.offscreen=ship.sx!==sx || ship.sy!==sy;
      ship.node.classList.toggle("edge",ship.offscreen);
      if (ship.offscreen) {
        ship.node.style.setProperty("--bearing",Math.atan2(sy-ship.sy,sx-ship.sx)+"rad");
      } else {
        // The bow points up in the artwork. Use the forward tangent even
        // when time is running backwards or a storm holds the ship still.
        const next=portals.project(mapX+ship.pos.dx*view.scale,mapY+ship.pos.dy*view.scaleY);
        const heading=Math.atan2(next.y-sy,next.x-sx)+Math.PI/2;
        ship.node.style.setProperty("--heading",heading+"rad");
        ship.bowY=-Math.cos(heading);
        ship.beamY=Math.abs(Math.sin(heading));
      }
    }
    for (let pass=0; pass<8; pass++) {
      for (let i=0; i<ships.length; i++) {
        const a = ships[i];
        for (let j=i+1; j<ships.length; j++) {
          const b = ships[j];
          const dx = b.sx-a.sx, dy = b.sy-a.sy;
          const d = Math.hypot(dx,dy);
          if (d>=minSpace) continue;
          const move = (minSpace-d)/2;
          const mx = d ? move*dx/d : a.sy>=bottom ? move : 0;
          const my = d ? move*dy/d : mx ? 0 : move;
          // The camera target stays registered with its route at close passes.
          const aShare=pinned && a===selected ? 0 : pinned && b===selected ? 2 : 1;
          a.sx -= mx*aShare; a.sy -= my*aShare;
          b.sx += mx*(2-aShare); b.sy += my*(2-aShare);
        }
      }
      for (const ship of ships) constrain(ship);
    }
    const labels = [];
    const symbols=layers.symbols.map(p=>portals.project(view.left+p.x*view.scale,view.top+p.y*view.scaleY));
    // Keep the center of a landmark tappable when a ship sails past it.
    // The ship itself still takes priority, as it does over the rest of the map.
    const entrances = !portals.active
      ? portals.places.map(p=>portals.project(view.left+width*view.scale*p.x,view.top+height*view.scaleY*p.y))
      : [];
    for (const ship of ships) {
      const x = ship.sx, y = ship.sy;
      const cover=ship.offscreen ? 0 : portals.coverage(x,y);
      ship.node.classList.toggle("behind-portal",cover>0);
      ship.node.style.setProperty("--covered",cover.toFixed(3));
      ship.node.style.transform = "translate3d("+(x-22)+"px,"+(y-22)+"px,0)";
      // At close passes, put one name above and one below the two emblems.
      // Try the other side if a nearby ship or an existing name is in the way.
      const half = 5 + ship.name.length * 4;
      // Portrait opens closer, so some pins sit against the window edge.
      // Nudge their names inwards if there is room above or below the pin.
      const labelX=compactScreen.matches ? clamp(x,half+5,widthPx-half-5) : x;
      ship.tag.style.marginLeft=labelX===x ? "" : (labelX-x)+"px";
      const fits = center => center > upper-6 && center < lower && !portals.coverage(labelX,center) &&
        labelX >= half && labelX <= widthPx-half &&
        !entrances.some(p=>Math.abs(p.x-labelX)<half+10 && Math.abs(p.y-center)<20) &&
        !(labelX+half>zoom.left && center>zoom.top-12 && center<zoom.bottom+12) &&
        !ships.some(other => other !== ship && Math.abs(other.sx-labelX) < half+margin &&
          Math.abs(other.sy-center) < margin+10) &&
        !labels.some(label => Math.abs(label.x-labelX) < half+label.half && Math.abs(label.y-center) < 20);
      // Clear the tip or a corner of the stern without leaving a large
      // gap below a ship sailing east or west. Distances are in pin widths.
      const clearance=side=>ship.offscreen ? 0 : pinSize*(
        Math.max(.54,.86*side*ship.bowY,.28*ship.beamY-.64*side*ship.bowY)-.5
      );
      const gap=margin+10;
      const below=clearance(1);
      const overlapsSymbol=center=>symbols.some(p=>Math.abs(p.x-labelX)<half+13 && Math.abs(p.y-center)<21);
      const above=!fits(y+gap+below) || (overlapsSymbol(y+gap+below) &&
        fits(y-gap-clearance(-1)) && !overlapsSymbol(y-gap-clearance(-1)));
      const extra=above ? clearance(-1) : below;
      ship.node.style.setProperty("--tag-gap",extra+"px");
      const center=above ? y-gap-extra : y+gap+extra;
      ship.tag.hidden = cover>.12 || (ship.offscreen && !compactScreen.matches) || (above && !fits(center));
      ship.tag.classList.toggle("above", above);
      if (!ship.tag.hidden) labels.push({x:labelX, y:center, half});
    }
    // At phone scale a 34px shift can put a name over a different region.
    const shifts=view.scale<.5 ? [0] : [0,-34,34];
    for (const label of byId("places").children) {
      const box = label.getBBox();
      const {x:left,y:top}=portals.project(view.left+box.x*view.scale,view.top+box.y*view.scaleY);
      const end=portals.project(view.left+(box.x+box.width)*view.scale,view.top+(box.y+box.height)*view.scaleY);
      const right=end.x, height=end.y-top;
      const shift=shifts.find(dy=>{
        const y=top+dy;
        if (left<4 || right>widthPx-4) return false;
        if (y+height>lower || (y<upper && (left<logo.right || right>nav.left))) return false;
        if (right>zoom.left && y<zoom.bottom && y+height>zoom.top) return false;
        return !ships.some(({sx,sy}) => sx>=left-40 && sx<=right+40 &&
            sy>=y-margin-20 && sy<=y+height+margin) &&
          !symbols.some(p=>p.x>=left-20 && p.x<=right+20 && p.y>=y-20 && p.y<=y+height+20);
      });
      label.style.opacity=shift===undefined ? 0 : 1;
      if (shift) label.setAttribute("transform","translate(0 "+shift/view.scaleY+")");
      else label.removeAttribute("transform");
    }
  }
  // The route sheet and the painting have slightly different aspect ratios.
  // Always display the whole painting at its native proportions at zoom 1.
  function fittedWidth() {
    return Math.min(sea.clientWidth,sea.clientHeight*WorldChart.width/WorldChart.height);
  }
  function maxZoom() {
    // Let an open portal extend past the painting's native resolution.
    // When panning back to open water keep the current view until zoom-out.
    if(!pinned && portals.active)
      return portals.zoomLimit(upper,lower)/fittedWidth();
    return Math.max(view.zoom,WorldChart.width/fittedWidth());
  }
  function trackShip(progress,cy,overviewShift) {
    const {x,y}=selected.pos;
    // On short portrait screens leave room below the dock for the emblem.
    const aimY=compactScreen.matches ? Math.max(cy,upper+Math.min(255,(lower-upper)*.65)) : cy;
    view.x=(width/2-x)*view.scale;
    view.y=(height/2-y)*view.scaleY+aimY-sea.clientHeight/2;
    if (focusMove) {
      view.x+=focusMove.x*(1-progress);
      view.y+=(focusMove.y-aimY+sea.clientHeight/2)*(1-progress)-overviewShift;
    }
  }
  function fit(keepOffset=false) {
    upper=header.offsetTop+header.offsetHeight+10;
    lower=footer.offsetTop-10;
    view.centerY=(upper+lower)/2;
    const baseWidth=fittedWidth();
    // Keep the painting between navigation and calendar across orientation
    // changes and as the timeline folds away.
    const baseHeight=baseWidth*WorldChart.height/WorldChart.width;
    const overviewZoom=clamp((lower-upper)/baseHeight,.4,.82);
    // Only the opening view follows device orientation. A manual zoom or
    // reset survives rotation.
    const portrait=compactScreen.matches;
    const openingZoom=portrait ? 1.3 : overviewZoom;
    if (view.autoZoom) view.zoom=openingZoom;
    else if (view.zoom===minZoom) view.zoom=overviewZoom;
    if (portalReturn?.zoom===minZoom) portalReturn.zoom=overviewZoom;
    minZoom=overviewZoom;
    const frame=pinned ? portals.framing(upper,lower) : null;
    let progress=1;
    if (focusMove) {
      const target=frame.span/baseWidth;
      if (!reduceMotion.matches) progress=ease(clamp((performance.now()-focusMove.start)/760,0,1));
      view.zoom=progress===1 ? target : focusMove.zoom*(target/focusMove.zoom)**progress;
      if (progress===1) focusMove=null;
    }
    const limit=maxZoom();
    view.zoom=clamp(view.zoom,minZoom,limit);
    const w=baseWidth*view.zoom, h=w*WorldChart.height/WorldChart.width;
    view.scale=w/width;
    view.scaleY=h/height;
    // Let the camera look past every shore. Ease in from the fitted map
    // to a bounded strip of sky. The usable view is above the timeline.
    const W=sea.clientWidth,H=sea.clientHeight;
    const cy=(upper+lower-44)/2;
    const panStart=Math.max(openingZoom,1);
    const room=ease(clamp((view.zoom-panStart)/(1.87-panStart),0,1));
    const edgeX=Math.max(0,(w-W)/2+.38*W*room);
    const north=Math.max(0,(h-H)/2+room*(cy-.09*H));
    const south=Math.max(0,(h-H)/2+room*(H-cy-.09*H));
    const level=portrait?Math.max(2,H/baseHeight):1;
    const weight=ease(clamp((level-view.zoom)/(level-openingZoom),0,1));
    const overviewShift=weight*(upper+lower-H)/2;
    if (pinned && (focusMove || view.zoom>1)) trackShip(progress,frame.cy,overviewShift);
    // Applying the overview's pan lock mid-flight would first push an
    // outlying ship away from the camera. Preserve a cancelled flight too.
    if (!keepOffset && (!focusMove || room===1)) {
      view.x=clamp(view.x,-edgeX,edgeX);
      view.y=clamp(view.y,-south,north);
    }
    view.left=(W-w)/2+view.x;
    view.top=(H-h)/2+view.y+overviewShift;
    ink.style.width = world.style.width = w+"px";
    ink.style.height = world.style.height = h+"px";
    const wasOpen=portals.active;
    // Keep the water visible when examining a school alongside a landmark.
    portals.update(view.left,view.top,w,h,upper,lower,!pinned && !layers.tracking,zoomMotion?.flight,portalAim,portalTransition);
    if(overlayFade!==portals.immersion){
      overlayFade=portals.immersion;
      // Keep the timeline's layout and clock intact. Let drags and pinches
      // pass through the controls once they're too faint to use.
      for(const overlay of mapOverlays){
        overlay.style.opacity=1-overlayFade;
        overlay.inert=overlayFade>.9 || (overlay===card && card.classList.contains("departing"));
      }
      if(overlayFade>.9){
        setLayerMenu(false);
        if(selected && !pinned)dismiss();
        if(!roster.hidden)closeRoster();
      }
      updateZoomTools();
    }
    if(!portals.active && wasOpen && !pinned && !zoomMotion?.flight)portalReturn=null;
    if(portals.active && !wasOpen)hideLandmark();
    ink.style.transform=world.style.transform=portals.chart(view.left,view.top,w,h,W,H);
    byId("zoomIn").disabled = view.zoom>=maxZoom()-1e-8;
    byId("zoomOut").disabled = view.zoom<=minZoom;
    sea.classList.toggle("zoomed",view.zoom>1);
    ink.style.setProperty("--place-size",clamp(15*view.scale,10,22)/view.scale+"px");
    layers.draw(elapsed);
    placeMarkers();
    locateCard();
  }
  function applyZoom(target,x,y) {
    const zoom=clamp(target,minZoom,maxZoom());
    const ratio=zoom/view.zoom;
    if (!pinned) {
      const focus=portals.zoomAnchor(x,y) || portals.unproject(x,y);
      view.x = view.x*ratio+(focus.x-sea.clientWidth/2)*(1-ratio);
      view.y = view.y*ratio+(focus.y-sea.clientHeight/2)*(1-ratio);
      // Below the fitted size, the chart is clamped to the middle of the
      // window. Keep the initial target through that stop and ease it in.
      if(portalAim && ratio>1) {
        Object.assign(view,portals.aim(upper,lower,zoom*fittedWidth(),portalAim));
      }
    }
    view.autoZoom=false;
    view.zoom = zoom;
    fit();
  }
  function stopZoom() {
    cancelAnimationFrame(zoomFrame);
    zoomMotion=null;
    portalAim=null;
  }
  function portalTarget(place,keepOffset=false) {
    const top=header.offsetTop+header.offsetHeight+10,bottom=footer.offsetTop-10;
    return portals.focus(top,bottom,fittedWidth(),place,keepOffset);
  }
  // Fly on the same chart as wheel and pinch. Releasing the camera to
  // a gesture partway through the flight leaves it exactly where it is.
  function flyPortal(place,enter,keyboard=false) {
    stopZoom();
    dismiss();
    closeRoster();
    hideLandmark();
    const from={zoom:view.zoom,x:view.x,y:view.y,autoZoom:view.autoZoom};
    let dest;
    if(enter) {
      place.warm();
      portalReturn=portals.active?null:from;
      dest=portalTarget(place);
    } else {
      dest=portalReturn||{zoom:minZoom,x:0,y:0};
      portalReturn=null;
    }
    const start=performance.now();
    zoomMotion={start,last:start,to:dest.zoom,duration:enter?1360:1000,flight:{enter,keyboard,from,dest,place,previous:enter?portals.active:null}};
    if(reduceMotion.matches)zoomTick(start+zoomMotion.duration);
    else zoomFrame=requestAnimationFrame(zoomTick);
  }
  function zoomTick(now) {
    const m=zoomMotion;
    if (!m) return;
    const t=clamp((now-m.start)/m.duration,0,1);
    if(m.flight) {
      // A turn of the phone can happen on the last frame, before the
      // resize observer fires. Keep targeting the original landmark.
      if(m.flight.enter) {
        m.flight.dest=portalTarget(m.flight.place);
        m.to=m.flight.dest.zoom;
      }
      const {enter,keyboard,from,dest}=m.flight;
      const blend=ease(clamp(enter?t/.63:(t-.37)/.63,0,1));
      view.autoZoom=t===1 && !!dest.autoZoom;
      // Land exactly at the saved zoom so the overview limit still matches.
      view.zoom=t===1?dest.zoom:from.zoom+(dest.zoom-from.zoom)*ease(t);
      for(const key of ["x","y"]) {
        view[key]=t===1?dest[key]:view.zoom*((1-blend)*from[key]/from.zoom+blend*dest[key]/dest.zoom);
      }
      fit();
      if(t<1)zoomFrame=requestAnimationFrame(zoomTick);
      else {
        zoomMotion=null;
        if(keyboard)(enter?m.flight.place.bar.querySelector("a"):m.flight.place.button).focus({preventScroll:true});
      }
      return;
    }
    if (t===1) {
      zoomMotion=null;
      applyZoom(m.to,m.x,m.y);
      return;
    }
    // Interpolate in log scale so a large reset eases like a single step.
    // Carry velocity into successive wheel events instead of restarting at rest.
    const progress=ease(t)+m.slope*t*(1-t)**2;
    m.velocity=m.distance*(1-t)*(6*t+m.slope*(1-3*t))/m.duration;
    m.last=now;
    applyZoom(m.from*Math.exp(m.distance*progress),m.x,m.y);
    zoomFrame=requestAnimationFrame(zoomTick);
  }
  function zoomTo(target,x=sea.clientWidth/2,y=sea.clientHeight/2,duration=330) {
    if(zoomMotion?.flight)stopZoom();
    const to=clamp(target,minZoom,maxZoom());
    if (zoomMotion?.to===to) return;
    // Manual zoom takes over the camera without interrupting the ring.
    focusMove=null;
    if (reduceMotion.matches || to===view.zoom) {
      // Keep the wheel's target through the fitted-size stop even when
      // there are no animation frames between successive zoom steps.
      cancelAnimationFrame(zoomFrame);
      zoomMotion=null;
      applyZoom(to,x,y);
      return;
    }
    const distance=Math.log(to/view.zoom);
    const slope=clamp((zoomMotion?.velocity||0)*duration/distance,0,3);
    const start=zoomMotion?.last ?? performance.now();
    if (!zoomMotion) zoomFrame=requestAnimationFrame(zoomTick);
    zoomMotion={from:view.zoom,to,x,y,distance,duration,start,last:start,slope,velocity:slope*distance/duration};
  }
  const intendedZoom=()=>zoomMotion?.to ?? view.zoom;
  function aimAtPortal(x,y) {
    if(pinned)return;
    if(portals.zoomAnchor(x,y)){
      portalAim=null;
      return;
    }
    if(portalAim && Math.hypot(x-(portalAim.cursorX??portalAim.x),y-(portalAim.cursorY??portalAim.y))>80)portalAim=null;
    if(portalAim)return;
    let best=1,chosen;
    for(const place of portals.places) {
      // A distant button can straddle the perspective plane and report
      // a rectangle covering the entire screen. Check its anchor first.
      const p=portals.project(view.left+place.x*width*view.scale,view.top+place.y*height*view.scaleY);
      if(p.x< -42 || p.x>sea.clientWidth+42 || p.y< -42 || p.y>sea.clientHeight+42)continue;
      const box=place.button.getBoundingClientRect();
      const distance=Math.hypot((box.x+box.width/2-x)/Math.max(42,box.width/2),
                                (box.y+box.height/2-y)/Math.max(42,box.height/2));
      if(distance<best){best=distance;chosen=place}
    }
    if(chosen && chosen!==portals.active){
      // Start exactly where the destination is now, even when the pointer
      // crosses to another landmark halfway through a wheel gesture.
      const start=view.zoom/portalTarget(chosen).zoom;
      portalAim={place:chosen,previous:portals.active,cursorX:x,cursorY:y,
        x:view.left+chosen.x*width*view.scale,y:view.top+chosen.y*height*view.scaleY,
        start:Math.max(.22,start),finish:Math.max(.66,start+.34)};
    }
  }
  // Keep the exact fitted view as a stop between the buffer and close-ups.
  function zoomStep(zoom){
    portalAim=null;
    const center=pinned ? null : portals.center();
    // The chart edge can push a shrinking portal off center. Guide it
    // back as space becomes available, including at the southern ice.
    if(center && zoom>view.zoom){
      const target=portals.focus(upper,lower,fittedWidth());
      if(view.zoom<target.zoom*.8) {
        const point=portals.unproject(center.x,center.y);
        portalAim={...point,place:portals.active,start:view.zoom/target.zoom,finish:zoom/target.zoom};
      }
    }
    zoomTo(zoom,center?.x,center?.y);
  }
  function zoomIn() { zoomStep(intendedZoom()<1 ? 1 : intendedZoom()*1.5); }
  function zoomOut() { zoomStep(intendedZoom()>1 ? Math.max(1,intendedZoom()/1.5) : minZoom); }
  byId("zoomIn").onclick=zoomIn;
  byId("zoomOut").onclick=zoomOut;
  byId("reset").onclick=()=>zoomTo(minZoom);
  // Keep a way out for people without a wheel or pinch gesture. A tap
  // or a return to the zoom strip briefly reveals only those buttons.
  let zoomReveal;
  function updateZoomTools() {
    if(overlayFade===0 && zoomReveal){
      clearTimeout(zoomReveal);
      zoomReveal=null;
    }
    zoomTools.style.opacity=zoomReveal ? 1 : 1-overlayFade;
    zoomTools.inert=!zoomReveal && overlayFade>.9;
  }
  function revealZoomTools() {
    clearTimeout(zoomReveal);
    zoomReveal=setTimeout(()=>{
      zoomReveal=null;
      updateZoomTools();
    },2400);
    updateZoomTools();
  }
  sea.addEventListener("wheel", event => {
    if (event.target.closest(".panel")) return;
    event.preventDefault();
    const box = sea.getBoundingClientRect();
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? box.height : 1;
    if(event.deltaY<0)aimAtPortal(event.clientX,event.clientY);
    else portalAim=null;
    zoomTo(intendedZoom()*Math.exp(-event.deltaY*unit*.0016),event.clientX-box.left,event.clientY-box.top,200);
  },{passive:false});
  const pointers = new Map();
  let waterTap=null;
  function gesture() {
    const [a,b] = pointers.values();
    if (!b) return { x:a.x, y:a.y, distance:0 };
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  sea.onpointerdown = event => {
    const landmark=event.target.closest(".landmark,.portal-bar a,.marker.behind-portal");
    if(!pointers.size)landmarkPress=null;
    if (event.button!==0 || (!landmark && event.target.closest("a,button,.panel,#signs"))) return;
    stopZoom();
    if (pointers.size) {
      if (landmarkPress) landmarkPress.moved=true;
    } else {
      landmarkPress=landmark && {marker:landmark.closest(".marker"),touch:event.pointerType==="touch",x:event.clientX,y:event.clientY,moved:false};
    }
    // A second finger turns a potential tap into a pinch. Wait for release
    // before leaving follow mode so the gesture can zoom around the ship.
    if (landmark) {
      waterTap=null;
    } else if (overlayFade>.9 || layers.tracking || (pinned && event.pointerType==="touch")) {
      waterTap=pointers.size ? null : {id:event.pointerId,x:event.clientX,y:event.clientY};
    } else {
      dismiss();
    }
    closeRoster();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===2) {
      const mid=gesture();
      aimAtPortal(mid.x,mid.y);
    }
    (landmark || sea).setPointerCapture(event.pointerId);
    if (view.zoom>1 && !pinned && !landmark) sea.classList.add("dragging");
  };
  sea.onpointermove = event => {
    if (pointers.has(event.pointerId)) {
      if (landmarkPress && !landmarkPress.moved) {
        if (Math.hypot(event.clientX-landmarkPress.x,event.clientY-landmarkPress.y)<6) return;
        landmarkPress.moved=true;
        if (view.zoom>1 && !pinned) sea.classList.add("dragging");
      }
      const before = gesture();
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const after = gesture();
      if (waterTap && Math.hypot(event.clientX-waterTap.x,event.clientY-waterTap.y)>8) waterTap=null;
      if (!pinned) {
        const a=portals.unproject(before.x,before.y),b=portals.unproject(after.x,after.y);
        view.x += b.x-a.x;
        view.y += b.y-a.y;
      }
      if (before.distance) {
        const box = sea.getBoundingClientRect();
        // Direct manipulation must keep the chart attached to both fingers.
        focusMove=null;
        applyZoom(view.zoom*after.distance/before.distance,after.x-box.left,after.y-box.top);
      } else if (!pinned) fit();
      return;
    }
    if(overlayFade>.9 && event.pointerType==="mouse" && !event.buttons){
      const zone=zoomTools.getBoundingClientRect();
      if(event.clientX>=zone.left-14 && event.clientY>=zone.top-14 && event.clientY<=zone.bottom+14)
        revealZoomTools();
    }
    if (!selected || pinned || !hoverPoint || event.pointerType!=="mouse") return;
    if (card.contains(event.target) || selected.node.contains(event.target)) return;
    const moved = Math.hypot(event.clientX-hoverPoint.x,event.clientY-hoverPoint.y);
    if (moved<7) return;
    const box = card.getBoundingClientRect();
    const inGap = event.clientX>=Math.min(hoverPoint.x,box.left)-18 &&
      event.clientX<=Math.max(hoverPoint.x,box.right)+18 &&
      event.clientY>=Math.min(hoverPoint.y,box.top)-12 && event.clientY<=Math.max(hoverPoint.y,box.bottom)+12;
    if (!inGap) dismiss();
  };
  sea.onpointerup = sea.onpointercancel = event => {
    pointers.delete(event.pointerId);
    portalAim=null;
    if(event.type==="pointerup" && waterTap?.id===event.pointerId){
      if(pinned || layers.tracking)dismiss();
      else if(overlayFade>.9)revealZoomTools();
    }
    waterTap=null;
    if (!pointers.size) sea.classList.remove("dragging");
  };
  sea.onpointerleave = event => {
    if (event.pointerType==="mouse" && !pinned && !layers.active && !card.contains(event.relatedTarget)) dismiss();
  };
  document.addEventListener("keydown", event => {
    if(!event.ctrlKey && !event.metaKey && !event.altKey && !event.defaultPrevented &&
      !event.target.closest?.("input,select,textarea,[contenteditable]") &&
      ["+","=","-"].includes(event.key)){
      event.preventDefault();
      if(event.key==="-")zoomOut();
      else zoomIn();
    }
    if (event.key==="Escape") {
      if(!layerOptions.inert) {
        setLayerMenu(false);
        layerToggle.focus({preventScroll:true});
        return;
      }
      if((portals.active || zoomMotion?.flight?.enter) && !selected && !layers.active && roster.hidden) {
        const place=portals.active || zoomMotion.flight.place;
        flyPortal(place,false,place.bar.contains(document.activeElement));
        return;
      }
      hideLandmark();
      dismiss();
      closeRoster();
    }
  });

  function render(days) {
    elapsed = days;
    const frame=frameAt(days);
    for (const [i,ship] of ships.entries()) {
      const prior = ship.pos;
      ship.pos = frame.positions[i];
      const pace=percentage(ship.pos.rate);
      if (ship.pace.textContent!==pace) {
        ship.pace.textContent=pace;
        ship.node.classList.toggle("delayed",ship.pos.rate<.995);
      }
      if (prior?.lap !== ship.pos.lap || prior?.detour !== ship.pos.detour) {
        if (pinned && selected === ship) showRoute(ship);
      }
    }
    if (selected) updateSpeed();
    if (pinned) {
      fit();
      return;
    }
    layers.draw(days);
    placeMarkers();
    if (selected) {
      if (compactScreen.matches) {
        locateCard();
      } else {
        if (card.offsetTop+card.offsetHeight>lower) {
          card.style.top=Math.max(upper,lower-card.offsetHeight)+"px";
        }
      }
    }
  }
  const timeline=SailingTimeline.create(render);
  function preview(days) { timeline.preview(days); }
  // Search upcoming watches for a fresh event, including delays lasting less
  // than a day. Play resumes at the exact time where the event was found.
  byId("seek").onclick=()=>{
    const type=byId("eventType").value;
    const matches={
      traffic:p=>p.yieldTo && p.drive<p.free*.8,
      spacing:p=>p.buffered && p.drive<=p.free*.98,
      detour:p=>!!p.detour,
      gutter:p=>p.haul?.specialist,
      kelp:p=>p.zone.kind==="Kelp", glass:p=>p.zone.kind==="Calm",
      weather:p=>p.weather && p.weather.factor<=.55, cyclone:p=>p.weather?.kind==="cyclone", fish:p=>p.fishing
    }[type];
    let before=frameAt(elapsed).positions;
    const years=type==="cyclone" || type==="gutter" ? 10 : 2;
    for (let i=1;i<=clock.yearLength*4*years;i++) {
      const t=(Math.floor(elapsed*4)+i)/4;
      const next=frameAt(t).positions;
      const idx=next.findIndex((p,j)=>matches(p) && !matches(before[j]));
      if (idx>=0) {
        byId("eventStatus").textContent="";
        preview(t);
        byId("fleetList").children[idx].click();
        return;
      }
      before=next;
    }
    byId("eventStatus").textContent="No new event in the next "+years+" years.";
  };
  // A saved encounter can be opened directly from a session note. With no
  // date in the URL the atlas always opens live.
  const startYear=Number(params.get("year") ?? clock.epochYear), startDay=Number(params.get("day"));
  // Older session links counted from Year 1. Keep them on the same voyage day.
  const yearOffset=startYear-(Math.abs(startYear)<200 ? 1 : clock.epochYear);
  const bookmarked=Number.isInteger(startYear) && Math.abs(yearOffset)<=200 &&
    Number.isInteger(startDay) && startDay>=1 && startDay<=clock.yearLength;
  showWeather.checked=params.get("weather")==="1";
  const school=Migration.schools.find(s=>s.id===params.get("school"));
  showFish.checked=params.get("fish")==="1" || !!school;
  updateLayers();
  if (bookmarked) preview(yearOffset*clock.yearLength+startDay-1);
  else timeline.live();
  fit();
  const focusShip=ships.find(ship=>ship.id===params.get("ship"));
  if (focusShip) {
    inspect(focusShip,true);
  } else if (school) selectField(school.id);
  else {
    const place=portals.places.find(p=>p.slug===params.get("portal"));
    if(place)flyPortal(place,true);
  }
  const resize=new ResizeObserver(()=>{
    if(portals.active && !pinned && !zoomMotion) {
      Object.assign(view,portalTarget(portals.active,true));
    }
    fit();
  });
  for (const target of [sea,header,footer]) resize.observe(target);
})();
