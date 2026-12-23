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
    let mode,rate=1,frame,lastFrame,elapsed=0,lastRealDate,liveDay,drag,dragged=false;
    function markToday(now=nowDays()) {
      const day=mod(Math.floor(now),YEAR)+1;
      if (day===liveDay) return;
      liveDay=day;
      track.style.setProperty("--today",at(day));
      const text="Return to today · Day "+day+" · "+dateText.format(realTime(now));
      today.title=text;
      today.setAttribute("aria-label",text);
      placeTicks();
    }
    function placeTicks() {
      const width=track.clientWidth;
      const interval=width<180 ? 180 : width<305 ? 90 : width<515 ? 60 : 30;
      for (const {label,day} of ticks) {
        const major=day===1 || day===YEAR || (day%interval===0 && day<=YEAR-interval*.7);
        const nearToday=Math.abs(day-liveDay)*width/(YEAR-1)<40;
        label.hidden=!major || (nearToday && day!==1 && day!==YEAR);
        label.classList.toggle("outside",nearToday);
      }
    }
    new ResizeObserver(placeTicks).observe(track);
    function show(days) {
      elapsed=days;
      const whole=Math.floor(days), day=mod(whole,YEAR)+1;
      const stamp=Math.floor(realTime(days)/DAY)*DAY;
      if (stamp!==lastRealDate) {
        const year=clock.epochYear+Math.floor(whole/YEAR);
        get("year").textContent="Year "+year+" NG";
        get("day").textContent="Day "+day;
        get("realLabel").textContent=dateText.format(stamp);
        date.value=new Date(stamp).toISOString().slice(0,10);
        scrub.value=day;
        scrub.setAttribute("aria-valuetext","Day "+day+" of 365, year "+year+" NG, "+dateText.format(stamp));
        lastRealDate=stamp;
      }
      // Interpolate between ticks during playback while keeping the last day on the rail.
      const progress=mode==="playing" ? Math.min(YEAR,day+days-whole) : day;
      track.style.setProperty("--at",at(progress));
      render(days);
    }
    function setMode(next) {
      cancelAnimationFrame(frame);
      mode=footer.dataset.mode=next;
      const playing=mode==="playing";
      const action=playing ? "Pause" : "Play";
      const direction=rate<0 ? "backward" : "forward";
      const label=action+" "+direction+" at "+Math.abs(rate)+"×";
      thumb.querySelector("use").setAttribute("href",playing ? "#pause" : "#play");
      thumb.setAttribute("aria-label",label);
      thumb.title=label+" · Drag to change day";
      get("motion").textContent=playing ? (rate<0 ? "−" : "")+Math.abs(rate)+"×" : mode==="live" ? "Live" : "Paused";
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
      if (mode!=="paused") setMode("paused");
      show(days);
    }
    function toggle() {
      if (mode==="playing") {
        advance(performance.now());
        preview(elapsed);
      } else setMode("playing");
    }
    function live() {
      rate=1;
      setMode("live");
      const now=nowDays();
      markToday(now);
      show(now);
    }
    for (const arrow of arrows) {
      arrow.onclick=()=>{
        if (mode==="playing") advance(performance.now());
        rate=Number(arrow.dataset.rate);
        setMode("playing");
      };
    }
    today.onclick=live;
    thumb.onclick=e=>{
      if (!e.detail || !dragged) toggle();
    };
    scrub.oninput=()=>preview(Math.floor(elapsed/YEAR)*YEAR+Number(scrub.value)-1);
    scrub.onkeydown=event=>{
      if (event.key===" ") {event.preventDefault();if(!event.repeat) toggle();}
    };
    date.onchange=()=>{
      if (date.validity.valid && Number.isFinite(date.valueAsNumber)) preview(fromTime(date.valueAsNumber));
    };

    // The thumb is both a button and a grab handle. Freeze it at pointer-down
    // so a fast-moving handle can't slip out from under a click.
    thumb.onpointerdown=e=>{
      if (e.button!==0 || drag) return;
      dragged=false;
      const wasPlaying=mode==="playing";
      if (wasPlaying) { advance(performance.now()); cancelAnimationFrame(frame); }
      drag={id:e.pointerId,x:e.clientX,initial:elapsed,wasPlaying};
      thumb.setPointerCapture(e.pointerId);
    };
    thumb.onpointermove=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x;
      if (!dragged && Math.abs(dx)<4) return;
      dragged=true;
      const year=Math.floor(drag.initial/YEAR)*YEAR;
      const day=Math.round(drag.initial-year+dx/track.clientWidth*(YEAR-1));
      preview(year+Math.max(0,Math.min(YEAR-1,day)));
    };
    thumb.onpointerup=thumb.onpointercancel=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      if (!dragged && drag.wasPlaying) {
        lastFrame=performance.now();
        frame=requestAnimationFrame(tick);
      }
      drag=null;
    };
    function refresh() {
      if (document.hidden) return;
      const now=nowDays();
      markToday(now);
      if (mode==="live" && !drag) show(now);
    }
    document.addEventListener("visibilitychange",()=>{lastFrame=performance.now(); refresh()});
    setInterval(refresh,1000);
    markToday();
    return {live, preview};
  }
  return {clock,create};
})();
