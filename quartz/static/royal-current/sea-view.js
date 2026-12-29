// Visible weather and fish interpolate at the playhead. The ship clock still
// evaluates encounters every six hours whether these layers are drawn or not.
(() => {
  "use strict";
  const types={gale:"wind",heavy:"rain",offshore:"pelagic",riptide:"rapids"};
  const bearings=["east","southeast","south","southwest","west","northwest","north","northeast"];
  const stages={spawning:"Spawning",feeding:"Feeding",outbound:"Swimming to",return:"Returning to"};
  const byId=id=>document.getElementById(id);
  function create({environment,clock,svg,dateLabel,select,preview,view}) {
    const sky=WeatherSky.create(byId("weatherSky"),view);
    const swimmers=Shoals.create(byId("fishWater"),byId("specimen"),view);
    const shapes=byId("weatherField"), signs=byId("signs"), note=byId("seaNote");
    const track=byId("migrationTrack");
    const nodes=new Map();
    let active, lastDay, trace, lastSource, symbols=[];
    const schools=Migration.schools;
    const portrait=matchMedia("(max-width:640px) and (orientation:portrait)");
    const kindOf=s=>s.offshore ? "offshore" : s.id==="riptide" ? "riptide" : "shoal";
    const fishClass=s=>s.id==="riptide" ? "shoal riptide" : kindOf(s);
    const set=(id,value)=>{
      const node=byId(id);
      if (node.textContent!==value) node.textContent=value;
    };
    for (const s of schools) {
      const button=document.createElement("button");
      button.className=fishClass(s);
      const icon=svg("svg",{"aria-hidden":"true"});
      icon.append(svg("use",{href:"#"+(types[kindOf(s)]||"shoal")}));
      button.append(icon,s.label);
      button.onclick=()=>select(s.id);
      byId("schoolList").append(button);
    }
    function choose(id) {
      active=id;
      note.hidden=!id;
      const school=schools.some(s=>s.id===id);
      note.classList.toggle("fish-note",school);
      byId("noteKey").hidden=school && id!=="riptide";
      swimmers.select(id);
      byId("seasons").replaceChildren();
      track.style.display="none";
      byId("sea").classList.remove("tracking");
      if (trace) {
        trace=null;
        byId("swum").removeAttribute("d");
        byId("swimming").removeAttribute("d");
      }
      for (const [key,{sign,zone}] of nodes) {
        sign.classList.toggle("chosen",id===key);
        zone.classList.toggle("chosen",id===key);
      }
    }
    function make(p,kind) {
      const fish=!!p.stage, icon=types[kind]||kind;
      const classes=fish?fishClass(p):kind;
      const zone=svg(p.phase===undefined?"ellipse":"path",{class:classes});
      shapes.append(zone);
      const sign=svg("g",{class:classes,tabindex:0,role:"button","data-id":p.id,
        "aria-label":p.label+(p.name?" "+p.name:"")});
      // Show the exact encounter boundary only while inspecting its marker.
      zone.classList.add("reach");
      const inspect=()=>zone.classList.toggle("inspecting",sign.matches(":hover,:focus-visible"));
      for (const event of ["pointerenter","pointerleave","focus","blur"]) sign.addEventListener(event,inspect);
      const title=svg("title",{});
      title.textContent=sign.getAttribute("aria-label");
      sign.append(title,svg("circle",{r:fish?14:13}),
        svg("use",{href:"#"+icon,x:-11,y:-11,width:22,height:22}));
      if(fish)sign.prepend(svg("circle",{r:19,class:"hit"}));
      sign.onclick=()=>select(p.id);
      sign.onkeydown=e=>{
        if (e.key==="Enter" || e.key===" ") { e.preventDefault(); select(p.id); }
      };
      signs.append(sign);
      const item={sign,zone};
      nodes.set(p.id,item);
      return item;
    }
    function symbolPoint(p) {
      const scale=view.scale;
      const size=Math.min(1.25,Math.max(.74,scale))*(.55+.45*(p.strength??1))/scale;
      // Leave the eye clear. Move the button inland at the southern rim.
      const offset=p.stage ? Math.min(p.ry,Math.max(.8*p.ry,22*size)) :
        p.kind==="cyclone" ? Math.min(p.ry*.65,Math.max(p.ry*.32,37*size)) : 0;
      const edge=ROYAL_ROUTES.height-p.y-15*size;
      const y=p.y+(p.stage ? Math.min(offset,edge) : offset>edge ? -offset : offset);
      return {x:p.x,y,size};
    }
    function plot(p) {
      const kind=p.kind||kindOf(p);
      const {sign,zone}=nodes.get(p.id)||make(p,kind);
      const strength=p.strength??1;
      if (p.phase!==undefined) {
        zone.setAttribute("d",SeaConditions.outline(p));
      } else {
        zone.setAttribute("cx",p.x);
        zone.setAttribute("cy",p.y);
        zone.setAttribute("rx",p.rx);
        zone.setAttribute("ry",p.ry);
      }
      sign.style.opacity=Math.min(1,strength*1.6);
      const {x,y,size}=symbolPoint(p);
      sign.setAttribute("transform","translate("+x+" "+y+") scale("+size+")");
      if(kind==="gale"){
        const degrees=p.angle*180/Math.PI;
        sign.lastElementChild.setAttribute("transform","rotate("+degrees+") scale("+Math.sign(p.vx)+" 1)");
      }
      sign.classList.toggle("chosen",p.id===active);
      return {x,y};
    }
    // Keep the simulated loop, including its wander and periods spent in
    // feeding grounds. A selected school changes course a little every year.
    function trail(p,t) {
      const year=Math.floor(t/clock.yearLength), start=year*clock.yearLength;
      const xy=q=>q.x.toFixed(1)+" "+q.y.toFixed(1);
      if (!trace || trace.id!==p.id || trace.year!==year) {
        const i=schools.findIndex(s=>s.id===p.id);
        const points=[], stops=[];
        let previous;
        // Read the actual half-day transitions, including current and kelp
        // delays. Selecting a date jumps to that watch, even after midday.
        byId("seasons").replaceChildren();
        for (let k=0;k<clock.yearLength;k+=.5) {
          const q=environment.fishAt(start+k)[i];
          points.push(xy(q));
          if (previous && previous!==q.stage) {
            const action={outbound:"Depart",spawning:"Spawn",feeding:"Feed",return:"Return"}[q.stage];
            const button=document.createElement("button"), text=document.createElement("span");
            text.textContent="Day "+(Math.floor(k)+1);
            button.append(action,text);
            button.onclick=()=>preview(start+k);
            button.title=action+" · "+q.destination+" · "+text.textContent;
            byId("seasons").append(button);
            stops.push({time:k,button});
          }
          previous=q.stage;
        }
        points.push(xy(environment.fishAt(start+clock.yearLength)[i]));
        trace={id:p.id,year,points,stops};
        track.setAttribute("class",fishClass(p));
        track.style.display="";
        byId("sea").classList.add("tracking");
        lastDay=null;
      }
      const position=(t-start)*2;
      if (lastDay!==Math.floor(position)) {
        lastDay=Math.floor(position);
        const index=trace.stops.findLastIndex(s=>s.time<=position/2);
        trace.stops.forEach(({button},i)=>button.setAttribute("aria-current",String(index===i)));
        trace.past="M "+trace.points.slice(0,lastDay+1).join(" L ")+" L ";
        trace.ahead=" L "+trace.points.slice(lastDay+1).join(" L ");
      }
      byId("swum").setAttribute("d",trace.past+xy(p));
      byId("swimming").setAttribute("d","M "+xy(p)+trace.ahead);
    }
    function describe(p,t) {
      // Put the panel on the opposite shore. On portrait displays it takes
      // the roster's place instead, leaving the whole sea visible.
      const pos=MapPortals.project(view.left+p.x*view.scale,view.top+p.y*view.scaleY);
      const side=portrait.matches ? pos.y-view.centerY : pos.x-innerWidth/2;
      // A foraging school on the middle seam shouldn't flick the card
      // between two shores every time it turns around.
      if(!trace || Math.abs(side)>(portrait.matches?12:48))note.classList.toggle("west",side>0);
      set("noteName",p.label+(p.name?" "+p.name:""));
      if (p.stage) {
        trail(p,t);
        const hardy=p.id==="riptide";
        set("noteKind",hardy?"Maelstrom migration":p.offshore?"Large offshore fish":"Seasonal migration");
        const travelling=p.stage==="outbound" || p.stage==="return";
        set("noteStage",stages[p.stage]+(travelling?" ":" · ")+p.destination);
        const conditions=[];
        if (hardy && travelling) conditions.push("Fighting the Royal Current");
        else if (travelling && Math.abs(p.flow)>.25) conditions.push(p.flow>0?"Riding the Royal Current":"Swimming against the Royal Current");
        if (p.kelp>.25) conditions.push(travelling?"Slowed by kelp":"Among the kelp");
        set("noteDetail",conditions.join(" · ") || (travelling?"Crossing open water":"Staying near the grounds"));
        set("noteKey",hardy?"Broad shoulders and a powerful tail drive these fish against the current. Mind their jaws when hauling a net.":"");
      } else {
        const recorded=p.kind==="cyclone";
        set("noteKind",recorded?"Historical track":"Drifting weather");
        const state=p.strength>=.99?"At full strength":p.age<p.duration/2?"Building":"Fading";
        const loss=Math.round((1-p.factor)*100);
        const impact=p.factor===0?"Ships halt":loss ? "Ships slow by "+loss+"%" : "Little effect on ships";
        if (p.kind==="gale") {
          const toward=bearings[(Math.round(Math.atan2(p.vy,p.vx)*4/Math.PI)+8)%8];
          const amount=Math.round(p.galeBoost*100)+"%";
          set("noteStage",state+" · Blowing "+toward);
          set("noteDetail","Tailwind +"+amount+" · Headwind −"+amount);
        } else {
          set("noteStage",recorded?impact:state+" · "+impact);
          set("noteDetail",recorded ? Math.round(p.knots)+" kt at storm center" :
            "Drifting "+(p.vx>0?"east":"west")+" · Day "+(Math.floor(p.age)+1)+" of "+Math.ceil(p.duration));
        }
        set("noteKey",recorded?"NOAA IBTrACS · Estimated reach":
          "Pacific source · "+dateLabel(p.sourceDate)+"\n"+p.rain.toFixed(1)+" mm rain · "+Math.round(p.wind)+" km/h peak wind · "+Math.round(p.temp)+" °C");
      }
    }
    function draw(t) {
      const weather=byId("showWeather").checked, fish=byId("showFish").checked;
      if (!weather && !fish && !nodes.size && !active) return;
      const field=environment.at(t,{weather,fish});
      sky.draw(field.areas,field.storms);
      swimmers.draw(field.shoals);
      if (weather && field.sourceDate && field.sourceDate!==lastSource) {
        lastSource=field.sourceDate;
        const span=window.PACIFIC;
        set("dataDate",(field.snapshot?"Pacific model · ":"Replay · ")+dateLabel(field.sourceDate));
        set("sourceInfo",field.snapshot
          ? "Pacific model through "+dateLabel(span.live.end)+". Last refresh "+dateLabel(span.live.issued)+"."
          : "Replaying "+dateLabel(field.sourceDate)+" from the "+span.start.slice(0,4)+"–"+span.end.slice(0,4)+" Pacific archive.");
      }
      symbols=[];
      const visible=new Set();
      for (const item of [...field.areas,...field.storms,...field.shoals]) {
        visible.add(item.id);
        symbols.push(plot(item));
        if (active===item.id) describe(item,t);
      }
      for (const [id,item] of nodes) if (!visible.has(id)) {
        item.zone.remove();
        item.sign.remove();
        nodes.delete(id);
      }
      if (active && !visible.has(active)) choose(null);
    }
    return {choose,draw,symbolPoint,get active(){return active;},get tracking(){return !!trace;},get symbols(){return symbols;}};
  }
  window.SeaView={create};
})();
