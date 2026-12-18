(() => {
  "use strict";

  // The calendar labels the voyage. Ships and conditions use days since the epoch.
  const clock = { epoch: Date.UTC(2026, 11, 15), epochYear: 729, daysPerRealDay: 1, yearLength: 360 };
  const profiles = {
    selachor: { glyph: 4, page: "selachor-(cn)", facts: "Naturalists living aboard an ancient jellyfish." },
    ashvane: { glyph: 1, page: "ashvane-(ng)", facts: "A volcanic heart powers the city's great forges." },
    "the-gutter": { glyph: 7, page: "the-gutter-(ne)", facts: "Four rival crime lords share the city. Its fleets supply the open-sea fish trade." },
    leviathan: { glyph: 6, page: "leviathan-(lg)", facts: "The largest city-ship, known for trade and the Colosseum." },
    tidehaven: { glyph: 5, page: "tidehaven-(nn)", facts: "Home to the Triad and the Low Lantern Bazaar." },
    mistwhale: { glyph: 2, page: "mistwhale-(ln)", facts: "Marble temples and hanging gardens shelter monastic orders." },
    cravix: { glyph: 3, page: "cravex-(le)", facts: "Noble houses practice necromancy in a city shrouded in fog." },
    aetheron: { glyph: 0, page: "aetheron-(cg)", facts: "Arcane scholars and artificers gather at Wyrmtongue University." }
  };
  const byId = id => document.getElementById(id);
  const { width, height, edges, ships } = window.ROYAL_ROUTES;
  const sea = byId("sea");
  const world = byId("world");
  const card = byId("details");
  const scrub = byId("scrub");
  const compactScreen = matchMedia("(max-width:720px) and (min-height:540px) and (orientation:portrait)");
  const realDate = byId("realDate");
  const realLabel = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
  });
  const svg = (type, attrs) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mod = (value, divisor) => (value % divisor + divisor) % divisor;
  const view = { zoom: 1, x: 0, y: 0, scale: 1, left: 0, top: 0 };
  const chart = byId("chart");
  let selected = null;
  let pinned = false;
  let hoverPoint = null;
  let mode = "live";
  let elapsed = 0;
  let lastFrame = 0;
  let lastDay = null;

  // The circuit sheet repeats the same painting. Render unobstructed regions
  // from those panels so the live paths can be switched off independently.
  const sheet = new Image();
  sheet.onload = () => {
    const ctx = chart.getContext("2d");
    function region(panel, left, top, right, bottom) {
      const x = 28 + (panel % 2) * 1178;
      const y = 190 + Math.floor(panel / 2) * 797;
      ctx.drawImage(sheet, x + left, y + top, right-left, bottom-top, left, top, right-left, bottom-top);
    }
    region(1, 0, 0, 1150, 691);
    region(6, 795, 0, 1150, 691);
    region(6, 655, 470, 795, 691);
    region(0, 420, 232, 795, 470);
    region(0, 550, 460, 790, 510);
    region(3, 415, 0, 797, 187);
    region(1, 415, 185, 515, 234);
    region(0, 420, 224, 515, 240);
    region(0, 725, 185, 795, 222);
    region(6, 760, 187, 798, 268);
    region(0, 513, 225, 733, 261);
    region(0, 513, 185, 728, 225);
    // In the North Pass the eight tracings lie close together. Choose the
    // panel where its line is farthest from the current sample row.
    const passes = [
      // Left and right map coordinates, seam heights, top and bottom panels.
      [510,550,217,216,1,6], [550,590,216,211,1,6],
      [590,650,211,210,1,2], [650,683,210,215,7,3],
      [683,710,215,223,7,2], [710,730,223,231,1,2],
      [730,748,231,235,1,0], [748,763,235,240,6,0]
    ];
    for (const [left,right,start,end,topPanel,bottomPanel] of passes) {
      for (let x=left; x<right; x++) {
        const split = Math.round(start + (end-start)*(x-left)/(right-left));
        region(topPanel,x,187,x+1,split);
        region(bottomPanel,x,split,x+1,266);
      }
    }
    region(0,703,178,733,203);
  };
  sheet.onerror = () => {
    byId("showReference").checked = true;
    changeLayers();
  };
  sheet.src = "assets/circuits.webp";
  function changeLayers() {
    const original = byId("showReference").checked;
    const reference = byId("reference");
    if (original && !reference.src) reference.src = "assets/fathomgard.webp";
    reference.hidden = !original;
    sea.classList.toggle("original", original);
    byId("showPlaces").disabled = original;
    sea.classList.toggle("no-places", !byId("showPlaces").checked);
    sea.classList.toggle("no-names", !byId("showNames").checked);
  }
  byId("layerPanel").addEventListener("change", changeLayers);

  // All laps reference this one set of measured, directed SVG paths.
  const samples={};
  for (const [key,d] of Object.entries(edges)) {
    const path = svg("path", {d});
    byId("paths").append(path);
    const length = path.getTotalLength();
    const count=Math.ceil(length/24);
    samples[key]=Array.from({length:count+1},(_,i)=>path.getPointAtLength(i*length/count));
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
  const bands=Voyages.prepare(window.ROYAL_ROUTES);
  // Match the tint at the ends of each passage to the easing of the ship.
  for (const label of new Set(bands.map(b=>b.zone.label))) {
    const parts=bands.filter(b=>b.zone.label===label);
    const d=parts.map((b,i)=>i ? b.d.slice(b.d.indexOf("C")) : b.d).join(" ");
    if (parts[0].zone.kind==="Kelp") {
      const line=svg("path",{d,pathLength:100,class:"kelp"});
      // Stack nested strokes with progressively shorter ends. This keeps the
      // fade aligned with distance on the curve, including the western bend.
      for (let i=0;i<=10;i++) {
        const stroke=line.cloneNode();
        stroke.setAttribute("stroke-dasharray",(100-2*i)+" 101");
        stroke.setAttribute("stroke-dashoffset",-i);
        stroke.setAttribute("opacity",.045+.032*i);
        byId("waterBands").append(stroke);
      }
    } else {
      byId("waterBands").append(svg("path",{d,class:"calm"}));
    }
  }
  for (const ship of ships) Object.assign(ship, profiles[ship.id]);
  // A pinned card, saved date or event search never turns on all the rings.
  // This single overlay tracks the true chart position, not the offset icon.
  const influence=byId("influence");
  let ringShip=null;
  function moveRing() {
    const p=ringShip.pos;
    influence.setAttribute("transform","translate("+p.x+" "+p.y+")");
    byId("innerRing").classList.toggle("giveWay",p.leader!=null);
  }
  function showRing(ship) {
    ringShip=ship;
    influence.classList.toggle("visible",!!ship);
    if (!ship) return;
    byId("innerRing").setAttribute("r",ship.radius);
    byId("bufferRing").setAttribute("r",ship.radius*Voyages.settings.traffic.outerScale);
    moveRing();
  }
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
  const layers=SeaView.create({environment,clock,svg,dateLabel,select:selectField,preview});
  function selectField(id) {
    const close=layers.active===id;
    dismiss();
    closeMenus();
    if (!close) {
      layers.choose(id);
      layers.draw(elapsed,view.scale);
    }
  }
  byId("closeNote").onclick=dismiss;
  function updateLayers() {
    byId("credit").hidden=byId("weatherInfo").hidden=!showWeather.checked;
    byId("fishInfo").hidden=!showFish.checked;
    byId("conditions").classList.toggle("layersOn",showWeather.checked||showFish.checked);
    sea.classList.toggle("bands",byId("showWater").checked);
    layers.draw(elapsed,view.scale);
    if (ships[0].pos) placeMarkers();
  }
  for (const input of [showWeather,showFish,byId("showWater")]) input.onchange=updateLayers;
  byId("eventType").onchange=()=>{ byId("eventStatus").textContent=""; };

  function styleShip(element, ship) {
    const column = ship.glyph % 4;
    const row = Math.floor(ship.glyph / 4);
    const tint = {cravix:"#acb6c1",tidehaven:"#8aabff",aetheron:"#ca8eeb"}[ship.id] || ship.color;
    element.style.setProperty("--glyph", column*100/3+"% "+row*100+"%");
    element.style.setProperty("--route", ship.color);
    element.style.setProperty("--tint", tint);
  }
  function shipPage(ship) {
    return new URL("../../factions/" + ship.page + ".html", location.href).href;
  }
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
    const laps = byId("laps");
    laps.replaceChildren();
    for (const lap of [ship.pos.lap, ...ship.laps.filter(item => item !== ship.pos.lap)]) {
      const row = document.createElement("div");
      row.className = lap === ship.pos.lap ? "lap" : "lap alt";
      row.append(document.createElement("i"), document.createTextNode(lap.name));
      const status = document.createElement("span");
      status.textContent = lap === ship.pos.lap ? "Current" : "Next";
      row.append(status);
      laps.append(row);
    }
    byId("detourNote").hidden=!diverted;
    if (diverted) {
      byId("deviation").textContent="Detour to give "+diverted.leader+" room";
      const days=Math.floor(diverted.closeDays);
      byId("detourDetail").textContent=days+" day"+(days===1 ? "" : "s")+" in close company. Gold shows the detour, dots show the usual route.";
    }
  }
  function updateNearest() {
    const distance = ship => Math.hypot(selected.pos.x - ship.pos.x, selected.pos.y - ship.pos.y);
    const others = ships.filter(ship => ship !== selected);
    const closest = others.reduce((a,b) => distance(a) < distance(b) ? a : b);
    byId("neighbor").textContent = closest.name;
    const p=selected.pos;
    byId("course").textContent=p.zone.label;
    byId("pace").textContent=percentage(p.rate)+" speed";
    card.style.setProperty("--pace",percentage(p.rate));
    const reasons=[];
    let reading="";
    if (p.zone.kind==="Calm") reasons.push("Calm water −"+percentage(1-p.zone.factor));
    if (p.zone.kind==="Kelp") {
      const loss=Math.round((1-p.zone.factor)*100);
      reasons.push(loss ? "Drifting kelp −"+loss+"%" : "Kelp fringe");
    }
    if (p.weather) {
      const w=p.weather;
      reasons.push(w.label+(w.name ? " "+w.name : "")+(w.factor===0 ? " · hove to" : " −"+percentage(1-w.factor)));
      reading=w.name ? Math.round(w.knots)+" kt at storm center"
        : "Pacific source · "+dateLabel(w.sourceDate)+" · "+Math.round(w.temp)+" °C · "+w.rain.toFixed(1)+" mm · "+Math.round(w.wind)+" km/h peak wind";
    }
    if (p.fishing) reasons.push("Fishing −35%");
    if (p.buffered) reasons.push("Easing behind "+p.yieldTo);
    else if (p.yieldTo) reasons.push("Yielding to "+p.yieldTo);
    else if (p.following) reasons.push("Keeping clear of "+p.following);
    byId("reasons").textContent=reasons.join(" · ");
    byId("catchInfo").textContent=p.haul
      ? p.haul.school.label+(p.haul.specialist ? " · Large offshore haul" : p.haul.large ? " · Lucky large haul" : "")
      : "";
    byId("reading").textContent=reading;
    byId("reach").querySelector("strong").textContent=selected.radiusDays+" sailing days";
  }
  function locateCard() {
    if (!selected) return;
    if (compactScreen.matches) {
      card.style.left = card.style.top = "";
      return;
    }
    const {sx, sy} = selected;
    const w = card.offsetWidth, h = card.offsetHeight;
    if (sea.clientHeight < 360) {
      card.style.left = (sx > sea.clientWidth/2 ? 10 : sea.clientWidth-w-10)+"px";
      card.style.top = Math.max(10,(sea.clientHeight-h)/2)+"px";
      return;
    }
    const options = [
      [sx+44, sy-h/2], [sx-w-44, sy-h/2], [sx-w/2, sy+52], [sx-w/2, sy-h-52],
      [sx-w/2, sy+92], [sx-w/2, sy-h-92], [sx-w-44, sy-h+20], [sx+44, sy-h+20],
      [sx-100-w,sy-h/2], [sx+100,sy-h/2], [sx-w-44,sy-30], [sx+44,sy-30],
      [sx-150-w,sy-h/2], [sx+150,sy-h/2], [sx-w-145,sy-30], [sx-w-145,sy-h+5]
    ];
    const route=selected.pos.detour;
    const focus=route ? [...route.edges,...route.skipped] : selected.pos.zone.kind ? [selected.pos.key] : [];
    // Keep the highlighted lap in view, especially a detour or slow passage.
    const corridor=new Set([...selected.pos.lap.edges,...focus]);
    const positions = options.map(([left,top]) => {
      const x = clamp(left,12,sea.clientWidth-w-12);
      const y = clamp(top,12,sea.clientHeight-h-12);
      let cost = Math.hypot(x-left,y-top) + Math.hypot(x+w/2-sx,y+h/2-sy)*.1;
      for (const key of corridor) {
        const weight=focus.includes(key) ? 100 : 14;
        for (const point of samples[key]) {
          const px=view.left+point.x*view.scale, py=view.top+point.y*view.scale;
          if (px>x-13 && px<x+w+13 && py>y-13 && py<y+h+13) cost+=weight;
        }
      }
      for (const ship of ships) {
        if (ship.sx>x-30 && ship.sx<x+w+30 && ship.sy>y-42 && ship.sy<y+h+30) {
          cost += ship === selected ? 10000 : (selected.pos.yieldTo===ship.name || route?.leader===ship.name) ? 2000 : 500;
        }
      }
      for (const area of [showWeather.checked && selected.pos.weather,showFish.checked && selected.pos.haul?.school]) {
        if (!area) continue;
        const wx=view.left+area.x*view.scale, wy=view.top+area.y*view.scale;
        if (wx>x-25 && wx<x+w+25 && wy>y-25 && wy<y+h+25) cost+=2200;
      }
      return {x,y,cost};
    });
    const best = positions.sort((a,b) => a.cost-b.cost)[0];
    card.style.left = best.x+"px";
    card.style.top = best.y+"px";
  }
  function dismiss() {
    if (layers.active) layers.choose(null);
    showRing(null);
    selected?.node.classList.remove("active");
    selected?.node.setAttribute("aria-pressed","false");
    selected = null;
    pinned = false;
    hoverPoint = null;
    sea.classList.remove("selected");
    byId("highlight").replaceChildren();
    card.hidden = true;
  }
  function inspect(ship, pin, point) {
    if (selected === ship && !pin) return;
    dismiss();
    closeMenus();
    pinned = pin;
    selected = ship;
    hoverPoint = point;
    sea.classList.add("selected");
    ship.node.classList.add("active");
    ship.node.setAttribute("aria-pressed",String(pin));
    styleShip(card, ship);
    byId("banner").src = "assets/flags/"+ship.id+".webp";
    byId("banner").alt = ship.name + " flag";
    byId("shipName").textContent = ship.name;
    byId("facts").textContent = ship.facts;
    byId("wiki").href = shipPage(ship);
    byId("wiki").setAttribute("aria-label","Open wiki page for "+ship.name+" in a new tab");
    card.hidden = false;
    card.scrollTop = 0;
    showRoute(ship);
    updateNearest();
    locateCard();
  }
  function closeMenus() {
    for (const [button, panel] of menus) {
      byId(panel).hidden = true;
      byId(button).setAttribute("aria-expanded","false");
    }
  }
  const menus = [["fleet","roster"],["layersButton","layerPanel"],["conditions","weatherPanel"]];
  for (const [button,panel] of menus) {
    byId(button).onclick = () => {
      const open = byId(panel).hidden;
      dismiss();
      closeMenus();
      byId(panel).hidden = !open;
      byId(button).setAttribute("aria-expanded",String(open));
    };
    byId(panel).querySelector("[data-close]").onclick = closeMenus;
  }
  byId("closeCard").onclick = dismiss;
  byId("current").onclick = () => {
    const hidden = sea.classList.toggle("no-current");
    byId("current").setAttribute("aria-pressed",String(!hidden));
  };
  const full = byId("full");
  if (!document.fullscreenEnabled) full.hidden = true;
  full.onclick = async () => {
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
    marker.innerHTML = '<span class="coin"><span class="sigil"></span></span><span class="tag"></span>';
    ship.node = marker;
    ship.tag = marker.querySelector(".tag");
    ship.tag.textContent = ship.name;
    styleShip(marker, ship);
    marker.onpointerenter = event => {
      if (event.pointerType === "mouse" && !pointers.size && !menus.some(([,panel])=>!byId(panel).hidden)) {
        if (!pinned && !layers.active) inspect(ship, false, {x:event.clientX,y:event.clientY});
        showRing(ship);
      }
    };
    marker.onpointerleave = event => {
      if (event.pointerType === "mouse" && ringShip===ship) showRing(null);
    };
    marker.onfocus = () => {
      if (marker.matches(":focus-visible")) {
        if (!pinned && !layers.active) inspect(ship, false);
        showRing(ship);
      }
    };
    marker.onblur = event => {
      if (ringShip===ship) showRing(null);
      if (selected===ship && !pinned && !card.contains(event.relatedTarget) && !marker.matches(":hover")) dismiss();
    };
    marker.onclick = event => {
      inspect(ship, true);
      showRing(ship);
      if (event.detail===0) byId("closeCard").focus({preventScroll:true});
    };
    byId("markers").append(marker);
    ship.rows = [];
    for (const parent of ["fleetList","compactRoster"]) {
      const entry = document.createElement("button");
      entry.className = "entry";
      entry.innerHTML = '<span class="sigil"></span><span></span><small></small>';
      if (parent === "compactRoster") {
        const banner = new Image();
        banner.alt = "";
        banner.src = "assets/flags/"+ship.id+".webp";
        entry.firstElementChild.replaceWith(banner);
      }
      entry.children[1].textContent = ship.name;
      styleShip(entry,ship);
      entry.onclick = () => {
        const center = mapScale();
        view.x = (width/2-ship.pos.x)*center;
        view.y = (height/2-ship.pos.y)*center;
        fit();
        inspect(ship,true);
      };
      ship.rows.push(entry.lastElementChild);
      byId(parent).append(entry);
    }
  }

  // Resolve crowded icons in screen space only. Their measured positions and
  // nearest-neighbor distances always refer to the actual voyage.
  function placeMarkers() {
    const pinSize = document.querySelector(".marker:not([hidden]) .coin")?.offsetWidth || 40;
    const minSpace = pinSize + 8;
    const margin = minSpace / 2;
    for (const ship of ships) {
      ship.sx = view.left + ship.pos.x * view.scale;
      ship.sy = view.top + ship.pos.y * view.scale;
    }
    for (let pass=0; pass<5; pass++) {
      for (let i=0; i<ships.length; i++) {
        const a = ships[i];
        for (let j=i+1; j<ships.length; j++) {
          const b = ships[j];
          const dx = b.sx-a.sx, dy = b.sy-a.sy;
          const d = Math.hypot(dx,dy);
          if (d>=minSpace) continue;
          const move = (minSpace-d)/2;
          const mx = d ? move*dx/d : move;
          const my = d ? move*dy/d : 0;
          a.sx -= mx; a.sy -= my;
          b.sx += mx; b.sy += my;
        }
      }
    }
    const labels = [];
    for (const ship of ships) {
      const x = ship.sx, y = ship.sy;
      ship.node.style.transform = "translate3d("+(x-22)+"px,"+(y-22)+"px,0)";
      ship.node.hidden = x < -margin || x>sea.clientWidth+margin || y < -margin || y>sea.clientHeight+margin;
      // At close passes, put one name above and one below the two emblems.
      // Try the other side if a nearby ship or an existing name is in the way.
      const half = 5 + ship.name.length * 4;
      const fits = center => center > 10 && center < sea.clientHeight-10 &&
        x >= half && x <= sea.clientWidth-half &&
        !ships.some(other => other !== ship && Math.abs(other.sx-x) < half+margin &&
          Math.abs(other.sy-center) < margin+10) &&
        !labels.some(label => Math.abs(label.x-x) < half+label.half && Math.abs(label.y-center) < 20);
      const gap = margin + 10;
      const above = !fits(y+gap);
      const center = above ? y-gap : y+gap;
      ship.tag.hidden = above && !fits(center);
      ship.tag.classList.toggle("above", above);
      if (!ship.tag.hidden) labels.push({x, y:center, half});
    }
    for (const label of byId("places").children) {
      const box = label.getBBox();
      const left = view.left + box.x*view.scale;
      const top = view.top + box.y*view.scale;
      const right=left+box.width*view.scale, height=box.height*view.scale;
      const shift=[0,-34,34].find(dy=>{
        const y=top+dy;
        return !ships.some(({sx,sy}) => sx>=left-40 && sx<=right+40 &&
            sy>=y-margin-20 && sy<=y+height+margin) &&
          !layers.symbols.some(p=>{
            const sx=view.left+p.x*view.scale,sy=view.top+p.y*view.scale;
            return sx>=left-20 && sx<=right+20 && sy>=y-20 && sy<=y+height+20;
          });
      });
      label.style.opacity=shift===undefined ? 0 : 1;
      if (shift) label.setAttribute("transform","translate(0 "+shift/view.scale+")");
      else label.removeAttribute("transform");
    }
  }
  function mapScale() {
    const space = compactScreen.matches && view.zoom === 1 ? 48 : 0;
    return Math.min(sea.clientWidth/width,(sea.clientHeight-space)/height) * view.zoom;
  }
  function fit() {
    const menuParent = compactScreen.matches ? document.querySelector("main") : sea;
    if (byId("weatherPanel").parentElement !== menuParent) menuParent.append(byId("weatherPanel"));
    const cardParent = compactScreen.matches ? byId("compactRoster") : sea;
    if (card.parentElement !== cardParent) cardParent.append(card);
    if (byId("seaNote").parentElement!==cardParent) cardParent.append(byId("seaNote"));
    view.scale = mapScale();
    byId("waterBands").style.setProperty("--bandWidth",14/view.scale+"px");
    const w = width*view.scale, h = height*view.scale;
    const edgeX = Math.max(0,(w-sea.clientWidth)/2), edgeY = Math.max(0,(h-sea.clientHeight)/2);
    view.x = clamp(view.x,-edgeX,edgeX);
    view.y = clamp(view.y,-edgeY,edgeY);
    view.left = (sea.clientWidth-w)/2 + view.x;
    view.top = (sea.clientHeight-h)/2 + view.y;
    if (compactScreen.matches && view.zoom === 1) {
      view.top = Math.min(view.top,sea.clientHeight-h-48);
    }
    world.style.width = w+"px";
    world.style.height = h+"px";
    world.style.transform = "translate("+view.left+"px,"+view.top+"px)";
    byId("zoomOut").disabled = view.zoom<=1;
    byId("zoomIn").disabled = view.zoom>=6;
    sea.classList.toggle("zoomed",view.zoom>1);
    layers.draw(elapsed,view.scale);
    placeMarkers();
    locateCard();
  }
  function zoomAt(factor, x=sea.clientWidth/2, y=sea.clientHeight/2) {
    const zoom = clamp(view.zoom*factor,1,6);
    const ratio = zoom / view.zoom;
    view.x = view.x*ratio+(x-sea.clientWidth/2)*(1-ratio);
    view.y = view.y*ratio+(y-sea.clientHeight/2)*(1-ratio);
    view.zoom = zoom;
    fit();
  }
  byId("zoomIn").onclick = () => zoomAt(1.5);
  byId("zoomOut").onclick = () => zoomAt(1/1.5);
  byId("reset").onclick = () => zoomAt(1/view.zoom);
  sea.addEventListener("wheel", event => {
    if (event.target.closest(".panel")) return;
    event.preventDefault();
    const box = sea.getBoundingClientRect();
    zoomAt(Math.exp(-event.deltaY*.0016),event.clientX-box.left,event.clientY-box.top);
  },{passive:false});
  const pointers = new Map();
  function gesture() {
    const [a,b] = pointers.values();
    if (!b) return { x:a.x, y:a.y, distance:0 };
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  sea.onpointerdown = event => {
    if (event.target.closest("a,button,.panel,#signs") || event.button!==0) return;
    dismiss();
    closeMenus();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    sea.setPointerCapture(event.pointerId);
    if (view.zoom>1) sea.classList.add("dragging");
  };
  sea.onpointermove = event => {
    if (pointers.has(event.pointerId)) {
      const before = gesture();
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const after = gesture();
      view.x += after.x-before.x;
      view.y += after.y-before.y;
      if (before.distance) {
        const box = sea.getBoundingClientRect();
        zoomAt(after.distance/before.distance,after.x-box.left,after.y-box.top);
      } else fit();
      return;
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
    if (!pointers.size) sea.classList.remove("dragging");
  };
  sea.onpointerleave = event => {
    if (event.pointerType==="mouse" && !pinned && !layers.active && !card.contains(event.relatedTarget)) dismiss();
  };
  document.addEventListener("keydown", event => {
    if (event.key==="Escape") { dismiss(); closeMenus(); }
  });

  for (const tick of [1,30,60,90,120,150,180,210,240,270,300,330,360]) {
    const label = document.createElement("span");
    label.textContent = tick;
    label.style.left = (tick-1)/(clock.yearLength-1)*100+"%";
    document.querySelector(".ticks").append(label);
  }
  function realDay() {
    return (Date.now()-clock.epoch)/86400000 * clock.daysPerRealDay;
  }
  function render(days) {
    elapsed = days;
    const priorRoute=selected?.pos?.detour;
    const priorWater=selected?.pos?.zone.label;
    const whole = Math.floor(days);
    if (whole !== lastDay) {
      const year = clock.epochYear + Math.floor(whole/clock.yearLength);
      const day = mod(whole,clock.yearLength)+1;
      byId("day").textContent = "Day "+day;
      byId("year").textContent = "Year "+year+" NG";
      const utc = new Date(clock.epoch + whole/clock.daysPerRealDay*86400000);
      byId("realLabel").textContent = realLabel.format(utc);
      realDate.value = utc.toISOString().split("T")[0];
      scrub.value = day;
      scrub.style.setProperty("--at", (day-1)/(clock.yearLength-1)*100+"%");
      scrub.setAttribute("aria-valuetext","Year "+year+" NG, day "+day);
      lastDay = whole;
    }
    const frame=frameAt(days);
    layers.draw(days,view.scale);
    for (const [i,ship] of ships.entries()) {
      const prior = ship.pos;
      ship.pos = frame.positions[i];
      if (ringShip===ship) moveRing();
      const pace=percentage(ship.pos.rate);
      if (ship.rows[0].textContent!==pace) {
        ship.rows[0].textContent=pace;
        ship.rows[1].textContent=pace+" speed";
        ship.node.classList.toggle("delayed",ship.pos.rate<.995);
      }
      if (prior?.lap !== ship.pos.lap || prior?.detour !== ship.pos.detour) {
        if (selected === ship) showRoute(ship);
      }
    }
    placeMarkers();
    if (selected) {
      updateNearest();
      if (!compactScreen.matches) {
        const left=card.offsetLeft, top=card.offsetTop, bottom=top+card.offsetHeight;
        const overlaps=selected.sx>left-30 && selected.sx<left+card.offsetWidth+30 &&
          selected.sy>top-30 && selected.sy<bottom+30;
        if (pinned && (overlaps || priorRoute!==selected.pos.detour || priorWater!==selected.pos.zone.label)) {
          locateCard();
        } else if (bottom>sea.clientHeight-6) {
          card.style.top=Math.max(6,sea.clientHeight-card.offsetHeight-12)+"px";
        }
      }
    }
  }
  const playback = byId("playback");
  const speeds = byId("speed").querySelectorAll("button");
  let daysPerSecond = Number(byId("speed").querySelector('[aria-pressed="true"]').dataset.speed);
  for (const button of speeds) {
    button.onclick = () => {
      if (mode==="playing") advanceClock(performance.now());
      daysPerSecond = Number(button.dataset.speed);
      for (const option of speeds) option.setAttribute("aria-pressed",String(option===button));
    };
  }
  let animationFrame;
  function changeMode(nextMode) {
    cancelAnimationFrame(animationFrame);
    mode = nextMode;
    const playing = mode==="playing";
    byId("live").setAttribute("aria-pressed",String(mode==="live"));
    playback.querySelector("use").setAttribute("href",playing ? "#pause" : "#play");
    playback.title = playing ? "Pause timeline" : "Play timeline";
    playback.setAttribute("aria-label",playback.title);
    lastFrame = performance.now();
  }
  function preview(days) {
    changeMode("paused");
    render(days);
  }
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
        if (type==="glass" || type==="kelp") {
          byId("showWater").checked=true;
          updateLayers();
        }
        byId("eventStatus").textContent="";
        preview(t);
        byId("fleetList").children[idx].click();
        return;
      }
      before=next;
    }
    byId("eventStatus").textContent="No new event in the next "+years+" years.";
  };
  scrub.oninput = () => preview(Math.floor(elapsed/clock.yearLength)*clock.yearLength+Number(scrub.value)-1);
  realDate.onchange = () => {
    if (Number.isFinite(realDate.valueAsNumber)) {
      preview((realDate.valueAsNumber-clock.epoch)/86400000*clock.daysPerRealDay);
    }
  };
  byId("back").onclick = () => preview(Math.floor(elapsed)-1);
  byId("next").onclick = () => preview(Math.floor(elapsed)+1);
  byId("yearBack").onclick = () => preview(Math.floor(elapsed)-clock.yearLength);
  byId("yearNext").onclick = () => preview(Math.floor(elapsed)+clock.yearLength);
  byId("live").onclick = () => { changeMode("live"); render(realDay()); };
  playback.onclick = () => {
    if (mode==="playing") changeMode("paused");
    else { changeMode("playing"); animationFrame = requestAnimationFrame(tick); }
  };
  function advanceClock(now) {
    if (now<=lastFrame) return;
    render(elapsed + (now-lastFrame)/1000 * daysPerSecond);
    lastFrame = now;
  }
  function tick(now) {
    if (mode!=="playing") return;
    advanceClock(now);
    animationFrame = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => {
    lastFrame = performance.now();
    if (!document.hidden && mode==="live") render(realDay());
  });
  // A saved encounter can be opened directly from a session note. With no
  // date in the URL the atlas always opens live.
  const params=new URLSearchParams(location.search);
  const startYear=Number(params.get("year") ?? clock.epochYear), startDay=Number(params.get("day"));
  // Older session links counted from Year 1. Keep them on the same voyage day.
  const yearOffset=startYear-(Math.abs(startYear)<200 ? 1 : clock.epochYear);
  const bookmarked=Number.isInteger(startYear) && Math.abs(yearOffset)<=200 &&
    Number.isInteger(startDay) && startDay>=1 && startDay<=clock.yearLength;
  showWeather.checked=params.get("weather")==="1";
  const school=Migration.schools.find(s=>s.id===params.get("school"));
  showFish.checked=params.get("fish")==="1" || !!school;
  influence.classList.toggle("debug",params.get("debug")==="1");
  byId("showWater").checked=params.get("passages")==="1";
  if (bookmarked) changeMode("paused");
  elapsed=bookmarked ? yearOffset*clock.yearLength+startDay-1 : realDay();
  updateLayers();
  render(elapsed);
  fit();
  const focusShip=ships.find(ship=>ship.id===params.get("ship"));
  if (focusShip) inspect(focusShip,true);
  else if (school) selectField(school.id);
  new ResizeObserver(fit).observe(sea);
  setInterval(() => {
    if (!document.hidden && mode==="live") render(realDay());
  }, 1000);
})();
