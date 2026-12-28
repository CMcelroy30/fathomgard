// Both landmarks have the same engraved rim and perspective on the chart.
// The content below this aperture has its own recessed camera.
function portalRim(canvas,camera,layers=[]) {
  const {cos,sin,round,min,PI:pi}=Math,tau=pi*2;
  const {r:R,f:chartF,cos:ca,sin:sa,x:ox,y:oy}=camera;
  const iris=R*1.04;
  let W,H,DPR,cx,cy,mask;
  function path(g,points,paint,stroke=0,close=false){
    g.beginPath();
    for (const p of points) g.lineTo(p[0],p[1]);
    if(close)g.closePath();
    if(stroke>0){g.lineWidth=stroke;g.strokeStyle=paint;g.stroke()}
    else{g.fillStyle=paint;g.fill()}
  }
  const line=(g,a,b,c,w=1)=>path(g,[a,b],c,w);
  function disk(g,x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
  function stops(gradient,list){
    list.forEach((color,i)=>gradient.addColorStop(i/(list.length-1),color));
    return gradient;
  }

  function rimPoint(x,y,z=0) {
    const u=oy+y, k=chartF/(chartF-u*sa-z*ca);
    return [cx+(ox+x)*k,cy+(u*ca-z*sa)*k,k];
  }
  // Cast a real circle onto the map's tilted plane, then use that same
  // outline for both the window and its brass lip.
  function contour(radius,z=0,n=128) {
    const p=new Path2D();
    for(let i=0;i<n;i++){
      const a=i*tau/n, [x,y]=rimPoint(radius*cos(a),radius*sin(a),z);
      p.lineTo(x,y);
    }
    p.closePath();return p;
  }
  function metal(g,r,mouth){
    const center=rimPoint(0,0),x=center[0],y=center[1];
    const gold=stops(g.createLinearGradient(x-r,y-r*.86,x+r,y+r*.86),
      ["#643921","#ce8b41","#fff1ac","#c08335","#875128","#ffe9a0","#bc783a","#ffedb5","#7f4018"]);
    const stroke=(path,color,w)=>{g.strokeStyle=color;g.lineWidth=w;g.stroke(path)};
    const width=3.05;
    g.save();
    g.clip(mouth);
    stroke(mouth,"#031d3340",r*.20);
    stroke(mouth,"#0215224d",r*.073);
    stroke(mouth,"#06121698",r*.031);
    stroke(mouth,"#a7ffe9ca",2.1);
    g.restore();
    const lip=contour(r+width*1.6);
    g.lineJoin="round";
    stroke(lip,"#161c1d",width*3.02);
    stroke(lip,gold,width*2.53);
    stroke(lip,"#402711",width*1.83);
    stroke(lip,"#11323a",width*1.33);
    stroke(contour(r+.46*width),"#fff0bfa8",.78);
    const along=(a,l)=>rimPoint(cos(a)*l,sin(a)*l);
    for(let i=0;i<120;i++) {
      const a=i*tau/120;
      line(g,along(a,r+width),along(a,r+width*(i%5===0?2.4:1.68)),i%5===0?"#fff5c3":"#e7b973be",i%5===0?1.45:.83);
    }
    for(let i=0;i<8;i++){
      const a=i*pi/4,len=i%2?width*2.42:width*4.3;
      const pt=(u,v)=>rimPoint((r+width*1.6+u)*cos(a)-v*sin(a),(r+width*1.6+u)*sin(a)+v*cos(a));
      const verts=[pt(-len*.64,0),pt(0,-len*.51),pt(len*1.09,0),pt(0,len*.51)];
      path(g,verts,"#37231c",2.4,true);path(g,verts,gold);
      path(g,[pt(-len*.42,0),pt(0,-len*.28),pt(len*.75,0),pt(0,len*.28)],"#12343a");
      disk(g,...pt(0,0).slice(0,2),len*.13,"#98ffe3");
    }
    g.globalAlpha=1;
  }
  // Only allocate the footprint of the opening, even on a 4K chart.
  W=H=Math.ceil(R*2.9);
  DPR=min(window.devicePixelRatio||1,2,1440/W);
  if(canvas.width!==round(W*DPR)) {
    for(const c of [canvas,...layers])c.width=c.height=round(W*DPR);
  }
  canvas.style.width=canvas.style.height=W+"px";
  const k=chartF/(chartF-oy*sa);
  const left=round(camera.cx+ox*k-W/2),top=round(camera.cy+oy*ca*k-H/2);
  canvas.style.transform="translate("+left+"px,"+top+"px)";
  cx=camera.cx-left; cy=camera.cy-top;
  mask=contour(iris);
  function begin(g) {
    g.setTransform(DPR,0,0,DPR,0,0);
    g.clearRect(0,0,W,H);
    g.lineJoin="round";g.lineCap="round";
    g.save();
    g.shadowBlur=R*.13;g.shadowOffsetY=R*.043;g.shadowColor="#000f16ea";
    g.fillStyle="#083347";g.fill(mask);g.restore();
    g.save();g.clip(mask);
  }
  function end(g){
    g.restore();
    metal(g,iris,mask);
  }
  return {W,H,DPR,cx,cy,iris,begin,end,rimPoint};
}

// The chart uses CSS perspective. Project the floating city pieces with
// the same camera, and unproject the viewport for gestures and tile loading.
const MapPortals=(()=>{
  "use strict";
  const sea=document.getElementById("sea");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const camera={pitch:0};
  const places=[
    {id:"needle",slug:"world-needle",landmark:"worldNeedle",x:.836,y:.345,create:createNeedleScene},
    {id:"maelstrom",slug:"maelstrom",landmark:"maelstrom",x:.532,y:.515,create:createMaelstromScene}
  ];
  for(const p of places){
    const suffix=p.id[0].toUpperCase()+p.id.slice(1);
    p.link=document.getElementById(p.landmark);
    p.button=document.getElementById("open"+suffix);
    p.close=document.getElementById("close"+suffix);
    p.bar=document.getElementById(p.id+"Bar");
    p.canvas=document.getElementById(p.id+"Scene");
    for(const el of [p.link,p.button]){
      el.style.left=p.x*100+"%";
      el.style.top=p.y*100+"%";
    }
    p.warm=()=>{if(!p.scene)p.scene=p.create(p.canvas,schedule)};
    p.button.addEventListener("pointerenter",p.warm);
    p.button.addEventListener("focus",p.warm);
  }
  let current=null,dirty=false,raf=0,last=0;
  const smooth=(lo,hi,v)=>{
    const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
    return t*t*(3-2*t);
  };
  const targetWidth=(w,h)=>Math.min(16384,Math.max(w*4.75,h*3.6));
  function framing(upper,lower) {
    const W=sea.clientWidth,H=sea.clientHeight;
    const r=Math.max(54,Math.min(.395*W,.50*(lower-upper-44)));
    const cy=(upper+lower-44)/2-r*.075;
    return {W,H,r,cy,span:targetWidth(W,H)};
  }
  function focus(upper,lower,baseWidth,place=current,keepOffset=false) {
    const {x,y}=place;
    const frame=framing(upper,lower);
    const w=Math.min(WorldChart.width,frame.span*(keepOffset?camera.zoom:1));
    const scale=keepOffset?frame.r/camera.r:0;
    return {zoom:w/baseWidth,x:(.5-x)*w+(keepOffset?camera.x*scale:0),
      y:(.5-y)*w*WorldChart.height/WorldChart.width+frame.cy-frame.H/2+(keepOffset?camera.y*scale:0)};
  }
  function schedule() {
    if(!raf && !document.hidden && current?.scene?.ready)raf=requestAnimationFrame(frame);
  }
  function frame(now) {
    raf=0;
    if(!current?.scene?.ready || document.hidden)return;
    const {scene,canvas,bar}=current;
    if(dirty || now-last>=31) {
      if(dirty)scene.layout(camera);
      scene.draw(now);
      if(canvas.hidden) {
        canvas.hidden=bar.hidden=false;
        sea.dataset.portal=current.id;
      }
      dirty=false;
      last=now;
    }
    if(!reduced.matches)schedule();
  }
  document.addEventListener("visibilitychange",schedule);
  reduced.addEventListener("change",schedule);

  // Opening and closing are separate thresholds so a gentle wheel or a
  // two-finger pinch can't leave a coin-sized scene or chatter at the cutoff.
  const OPEN=.65,CLOSE=.57;
  function update(left,top,w,h,upper,lower,enabled,leaving) {
    const {W,H,r,cy,span}=framing(upper,lower);
    const zoom=w/span;
    if(!camera.pitch && !current && (!enabled || zoom<.46))return;
    const cx=W/2;
    let near=0,px=0,py=0,closest=null;
    if(enabled && zoom>.46)for(const p of places) {
      const dx=left+w*p.x-cx,dy=top+h*p.y-cy;
      const weight=(1-smooth(Math.max(.96*r,W*.255),W*.5+.2*r,Math.abs(dx)))*
        (1-smooth(.60*r,H*.48,Math.abs(dy)));
      if(weight>near){near=weight;closest=p;px=dx;py=dy}
    }
    const pitch=.636*smooth(.46,.95,zoom)*near;
    // Closing must also work when returning to a view between the cutoffs.
    const hold=closest===current && current && !leaving;
    const next=(zoom>=(hold?CLOSE:OPEN) && near>=(hold ? .16 : .40))?closest:null;
    if(closest && zoom>.49)closest.warm();
    if(current!==next) {
      if(current) {
        const old=current;
        old.canvas.hidden=old.bar.hidden=true;
        delete sea.dataset.portal;
        old.releaseTimer=setTimeout(()=>old.scene.release(),2400);
      }
      current=next;
      if(current)clearTimeout(current.releaseTimer);
    }
    const f=Math.max(3.34*r,H*1.25,.6*W);
    Object.assign(camera,{cx,cy,r,f,x:px,y:py,zoom,pitch,sin:Math.sin(pitch),cos:Math.cos(pitch)});
    if(!current)return;
    const anchor=project(cx+px,cy+py),bar=current.bar;
    sea.style.setProperty("--needle-light",1);
    sea.style.setProperty("--portal-size",r+"px");
    sea.style.setProperty("--portal-left",anchor.x+"px");
    sea.style.setProperty("--portal-top",anchor.y+"px");
    const margin=Math.min(W/2,184);
    bar.style.left=Math.min(W-margin,Math.max(margin,anchor.x))+"px";
    bar.style.top=Math.min(lower-44,Math.max(upper,anchor.y+r*1.03+9))+"px";
    dirty=true;
    schedule();
  }
  function project(x,y) {
    const c=camera;
    if(!c.pitch)return {x,y};
    const k=c.f/Math.max(.1*c.f,c.f-(y-c.cy)*c.sin);
    return {x:c.cx+(x-c.cx)*k,y:c.cy+(y-c.cy)*k*c.cos};
  }
  function unproject(x,y) {
    const c=camera;
    if(!c.pitch)return {x,y};
    const dy=(y-c.cy)/(c.cos+(y-c.cy)*c.sin/c.f);
    return {x:c.cx+(x-c.cx)*(1-dy*c.sin/c.f),y:c.cy+dy};
  }
  function chart(left,top,w,h,W,H) {
    const c=camera;
    if(!c.pitch) {
      WorldChart.draw(left,top,w,h,W,H);
      return "translate("+left+"px,"+top+"px)";
    }
    const a=unproject(0,0),b=unproject(W,0),d=unproject(W,H);
    WorldChart.draw(left-a.x,top-a.y,w,h,b.x-a.x,d.y-a.y);
    return "translate("+c.cx+"px,"+c.cy+"px) perspective("+c.f+"px) rotateX("+c.pitch+"rad) translate("+
      (left-c.cx)+"px,"+(top-c.cy)+"px)";
  }
  function covers(px,py) {
    if(!current || current.canvas.hidden)return false;
    const p=unproject(px,py),c=camera;
    return Math.hypot(p.x-c.cx-c.x,p.y-c.cy-c.y)<c.r*1.04+17;
  }
  return {places,focus,update,project,unproject,chart,covers,get active(){return current}};
})();
