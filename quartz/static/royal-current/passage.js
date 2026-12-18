// Distances refer to the chart, costs to the distance the same ship could
// cover in clear current during the crossing. One pace works in both waters.
(() => {
  "use strict";
  const open={label:"Royal Current",factor:1};

  function interval(samples,key,value) {
    let lo=0,hi=samples.length-1;
    while (hi-lo>1) {
      const mid=(lo+hi)>>1;
      if (samples[mid][key]<=value) lo=mid;
      else hi=mid;
    }
    return lo;
  }

  // Speed is a function of physical distance along the whole kelp passage.
  // Integrate 1 / speed once for the first 10% and mirror it at the exit.
  // The two ramps meet the constant-speed sections with zero slope.
  function kelpProfile(start,length,water) {
    const ramp=(length-start)*.1;
    const factor=u=>1-(1-water.factor)*u*u*(3-2*u);
    const samples=[{arc:0,cost:0,rate:1}];
    const count=256;
    let rampCost=0;
    for (let i=1;i<=count;i++) {
      const rate=factor(i/count);
      // Simpson's rule for the time taken across this slice.
      rampCost+=ramp/(6*count)*(1/samples[i-1].rate+4/factor((i-.5)/count)+1/rate);
      samples.push({arc:ramp*i/count,cost:rampCost,rate});
    }
    // Cubic interpolation with the known endpoint velocities keeps both
    // directions of the lookup smooth even inside a single simulation watch.
    function lookup(value,from,to) {
      const i=interval(samples,from,value);
      const a=samples[i], b=samples[i+1];
      const span=b[from]-a[from], u=(value-a[from])/span, v=1-u;
      const da=to==="arc" ? a.rate : 1/a.rate;
      const db=to==="arc" ? b.rate : 1/b.rate;
      return a[to]+(b[to]-a[to])*u*u*(3-2*u)+span*u*v*(v*da-u*db);
    }
    const cost=start+2*rampCost+(length-start-2*ramp)/water.factor;
    function costAt(arc) {
      if (arc<=start) return arc;
      if (arc<start+ramp) return start+lookup(arc-start,"arc","cost");
      if (arc>length-ramp) return cost-lookup(length-arc,"arc","cost");
      return start+rampCost+(arc-start-ramp)/water.factor;
    }
    function arcAt(c) {
      if (c<=start) return c;
      if (c<start+rampCost) return start+lookup(c-start,"cost","arc");
      if (c>cost-rampCost) return length-lookup(cost-c,"cost","arc");
      return start+ramp+(c-start-rampCost)*water.factor;
    }
    function zoneAt(arc) {
      if (arc<start) return open;
      const distance=Math.min(arc-start,length-arc);
      return distance>=ramp ? water : {...water,factor:factor(distance/ramp)};
    }
    return {costAt,arcAt,zoneAt};
  }

  function measure(d,water=open) {
    const values=d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    if (values.length%6!==2 || /[^MC\d.\s-]/.test(d)) throw Error("Expected M and C chart commands");
    let [x,y]=values, length=0;
    const points=[{x,y,arc:0}], pieces=[];
    const first=water.fromCurve || 0;
    // Keep the same subdivisions as the original map so the zero-date
    // positions and paths continue to agree with the reference drawing.
    for (let i=2;i<values.length;i+=6) {
      const [a,b,c,e,f,g]=values.slice(i,i+6);
      const x0=x, y0=y, startArc=length;
      for (let j=1;j<=96;j++) {
        const u=j/96, v=1-u;
        const nx=v*v*v*x0+3*v*v*u*a+3*v*u*u*c+u*u*u*f;
        const ny=v*v*v*y0+3*v*v*u*b+3*v*u*u*e+u*u*u*g;
        length+=Math.sqrt((nx-x)**2+(ny-y)**2);
        x=nx; y=ny;
        points.push({x,y,arc:length});
      }
      pieces.push({
        startArc,endArc:length,length:length-startArc,zone:pieces.length<first ? open : water,
        d:"M "+x0+" "+y0+" C "+values.slice(i,i+6).join(" ")
      });
    }
    const start=pieces[first].startArc;
    // Glasswater deliberately keeps its abrupt boundary.
    const profile=water.kind==="Kelp" ? kelpProfile(start,length,water) : {
      costAt:arc=>arc<=start ? arc : start+(arc-start)/water.factor,
      arcAt:c=>c<=start ? c : start+(c-start)*water.factor,
      zoneAt:arc=>arc<start ? open : water
    };
    const cost=profile.costAt(length);
    function point(c) {
      const arc=c<=0 ? 0 : c>=cost ? length : profile.arcAt(c);
      const i=interval(points,"arc",arc);
      const a=points[i], b=points[i+1], ds=b.arc-a.arc;
      const dx=(b.x-a.x)/ds, dy=(b.y-a.y)/ds;
      return { x:a.x+(arc-a.arc)*dx, y:a.y+(arc-a.arc)*dy, dx,dy,arc,zone:profile.zoneAt(arc) };
    }
    return {length,cost,pieces,point,costAt:profile.costAt};
  }
  window.Passage={measure};
})();
