// One shared clock, with no prescribed arrival dates. Distances use the chart's
// own coordinates. A radius is expressed in days of clear sailing.
(() => {
  "use strict";
  const settings = {
    pace: 9,
    influenceScale: 2,
    traffic: {
      lookAheadDays: 3, uneaseDays: 1,
      outerScale: 1.5, easing: .08, rearRelief: .75,
      approachMargin: .14, steerage: .2, stopRatio: .7
    },
    influence: { selachor: 2, tidehaven: 2, leviathan: 3.5, "the-gutter": 3.25 },
    standardRadius: 2.5,
    waters: {
      verdantStrait: { label: "Verdant Straight", factor: .6, kind: "Kelp" },
      forestGap: { label: "Kelp forests 4 & 5", factor: .6, kind: "Kelp", fromCurve: 1 },
      glasswater: { label: "Glasswater Expanse", factor: .5, kind: "Calm" },
      glasswaterEast: { label: "Glasswater Expanse", factor: .5, kind: "Calm" }
    }
  };
  const stepsPerDay=4;
  const distancePerStep=settings.pace/stepsPerDay;
  const smooth=t=>t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
  function prepare({edges,ships}) {
    const channels=Object.fromEntries(Object.entries(edges).map(([key,d])=>
      [key,Passage.measure(d,settings.waters[key])]));
    const forwards=Navigation.network(channels,1), backwards=Navigation.network(channels,-1);
    for (const ship of ships) {
      ship.radiusDays=(settings.influence[ship.id] ?? settings.standardRadius)*settings.influenceScale;
      ship.radius=ship.radiusDays*settings.pace;
      // Preserve the illustrated starting point in physical distance even if
      // the travel cost of a passage changes.
      ship.trailLimit=Object.keys(channels).length;
      ship.starts={1:forwards(ship),"-1":backwards(ship)};
    }
    return Object.values(channels).flatMap(c=>c.pieces).filter(piece=>piece.zone.kind);
  }
  function locate(leg,along,detour) {
    return {...leg.point(along),key:leg.key,lap:leg.lap,detour};
  }
  function fleet(shipList,environment) {
    const n=shipList.length;
    const rules=settings.traffic;
    // Checkpoints every 30 days plus one working block. No animation frame,
    // server, random draw or order of slider requests participates in a voyage.
    const blockSize=30*stepsPerDay;
    const caches = new Map();
    function watch(state,t,sign,choice) {
      const sea = environment.at(t,choice);
      const positions = shipList.map((ship,i) => {
        const {leg,along,detour}=state[i];
        const p=locate(leg,along,detour);
        const pressure=state[i].pressure;
        p.following=pressure?.time>=rules.uneaseDays ? shipList[pressure.leader].name : null;
        const effects=environment.effects(p,sea,ship);
        p.weather=effects.weather;
        p.fishing=effects.fishing;
        p.haul=effects.haul;
        p.free=effects.factor;
        p.drive=p.free;
        p.yieldTo=null;
        p.buffered=false;
        p.leader=null;
        return p;
      });

      // Use actual centers and headings. Work out who has someone astern
      // before deciding any speeds, so the middle of a queue can ease less.
      const horizon=rules.lookAheadDays*settings.pace;
      const rear=positions.map(()=>0);
      const pairs=[];
      for (let i=0;i<n;i++) for (let j=i+1;j<n;j++) {
        const a=positions[i], b=positions[j];
        const dx=b.x-a.x, dy=b.y-a.y;
        const safe=shipList[i].radius+shipList[j].radius;
        const d2=dx*dx+dy*dy, outer=safe*rules.outerScale;
        // Converging ships can need to yield even before the outer rings meet.
        const range=Math.max(outer,safe*(1+rules.approachMargin)+2*horizon);
        if (d2>=range*range) continue;
        const d=Math.sqrt(d2) || .00001;
        const ua=sign*(dx*a.dx+dy*a.dy)/d;
        const ub=-sign*(dx*b.dx+dy*b.dy)/d;
        if (Math.max(ua,ub)<.001) continue;
        // At equal approaches the larger sphere has priority, then fleet order.
        const aYields = Math.abs(ua-ub)<.08 && ua>0 && ub>0
          ? shipList[i].radius<shipList[j].radius : ua>ub;
        const [f,l,toward,other]=aYields ? [i,j,ua,ub] : [j,i,ub,ua];
        const extent=outer>safe ? smooth((outer-d)/(outer-safe)) : 0;
        const astern=extent*Math.max(0,-other);
        rear[l]=Math.max(rear[l],astern);
        pairs.push({f,l,toward,astern,safe,d});
      }
      for (const {f,l,toward,astern,safe,d} of pairs) {
        const a=positions[f], b=positions[l];
        if (!a.free) continue;
        // Follow the curves through bends and slow water. Discount a leader's
        // previous delay by half. Never relay a new brake through the fleet
        // in this same watch, or project through a current weather stop.
        const previous=state[l].previousDrive ?? b.free;
        const expected=b.free+Math.min(0,previous-b.free)*.5;
        const lead=Navigation.ahead(state[l].leg,state[l].along+horizon*expected);
        const own=Navigation.ahead(state[f].leg,state[f].along+horizon*a.free);
        const predicted=Math.hypot(lead.x-own.x,lead.y-own.y);
        const closing=(d-predicted)/horizon;
        // The optional extra space fades as the gap opens or traffic builds
        // behind us. Only followers get this gentle reduction.
        const easing=rules.easing*astern*toward*(1-rules.rearRelief*rear[f])
          *smooth(1+closing*rules.lookAheadDays);

        // Estimate how much to yield from the projected gaps under way and
        // stopped. Slowing is pointless if it brings the cities closer.
        const goal=safe*(1+rules.approachMargin*(1-rear[f])*smooth(closing*rules.lookAheadDays));
        const stopped=Math.hypot(lead.x-a.x,lead.y-a.y);
        const brake=predicted>=goal || stopped<=predicted ? 0 : (goal-predicted)/(stopped-predicted);
        // Keep some way on through a bend unless the gap is getting too small.
        const minimum=rules.steerage*smooth((d/safe-rules.stopRatio)/(1-rules.stopRatio));
        const yieldLoss=Math.min(brake,1-minimum);
        // Apply the strongest constraint once, even in overlapping rings.
        const cap=a.free*(1-Math.max(easing,yieldLoss));
        if (cap<a.drive-.000001) {
          a.drive=cap;
          a.yieldTo=shipList[l].name;
          a.buffered=easing>=yieldLoss;
          a.leader=a.buffered ? null : l;
        }
      }
      return { positions, sea };
    }

    // Once a city has actually yielded, close company matters even when both
    // ships have settled at the same speed. Forget it when the gap opens up.
    function unease(current,positions,i) {
      const p=positions[i], old=current.pressure;
      const leader=p.leader ?? old?.leader;
      if (leader==null || current.detour) return null;
      const q=positions[leader];
      const reach=shipList[i].radius+shipList[leader].radius+rules.lookAheadDays*settings.pace;
      if (Math.hypot(q.x-p.x,q.y-p.y)>reach) return null;
      return {leader,time:(old?.leader===leader ? old.time : 0)+1/stepsPerDay};
    }
    function advance(state,frame) {
      return state.map((current,i)=>{
        const step=distancePerStep*frame.positions[i].drive;
        let {leg,detour,trail}=current;
        let along=current.along+step;
        let pressure=unease(current,frame.positions,i);
        while (along>=leg.cost) {
          along-=leg.cost;
          leg=leg.next;
          if (!leg.bypass) {
            detour=null;
            const option=Navigation.decide(leg,i,pressure,state,shipList,frame.positions,rules);
            if (option) {
              detour={edges:option.edges,skipped:option.skipped,
                leader:shipList[pressure.leader].name,closeDays:pressure.time};
              leg=option.first;
              pressure=null;
            }
          }
          // Only the recent path can matter. Any one lap has fewer edges
          // than the network, including the replacement branch.
          trail=[...trail.slice(1-shipList[i].trailLimit),leg.key];
        }
        return {leg,along,progress:current.progress+step*frame.sign,pressure,trail,detour,
          previousDrive:frame.positions[i].drive};
      });
    }
    function at(days,choice) {
      // The artwork fixes the map's starting day. Earlier dates are reconstructed from
      // those same positions, unwinding the traffic simulation in reverse.
      const sign=days<0 ? -1 : 1;
      const ticks=Math.abs(days)*stepsPerDay;
      const whole=sign<0 ? Math.ceil(ticks)-1 : Math.floor(ticks);
      const number=Math.floor(whole/blockSize);
      const key=[sign,!!choice.weather,!!choice.fish].join("/");
      if (!caches.has(key)) caches.set(key,{anchors:[shipList.map(ship=>ship.starts[sign])],number:-1});
      const cache=caches.get(key);
      const step=(state,index)=>({
        ...watch(state,sign*(index+.5)/stepsPerDay,sign,choice),sign
      });
      while (cache.anchors.length<=number) {
        const b=cache.anchors.length-1;
        let state=cache.anchors[b];
        if (cache.number===b) state=cache.states.at(-1);
        else for (let j=0;j<blockSize;j++) state=advance(state,step(state,b*blockSize+j));
        cache.anchors.push(state);
      }
      if (cache.number!==number) {
        cache.number=number;
        cache.states=[cache.anchors[number]];
        cache.frames=[];
        for (let j=0;j<blockSize;j++) {
          const frame=step(cache.states[j],number*blockSize+j);
          cache.frames.push(frame);
          cache.states.push(advance(cache.states[j],frame));
        }
      }
      const j=whole%blockSize;
      const frame=cache.frames[j], fraction=ticks-whole;
      const positions=frame.positions.map((p,i)=>{
        const a=cache.states[j][i], b=cache.states[j+1][i];
        const offset=fraction*distancePerStep*p.drive;
        const along=a.along+offset;
        // Sample the old or new edge on the correct side of a mid-watch fork.
        // No linear blending of coordinates across a route change.
        const here=along<a.leg.cost ? locate(a.leg,along,a.detour)
          : locate(b.leg,along-a.leg.cost,b.detour);
        const progress=a.progress+frame.sign*offset;
        return {...p,...here,progress,rate:p.drive*here.zone.factor};
      });
      return { positions,sea:frame.sea };
    }
    return { at };
  }
  window.Voyages = {settings,prepare,fleet};
})();
