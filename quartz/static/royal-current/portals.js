// The World Needle's viewing geometry is shared by every miniature.
// Local coordinates run east, south and up in units of the portal radius.
// The sea sits below the chart. Objects at different heights pass behind
// the rim at different rates, without steering the camera while dragging.
function portalView(camera,cx,cy,W,H) {
  const {x:ox,y:oy,cos:ca,sin:sa,rad}=camera;
  const lens=camera.lens,baseF=3.34*camera.r,f=baseF*lens,depth=2.46,horizon=.506;
  const cs=Math.cos(camera.scenePitch),ss=Math.sin(camera.scenePitch);
  const distance=baseF-oy*sa+rad*depth,level=oy*ca+rad*horizon;
  // Zoom the scenery about the projected mouth, even when panned off center.
  // The eye, tilt, depth buffer and brass rim stay in their original positions.
  const offset=(1-lens)*camera.f/(camera.f-oy*sa);
  cx+=offset*ox;
  // A flatter rim on tall screens leaves less room below the subject.
  cy+=offset*(oy*ca+camera.lensY*rad*Math.sqrt(baseF/camera.f));
  function project(x,y,z=0){
    const k=f/(distance-rad*(y*ss+z*cs));
    return [cx+(ox+rad*x)*k,cy+(level+rad*(y*cs-z*ss))*k,rad*k];
  }
  // Intersect the ray through a canvas pixel with the water at z=0.
  function waterAt(x,y) {
    const q=(y-cy)/f;
    const v=(q*distance-level)/(rad*(cs+q*ss));
    const k=(distance-rad*v*ss)/f;
    return [((x-cx)*k-ox)/rad,v,k/rad,k/rad/(cs+q*ss)];
  }
  // The same projection in homogeneous clip coordinates, column major.
  function column(x,y,z,w){
    const d=(distance*w-rad*(y*ss+z*cs))/baseF;
    return [(2*cx/W-1)*d+2*lens*(ox*w+rad*x)/W,
      (1-2*cy/H)*d-2*lens*(level*w+rad*(y*cs-z*ss))/H,d-.5*w,d];
  }
  const matrix=new Float32Array([
    ...column(1,0,0,0),...column(0,1,0,0),...column(0,0,1,0),...column(0,0,0,1)
  ]);
  const eye=[-ox/rad,(ss*distance-cs*level)/rad,(cs*distance+ss*level)/rad];
  return {project,waterAt,matrix,cs,ss,eye};
}

// The engraved rim stays on the chart plane, above the scene.
function portalRim(canvas,camera,layers=[]) {
  const {cos,sin,round,min,PI:pi}=Math,tau=pi*2;
  const {r:R,f:chartF,cos:ca,sin:sa,x:ox,y:oy}=camera;
  const {iris,rad,open}=camera;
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
    const width=1+2.05*open;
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
    if(open<.36)return;
    g.globalAlpha=min(1,(open-.36)/.39);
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
  // Scenes report a feature in canvas pixels, including its own parallax.
  const labelAt=(x,y)=>({x:left+x,y:top+y});
  return {W,H,DPR,iris,rad,begin,end,rimPoint,labelAt,view:portalView(camera,cx,cy,W,H)};
}

