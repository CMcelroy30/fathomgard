// A miniature sky painted on the tilted chart. Only the voyage clock places
// fronts. The shorter gusts, showers and eddies keep moving at live speed.
const WeatherSky=(()=>{
  "use strict";
  const tau=2*Math.PI;
  const unit=x=>Math.max(0,Math.min(1,x));
  function smooth(x){
    const t=unit(x);
    return t*t*(3-2*t);
  }
  const fract=x=>x-Math.floor(x);
  let seed=729;
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const grain=Float32Array.from({length:65536},()=>random()-.5);
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
    const a=(j&255)*256,b=((j+1)&255)*256,l=i&255,r=(i+1)&255;
    return (1-v)*(grain[a+l]*(1-u)+grain[a+r]*u)+v*(grain[b+l]*(1-u)+grain[b+r]*u);
  }
  function turbulence(x,y){
    let sum=0,amp=1;
    for(let i=0;i<6;i++){
      sum+=noise(x,y)*amp;
      const next=1.65*x+1.26*y;
      y=1.65*y-1.26*x;
      x=next;
      amp*=.54;
    }
    return sum;
  }

  // Fallback for browsers without WebGL. Light a handful of cloud
  // fragments once, then feed them into the same wind as the fine strokes.
  function brush(index){
    const n=160;
    const tile=document.createElement("canvas");
    tile.width=tile.height=n;
    const ctx=tile.getContext("2d"),image=ctx.createImageData(n,n);
    const height=new Float32Array(n*n),mask=new Float32Array(n*n);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,x=2*i/n-1,y=2*j/n-1,r=Math.sqrt(x*x+y*y);
      if(r>=1)continue;
      // A cluster of domes breaks up the silhouette. Noise alone makes
      // the whole front look equally rough, even in the broad highlights.
      const f=turbulence(x*3.4+index*18,y*3.4+20);
      let mass=.64-r;
      for(let m=0;m<12;m++){
        const b=index*48+3*m;
        const dx=x-grain[b]*1.1,dy=y-grain[b+1]*1.06;
        mass=Math.max(mass,.29+grain[b+2]*.23-Math.sqrt(dx*dx+dy*dy));
      }
      mass+=.24*f;
      mask[k]=smooth((1-r)*4)*smooth((mass+.13)*3.9);
      height[k]=Math.sqrt(Math.max(0,mass+.075))+.12*f;
    }
    const reach=3;
    for(let j=reach;j<n-reach;j++)for(let i=reach;i<n-reach;i++){
      const k=j*n+i;
      const slope=height[k+reach*(n+1)]-height[k-reach*(n+1)];
      const ridge=height[k+n+1]-height[k-n-1];
      const light=unit(.19+.54*height[k]+slope*.54+ridge*.34+.39*(1-2*j/n));
      const lit=smooth((light-.19)/.72);
      image.data[k*4]=20+light*220;
      image.data[k*4+1]=48+light*204;
      image.data[k*4+2]=66+light*189;
      image.data[k*4+3]=255*mask[k]*(.38+.53*Math.abs(lit*2-1));
    }
    ctx.putImageData(image,0,0);
    return tile;
  }

  const clouds=[];
  function mist(ctx,x,y,w,h,color,opacity){
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w,h);
    ctx.globalAlpha=opacity;
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,color);
    shade.addColorStop(1,color+"00");
    ctx.fillStyle=shade;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  // Stagger the layers. Each wisp grows upwind, travels through the bank,
  // then thins out before wrapping. Use fixed seeds so scrubbing is stable.
  function bank(ctx,p,time,key){
    const gale=p.kind==="gale",frost=p.kind==="frost",heavy=p.kind==="heavy";
    const dir=Math.sign(p.vx),speed=gale?.19:frost ? .105 : .06;
    const alpha=p.strength*(heavy?.94:gale?.42:frost ? .69 : .75);
    const rx=p.rx,ry=p.ry;
    mist(ctx,dir*.08*rx,.22*ry,rx,ry*.92,"#143043",alpha*.42);
    mist(ctx,0,-.07*ry,rx,ry,frost?"#d8f1fa":gale?"#89a3b2":"#45627a",alpha*.42);
    const count=gale?16:26;
    for(let i=0;i<count;i++){
      const k=key+i*7;
      const s=grain[k]+.5;
      const f=fract(grain[k+1]+time*speed*(.42+.6*s));
      const u=(f*2-1)*dir;
      const depth=Math.sqrt(1-u*u);
      const v=(grain[k+2]*1.05+.1*Math.sin(time*.72+i))*depth;
      const rise=gale ? channel(u,v,time)
        : .24*Math.sin(u*4+p.phase)+.085*Math.cos(u*6-i);
      const y=v+rise-(gale?0:.23);
      const size=(.66+.63*s)*(.32+.76*depth)*(1+.12*Math.sin(i+time*.94));
      const w=rx*size*(gale?.47:frost ? .33 : .26),h=ry*size*(gale ? .17 : .48);
      ctx.globalAlpha=alpha*smooth(6*f)*smooth(6*(1-f))*(i<13?.69:.99);
      ctx.drawImage(clouds[i%clouds.length],u*rx-w,y*ry-h,2*w,2*h);
    }
    if(frost)mist(ctx,0,0,rx,ry,"#bad9ec",.39*alpha);
    if(heavy)mist(ctx,0,.21*ry,rx,ry,"#122639",.42*alpha);
  }

  // Each drop has one flight, one impact and a fresh landing site next time.
  // The moving rain curtain controls which drops catch the light together.
  function shower(ctx,p,time,key,pen){
    const heavy=p.kind==="heavy",dir=Math.sign(p.vx);
    const c=Math.cos(p.angle),s=Math.sin(p.angle);
    const density=heavy?265:129;
    const slant=dir*(heavy ? .09 : .055)+.033*Math.sin(time*1.6+key);
    ctx.lineCap="round";
    for(let i=0;i<density;i++){
      const j=key+i*4;
      const age=time*(1.48+grain[j]*.88)*(heavy?1.27:1)+grain[j+1];
      const k=(j+(Math.floor(age)+1)*1723)%65530;
      // The emitter follows the sloping cloud base. Gravity stays vertical
      // on the chart, even at the steep end of a bank.
      const u=1.78*grain[k],depth=Math.sqrt(1-u*u);
      const v=(.09+.42*grain[k+1])*depth;
      const size=grain[k+2]+.5,phase=fract(age);
      const drop=p.ry*(.41+.45*size)*depth;
      const x=c*p.rx*u-s*p.ry*v+slant*drop,y=s*p.rx*u+c*p.ry*v+drop;
      const burst=.5+.5*Math.cos(u*5+v*1.6-dir*time*1.75+key);
      const intensity=p.strength*(.15+.59*size)*(.32+.68*burst)*smooth((1-u*u)*3.2);
      const flight=.64+.16*size;
      if(phase<flight){
        const a=phase/flight;
        const dy=drop*(1-a*(.54+.46*a)),dx=slant*(1-a)*drop;
        const tail=drop*(.045+.109*size)*smooth(7*a)*(.6+.4*a);
        ctx.globalAlpha=intensity*smooth(6*a);
        ctx.lineWidth=pen*(.47+.78*size);
        ctx.strokeStyle=size>.7?"#dcf9ff":"#a2d7f6";
        ctx.beginPath();
        ctx.moveTo(x-dx,y-dy);
        ctx.lineTo(x-dx-tail*slant/(.54+.92*a),y-dy-tail);
        ctx.stroke();
      }else if(size>.4){
        const impact=(phase-flight)/(1-flight);
        const radius=(.3+Math.sqrt(impact)*3.35)*p.strength;
        ctx.globalAlpha=intensity*(1-impact)**2;
        ctx.strokeStyle="#c7f3ff";
        ctx.lineWidth=pen*(1.14-.62*impact);
        ctx.beginPath();
        ctx.ellipse(x,y,radius,radius*.47,0,.2,2.95);
        ctx.moveTo(x+radius*Math.cos(3.6),y+radius*.47*Math.sin(3.6));
        ctx.ellipse(x,y,radius,radius*.47,0,3.6,5.85);
        ctx.stroke();
      }
    }
  }

  // Fine strands ride each gust, catching up before scattering downwind.
  function channel(u,lane,t){
    return .16*Math.sin(3.6*u+lane*1.8-t*.64)+.065*Math.sin(7.3*u-t+lane*3)
      +.094*Math.cos(2.9*u+t*.54+lane*4);
  }
  function gust(ctx,p,time,key,pen){
    const t=time;
    ctx.save();
    ctx.scale(Math.sign(p.vx),1);
    ctx.lineCap="round";
    for(let i=0;i<14;i++){
      const j=key+7*i;
      const age=t*(.28+.22*grain[j])+grain[j+1];
      const k=(j+(Math.floor(age)+1)*617)%65527;
      const life=fract(age),lane=grain[k]*1.41;
      const span=(.38+.36*grain[k+2])*Math.sin(life*Math.PI);
      const reach=Math.sqrt(1-lane*lane);
      const head=reach*(life*2-1)+span*.42;
      const alpha=p.strength*.82*smooth(life*5)*smooth((1-life)*4);
      const x=head*p.rx;
      const gradient=ctx.createLinearGradient(x-span*p.rx-.01,0,x,0);
      gradient.addColorStop(0,"#b4e5ff00");
      gradient.addColorStop(.62,"#bdedffb0");
      gradient.addColorStop(.87,"#f0ffff");
      gradient.addColorStop(1,"#bfefff00");
      ctx.strokeStyle=gradient;
      for(let thread=0;thread<3;thread++){
        ctx.globalAlpha=alpha*(thread===0?1:.42);
        ctx.lineWidth=pen*(thread===0?1.28:.76);
        ctx.beginPath();
        for(let n=0;n<=14;n++){
          const f=n/14,u=head-(1-f)*span;
          const spread=thread===0?0:grain[k+3+thread]*(.06+.16*(1-f));
          const v=lane+channel(u,lane,t)+spread;
          ctx.lineTo(p.rx*u,p.ry*v);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function snow(ctx,p,time,key,pen){
    const c=Math.cos(p.angle),s=Math.sin(p.angle);
    const breeze=Math.sign(p.vx)*.075;
    ctx.fillStyle="#edffff";
    for(let i=0;i<202;i++){
      const j=key+5*i;
      const age=time*(.29+.19*grain[j])+grain[j+1];
      const k=(j+(Math.floor(age)+1)*431)%65530;
      const f=fract(age),u=grain[k]*1.82,size=grain[k+2]+.5;
      const sway=Math.sin(time*(1.9+.6*size)+i+u*2);
      const depth=Math.sqrt(1-u*u);
      const v=(.58*grain[k+1]-.1)*depth;
      const drop=p.ry*depth*f*(.82+.28*size);
      const x=c*p.rx*u-s*p.ry*v+breeze*drop+.047*p.ry*sway;
      const y=s*p.rx*u+c*p.ry*v+drop;
      const r=(.45+size*size*1.11)*pen;
      ctx.globalAlpha=p.strength*(.41+.52*size)*smooth(8*f)*smooth(7*(1-f))*(.84+.16*sway);
      ctx.beginPath();
      ctx.ellipse(x,y,r*.88,r*(1.08+.18*size),.28*sway,0,tau);
      ctx.fill();
    }
  }

  // A short in-cloud discharge and a wider afterglow.
  function lightning(ctx,p,time,key,pen){
    const t=time/(8.4+grain[key]*4)+grain[key+1];
    const beat=Math.floor(t),k=key+((beat*97)&511);
    const age=(fract(t)-.37*(grain[k+2]+.5))*10;
    if(age<0 || age>1.2)return;
    const x=grain[k]*p.rx,y=grain[k+1]*p.ry*.62;
    const flash=smooth(age*12)*Math.exp(-age*4.5)*p.strength**2;
    mist(ctx,x,y,p.ry*1.12,p.ry*.82,"#96b9ff",.61*flash);
    mist(ctx,x,y,p.ry*.62,p.ry*.43,"#effbff",.79*flash);
    const bolt=new Path2D();
    function branch(x,y,dx,dy,n,offset){
      bolt.moveTo(x,y);
      for(let j=0;j<n;j++){
        x+=dx+p.ry*.10*grain[k+offset+j];
        y+=dy+p.ry*.05*grain[k+offset+36+j];
        bolt.lineTo(x,y);
        if(n>10 && (j===4 || j===9))branch(x,y,-dx*1.55,dy*.52,6,offset+j*11);
      }
    }
    branch(x-p.ry*.12,y-p.ry*.16,p.ry*.024,p.ry*.032,15,13);
    ctx.lineJoin="round";
    ctx.lineWidth=pen*3.7;
    ctx.strokeStyle="#91c8ff";
    ctx.globalAlpha=.32*flash;
    ctx.stroke(bolt);
    ctx.lineWidth=pen*.96;
    ctx.strokeStyle="#f6feff";
    ctx.globalAlpha=flash*Math.exp(-age*2.8);
    ctx.stroke(bolt);
  }

  // Filaments trace moving air, speeding up as their orbit tightens. The
  // logarithmic pitch follows the corresponding band in the cloud layer.
  function spiral(ctx,r,time,key,pen,cloudLayer){
    if(!cloudLayer){
      mist(ctx,0,0,r*.121,r*.121,"#0d3045",.54);
      mist(ctx,-r*.02,-r*.025,r*.076,r*.06,"#69becd",.31);
      ctx.strokeStyle="#e1fbff";
      ctx.lineCap="round";
    }
    for(let i=0;i<104;i++){
      const j=key+i*4;
      const age=time*(.092+.091*grain[j])+.5+grain[j+1];
      const k=(j+Math.floor(age)*491)%65530;
      const f=fract(age);
      const radius=.108+.88*(1-f)**1.24;
      const angle=time*.19+tau*(i%3)/3+grain[k+2]*1.38;
      const fade=smooth(4*f)*smooth((1-f)*5);
      if(cloudLayer){
        const a=angle-1.51*Math.log(radius+.083)-1.22*radius;
        const size=r*(.1+radius*.18);
        ctx.save();
        ctx.rotate(a);
        ctx.globalAlpha=.65*fade;
        ctx.drawImage(clouds[i%clouds.length],radius*r-size,-1.6*size,2*size,3.2*size);
        ctx.restore();
        continue;
      }
      const tail=(.035+.04*grain[k+3])*(1.3-radius*.72);
      ctx.lineWidth=pen*(.8+.86*grain[k+1]);
      ctx.globalAlpha=.63*fade*(.65+.55*grain[k]);
      ctx.beginPath();
      for(let n=0;n<=7;n++){
        const d=radius+tail*n/7;
        const a=angle-1.51*Math.log(d+.083)-1.22*d;
        ctx.lineTo(r*d*Math.cos(a),r*d*Math.sin(a));
      }
      ctx.stroke();
    }
  }

  function paint(ctx,{p,key},time,pen,still,cloudLayer){
    ctx.save();
    ctx.translate(p.x,p.y);
    if(p.kind==="cyclone"){
      // Rotate both passes about the same eye, mirrored across the equator.
      ctx.scale(1,p.y<350?-1:1);
      spiral(ctx,p.rx,time,key,pen,cloudLayer);
    }else if(cloudLayer){
      ctx.rotate(p.angle);
      bank(ctx,p,time,key);
    }else if(p.kind==="gale"){
      ctx.rotate(p.angle);
      gust(ctx,p,time,key,pen);
    }else if(p.kind==="frost"){
      snow(ctx,p,time,key+420,pen);
    }else{
      shower(ctx,p,time,key+420,pen);
      if(p.kind==="heavy" && !still)lightning(ctx,p,time,key+350,pen);
    }
    ctx.restore();
  }

  function create(canvas,view){
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const sea=document.getElementById("sea");
    const sky=document.getElementById("weatherClouds");
    let context,renderClouds,frame,bounds,visible=[];
    let elapsed=0,previous;
    function init(){
      try { renderClouds=WeatherClouds.create(sky,grain); }
      catch(error){
        console.warn("Using painted cloud banks",error);
        renderClouds=null;
      }
      if(!renderClouds && !clouds.length)for(let i=0;i<5;i++)clouds.push(brush(i));
    }
    function redraw(){
      if(!visible.length || document.hidden)return;
      const time=reduced.matches?0:elapsed;
      const {x,y,w,h}=bounds;
      const pen=Math.max(.3,1/Math.max(.55,view.scale)**.72);
      context.clearRect(0,0,canvas.width,canvas.height);
      context.save();
      context.scale(canvas.width/w,canvas.height/h);
      context.translate(-x,-y);
      if(renderClouds)renderClouds(visible,bounds,time);
      else {
        for(const cell of visible)paint(context,cell,time,pen,reduced.matches,true);
        // Apply the same opacity ceiling as the accelerated layer.
        context.globalCompositeOperation="destination-in";
        context.fillStyle="rgba(0,0,0,.36)";
        context.fillRect(x,y,w,h);
        context.globalCompositeOperation="source-over";
      }
      for(const cell of visible)paint(context,cell,time,pen,reduced.matches,false);
      context.restore();
      if(!reduced.matches && !frame)frame=requestAnimationFrame(animate);
    }
    function animate(now){
      frame=0;
      if(document.hidden || reduced.matches || !visible.length)return;
      // Use display timestamps for both layers. Discard long pauses rather
      // than jumping through an entire gust when the window regains focus.
      if(previous!==undefined)elapsed+=Math.min((now-previous)/1000,.067);
      previous=now;
      redraw();
    }
    function pause(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;
      previous=undefined;
    }
    function refresh(){
      pause();
      redraw();
    }
    document.addEventListener("visibilitychange",refresh);
    reduced.addEventListener("change",refresh);
    sky.addEventListener("webglcontextlost",event=>{
      event.preventDefault();
      renderClouds=null;
      sky.hidden=true;
      if(!clouds.length)for(let i=0;i<5;i++)clouds.push(brush(i));
      redraw();
    });
    sky.addEventListener("webglcontextrestored",()=>{
      init();
      sky.hidden=!renderClouds || !visible.length;
      redraw();
    });
    function place(layer,W,H,ratio){
      const width=Math.round(W*ratio),height=Math.round(H*ratio);
      if(layer.width!==width || layer.height!==height){
        layer.width=width;
        layer.height=height;
      }
      const {x,y,w,h}=bounds;
      layer.style.width=w*view.scale+"px";
      layer.style.height=h*view.scaleY+"px";
      layer.style.transform="translate("+x*view.scale+"px,"+y*view.scaleY+"px)";
      layer.hidden=false;
    }
    // Rasterize just the visible chart, including the corners exposed by
    // tilt. The two layers inherit the same perspective as the map.
    function draw(areas,storms){
      const {left,top,scale,scaleY}=view;
      visible=[];
      if(scale && MapPortals.immersion<1 && (areas.length || storms.length)){
        const W=sea.clientWidth,H=sea.clientHeight;
        const a=MapPortals.unproject(0,0),b=MapPortals.unproject(W,0),d=MapPortals.unproject(0,H);
        const x=(a.x-left)/scale,y=(a.y-top)/scaleY;
        const w=(b.x-a.x)/scale,h=(d.y-a.y)/scaleY;
        const moved=!bounds || x!==bounds.x || y!==bounds.y || w!==bounds.w || h!==bounds.h ||
          W!==bounds.W || H!==bounds.H || devicePixelRatio!==bounds.dpr;
        bounds={x,y,w,h,W,H,dpr:devicePixelRatio};
        for(const p of [...areas,...storms]){
          const r=1.55*p.rx;
          if(p.rx<1 || p.x+r<x || p.x-r>x+w || p.y+r<y || p.y-r>y+h)continue;
          let key=0;
          for(let i=0;i<p.id.length;i++)key=(key*31+p.id.charCodeAt(i))%60000;
          visible.push({p,key});
        }
        if(visible.length){
          if(!context){
            context=canvas.getContext("2d");
            init();
          }
          // During live playback, the running frame loop picks up the new
          // positions. Camera changes need a fresh projection immediately.
          if(frame && !moved)return;
          const side=Math.max(W,H);
          place(canvas,W,H,Math.min(devicePixelRatio,1.75,2048/side));
          if(renderClouds)place(sky,W,H,Math.min(1,1380/side));
          redraw();
          return;
        }
      }
      pause();
      canvas.hidden=sky.hidden=true;
    }
    return {draw};
  }
  return {create};
})();
