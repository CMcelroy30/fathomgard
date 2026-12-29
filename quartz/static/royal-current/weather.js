// Pacific readings drive the frequency, region and severity of passing systems.
// Their paths, sizes, timing and effects are game rules. Only named historical
// cyclones have recorded tracks. The grid contains no wind directions.
(() => {
  "use strict";
  const DAY=86400000;
  const mod=(n,d)=>n-Math.floor(n/d)*d;
  const longitude=x=>(x-140)/60*1150;
  const latitude=y=>y>0 ? 350-y*350/68 : 350-y*341/72;

  // Derive variation from date and station alone. Playback, slider order and
  // refreshing a later forecast must never change an earlier storm.
  function sequence(seed) {
    return ()=>{
      seed=(seed+0x9e3779b9)>>>0;
      let n=Math.imul(seed^(seed>>>16),0x21f0aaad);
      n=Math.imul(n^(n>>>15),0x735a2d97);
      return ((n^(n>>>15))>>>0)/4294967296;
    };
  }
  const smooth=x=>x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);

  // A deterministic shuffle uses each archive year once per group. Keep whole
  // seasons together across all 21 locations, including the cyclone tracks.
  function sourceYear(index,count) {
    const order=Array.from({length:count},(_,i)=>i);
    let seed=(Math.floor(index/count)^0x7ad39231)>>>0;
    for(let i=count-1;i>0;i--) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order[mod(index,count)];
  }

  function trackIndex(tracks) {
    const days=new Map();
    for (const [id,track] of tracks.entries()) {
      for (let i=1;i<track.points.length;i++) {
        const [t,y,x,w]=track.points[i-1], [t2,y2,x2,w2]=track.points[i];
        const a=Date.parse(t)/DAY, b=Date.parse(t2)/DAY;
        if (b-a>.5 || b<=a || Math.max(w,w2)<34) continue;
        for (let day=Math.floor(a);day<=Math.floor(b);day++) {
          if (!days.has(day)) days.set(day,[]);
          days.get(day).push({id,a,b,x,y,w,x2,y2,w2,name:track.name});
        }
      }
    }
    return days;
  }
  function stormsAt(stamp,index) {
    const storms=[];
    for (const s of index.get(Math.floor(stamp)) || []) {
      if (stamp<s.a || stamp>=s.b) continue;
      const f=(stamp-s.a)/(s.b-s.a);
      const mix=(a,b)=>a+(b-a)*f;
      const knots=mix(s.w,s.w2);
      if (knots<34) continue;
      const x=longitude(mix(s.x,s.x2)), y=latitude(mix(s.y,s.y2));
      // This encounter footprint and gameplay effect are invented. The track,
      // date within the source year and winds come from the historical record.
      const rx=28+knots*.56;
      if (x<-rx || x>1150+rx || y<-rx || y>691+rx) continue;
      storms.push({id:"track-"+s.id,x,y,rx,ry:rx,kind:"cyclone",name:s.name,
        label:knots<64 ? "Tropical storm" : y<350 ? "Typhoon" : "Tropical cyclone",
        factor:knots>=64 ? 0 : .25,knots});
    }
    return storms;
  }

  // Only some wet readings begin a system. A violent event is always
  // eligible. Pace also sets size and renewal priority. For gales it is
  // only a severity rank, since the sailing effect depends on heading.
  function signal(lat,rain,wind,temp) {
    if (Math.abs(lat)>=40 && temp<=0 && rain>=1 && wind>=30) {
      return {kind:"frost",label:"Frost storm",pace:wind>=70 ? 0 : .45,
        chance:.11+.23*smooth((wind-30)/40)};
    }
    if (wind>=62) return {kind:"gale",label:"Gale",pace:wind>=90 ? 0 : .55,
      chance:.23+.45*smooth((wind-62)/28)};
    if (rain>=10) return {kind:"heavy",label:"Heavy rain",pace:.75,
      chance:.15+.2*smooth((rain-10)/30)};
    if (rain>=1) return {kind:"rain",label:"Rising rain",pace:.9,
      chance:.04+.09*smooth((rain-1)/9)};
    return null;
  }

  // The peak passes through the region of the source reading.
  // Use a broad westward drift in low latitudes and eastward farther out.
  const maxDays=5;
  function form(start,station,lat,lon,values,sourceDate,random) {
    const [rain,wind,temp]=values;
    const signalHere=signal(lat,rain,wind,temp);
    if (!signalHere) return;
    const {kind,label,pace,chance}=signalHere;
    if (pace>0 && random()>=chance) return;
    const size=Math.min(1,(1-pace)*1.8);
    const direction=Math.abs(lat)<30 ? -1 : 1;
    return {
      id:Math.floor(start)+":"+station,station,start,kind,label,pace,
      sourceDate,rain,wind,temp,
      duration:Math.min(maxDays,2.4+random()*1.35+size*1.25),
      grow:.23+random()*.1, fade:.25+random()*.1,
      x:longitude(lon)+(random()-.5)*265,
      y:latitude(lat)+(random()-.5)*86,
      vx:direction*(31+wind*.69)*(.72+random()*.57),
      vy:(random()-.5)*38, bend:(random()-.5)*58,
      width:95+size*55+random()*47,
      height:36+size*20+random()*25,
      phase:random()*2*Math.PI, angle:(random()-.5)*1.35
    };
  }
  function drift(cell,t) {
    const {id,station,kind,label,rain,wind,temp,sourceDate,duration}=cell;
    const age=t-cell.start;
    const u=age/duration, dt=age-duration/2;
    const strength=smooth(u/cell.grow)*smooth((1-u)/cell.fade);
    const phase=cell.phase+dt*.8;
    // The saved readings have no wind bearings. Use the tangent to this
    // front's curved track for both the moving streaks and the sails.
    const vx=cell.vx, vy=cell.vy+cell.bend*Math.PI/duration*Math.cos(u*Math.PI);
    const gale=kind==="gale";
    // Keep the long axis facing east. The renderer reverses flow for vx<0.
    const angle=gale ? Math.atan(vy/vx) : cell.angle+.2*Math.sin(phase);
    return {id,station,kind,label,rain,wind,temp,sourceDate,duration,age,strength,phase,
      angle,vx,vy,
      x:cell.x+dt*vx,
      y:cell.y+dt*cell.vy+cell.bend*(Math.sin(u*Math.PI)-1),
      rx:cell.width*strength*(1+.05*Math.sin(phase)),
      ry:cell.height*strength*(1-.07*Math.sin(phase)),
      galeBoost:gale ? (.15+.20*smooth((wind-62)/28))*strength : 0,
      factor:gale ? 1 : 1-(1-cell.pace)*strength};
  }

  function create(clock,pack,tracks=[]) {
    if (!pack) return ()=>({snapshot:false,areas:[],storms:[]});
    const index=trackIndex(tracks);
    const recent=pack.live;
    const from=recent && Date.parse(recent.start)/DAY;
    const until=recent && Date.parse(recent.end)/DAY;
    const epoch=clock.epoch/DAY;
    const first=Number(pack.start.slice(0,4));
    const count=Number(pack.end.slice(0,4))-first+1;
    const archiveStart=Date.parse(pack.start)/DAY;
    const date=day=>new Date(day*DAY).toISOString().slice(0,10);
    function source(t) {
      const today=Math.floor(clock.realTime ? clock.realTime(t)/DAY : epoch+t/clock.daysPerRealDay);
      if (recent && today>=from && today<=until) {
        return {snapshot:true,day:today,stamp:today,rows:recent.rows,i:today-from};
      }
      const cycle=Math.floor(t/clock.yearLength);
      const year=first+sourceYear(cycle,count);
      const start=Date.UTC(year,0,1)/DAY;
      // Keep the archived month and day aligned. As on the atlas, both
      // Feb 28 and Feb 29 fit into the 59th chart day of a leap year.
      const elapsed=t-cycle*clock.yearLength;
      const leap=Date.UTC(year+1,0,1)/DAY-start>clock.yearLength;
      const stamp=start+elapsed+(leap ? Math.min(1,Math.max(0,elapsed-58)) : 0);
      const day=Math.floor(stamp);
      return {snapshot:false,day,stamp,rows:pack.rows,i:day-archiveStart};
    }

    // Build a bounded set of possible births, never an evolving random state.
    // An older system can drift through an archive year or forecast boundary.
    const cache=new Map();
    function births(day) {
      if (cache.has(day)) return cache.get(day);
      const cells=[];
      for (let j=0;j<pack.rows.length;j++) {
        const random=sequence(Math.imul(day,pack.rows.length)+j);
        const start=day+random();
        const lat=pack.lat[Math.floor(j/pack.lon.length)];
        const lon=mod(pack.lon[j%pack.lon.length],360);
        const data=source(start);
        const cell=form(start,j,lat,lon,data.rows[j][data.i],date(data.day),random);
        if (cell) cells.push(cell);
      }
      if (cache.size>=12) cache.delete(cache.keys().next().value);
      cache.set(day,cells);
      return cells;
    }
    return t=>{
      const {day,snapshot,stamp}=source(t);
      const areas=[];
      const now=Math.floor(t);
      for (let n=now-maxDays;n<=now;n++) {
        for (const cell of births(n)) {
          if (cell.start>=t || t>=cell.start+cell.duration) continue;
          // Consecutive wet days in one region should not pile up duplicate
          // fronts. Allow a new one when conditions worsen sharply.
          const earlier=other=>other.station===cell.station && other.pace<=cell.pace;
          const recent=births(n-1).some(earlier) || births(n-2).some(earlier);
          // A long stormy spell can renew every four days, staggered by region.
          const renewal=mod(n+cell.station,4)===0 && [1,2,3].every(k=>births(n-k).some(earlier));
          if (recent && !renewal) continue;
          areas.push(drift(cell,t));
        }
      }
      return {day,snapshot,sourceDate:date(day),areas,storms:snapshot ? [] : stormsAt(stamp,index)};
    };
  }
  window.PacificWeather={create};
})();