// The chart uses CSS perspective. Project the floating city pieces with
// the same camera, and unproject the viewport for gestures and tile loading.
const MapPortals=(()=>{
  "use strict";
  const sea=document.getElementById("sea");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const camera={pitch:0};
  const places=[
    // Aim higher on the Needle to keep its summit and waterline in the ring.
    {id:"needle",slug:"world-needle",landmark:"worldNeedle",x:.836,y:.345,lensY:-.56,create:createNeedleScene},
    {id:"maelstrom",slug:"maelstrom",landmark:"maelstrom",x:.532,y:.515,create:createMaelstromScene},
    {id:"coral",slug:"orbiting-coral",landmark:"orbitingCoral",x:.145,y:.68,create:createCoralScene},
    {id:"fangs",slug:"the-fangs",article:"ice-giant-teeth",landmark:"fangs",x:.387,y:.877,create:createFangsScene},
    {id:"red",slug:"red-sea",landmark:"redSea",x:.77,y:.188,create:createRedSeaScene},
    {id:"glass",slug:"glasswater-expanse",landmark:"glassNorth",x:.515,y:.14,create:createGlasswaterScene},
    {id:"glass",slug:"glasswater-expanse",landmark:"glassSouth",x:.53,y:.792,create:createGlasswaterScene}
  ];
  // Both stretches of the Expanse look into one scene and use one canvas.
  const scenes=new Map();
  for(const p of places){
    const suffix=p.id[0].toUpperCase()+p.id.slice(1);
    p.button=document.getElementById(p.landmark);
    p.close=document.getElementById("close"+suffix);
    p.bar=document.getElementById(p.id+"Bar");
    p.canvas=document.getElementById(p.id+"Scene");
    p.button.style.left=p.x*100+"%";
    p.button.style.top=p.y*100+"%";
    if(!scenes.has(p.id))scenes.set(p.id,{});
    p.resource=scenes.get(p.id);
    p.warm=()=>{p.scene=p.resource.scene??=p.create(p.canvas,schedule)};
    p.button.addEventListener("pointerenter",p.warm);
    p.button.addEventListener("focus",p.warm);
  }
  let current=null,dirty=false,raf=0,last=0;
  const smooth=(lo,hi,v)=>{
    const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
    return t*t*(3-2*t);
  };
  const fullPitch=.51;
  function framing(upper,lower) {
    const W=sea.clientWidth,H=sea.clientHeight;
    const r=Math.max(54,Math.min(.395*W,.50*(lower-upper-44)));
    const cy=(upper+lower-44)/2-r*.075;
    const f=Math.max(3.34*r,H*1.25,.6*W);
    const span=Math.max(W*4.75,H*3.6);
    // Reserve some travel beyond the fully open ring even on wide displays.
    return {W,H,r,cy,f,span:Math.min(WorldChart.width/1.3,span)};
  }
  function focus(upper,lower,baseWidth,place=current,keepOffset=false) {
    const {x,y}=place;
    const frame=framing(upper,lower);
    const zoom=keepOffset?camera.zoom:1;
    const w=zoom>1 ? frame.span*(WorldChart.width/frame.span)**camera.detail : frame.span*zoom;
    const scale=keepOffset?frame.r/camera.r:0;
    return {zoom:w/baseWidth,x:(.5-x)*w+(keepOffset?camera.x*scale:0),
      y:(.5-y)*w*WorldChart.height/WorldChart.width+frame.cy-frame.H/2+(keepOffset?camera.y*scale:0)};
  }
  function aim(upper,lower,w,{place,x,y,start=.22,finish=.82}){
    const {W,H,cy,span}=framing(upper,lower);
    const blend=smooth(start,finish,w/span);
    return {
      x:(.5-place.x)*w+(x-W/2)*(1-blend),
      y:(.5-place.y)*w*WorldChart.height/WorldChart.width+(y-H/2)*(1-blend)+(cy-H/2)*blend
    };
  }
  function schedule() {
    if(!raf && !document.hidden && current?.scene?.ready)raf=requestAnimationFrame(frame);
  }
  function caption(bar,label){
    const {cx,cy,x,y,iris,open}=camera;
    // Let the name follow the subject, while the close control rides
    // the upper right edge of the brass ring.
    bar.hidden=open<=.4 || iris<47;
    if(bar.hidden)return;
    const exit=project(cx+x+iris*.73,cy+y-iris*.72);
    const glass=current.id==="glass";
    const center=project(cx+x,cy+y);
    const limit=(delta,amount)=>Math.max(-amount,Math.min(amount,delta));
    const left=center.x+limit(label.x-center.x,iris*(glass?.15:.28));
    const top=center.y+limit(label.y-center.y,iris*.46);
    bar.classList.toggle("compact",iris<(glass?125:91));
    bar.style.setProperty("--label-size",Math.max(11,iris*(glass?.105:.133))+"px");
    bar.style.opacity=smooth(.4,.7,open)*smooth(47,60,iris);
    bar.style.left=left+"px";
    bar.style.top=top+"px";
    bar.style.setProperty("--exit-x","calc(50% + "+(exit.x-left)+"px)");
    bar.style.setProperty("--exit-y","calc(50% + "+(exit.y-top)+"px)");
  }
  function frame(now) {
    raf=0;
    if(!current?.scene?.ready || document.hidden)return;
    const {scene,canvas,bar}=current;
    if(dirty || now-last>=31) {
      if(dirty)caption(bar,scene.layout(camera));
      // A pan can request a fresh projection even with motion disabled.
      if(!reduced.matches)current.animTime=now;
      scene.draw(current.animTime || 0);
      if(canvas.hidden) {
        canvas.hidden=false;
        sea.dataset.portal=current.id;
      }
      dirty=false;
      last=now;
    }
    if(!reduced.matches)schedule();
  }
  document.addEventListener("visibilitychange",schedule);
  reduced.addEventListener("change",schedule);

  function update(left,top,w,h,upper,lower,enabled,flight,aim) {
    const {W,H,r,cy,f,span}=framing(upper,lower);
    // The chart has one pitch at each scale, even between landmarks, with
    // the places layer hidden, or when following a ship. Only the aperture
    // depends on where a particular landmark sits on the screen.
    const zoom=w/span;
    if(!camera.pitch && !current && zoom<.31)return;
    const pitch=fullPitch*smooth(.33,.95,zoom);
    const cx=W/2;
    let near=0,px=0,py=0,closest=null;
    if(enabled && zoom>.36){
      // Work in the tilted chart's local plane. A click or guided zoom
      // should never fly through an unrelated landmark on its way there.
      const rx=W*.5+.2*r,ry=H*.48;
      const guide=flight || aim;
      let best=Infinity;
      for(const p of places){
        if(guide && p!==guide.place && p!==guide.previous)continue;
        const x=left+w*p.x-cx,y=top+h*p.y-cy;
        const d=(x/rx)**2+(y/ry)**2;
        if(d<best){best=d;closest=p;px=x;py=y}
      }
      near=(1-smooth(Math.max(.96*r,W*.255),rx,Math.abs(px)))*
        (1-smooth(.60*r,ry,Math.abs(py)));
      // Measure the distance to each halfway line as a fraction of the
      // separation. Close the ring on both sides of that line, even when
      // both landmarks would otherwise be fully visible. No time lag on pan.
      for(const p of places){
        if(p===closest)continue;
        const dx=w*(p.x-closest.x)/rx,dy=h*(p.y-closest.y)/ry;
        const margin=1+2*(px/rx*dx+py/ry*dy)/(dx*dx+dy*dy);
        near=Math.min(near,smooth(.075,.73,margin));
      }
    }
    const open=smooth(.36,.80,zoom)*near;
    const rad=r*(.65+.39*smooth(.38,1,zoom));
    // Wheel and pinch steps multiply chart scale. Spread the closer view
    // across all remaining steps, up to the native resolution of the map.
    const detail=zoom>1?Math.min(1,Math.log(zoom)/Math.log(WorldChart.width/span)):0;
    const iris=8+(rad-8)*open;
    const next=open>0?closest:null;
    if(next)next.warm();
    if(current!==next) {
      if(current) {
        const old=current;
        old.canvas.hidden=old.bar.hidden=true;
        old.button.classList.remove("exploring");
        delete sea.dataset.portal;
        old.resource.releaseTimer=setTimeout(()=>old.scene.release(),2400);
      }
      current=next;
      if(current)clearTimeout(current.resource.releaseTimer);
    }
    Object.assign(camera,{cx,cy,r,f,x:px,y:py,zoom,detail,lens:1+.36*detail,lensY:next?.lensY??0,open,rad,iris,pitch,
      scenePitch:.18+pitch,sin:Math.sin(pitch),cos:Math.cos(pitch)});
    sea.style.setProperty("--portal-open",open);
    if(!current)return;
    const anchor=project(cx+px,cy+py);
    current.button.classList.toggle("exploring",open>.12);
    sea.style.setProperty("--portal-ink",smooth(0,.14,open));
    sea.style.setProperty("--portal-size",iris+"px");
    sea.style.setProperty("--portal-left",anchor.x+"px");
    sea.style.setProperty("--portal-top",anchor.y+"px");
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
    AstralSea.draw({left,top,w,h,W,H},c);
    if(!c.pitch) {
      WorldChart.draw(left,top,w,h,W,H);
      return "translate("+left+"px,"+top+"px)";
    }
    const a=unproject(0,0),b=unproject(W,0),d=unproject(W,H);
    WorldChart.draw(left-a.x,top-a.y,w,h,b.x-a.x,d.y-a.y);
    return "translate("+c.cx+"px,"+c.cy+"px) perspective("+c.f+"px) rotateX("+c.pitch+"rad) translate("+
      (left-c.cx)+"px,"+(top-c.cy)+"px)";
  }
  // Measure on the chart so the fade follows the foreshortened brass rim.
  function coverage(px,py) {
    if(!current)return 0;
    const p=unproject(px,py),c=camera;
    const depth=c.iris-Math.hypot(p.x-c.cx-c.x,p.y-c.cy-c.y);
    return smooth(-22,16,depth)*smooth(0,.18,c.open);
  }
  function center(){
    return current && project(camera.cx+camera.x,camera.cy+camera.y);
  }
  function zoomAnchor(x,y){
    const c=camera;
    if(!current || c.open<1)return null;
    const point=unproject(x,y);
    // Inside an open portal, an off-center wheel or pinch should not
    // gradually push the subject out of view. Dragging still pans normally.
    if(Math.hypot(point.x-c.cx-c.x,point.y-c.cy-c.y)>c.iris)return null;
    return {x:c.cx+c.x,y:c.cy+c.y};
  }
  return {places,focus,aim,update,project,unproject,zoomAnchor,chart,coverage,center,get active(){return current}};
})();
