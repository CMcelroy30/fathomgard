// Build the legal departures at each junction from the actual drawing. A
// crossing between two curves never authorizes a turn in the open ocean.
(() => {
  "use strict";
  const node=p=>p.x.toFixed(6)+","+p.y.toFixed(6);
  function network(edges,sign) {
    const exits=new Map(), channel={};
    for (const [key,edge] of Object.entries(edges)) {
      const from=node(edge.point(sign>0 ? 0 : edge.cost));
      const to=node(edge.point(sign>0 ? edge.cost : 0));
      const link={key,from,to,cost:edge.cost,length:edge.length,
        point:sign>0 ? edge.point : distance=>edge.point(edge.cost-distance)};
      channel[key]=link;
      if (!exits.has(from)) exits.set(from,[]);
      exits.get(from).push(link);
    }

    function branches(plan,at,end) {
      const fork=plan[at], options=[];
      if (exits.get(fork.from).length===1) return options;
      const joins=new Map();
      for(let i=at;i<end;i++) joins.set(plan[i].to,i+1);
      function search(path,visited) {
        const last=path.at(-1);
        if (joins.has(last.to)) {
          const rejoin=joins.get(last.to);
          // A detour is a fixed chain of directed edges ending on the exact
          // scheduled occurrence. Even a rejoin at the lap seam preserves order.
          const main=plan.slice(at,rejoin);
          let next=main.at(-1).next;
          for (const link of path.slice().reverse()) next={...link,lap:fork.lap,next,bypass:true};
          const edges=path.map(link=>link.key), skipped=main.map(link=>link.key);
          const cost=path.concat(main).reduce((sum,l)=>sum+l.cost,0);
          options.push({first:next,edges,skipped,cost});
          return;
        }
        if (visited.has(last.to)) return;
        const seen=new Set(visited).add(last.to);
        for (const link of exits.get(last.to)||[]) search([...path,link],seen);
      }
      for (const link of exits.get(fork.from)) {
        if (link.key!==fork.key) search([link],new Set([fork.from]));
      }
      // Prefer the smallest combined stretch of extra and skipped sailing.
      return options.sort((a,b)=>a.cost-b.cost);
    }
    return ship=>{
      const plan=ship.laps.flatMap(lap=>lap.edges.map(key=>({...channel[key],lap})));
      const length=plan.reduce((a,b)=>a+b.length,0);
      let arc=ship.offset*length, index=0;
      while (arc>=plan[index].length) arc-=plan[index++].length;
      const leg=plan[index], cost=edges[leg.key].costAt(arc);
      if (sign<0) plan.reverse();
      for (let i=0;i<plan.length;i++) {
        const current=plan[i];
        current.next=plan[(i+1)%plan.length];
        if (current.to!==current.next.from) throw Error("Disconnected route for "+ship.name);
      }
      for (let i=0;i<plan.length;i++) {
        let end=i+1;
        while (end<plan.length && plan[end].lap===plan[i].lap) end++;
        plan[i].options=branches(plan,i,end);
      }
      return {leg,along:sign>0 ? cost : leg.cost-cost,progress:0,
        trail:[leg.key],pressure:null,detour:null};
    };
  }

  function ahead(leg,along) {
    while (along>=leg.cost) {
      along-=leg.cost;
      leg=leg.next;
    }
    return leg.point(along);
  }
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // The leader must actually have sailed into this branch, even if it has
  // already traversed a short connector. A nearby ship on a crossing is not
  // evidence of a pursuit.
  function following(option,trail) {
    const count=option.skipped.indexOf(trail.at(-1))+1;
    if (!count || count>trail.length) return false;
    for(let j=0;j<count;j++) if (option.skipped[j]!==trail[trail.length-count+j]) return false;
    return true;
  }
  function decide(usual,i,pressure,state,ships,positions,rules) {
    if (!pressure || pressure.time<rules.uneaseDays || !usual.options.length) return null;
    const leader=pressure.leader;
    const safe=ships[i].radius+ships[leader].radius;
    for (const option of usual.options) {
      if (!following(option,state[leader].trail)) continue;
      // Compare one clearance length of travel on both headings. The check
      // spans bends with similar initial tangents. Forecast other cities along
      // their committed routes with their current weather and fishing delays.
      let better=0, blocked=false;
      for (let t=1;t<=8 && !blocked;t++) {
        const offset=safe*t/8;
        const normal=ahead(usual,offset), alternate=ahead(option.first,offset);
        for (let k=0;k<state.length;k++) {
          if (k===i) continue;
          const other=state[k];
          const predicted=ahead(other.leg,other.along+offset*positions[k].free);
          const a=gap(normal,predicted), b=gap(alternate,predicted);
          if (k===leader) better+=b-a;
          else if (b<ships[i].radius+ships[k].radius && b<a) blocked=true;
        }
      }
      if (!blocked && better>0) return option;
    }
    return null;
  }
  window.Navigation={network,decide,ahead};
})();
