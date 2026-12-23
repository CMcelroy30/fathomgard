(() => {
  "use strict";

  const clock = SailingTimeline.clock;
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
  const params=new URLSearchParams(location.search);
  let minZoom=1;
  const card = byId("details");
  const compactScreen = matchMedia("(max-width:640px) and (orientation:portrait)");
  const header = document.querySelector("header");
  const footer = document.querySelector("footer");
  const svg = (type, attrs) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = t => t*t*(3-2*t);
  const mod = (value, divisor) => (value % divisor + divisor) % divisor;
  const view = { zoom: minZoom, x: 0, y: 0, scale: 1, scaleY: 1, left: 0, top: 0 };
  let selected = null;
  let pinned = false;
  let previousView = null;
  let focusMove = null;
  let focusFrame;
  let zoomMotion=null, zoomFrame;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let hoverPoint = null;
  let elapsed = 0;
  let upper=0, lower=0;
  function changeLayers() {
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
  Voyages.prepare(window.ROYAL_ROUTES);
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
    layers.draw(elapsed,view.scale);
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
  for (const link of document.querySelectorAll(".landmark")) {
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
    if (pinned) {
      // Dock the card so its controls stay still as the terrain moves.
      // Leave the zoom tools accessible when the ship is on the west edge.
      const right=sea.clientWidth-w-document.querySelector(".zoom").offsetWidth-header.offsetLeft-10;
      const left=header.offsetLeft;
      let x=card.classList.contains("east") ? right : left;
      if (sx<left+w+36) x=right;
      else if (sx>right-36) x=left;
      card.classList.toggle("east",x===right);
      card.style.left=x+"px";
      card.style.top=upper+"px";
      return;
    }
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
    const route=selected.pos.detour;
    const focus=route ? [...route.edges,...route.skipped] : selected.pos.zone.kind ? [selected.pos.key] : [];
    // Keep the highlighted lap in view, especially a detour or slow passage.
    const corridor=new Set([...selected.pos.lap.edges,...focus]);
    const positions = options.map(([left,top]) => {
      const x = clamp(left,12,sea.clientWidth-w-12);
      const y = clamp(top,upper,Math.max(upper,lower-h));
      let cost = Math.hypot(x-left,y-top) + Math.hypot(x+w/2-sx,y+h/2-sy)*.1;
      for (const key of corridor) {
        const weight=focus.includes(key) ? 100 : 14;
        for (const point of samples[key]) {
          const px=view.left+point.x*view.scale, py=view.top+point.y*view.scaleY;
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
        const wx=view.left+area.x*view.scale, wy=view.top+area.y*view.scaleY;
        if (wx>x-25 && wx<x+w+25 && wy>y-25 && wy<y+h+25) cost+=2200;
      }
      return {x,y,cost};
    });
    const best = positions.sort((a,b) => a.cost-b.cost)[0];
    card.style.left = best.x+"px";
    card.style.top = best.y+"px";
  }
  function dismiss({switching=false}={}) {
    if (layers.active) layers.choose(null);
    showRing(null);
    selected?.node.classList.remove("active");
    selected?.node.setAttribute("aria-pressed","false");
    selected = null;
    pinned = false;
    hoverPoint = null;
    sea.classList.remove("selected","following");
    card.classList.remove("east");
    byId("highlight").replaceChildren();
    card.hidden = true;
    if (previousView) {
      stopZoom();
      finishMove();
      if (switching) return;
      Object.assign(view,previousView);
      previousView=null;
      fit();
    }
  }
  function inspect(ship, pin, point) {
    if (selected === ship && (!pin || pinned)) {
      if (pin) closeMenus();
      return;
    }
    dismiss({switching:pin});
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
    if (pin) follow();
    else locateCard();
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
      // Keep the current camera when switching ships through the roster.
      if (button!=="fleet" || !pinned) dismiss();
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
      if (event.pointerType === "mouse" && !zoomMotion && !pointers.size && !menus.some(([,panel])=>!byId(panel).hidden)) {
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
    const entry = document.createElement("button");
    entry.className = "entry";
    entry.innerHTML = '<span class="sigil"></span><span></span><small></small>';
    entry.children[1].textContent = ship.name;
    styleShip(entry,ship);
    entry.onclick = () => inspect(ship,true);
    ship.pace = entry.lastElementChild;
    byId("fleetList").append(entry);
  }

  function finishMove() {
    cancelAnimationFrame(focusFrame);
    focusMove=null;
  }
  function follow() {
    stopZoom();
    // Switching directly between ships keeps the original free camera.
    if (!previousView) {
      previousView={x:view.x,y:view.y,zoom:view.zoom};
    }
    sea.classList.add("following");
    if (view.zoom>1 && !reduceMotion.matches) {
      focusMove={start:performance.now(),x:view.x,y:view.y};
    }
    fit();
    // The voyage clock only redraws once per second at normal speed.
    function move() {
      if (!focusMove) return;
      fit();
      if (focusMove) focusFrame=requestAnimationFrame(move);
    }
    if (focusMove) focusFrame=requestAnimationFrame(move);
  }
  // Resolve crowded icons in screen space only. Their measured positions and
  // nearest-neighbor distances always refer to the actual voyage.
  function placeMarkers() {
    const pinSize = ships[0].node.querySelector(".coin").offsetWidth;
    const minSpace = pinSize + 8;
    const margin = minSpace / 2;
    const inset=margin+5;
    const widthPx=sea.clientWidth;
    const bottom=sea.clientHeight-inset;
    const zoom=document.querySelector(".zoom").getBoundingClientRect();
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
      ship.sx = view.left + ship.pos.x * view.scale;
      ship.sy = view.top + ship.pos.y * view.scaleY;
      const {sx,sy}=ship;
      constrain(ship);
      ship.offscreen=ship.sx!==sx || ship.sy!==sy;
      ship.node.classList.toggle("edge",ship.offscreen);
      if (ship.offscreen) {
        ship.node.style.setProperty("--bearing",Math.atan2(sy-ship.sy,sx-ship.sx)+"rad");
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
    for (const ship of ships) {
      const x = ship.sx, y = ship.sy;
      ship.node.style.transform = "translate3d("+(x-22)+"px,"+(y-22)+"px,0)";
      // At close passes, put one name above and one below the two emblems.
      // Try the other side if a nearby ship or an existing name is in the way.
      const half = 5 + ship.name.length * 4;
      const fits = center => center > upper-6 && center < lower &&
        x >= half && x <= sea.clientWidth-half &&
        !ships.some(other => other !== ship && Math.abs(other.sx-x) < half+margin &&
          Math.abs(other.sy-center) < margin+10) &&
        !labels.some(label => Math.abs(label.x-x) < half+label.half && Math.abs(label.y-center) < 20);
      const gap = margin + 10;
      const above = !fits(y+gap);
      const center = above ? y-gap : y+gap;
      ship.tag.hidden = ship.offscreen || (above && !fits(center));
      ship.tag.classList.toggle("above", above);
      if (!ship.tag.hidden) labels.push({x, y:center, half});
    }
    // At phone scale a 34px shift can put a name over a different region.
    const shifts=view.scale<.5 ? [0] : [0,-34,34];
    for (const label of byId("places").children) {
      const box = label.getBBox();
      const left = view.left + box.x*view.scale;
      const top = view.top + box.y*view.scaleY;
      const right=left+box.width*view.scale, height=box.height*view.scaleY;
      const shift=shifts.find(dy=>{
        const y=top+dy;
        if (y+height>lower || (y<upper && (left<logo.right || right>nav.left))) return false;
        if (right>zoom.left && y<zoom.bottom && y+height>zoom.top) return false;
        return !ships.some(({sx,sy}) => sx>=left-40 && sx<=right+40 &&
            sy>=y-margin-20 && sy<=y+height+margin) &&
          !layers.symbols.some(p=>{
            const sx=view.left+p.x*view.scale,sy=view.top+p.y*view.scaleY;
            return sx>=left-20 && sx<=right+20 && sy>=y-20 && sy<=y+height+20;
          });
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
    return Math.max(1,WorldChart.width/fittedWidth());
  }
  function trackShip() {
    const {x,y}=selected.pos;
    // Following only pans. At the edge of the chart, stop panning and
    // let the ship move within the frame at the player's chosen scale.
    const aimY=upper+(lower-upper)*(compactScreen.matches ? .32 : .5);
    view.x=(width/2-x)*view.scale;
    view.y=(height/2-y)*view.scaleY+aimY-sea.clientHeight/2;
    if (focusMove) {
      const t=clamp((performance.now()-focusMove.start)/320,0,1);
      const blend=ease(t);
      for (const key of ["x","y"]) {
        view[key]=focusMove[key]+(view[key]-focusMove[key])*blend;
      }
      if (t===1) focusMove=null;
    }
  }
  function fit() {
    upper=header.offsetTop+header.offsetHeight+10;
    lower=footer.offsetTop-10;
    const baseWidth=fittedWidth();
    // Keep the painting between navigation and calendar across orientation
    // changes and as the timeline folds away.
    const baseHeight=baseWidth*WorldChart.height/WorldChart.width;
    const overviewZoom=clamp((lower-upper)/baseHeight,.4,.82);
    if (view.zoom===minZoom) view.zoom=overviewZoom;
    if (previousView?.zoom===minZoom) previousView.zoom=overviewZoom;
    minZoom=overviewZoom;
    const limit=maxZoom();
    view.zoom=clamp(view.zoom,minZoom,limit);
    const w=baseWidth*view.zoom, h=w*WorldChart.height/WorldChart.width;
    view.scale=w/width;
    view.scaleY=h/height;
    if (pinned && view.zoom>1) trackShip();
    const edgeX=Math.max(0,(w-sea.clientWidth)/2);
    const edgeY=Math.max(0,(h-sea.clientHeight)/2);
    view.x=clamp(view.x,-edgeX,edgeX);
    view.y=clamp(view.y,-edgeY,edgeY);
    view.left=(sea.clientWidth-w)/2+view.x;
    view.top=(sea.clientHeight-h)/2+view.y;
    if (view.zoom<1) {
      // Ease back to the window centre as zoom reaches the full-size view.
      const weight=ease((1-view.zoom)/(1-minZoom));
      view.top+=weight*(upper+lower-sea.clientHeight)/2;
    }
    world.style.width = w+"px";
    world.style.height = h+"px";
    world.style.transform = "translate("+view.left+"px,"+view.top+"px)";
    byId("zoomIn").disabled = view.zoom>=limit;
    byId("zoomOut").disabled = view.zoom<=minZoom;
    // The border stays registered to the painting. Fade the stars, mask and
    // reflected colour together, using the camera's actual intermediate zoom.
    const rim=ease(clamp((1.5-view.zoom)/(1.5-minZoom),0,1));
    world.style.setProperty("--rim",rim);
    world.classList.toggle("close-up",view.zoom>=1.5);
    sea.classList.toggle("zoomed",view.zoom>1);
    world.style.setProperty("--place-size",clamp(15*view.scale,10,22)/view.scale+"px");
    WorldChart.draw(view.left,view.top,w,h,sea.clientWidth,sea.clientHeight);
    layers.draw(elapsed,view.scale);
    placeMarkers();
    locateCard();
  }
  function applyZoom(target,x,y) {
    const zoom=clamp(target,minZoom,maxZoom());
    const ratio=zoom/view.zoom;
    if (!pinned) {
      view.x = view.x*ratio+(x-sea.clientWidth/2)*(1-ratio);
      view.y = view.y*ratio+(y-sea.clientHeight/2)*(1-ratio);
    }
    view.zoom = zoom;
    fit();
  }
  function stopZoom() {
    cancelAnimationFrame(zoomFrame);
    zoomMotion=null;
  }
  function zoomTick(now) {
    const m=zoomMotion;
    if (!m) return;
    const t=clamp((now-m.start)/m.duration,0,1);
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
    const to=clamp(target,minZoom,maxZoom());
    if (zoomMotion?.to===to) return;
    finishMove();
    if (reduceMotion.matches || to===view.zoom) {
      stopZoom();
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
  // Keep the exact fitted view as a stop between the buffer and close-ups.
  byId("zoomIn").onclick = () => zoomTo(intendedZoom()<1 ? 1 : intendedZoom()*1.5);
  byId("zoomOut").onclick = () => zoomTo(intendedZoom()>1 ? Math.max(1,intendedZoom()/1.5) : minZoom);
  byId("reset").onclick=()=>zoomTo(minZoom);
  sea.addEventListener("wheel", event => {
    if (event.target.closest(".panel")) return;
    event.preventDefault();
    const box = sea.getBoundingClientRect();
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? box.height : 1;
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
    const landmark=event.target.closest(".landmark");
    if (event.button!==0 || (!landmark && event.target.closest("a,button,.panel,#signs"))) return;
    stopZoom();
    if (pointers.size) {
      if (landmarkPress) landmarkPress.moved=true;
    } else {
      landmarkPress=landmark && {touch:event.pointerType==="touch",x:event.clientX,y:event.clientY,moved:false};
    }
    // A second finger turns a potential tap into a pinch. Wait for release
    // before leaving follow mode so the gesture can zoom around the ship.
    if (landmark) {
      waterTap=null;
    } else if (pinned && event.pointerType==="touch") {
      waterTap=pointers.size ? null : {id:event.pointerId,x:event.clientX,y:event.clientY};
    } else {
      dismiss();
    }
    closeMenus();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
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
        view.x += after.x-before.x;
        view.y += after.y-before.y;
      }
      if (before.distance) {
        const box = sea.getBoundingClientRect();
        // Direct manipulation must keep the chart attached to both fingers.
        finishMove();
        applyZoom(view.zoom*after.distance/before.distance,after.x-box.left,after.y-box.top);
      } else if (!pinned) fit();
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
    if (event.type==="pointerup" && waterTap?.id===event.pointerId && pinned) dismiss();
    waterTap=null;
    if (!pointers.size) sea.classList.remove("dragging");
  };
  sea.onpointerleave = event => {
    if (event.pointerType==="mouse" && !pinned && !layers.active && !card.contains(event.relatedTarget)) dismiss();
  };
  document.addEventListener("keydown", event => {
    if (event.key==="Escape") {
      hideLandmark();
      dismiss();
      closeMenus();
    }
  });

  function render(days) {
    elapsed = days;
    const frame=frameAt(days);
    for (const [i,ship] of ships.entries()) {
      const prior = ship.pos;
      ship.pos = frame.positions[i];
      if (ringShip===ship) moveRing();
      const pace=percentage(ship.pos.rate);
      if (ship.pace.textContent!==pace) {
        ship.pace.textContent=pace;
        ship.node.classList.toggle("delayed",ship.pos.rate<.995);
      }
      if (prior?.lap !== ship.pos.lap || prior?.detour !== ship.pos.detour) {
        if (selected === ship) showRoute(ship);
      }
    }
    if (selected) updateNearest();
    if (pinned) {
      fit();
      return;
    }
    layers.draw(days,view.scale);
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
  influence.classList.toggle("debug",params.get("debug")==="1");
  updateLayers();
  if (bookmarked) preview(yearOffset*clock.yearLength+startDay-1);
  else timeline.live();
  fit();
  const focusShip=ships.find(ship=>ship.id===params.get("ship"));
  if (focusShip) {
    inspect(focusShip,true);
  } else if (school) selectField(school.id);
  const resize=new ResizeObserver(fit);
  for (const target of [sea,header,footer]) resize.observe(target);
})();
