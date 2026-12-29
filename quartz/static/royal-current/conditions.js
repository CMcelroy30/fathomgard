// The drawing and the ship simulation share the same fields and boundaries.
(() => {
  "use strict";
  function contour(a,phase) {
    return 1+.12*Math.sin(3*a+phase)+.09*Math.cos(5*a-phase)
      +.05*Math.sin(8*a+phase)+.025*Math.cos(13*a+phase*.6);
  }
  function inside(point,area) {
    const dx=point.x-area.x, dy=point.y-area.y;
    if (area.phase===undefined) return (dx/area.rx)**2+(dy/area.ry)**2<=1;
    if (dx*dx+dy*dy>(1.3*Math.max(area.rx,area.ry))**2) return false;
    const c=Math.cos(area.angle), s=Math.sin(area.angle);
    const u=(dx*c+dy*s)/area.rx, v=(dy*c-dx*s)/area.ry;
    return u*u+v*v<=contour(Math.atan2(v,u),area.phase)**2;
  }
  function outline(area) {
    const c=Math.cos(area.angle), s=Math.sin(area.angle);
    let d="";
    for (let i=0;i<96;i++) {
      const a=i*Math.PI/48, radius=contour(a,area.phase);
      const u=Math.cos(a)*area.rx*radius,v=Math.sin(a)*area.ry*radius;
      d+=(i?" L":"M")+(area.x+u*c-v*s).toFixed(1)+" "+(area.y+u*s+v*c).toFixed(1);
    }
    return d+" Z";
  }

  function sailingWind(p,gale) {
    // Passage tangents always point bow-first, including while rewinding.
    // One shared gale can help and hinder different ships on the same watch.
    const {vx,vy,galeBoost}=gale;
    const speed=Math.hypot(vx,vy)*Math.hypot(p.dx,p.dy);
    const alignment=speed ? (vx*p.dx+vy*p.dy)/speed : 0;
    return {...gale,factor:1+galeBoost*Math.max(-1,Math.min(1,alignment))};
  }

  function catchAt(p,shoals,ship) {
    let best=null;
    for (const school of shoals) {
      const specialist=school.offshore && ship?.id==="the-gutter";
      const range=specialist ? Migration.settings.gear : 1;
      const d2=((p.x-school.x)/school.rx)**2+((p.y-school.y)/school.ry)**2;
      if (d2>range*range) continue;
      // All cities spend the same time fishing. The Gutter can work a
      // wider stretch of open sea and land a big haul outside the dense core.
      const large=school.offshore && (specialist || d2<=.16);
      if (!best || large) best={school,large,specialist};
      if (large) break;
    }
    return best;
  }
  const calm={areas:[],shoals:[],storms:[]};
  function create(clock,pack,tracks=[]) {
    const weather=PacificWeather.create(clock,pack,tracks);
    const fishAt=Migration.create(clock,ROYAL_ROUTES.edges);
    return {
      fishAt,
      at(t,choice) {
        if (!choice.weather && !choice.fish) return calm;
        const sky=choice.weather ? weather(t) : calm;
        return {...sky,shoals:choice.fish ? fishAt(t) : []};
      },
      effects(p,sea,ship) {
        let strongest=null,gale=null;
        for (const area of sea.areas) {
          if (!inside(p,area)) continue;
          if (area.kind==="gale") {
            if (!gale || area.galeBoost>gale.galeBoost) gale=area;
          } else if (!strongest || area.factor<strongest.factor) strongest=area;
        }
        // Keep the existing single-weather rule. A following wind can't
        // override a more restrictive front or restart a halted city.
        if (gale) {
          const wind=sailingWind(p,gale);
          if (!strongest || wind.factor<strongest.factor) strongest=wind;
        }
        for (const storm of sea.storms) {
          if (inside(p,storm) && (!strongest || storm.factor<=strongest.factor)) strongest=storm;
        }
        const weatherPace=strongest?.factor ?? 1;
        const haul=weatherPace>.55 ? catchAt(p,sea.shoals,ship) : null;
        return {weather:strongest,fishing:!!haul,haul,factor:weatherPace*(haul ? .65 : 1)};
      }
    };
  }
  window.SeaConditions={create,outline};
})();
