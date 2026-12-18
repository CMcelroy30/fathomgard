// Visible weather and fish interpolate at the playhead. The ship clock still
// evaluates encounters every six hours whether these layers are drawn or not.
(() => {
  "use strict";
  const types={gale:"wind",heavy:"rain",offshore:"pelagic"};
  const stages={spawning:"Spawning",feeding:"Feeding",outbound:"Swimming to",return:"Returning to"};
  const byId=id=>document.getElementById(id);
  function create({environment,clock,svg,dateLabel,select,preview}) {
    const shapes=byId("weatherField"), signs=byId("signs"), note=byId("seaNote");
    const track=byId("migrationTrack");
    const nodes=new Map();
    let active, lastDay, trace, lastSource, symbols=[];
    const schools=Migration.schools;
    const kindOf=s=>s.offshore ? "offshore" : "shoal";
    const set=(id,value)=>{
      const node=byId(id);
      if (node.textContent!==value) node.textContent=value;
    };
    for (const s of schools) {
      const button=document.createElement("button");
      button.className=kindOf(s);
      const icon=svg("svg",{"aria-hidden":"true"});
      icon.append(svg("use",{href:s.offshore?"#pelagic":"#shoal"}));
      button.append(icon,s.label);
      button.onclick=()=>select(s.id);
      byId("schoolList").append(button);
    }
    function choose(id) {
      active=id;
      note.hidden=!id;
      byId("seasons").replaceChildren();
      track.style.display="none";
      byId("sea").classList.remove("tracking");
      if (trace) {
        trace=null;
        byId("swum").removeAttribute("d");
        byId("swimming").removeAttribute("d");
      }
      for (const [key,{sign}] of nodes) sign.classList.toggle("chosen",id===key);
    }
    // Sparse brush marks distinguish wind, precipitation and snow on the
    // chart. Their motion follows the playhead, including reverse scrubs.
    function texture(p) {
      const wind=p.kind==="gale", snow=p.kind==="frost";
      const count=wind ? 13 : p.kind==="heavy" ? 53 : 32;
      let d="";
      for (let i=1;i<=count;i++) {
        const angle=i*2.4+p.station;
        const r=Math.sqrt(i/count)*.68;
        const x=p.rx*r*Math.cos(angle), y=p.ry*r*Math.sin(angle);
        const phase=p.age*(wind?1.55:2.2)+i*4.7;
        const wave=Math.sin(phase);
        const length=(1+.65*wave)*p.strength;
        d+="M"+(x+(wind?9:2)*wave*Math.sign(p.vx)).toFixed(1)+" "+(y+(wind?1:5)*wave).toFixed(1);
        if (wind) d+="q"+(length*11).toFixed(1)+" "+(3*Math.cos(phase)).toFixed(1)+" "+(length*21).toFixed(1)+" 0";
        else if (snow) d+="l.2 .2";
        else d+="l"+(length*Math.sign(p.vx)*1.7).toFixed(1)+" "+(length*4).toFixed(1);
      }
      return d;
    }
    function make(p,kind) {
      const fish=!!p.stage, icon=types[kind]||kind;
      const zone=svg(p.phase===undefined?"ellipse":"path",{class:kind});
      shapes.append(zone);
      let marks;
      if (p.phase!==undefined) {
        marks=svg("path",{class:kind+" marks"});
        shapes.append(marks);
      }
      const sign=svg("g",{class:kind,tabindex:0,role:"button","data-id":p.id,
        "aria-label":p.label+(p.name?" "+p.name:"")});
      const title=svg("title",{});
      title.textContent=sign.getAttribute("aria-label");
      sign.append(title,svg("circle",{r:fish?15:13}),
        svg("use",{href:"#"+icon,x:-11,y:-11,width:22,height:22}));
      sign.onclick=()=>select(p.id);
      sign.onkeydown=e=>{
        if (e.key==="Enter" || e.key===" ") { e.preventDefault(); select(p.id); }
      };
      signs.append(sign);
      const item={sign,zone,marks};
      nodes.set(p.id,item);
      return item;
    }
    function plot(p,scale) {
      const kind=p.kind||kindOf(p);
      const {sign,zone,marks}=nodes.get(p.id)||make(p,kind);
      const strength=p.strength??1;
      if (p.phase!==undefined) {
        zone.setAttribute("d",SeaConditions.outline(p));
        zone.style.opacity=strength;
        marks.style.opacity=strength;
        marks.setAttribute("transform","translate("+p.x+" "+p.y+") rotate("+(p.angle*180/Math.PI)+")");
        marks.setAttribute("d",texture(p));
      } else {
        zone.setAttribute("cx",p.x);
        zone.setAttribute("cy",p.y);
        zone.setAttribute("rx",p.rx);
        zone.setAttribute("ry",p.ry);
      }
      sign.style.opacity=Math.min(1,strength*1.6);
      const size=Math.min(1.25,Math.max(.74,scale))*(.55+.45*strength)/scale;
      sign.setAttribute("transform","translate("+p.x+" "+p.y+") scale("+size+")");
      sign.classList.toggle("chosen",p.id===active);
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
        track.setAttribute("class",kindOf(p));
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
      note.classList.toggle("west",p.x>ROYAL_ROUTES.width/2);
      set("noteName",p.label+(p.name?" "+p.name:""));
      if (p.stage) {
        trail(p,t);
        set("noteKind",p.offshore?"Large offshore fish":"Seasonal migration");
        const travelling=p.stage==="outbound" || p.stage==="return";
        set("noteStage",stages[p.stage]+(travelling?" ":" · ")+p.destination);
        const conditions=[];
        if (travelling && Math.abs(p.flow)>.25) conditions.push(p.flow>0?"Riding the Royal Current":"Swimming against the Royal Current");
        if (p.kelp>.25) conditions.push(travelling?"Slowed by kelp":"Among the kelp");
        set("noteDetail",conditions.join(" · ") || (travelling?"Crossing open water":"Staying near the grounds"));
        set("noteKey","Solid line so far this year · Dots ahead");
      } else {
        const recorded=p.kind==="cyclone";
        set("noteKind",recorded?"Historical track":"Drifting weather");
        const state=p.strength>=.99?"At full strength":p.age<p.duration/2?"Building":"Fading";
        const loss=Math.round((1-p.factor)*100);
        const impact=p.factor===0?"Ships halt":loss ? "Ships slow by "+loss+"%" : "Little effect on ships";
        set("noteStage",recorded?impact:state+" · "+impact);
        set("noteDetail",recorded ? Math.round(p.knots)+" kt at storm center" :
          "Drifting "+(p.vx>0?"east":"west")+" · Day "+(Math.floor(p.age)+1)+" of "+Math.ceil(p.duration));
        set("noteKey",recorded?"NOAA IBTrACS · Estimated reach":
          "Pacific source · "+dateLabel(p.sourceDate)+"\n"+p.rain.toFixed(1)+" mm rain · "+Math.round(p.wind)+" km/h peak wind · "+Math.round(p.temp)+" °C");
      }
    }
    function draw(t,scale) {
      const weather=byId("showWeather").checked, fish=byId("showFish").checked;
      if (!weather && !fish && !nodes.size && !active) return;
      const field=environment.at(t,{weather,fish});
      if (weather && field.sourceDate && field.sourceDate!==lastSource) {
        lastSource=field.sourceDate;
        const span=window.PACIFIC;
        set("dataDate",(field.snapshot?"Pacific model · ":"Replay · ")+dateLabel(field.sourceDate));
        set("sourceInfo",field.snapshot
          ? "Pacific model through "+dateLabel(span.live.end)+". Last refresh "+dateLabel(span.live.issued)+"."
          : "Replaying "+dateLabel(field.sourceDate)+" from the "+span.start.slice(0,4)+"–"+span.end.slice(0,4)+" Pacific archive.");
      }
      symbols=[...field.areas,...field.storms,...field.shoals];
      const visible=new Set();
      for (const item of symbols) {
        visible.add(item.id);
        plot(item,scale);
        if (active===item.id) describe(item,t);
      }
      for (const [id,item] of nodes) if (!visible.has(id)) {
        item.zone.remove();
        item.marks?.remove();
        item.sign.remove();
        nodes.delete(id);
      }
      if (active && !visible.has(active)) choose(null);
    }
    return {choose,draw,get active(){return active;},get symbols(){return symbols;}};
  }
  window.SeaView={create};
})();
