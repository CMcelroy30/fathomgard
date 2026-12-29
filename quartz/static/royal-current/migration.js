// Coordinates follow the user's 1150 × 691 chart. These are seasonal grounds,
// not fixed arrival dates. Speeds, drift and dates are prototype settings.
(() => {
  "use strict";
  const settings={drift:1.65,kelpDrag:.34,reach:48,gear:1.6};
  // Nominal departures are offsets from Jan 1 in a 365-day year.
  const schools=[
    {
      id:"fangs",label:"Fangs school",home:"The Fangs",away:"Verdant Straight",
      start:[427,634],end:[240,246],depart:17,leave:126,pace:6.1,
      outbound:[[480,605],[465,533],[406,470],[367,397],[354,326],[376,260],[329,245]],
      // Spawn among the kelp. Ride the western current back to feeding grounds.
      back:[[153,245],[91,249],[54,302],[51,375]],
      returns:[
        [[68,422],[144,444],[200,464],[216,549],[253,590]],
        [[62,475],[91,545],[170,581],[242,597]]
      ],
      finish:[[305,601],[361,633]]
    },
    {
      id:"k5",label:"K5 school",home:"Kelp Forest 5",away:"Outer Red Sea",spawnAtHome:true,
      start:[824,552],end:[903,58],depart:18,leave:161,pace:6.75,
      outbound:[[851,611],[921,626],[1005,607],[1074,566],[1098,457],[1096,337],
        [1084,229],[1044,146],[983,96]],
      back:[[988,98],[1050,158],[1090,241],[1095,334],[1093,430]],
      returns:[
        [[1092,529],[1058,589],[967,617],[887,616]],
        [[1042,483],[973,496],[919,533],[864,534]]
      ]
    },
    {
      id:"west",label:"Western shoal",offshore:true,
      home:"Northwest waters",away:"Southwest waters",
      start:[235,66],end:[164,572],depart:57,leave:189,pace:6.6,
      outbound:[[132,96],[59,165],[36,247],[58,351],[48,455],[71,527]],
      back:[[93,554],[44,483],[39,385],[46,286],[69,171],[112,117],[167,79]]
    },
    {
      id:"east",label:"Eastern shoal",offshore:true,
      home:"Outer Red Sea",away:"Southeast waters",
      start:[856,49],end:[988,611],depart:23,leave:173,pace:7.1,
      outbound:[[949,61],[1044,118],[1095,230],[1115,342],[1104,476],[1085,563]],
      back:[[1051,598],[1094,532],[1096,429],[1092,339],[1085,236],[1042,141],[963,80]]
    },
    {
      id:"riptide",label:"Riptide school",home:"Western Keelspires",away:"Eastern Keelspires · K3",
      start:[439,318],end:[828,324],goalSpread:[4,3],depart:21,leave:188,pace:5,rx:39,ry:26,
      // Oppose the Royal Current on both legs. Climb into North Pass
      // from the western spires, spawn in K3, then fight back through
      // South Pass to feed. The core of the Maelstrom stays to starboard.
      outbound:[[458,259],[489,221],[544,215],[612,211],[673,218],[744,238],[782,261]],
      back:[[824,394],[755,408],[701,425],[651,438],[595,428],[531,425],[490,408],[453,376]]
    }
  ];
  const clamp=t=>Math.min(1,Math.max(0,t));
  const smooth=t=>t*t*(3-2*t);
  const mix=(a,b,t)=>a+(b-a)*t;
  function random(seed) {
    let n=seed|0;
    return ()=>{
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      return n/4294967296;
    };
  }

  // Sample the same directed curves that the ships sail. Nearby branches
  // blend their pull. There is no push from the calm Glasswater crossing.
  function flowField(edges) {
    const cells=new Map(), span=settings.reach;
    const key=(x,y)=>Math.floor(x/span)+64*Math.floor(y/span);
    for (const [name,d] of Object.entries(edges)) {
      if (name.startsWith("glasswater")) continue;
      const path=Passage.measure(d), count=Math.ceil(path.length/7);
      for (let i=0;i<count;i++) {
        const p=path.point(path.cost*(i+.5)/count);
        for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++) {
          const k=key(p.x,p.y)+a+64*b;
          if (!cells.has(k)) cells.set(k,[]);
          cells.get(k).push(p);
        }
      }
    }
    return (x,y)=>{
      let u=0,v=0,sum=0,max=0;
      for (const p of cells.get(key(x,y)) || []) {
        const r2=((x-p.x)**2+(y-p.y)**2)/(span*span);
        if (r2>=1) continue;
        const w=(1-r2)**2;
        u+=w*p.dx; v+=w*p.dy;
        sum+=w;
        max=Math.max(max,w);
      }
      const pull=sum ? settings.drift*max/sum : 0;
      return {x:u*pull,y:v*pull};
    };
  }
  // Soft habitat boundaries, including the two channels between forests.
  const kelpBeds=[[237,166,156,74],[219,337,125,92],[283,453,86,102],
    [832,317,35,35],[949,436,68,76],[815,524,83,85],
    [232,245,173,31],[897,482,46,60]];
  function density(x,y) {
    let depth=0;
    for (const [cx,cy,rx,ry] of kelpBeds) {
      const r2=((x-cx)/rx)**2+((y-cy)/ry)**2;
      depth=Math.max(depth,1-r2);
    }
    return smooth(clamp(depth*1.6));
  }
  function create(clock,edges) {
    const field=flowField(edges), days=clock.yearLength, cache=new Map();
    const steps=2;
    function build(s,index,year) {
      const roll=random(Math.imul(year,0x9e3779b1)+12713*(index+1));
      const jitter=radius=>radius*(roll()*2-1);
      const depart=s.depart+jitter(7), leave=s.leave+jitter(8);
      const fork=s.returns ? s.returns[Math.floor(roll()*s.returns.length)] : [];
      const waypoints=list=>list.map(([x,y])=>[x+jitter(13),y+jitter(12)]);
      // K3 is a narrow nursery. Leave room to mill around it clear of rock.
      const [spreadX,spreadY]=s.goalSpread || [13,6];
      const goal=[s.end[0]+jitter(spreadX),s.end[1]+jitter(spreadY)];
      const outward=[...waypoints(s.outbound),goal];
      const inward=[...waypoints([...s.back,...fork,...(s.finish||[])]),s.start];
      const pace=s.pace*(1+jitter(.04));
      const homeStage=s.spawnAtHome ? "spawning" : "feeding";
      const awayStage=s.spawnAtHome ? "feeding" : "spawning";
      const samples=[];
      let [x,y]=s.start, route=null, target=0, stage=homeStage, arrived=null;
      for (let i=0;i<=steps*days;i++) {
        const day=i/steps, t=year*days+day, phase=1.65*index;
        if (!route && arrived===null && day>=depart) {
          route=outward; stage="outbound";
        } else if (!route && stage===awayStage && day>=Math.max(leave,arrived+18)) {
          route=inward; target=0; stage="return";
        }
        // Even at the breeding and feeding grounds, forage locally. Use
        // absolute time so the return flows into next year's departure.
        const px=x+10*Math.sin(t*.121+phase)+4*Math.cos(t*.243-phase);
        const py=y+7*Math.sin(t*.149-phase)+4*Math.sin(t*.283+phase);
        const kelp=density(px,py);
        const destination=stage==="outbound" || stage===awayStage ? s.away : s.home;
        const sample={x:px,y:py,stage,destination,kelp,flow:0};
        samples.push(sample);
        if (!route) continue;
        const last=route.length-1;
        while (target<last && Math.hypot(route[target][0]-x,route[target][1]-y)<13) target++;
        const dx=route[target][0]-x, dy=route[target][1]-y;
        const distance=Math.hypot(dx,dy);
        const current=field(px,py);
        const swim=pace*(1-settings.kelpDrag*kelp);
        // Steer toward the next loose waypoint. The along-current component
        // changes time in transit, the cross-current component moves the track.
        sample.flow=(dx*current.x+dy*current.y)/(distance||1);
        if (distance<=(swim+sample.flow)/steps) {
          [x,y]=route[target];
          if (++target===route.length) {
            stage=route===outward ? awayStage : homeStage;
            arrived=day; route=null;
          }
        } else {
          x+=(swim*dx/distance+current.x)/steps;
          y+=(swim*dy/distance+current.y)/steps;
        }
      }
      // A school turns over several days as its leaders and stragglers
      // round a waypoint. Smooth the actual encounter center, too. Taper at
      // the quiet ends so the absolute-time foraging path joins exactly.
      const path=samples.map((p,i)=>{
        const reach=Math.min(10,i,samples.length-1-i);
        let x=0,y=0;
        for (let j=-reach;j<=reach;j++) {
          const weight=reach+1-Math.abs(j);
          x+=weight*samples[i+j].x;
          y+=weight*samples[i+j].y;
        }
        return {...p,x:x/(reach+1)**2,y:y/(reach+1)**2};
      });
      // Take the heading from the actual smoothed path. At New Year the
      // school is foraging at home, so the same local tangent applies at
      // the end of one year's track and the beginning of the next.
      for (let i=0;i<path.length;i++) {
        const p=path[i];
        if (i===0 || i===path.length-1) {
          const t=year*days+i/steps, phase=1.65*index;
          p.dx=10*.121*Math.cos(t*.121+phase)-4*.243*Math.sin(t*.243-phase);
          p.dy=7*.149*Math.cos(t*.149-phase)+4*.283*Math.cos(t*.283+phase);
        } else {
          p.dx=path[i+1].x-path[i-1].x;
          p.dy=path[i+1].y-path[i-1].y;
        }
      }
      return path;
    }
    function at(t) {
      const year=Math.floor(t/days);
      if (!cache.has(year)) {
        if (cache.size>=4) cache.delete(cache.keys().next().value);
        cache.set(year,schools.map((s,i)=>build(s,i,year)));
      }
      const tick=(t-year*days)*steps;
      const i=Math.min(days*steps-1,Math.floor(tick)), f=tick-i;
      return cache.get(year).map((samples,k)=>{
        const a=samples[i], b=samples[i+1], s=schools[k];
        return {id:s.id,label:s.label,stage:a.stage,destination:a.destination,
          offshore:!!s.offshore,rx:s.rx??(s.offshore?51:37),ry:s.ry??(s.offshore?33:24),
          heading:Math.atan2(mix(a.dy,b.dy,f),mix(a.dx,b.dx,f)),
          x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),flow:mix(a.flow,b.flow,f),kelp:mix(a.kelp,b.kelp,f)};
      });
    }
    return at;
  }
  window.Migration={create,settings,schools};
})();
