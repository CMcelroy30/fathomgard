// An off-axis view beneath the chart. Keep the procedural scenery and its
// buffers out of the initial atlas load until the Needle comes into view.
function createNeedleScene(canvas, ready) {
  "use strict";
  const ctx=canvas.getContext("2d"), pi=Math.PI, tau=2*pi;
  const {cos,sin,sqrt,abs,min,max,pow,exp,floor,round,hypot}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
  let seed=174;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shade=(a,b,f)=>a.map((x,i)=>lerp(x,b[i],clamp(f)));
  const rgb=(c)=>"rgb("+c.map(v=>round(clamp(v,0,255))).join(",")+")";
  const buffer=(w=1,h=w)=>{const c=document.createElement("canvas"); c.width=w;c.height=h;return c};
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

  // Local coordinates run east, south and up. The sea is recessed
  // below a second, independently pitched plane fixed to the chart.
  let W,H,DPR,R,cx,cy,f,ca,sa,cs,ss,ox,oy,rad,iris,depth,horizon;

  let rim;
  // Preserve the seed of the original miniature after its star field.
  for(let i=0;i<1400;i++)random();
  const noiseTable=Float32Array.from({length:65536},random);
  const randAt=(x,y)=>noiseTable[(x&255)+((y&255)<<8)];
  function noise(x,y){
    const i=floor(x),j=floor(y),dx=ease(0,1,x-i),dy=ease(0,1,y-j);
    return lerp(lerp(randAt(i,j),randAt(i+1,j),dx),lerp(randAt(i,j+1),randAt(i+1,j+1),dx),dy);
  }
  function project(x,y,z=0){
    const k=f/(f-oy*sa+rad*(depth-y*ss-z*cs));
    return [cx+(ox+rad*x)*k,cy+(oy*ca+rad*(horizon+y*cs-z*ss))*k,k*rad];
  }

  // Pumice faces and ledges. Use the same ridges at successive
  // elevations so the shape remains continuous from every viewpoint.
  const islands=[];
  function crag(x,y,h,r,n=12,main=false) {
    const rings=main?[[0,1],[.036,.94],[.106,.81],[.135,.78],[.153,.69],[.27,.53],[.31,.53],[.35,.44],[.432,.38],[.461,.41],[.494,.32],[.62,.24],[.68,.21],[.72,.2],[.84,.15],[.93,.085],[1,.018]]:
      [[0,1],[.08,.86],[.18,.7],[.23,.6],[.38,.51],[.43,.4],[.68,.29],[.91,.14],[1,.022]];
    const cut=random()*tau,shift=(random()-.48)*r*.32,lean=(random()-.4)*r*.33;
    const flutes=Array.from({length:n},(_,i)=>[cut+tau*(i+.32*random())/n,.7+.5*random(),random()]);
    const verts=[],faces=[];
    for(let j=0;j<rings.length;j++){
      const [z,w]=rings[j], twist=.04*sin(14*z+cut);
      for(let i=0;i<n;i++){
        const [a,size,groove]=flutes[i], b=a+twist;
        const radius=r*w*size*(.92+random()*.19);
        const nz=z===0?0:z===1?1:z+.019*(random()-.45)+.016*sin(a*2+5*z);
        verts.push([x+cos(b)*radius+z*shift,y+.86*sin(b)*radius+z*lean,h*nz]);
      }
    }
    function add(u,v,w,j,i) {
      const a=verts[u], b=verts[v], c=verts[w], ab=b.map((m,k)=>m-a[k]),ac=c.map((m,k)=>m-a[k]);
      let nx=ab[1]*ac[2]-ab[2]*ac[1], ny=ab[2]*ac[0]-ab[0]*ac[2], nz=ab[0]*ac[1]-ab[1]*ac[0];
      const length=hypot(nx,ny,nz)||1;
      nx/=length; ny/=length; nz/=length;
      const elev=(a[2]+b[2]+c[2])/(h*3), seam=flutes[i][2];
      const diffuse=clamp((-.81*nx-.16*ny+.58*nz+.165)*1.1);
      const light=clamp(.08+.10*seam+.7*diffuse+.06*random()+.12*elev);
      const base=shade([32,45,59],[147,85,61],light*2.4);
      const warm=shade(base,[236,165,90],(light-.33)*2.4);
      let color=shade(warm,[255,235,172],(light-.71)*3.4);
      if (j===1 || (main && j===9) || (main && j===5))color=shade(color,[106,64,47],.26);
      if(nz>.52 && elev<.81 && random()>.56)color=shade(color,[119,144,71],.54);
      color=shade(color,[13,82,94],.48*exp(-elev*13));
      color=shade(color,[122,198,201],clamp(-y*.143-.09,0,.59));
      faces.push({u,v,w,paint:rgb(color)});
    }
    for(let j=0;j<rings.length-1;j++) for(let i=0;i<n;i++){
      const u=j*n+i, v=j*n+(i+1)%n;
      if(random()<.5){add(u,v,u+n,j,i);add(v,v+n,u+n,j,i)}
      else{add(u,v,v+n,j,i);add(u,v+n,u+n,j,i)}
    }
    islands.push({x,y,h,r,verts,faces,n,main});
  }
  function cluster(x,y,h,r,size=4) {
    crag(x,y,h,r,15);
    for(let i=0;i<size;i++){
      const a=tau*i/size+.2*random(), d=r*(.61+.51*random());
      crag(x+d*cos(a),y+.82*d*sin(a),h*(.08+.36*random()),r*(.2+.4*random()),8);
    }
  }
  cluster(-1.97,-2.34,.89,.40);
  cluster(.58,-2.79,.62,.26);
  cluster(1.73,-1.61,1.03,.35);
  cluster(-1.17,-1.02,.99,.31);
  cluster(-.79,-1.28,.48,.20);
  cluster(1.04,-.68,.71,.30);
  cluster(1.43,-.46,.36,.15,2);
  crag(.02,0,1.84,.59,26,true);
  crag(-.34,-.14,1.01,.20); crag(.32,.04,.82,.22);
  crag(-.36,.14,.75,.23); crag(.21,.31,.45,.18);
  crag(.52,.09,.41,.155); crag(-.56,.24,.27,.125);
  for(let i=0;i<12;i++) {
    const a=pi*(i/12)+.08;
    crag(.51*cos(a),.41*sin(a),.08+.25*random(),.08+.095*random(),8);
  }
  cluster(-1.63,.34,.46,.21,3);
  cluster(1.46,.76,1.18,.34);
  cluster(-1.12,1.48,1.59,.35);
  cluster(-.79,1.62,.72,.21,2);
  cluster(.61,1.72,1.32,.31,3);
  cluster(1.12,1.62,.45,.17,3);
  islands.sort((a,b)=>a.y-b.y);
  const models=islands.map(s=>({...s,screen:s.verts.map(()=>[0,0,0])}));
  function rocks(g,back){
    for(const m of models) {
      if ((m.y<-.32)!==back)continue;
      const projected=project(m.x,m.y,m.h*.5);
      if(abs(projected[0]-cx-ox)>R*1.75+m.r*projected[2])continue;
      for(let i=0;i<m.verts.length;i++)m.screen[i]=project(...m.verts[i]);
      for(const mesh of m.faces) {
        const a=m.screen[mesh.u], b=m.screen[mesh.v], c=m.screen[mesh.w];
        if((b[0]-a[0])*(c[1]-a[1])<(c[0]-a[0])*(b[1]-a[1]))continue;
        g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.closePath();
        g.fillStyle=g.strokeStyle=mesh.paint;g.lineWidth=.6;g.fill();g.stroke();
      }
    }
  }

  // An unwrapped sea plane. Its perspective is evaluated one scanline
  // at a time so a pan can look behind either side of the mountains.
  let water;
  const texels=120;
  function* makeSea(){
    const N=texels*10, c=buffer(N),g=c.getContext("2d");
    const pixels=g.createImageData(N,N),data=pixels.data;
    for(let i=0;i<N;i++){
      if(i%8===0)yield;
      const y=i/texels-7;
      for(let j=0;j<N;j++){
        const x=j/texels-5;
        const u=noise(x*2+2,y*1.8)*.82, v=noise(x*5+6,y*4)*.37;
        const swell=noise(x*9+u*2,y*13+u*6+v*4);
        const ripple=noise(x*24+v*7,y*42+u*20+v*9+swell*1.2);
        const streak=noise(x*48+v*12,y*89+u*40+v*23+swell*5);
        const intensity=clamp(.37*u+.64*v+.21*swell+.18*ripple+.18*streak+random()*.06-.04);
        const light=pow(clamp(intensity*1.2+.06),2);
        const mist=ease(-1,-5,y)*.6;
        const k=4*(j+N*i);
        data[k]=lerp(8+light*43,138,mist);
        data[k+1]=lerp(66+light*119,204,mist);
        data[k+2]=lerp(89+light*103,208,mist);
        data[k+3]=255;
      }
    }
    g.putImageData(pixels,0,0);
    yield;
    g.translate(5*texels,7*texels);g.scale(texels,texels);
    g.lineCap="round";
    for(const s of islands){
      const {x,y,r}=s;
      const grad=stops(g.createRadialGradient(x,y,0,x,y,2.3*r),["#56ddd1ce","#40eacbb5","#39eac926","#49e8c000"]);
      disk(g,x,y,r*2.3,grad);
    }
    for(const s of islands) {
      const {x,y,h,r}=s;
      const shade=stops(g.createLinearGradient(x,y,x+h,y+h*.32),["#022133da","#033d4c9e","#053e5900"]);
      path(g,[[x-.65*r,y+.58*r],[x+.76*r,y+.84*r],[x+.57*h,y+.28*h],[x+h,y+.32*h],[x+.48*h+.4*r,y+.08*h],[x+.46*r,y-.75*r]],shade);
    }
    for(let j=0;j<8400;j++){
      const x=random()*7-3.5, y=random()*6.8-4.65;
      const l=random()**2*.096+.007, angle=.14*sin(8*x+3*y)+random()*.25;
      line(g,[x,y],[x+l,y+l*angle],j%3?"#a9ffe83b":"#043c604d",.003+.009*random());
    }
    for(const s of islands) {
      const {x,y,r,verts,n}=s;
      const outline=verts.slice(0,n);
      for(let j=0;j<3;j++){
        const c=j===0?"#e8fff4d7":j===1?"#befff4ac":"#b8fff962";
        for(let i=0;i<n*2;i++){
          const a=outline[i%n],b=outline[(i+1)%n],k=1.02+j*.11+random()*.08;
          const t=random()*.68, p=t+.12+random()*.63;
          const pt=u=>[x+(lerp(a[0],b[0],u)-x)*k,y+(lerp(a[1],b[1],u)-y)*k];
          line(g,pt(t),pt(p),c,.006+.016*random());
        }
      }
      for(let i=0;i<r*300;i++){
        const a=random()*tau,d=r*(.8+.6*random());
        disk(g,x+cos(a)*d,y+sin(a)*d*.88,.003+random()*.009,"#c7fffab8");
      }
    }
    return c;
  }
  function paintSea(g){
    const center=rim.rimPoint(0,0);
    const left=max(0,center[0]-iris*1.47),right=min(W,center[0]+iris*1.47);
    const top=max(0,floor(center[1]-1.32*iris)),bot=min(H,center[1]+iris*1.49);
    g.fillStyle="#407e90";g.fillRect(0,0,W,H);
    if(left>=right)return;
    const stride=1/DPR;
    for(let row=top;row<bot;row+=stride){
      const q=(row-cy)/f;
      const y=(q*(f-oy*sa+rad*depth)-oy*ca-rad*horizon)/(rad*(cs+q*ss));
      const k=(f-oy*sa+rad*(depth-y*ss))/f;
      const sx=((left-cx)*k-ox)/rad;
      const width=(right-left)*k/rad;
      const dy=k*stride/rad/(cs+q*ss);
      g.drawImage(water,(5+sx)*texels,(7+y)*texels,width*texels,max(1,dy*texels),left,row,right-left,stride+.15);
    }
  }
  const glints=Array.from({length:480},()=>[random()*5-2.5,random()*5.5-3.8,random()*tau,random()*.043+.006]);
  function seaLight(g,t) {
    for(const [a,b,c,d] of glints){
      const alpha=.56*pow(.5+.5*sin(1.9*t+c+2*b),6);
      if(alpha<.06)continue;
      const p=project(a+.023*sin(b*3+t),b+.024*cos(c+t));
      g.globalAlpha=alpha;
      line(g,p,[p[0]+d*p[2],p[1]-.4],"#ffffe6",.7+alpha*.8);
    }
    g.globalAlpha=1;
  }
  function cutter(g,t,far=false){
    const phase=t*.084,x=far ? .086+.009*sin(phase) : -.77+.28*sin(phase),
      y=far ? -1.214+.015*cos(phase) : .58+.10*cos(phase*.81),z=.008*sin(2*t);
    const angle=far ? .22+.045*sin(t*.37) : -.45+.16*sin(phase*.88);
    const size=far ? .94 : 1;
    const boat=(u,v,h=0)=>project(x+size*(u*cos(angle)-v*sin(angle)),y+size*(u*sin(angle)+v*cos(angle)),size*h+z);
    for(let j=0;j<44;j++){
      const d=(j/44+t*.14)%1;
      const w=(j%2?1:-1)*(.034+.091*d+.019*sin(d*21+t));
      g.globalAlpha=(1-d)*.82;
      line(g,boat(-.08-.36*d,w),boat(-.1-.37*d,w*1.08),"#cefff5",.55+.75*(1-d));
    }
    g.globalAlpha=1;
    path(g,[boat(-.09,-.033),boat(.13,0),boat(-.09,.034)],"#291b1d");
    path(g,[boat(-.09,.034),boat(.05,.033),boat(.13,0),boat(.052,.038,-.017),boat(-.079,.029,-.017)],"#48241a");
    path(g,[boat(-.078,-.023,.008),boat(.105,.003,.01),boat(-.078,.02,.01)],"#edb15c");
    line(g,boat(0,0),boat(0,0,.248),"#442b1b",1.15);
    path(g,[boat(0,0,.224),boat(-.125,.012,.062),boat(-.047,.033,.05),boat(0,.015,.052)],far?"#ff5338":"#fff2c6");
    path(g,[boat(0,0,.224),boat(-.047,.033,.05),boat(0,.015,.052)],far?"#94182a":"#dea765");
    path(g,[boat(.013,0,.179),boat(.026,.012,.041),boat(.121,0,.048)],far?"#ef271c":"#fff9de");
    path(g,[boat(0,0,.25),boat(-.081,.015*sin(4*t),.241),boat(0,0,.216)],far?"#fff3bb":"#d04122");
    if(far)line(g,boat(-.107,.026,.073),boat(.117,0,.066),"#ffdf91",.95);
    line(g,boat(.02,.036,-.009),boat(.119,.01,.001),"#fcfffa",.85);
  }
  const wisp=buffer(96,56);
  {
    const g=wisp.getContext("2d");
    g.translate(48,28);g.scale(1.8,1);
    const grad=stops(g.createRadialGradient(0,0,0,0,0,26),["#fffceaff","#e9faffd0","#e6fbff65","#f0ffff00"]);
    disk(g,0,0,26,grad);
  }
  const clouds=Array.from({length:205},()=>[random()*tau,random()-.5,random(),random()]);
  function cloudBand(g,t,front){
    for(const [phase,dev,size,density] of clouds){
      const a=t*.09+phase;
      if((sin(a)>0)!==front)continue;
      const d=.52+dev*.21+.046*sin(3*a+.07*t);
      const point=project(.018+d*cos(a),d*sin(a),1.34+.022*cos(5*a)+dev*.052);
      const r=point[2]*(.025+size*.18);
      g.globalAlpha=(.12+density*.29)*(.20+.8*pow(cos(phase*2.5),2));
      g.drawImage(wisp,point[0]-r,point[1]-r*.36,r*2,r*.72);
    }
    g.globalAlpha=1;
  }
  function birds(g,t){
    for(let i=0;i<7;i++){
      const a=t*.24+4.15+i*.29+(i>3?2.6:0);
      const radius=.87+i*.036+.08*sin(i*38+t*.19);
      const lift=1.14+.093*sin(i*17+a)+.14*cos(3*i);
      const x=cos(a)*radius,y=sin(a)*.58+cos(32*i)*.082;
      const p=project(x,y,lift),s=p[2]*(.025+.008*sin(i+2));
      const flap=sin(i*19+4.5*t), angle=.4*sin(a*1.9+i*.6);
      g.save();g.translate(p[0],p[1]);g.rotate(angle);g.scale(s,s);
      g.beginPath();g.moveTo(-1.35,-.27-.55*flap);
      g.quadraticCurveTo(-.63,-.52-.26*flap,0,-.11);
      g.quadraticCurveTo(.65,-.64-.26*flap,1.33,-.21-.55*flap);
      g.quadraticCurveTo(.47,-.32-.20*flap,0,.25);
      g.quadraticCurveTo(-.42,-.27-.17*flap,-1.35,-.27-.55*flap);
      g.fillStyle="#fffce8";g.shadowColor="#052833";g.shadowBlur=2;g.shadowOffsetY=1;g.fill();g.restore();
    }
  }
  const layers=[buffer(),buffer(),buffer()];

  const prepare=c=>{
    const g=c.getContext("2d");g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,W,H);
    g.lineJoin="round";g.lineCap="round";return g;
  };

  const drawLayer=c=>ctx.drawImage(c,0,0,W,H);
  let lastFrame=0, time=0;

  // Build the sea texture in small batches. Nothing in this miniature
  // advances the voyage clock or uses the simulation's random numbers.
  const texture=makeSea();
  function batch() {
    const until=performance.now()+6;
    do {
      const next=texture.next();
      if(next.done) {
        water=next.value;
        ready();
        return;
      }
    } while(performance.now()<until);
    setTimeout(batch,0);
  }
  setTimeout(batch,0);

  function layout(camera) {
    R=camera.r;
    f=3.34*R;
    rim=portalRim(canvas,camera,layers);
    ({W,H,DPR,cx,cy,iris}=rim);
    ca=camera.cos; sa=camera.sin;
    cs=cos(.18+camera.pitch); ss=sin(.18+camera.pitch);
    ox=camera.x; oy=camera.y;
    rad=rim.rad;
    depth=2.46; horizon=.506;
    paintSea(prepare(layers[0]));
    rocks(prepare(layers[1]),true);
    rocks(prepare(layers[2]),false);
    return rim.labelAt(...project(.02,0,.6));
  }
  function draw(now) {
    if(lastFrame)time+=min((now-lastFrame)/1000,.06);
    lastFrame=now;
    const g=ctx;
    rim.begin(g);
    drawLayer(layers[0]);seaLight(g,time);
    drawLayer(layers[1]);cutter(g,time,true);cloudBand(g,time,false);
    drawLayer(layers[2]);cutter(g,time);cloudBand(g,time,true);
    birds(g,time);
    rim.end(g);
  }
  function release() {
    for(const c of [canvas,...layers])c.width=c.height=1;
    lastFrame=0;
  }
  return {layout,draw,release,get ready(){return !!water}};
}
