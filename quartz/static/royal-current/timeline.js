// The chart always has 365 days. Feb 28 and 29 share day 59 in leap years,
// so the voyage stays continuous and March 1 is always day 60.
const SailingTimeline = (() => {
  "use strict";
  const DAY=86400000, YEAR=365, startYear=2026;
  const mod=(x,n)=>((x%n)+n)%n;
  const leap=year=>new Date(Date.UTC(year,1,29)).getUTCMonth()===1;
  function realTime(days) {
    const year=startYear+Math.floor(days/YEAR);
    const day=mod(days,YEAR);
    const extra=leap(year) ? Math.max(0,Math.min(1,day-58)) : 0;
    return Date.UTC(year,0,1)+(day+extra)*DAY;
  }
  function fromTime(stamp) {
    const year=new Date(stamp).getUTCFullYear();
    const day=(stamp-Date.UTC(year,0,1))/DAY;
    const extra=leap(year) ? Math.max(0,Math.min(1,(day-58)/2)) : 0;
    return (year-startYear)*YEAR+day-extra;
  }
  const clock=Object.freeze({epoch:Date.UTC(startYear,0,1),epochYear:729,yearLength:YEAR,
    daysPerRealDay:1, realTime, fromTime});

  // Use the player's local date. Interpolate from midnight to midnight so
  // daylight saving changes do not make a ship double back or jump forward.
  function nowDays() {
    const now=new Date(), y=now.getFullYear(), m=now.getMonth(), d=now.getDate();
    const start=new Date(y,m,d).getTime(), end=new Date(y,m,d+1).getTime();
    return fromTime(Date.UTC(y,m,d)+DAY*(now-start)/(end-start));
  }

  function create(render) {
    const get=id=>document.getElementById(id);
    const footer=document.querySelector("footer"), track=footer.querySelector(".timeline");
    const scrub=get("scrub"), thumb=get("playback"), today=get("today"), date=get("realDate");
    const toggle=get("timelineToggle"), hint=get("timeHint");
    let hintTimeout;
    function feedback(message) {
      clearTimeout(hintTimeout);
      hint.textContent=message;
      hintTimeout=setTimeout(()=>{hint.textContent="";},2600);
    }
    const mobile=matchMedia("(pointer: coarse), (max-width: 760px)");
    function setExpanded(expanded) {
      document.body.classList.toggle("timeline-closed",!expanded);
      toggle.setAttribute("aria-expanded",String(expanded));
      toggle.setAttribute("aria-label",expanded ? "Hide timeline" : "Show timeline");
    }
    toggle.onclick=()=>setExpanded(toggle.getAttribute("aria-expanded")!=="true");
    mobile.addEventListener("change",()=>{if (!mobile.matches) setExpanded(true);});
    const arrows=Array.from(footer.querySelectorAll("[data-rate]"));
    const dateText=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
    const at=day=>((day-1)/(YEAR-1)*100)+"%";
    const ticks=[1,30,60,90,120,150,180,210,240,270,300,330,365].map(day=>{
      const label=document.createElement("span");
      label.textContent=day;
      label.style.left=at(day);
      track.querySelector(".ticks").append(label);
      return {label,day};
    });
    let mode,rate=0,frame,lastFrame,elapsed=0,lastRealDate,liveDay,drag;
    let offsetMs=0;
    function markToday(now=nowDays()) {
      const day=mod(Math.floor(now),YEAR)+1;
      if (day===liveDay) return;
      liveDay=day;
      track.style.setProperty("--today",at(day));
      const text="Jump to current time · Day "+day+" · "+dateText.format(realTime(now));
      today.title=text;
      today.setAttribute("aria-label",text);
      placeTicks();
    }
    function placeTicks() {
      const width=track.clientWidth;
      const interval=width<180 ? 180 : width<305 ? 90 : width<515 ? 60 : 30;
      // Keep the button on screen near New Year. Its pointer stays on today.
      const anchor=(liveDay-1)*width/(YEAR-1);
      const x=Math.max(26,Math.min(width-26,anchor));
      track.style.setProperty("--shift",x-anchor+"px");
      const clearance=today.offsetWidth/2+16;
      for (const {label,day} of ticks) {
        const major=day===1 || day===YEAR || (day%interval===0 && day<=YEAR-interval*.7);
        const nearToday=Math.abs((day-1)*width/(YEAR-1)-x)<clearance;
        const end=day===1 || day===YEAR;
        label.hidden=!major || (nearToday && !end);
        if (end) {
          // Always show the limits of the scale, even on New Year's Day.
          label.style.left=nearToday ? x+(day===1 ? -clearance : clearance)+"px" : at(day);
          label.classList.toggle("outside",nearToday);
        }
      }
    }
    new ResizeObserver(placeTicks).observe(track);
    function show(days) {
      // Use one timestamp for the day, date and pointer. Frame increments
      // can otherwise land a fraction of a millisecond before midnight.
      const instant=Math.round(realTime(days));
      elapsed=days=fromTime(instant);
      const whole=Math.floor(days), day=mod(whole,YEAR)+1;
      const stamp=Math.floor(instant/DAY)*DAY;
      if (stamp!==lastRealDate) {
        const year=clock.epochYear+Math.floor(whole/YEAR);
        get("year").textContent="Year "+year+" NG";
        get("day").textContent="Day "+day;
        get("foldDay").textContent="Day "+day;
        get("realLabel").textContent=dateText.format(stamp);
        date.value=new Date(stamp).toISOString().slice(0,10);
        scrub.value=day;
        scrub.setAttribute("aria-valuetext","Day "+day+" of 365, year "+year+" NG, "+dateText.format(stamp));
        lastRealDate=stamp;
      }
      // Keep the exact position between days when switching back to real time.
      const progress=Math.min(YEAR,day+days-whole);
      track.style.setProperty("--at",at(progress));
      render(days);
    }
    function setMode(next, speed=0) {
      cancelAnimationFrame(frame);
      rate=speed;
      mode=footer.dataset.mode=next;
      const playing=mode==="playing";
      const label=playing ? "Return to normal speed here" : "Drag to change day";
      thumb.setAttribute("aria-label",label);
      thumb.title=label+(playing ? " (Space)" : "")+" · ← and → move one day";
      today.querySelector("span").textContent=mode==="live" ? "Live now" : "Jump to now";
      placeTicks();
      if (playing) feedback((rate>0 ? "Forward" : "Rewind")+" · "+Math.abs(rate)+" days per second");
      else if (hint.textContent) feedback("");
      for (const arrow of arrows) {
        const r=Number(arrow.dataset.rate);
        const active=playing && r*rate>0 && Math.abs(r)<=Math.abs(rate);
        arrow.classList.toggle("active",active);
        arrow.setAttribute("aria-pressed",String(playing && r===rate));
      }
      lastFrame=performance.now();
      if (playing) frame=requestAnimationFrame(tick);
    }
    function advance(time) {
      if (time<=lastFrame) return;
      show(elapsed+(time-lastFrame)*rate/1000);
      lastFrame=time;
    }
    function tick(time) {
      if (mode!=="playing") return;
      advance(time);
      frame=requestAnimationFrame(tick);
    }
    function preview(days) {
      // A chosen moment is its own running clock. Use elapsed wall time so it
      // keeps advancing even if the tab sleeps or the browser throttles timers.
      offsetMs=realTime(days)-Date.now();
      if (mode!=="realtime") setMode("realtime");
      show(days);
    }
    function realTimeHere() {
      if (mode==="playing") {
        preview(elapsed);
        feedback("Normal speed from here");
      }
    }
    function live() {
      offsetMs=0;
      setMode("live");
      const now=nowDays();
      markToday(now);
      show(now);
    }
    for (const arrow of arrows) {
      arrow.onclick=()=>{
        if (mode==="playing") advance(performance.now());
        else refresh();
        setMode("playing",Number(arrow.dataset.rate));
      };
    }
    today.onclick=()=>{
      live();
      feedback("Following the current time");
    };
    thumb.onclick=realTimeHere;
    thumb.setAttribute("aria-keyshortcuts","Space");
    scrub.oninput=()=>preview(Math.floor(elapsed/YEAR)*YEAR+Number(scrub.value)-1);
    scrub.setAttribute("aria-keyshortcuts","ArrowLeft ArrowRight");
    // Step the running voyage, including its fractional day. The range itself
    // would stop at the ends of the year and reset the time to midnight.
    function stepDay(delta) {
      preview(elapsed+delta);
    }
    for (const button of footer.querySelectorAll("[data-step]")) {
      button.onclick=()=>stepDay(Number(button.dataset.step));
    }
    document.addEventListener("keydown",event=>{
      if (drag || event.defaultPrevented || event.isComposing ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const target=event.target===document ? document.body : event.target;
      if (target.isContentEditable || (target!==scrub && target.matches("input,select,textarea"))) return;
      if (event.key==="ArrowLeft" || event.key==="ArrowRight") {
        event.preventDefault();
        stepDay(event.key==="ArrowLeft" ? -1 : 1);
      } else if (event.key===" ") {
        // A speed button stays focused after a click. Swallow its native Space
        // activation so releasing the key cannot start playback again.
        if (mode!=="playing" && target.closest("button,a[href]") && target!==thumb && !target.matches("[data-rate]")) return;
        event.preventDefault();
        realTimeHere();
      }
    });
    date.onchange=()=>{
      if (date.validity.valid && Number.isFinite(date.valueAsNumber)) preview(fromTime(date.valueAsNumber));
    };

    // Leave fast motion on contact, before the handle can slide out of reach.
    thumb.onpointerdown=e=>{
      if (e.button!==0 || drag) return;
      realTimeHere();
      drag={id:e.pointerId,x:e.clientX,initial:elapsed,moved:false};
      thumb.setPointerCapture(e.pointerId);
    };
    thumb.onpointermove=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x;
      if (!drag.moved && Math.abs(dx)<4) return;
      drag.moved=true;
      const year=Math.floor(drag.initial/YEAR)*YEAR;
      const day=Math.round(Math.min(YEAR-1,drag.initial-year)+dx/track.clientWidth*(YEAR-1));
      drag.target=year+Math.max(0,Math.min(YEAR-1,day));
      preview(drag.target);
    };
    thumb.onpointerup=thumb.onpointercancel=thumb.onlostpointercapture=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      if (drag.moved) preview(drag.target);
      drag=null;
    };
    function refresh() {
      if (document.hidden) return;
      const now=nowDays();
      markToday(now);
      if (mode==="live") show(now);
      if (mode==="realtime") show(fromTime(Date.now()+offsetMs));
    }
    document.addEventListener("visibilitychange",()=>{lastFrame=performance.now(); refresh()});
    setInterval(refresh,1000);
    markToday();
    return {live, preview};
  }
  return {clock,create};
})();
