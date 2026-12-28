// An off-axis view beneath the chart. Keep the procedural scenery and its
// buffers out of the initial atlas load until the Needle comes into view.
function createNeedleScene(canvas) {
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

  let W,H,DPR,R,iris,project,rim;
  // Preserve the seed of the original miniature after its star field.
  for(let i=0;i<1400;i++)random();
  const noiseTable=Float32Array.from({length:65536},random);
  const randAt=(x,y)=>noiseTable[(x&255)+((y&255)<<8)];
  function noise(x,y){
    const i=floor(x),j=floor(y),dx=ease(0,1,x-i),dy=ease(0,1,y-j);
    return lerp(lerp(randAt(i,j),randAt(i+1,j),dx),lerp(randAt(i,j+1),randAt(i+1,j+1),dx),dy);
  }

  // Pumice faces and ledges. Use the same ridges at successive
  // elevations so the shape remains continuous from every viewpoint.
  const islands=[];
  function crag(x,y,h,r,n=12,main=false) {
    const rings=main?[[-.085,1.04],[0,1],[.036,.94],[.106,.81],[.135,.78],[.153,.69],[.27,.53],[.31,.53],[.35,.44],[.432,.38],[.461,.41],[.494,.32],[.62,.24],[.68,.21],[.72,.2],[.84,.15],[.93,.085],[1,.018]]:
      [[-.42,1.05],[0,1],[.08,.86],[.18,.7],[.23,.6],[.38,.51],[.43,.4],[.68,.29],[.91,.14],[1,.022]];
    const cut=random()*tau,shift=(random()-.48)*r*.32,lean=(random()-.4)*r*.33;
    const flutes=Array.from({length:n},(_,i)=>[cut+tau*(i+.32*random())/n,.7+.5*random(),random()]);
    const verts=[],faces=[];
    for(let j=0;j<rings.length;j++){
      const [z,w]=rings[j], twist=.04*sin(14*z+cut);
      for(let i=0;i<n;i++){
        const [a,size,groove]=flutes[i], b=a+twist;
        const radius=r*w*size*(.92+random()*.19);
        const nz=z<=0?z:z===1?1:z+.019*(random()-.45)+.016*sin(a*2+5*z);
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
  // An unobstructed annulus around the one broad foot. The lowest ledges
  // are contiguous with the Needle. All other Keelspires lie beyond the lane.
  crag(0,0,2.06,.516,43,true);
  for(let i=0;i<13;i++){
    const a=i*tau/13+.05, h=.19+.7*random(),r=.116+.084*random();
    const d=.485-.152*h;
    crag(d*cos(a),.89*d*sin(a),h,r,13);
  }
  const sites=[{x:0,y:0,r:.514,spin:1}];
  const outliers=[
    [-1.47,-1.54,.585,.177],[1.35,-1.76,.465,.144],
    [-.31,-3.68,.52,.222],[1.08,-3.46,.31,.11],
    [-2.14,.12,.84,.22],[2.15,.53,.69,.19],
    [-1.58,1.56,.71,.19],[1.46,1.62,.56,.155]
  ];
  for(const [x,y,h,r] of outliers){
    cluster(x,y,h,r,3);
    sites.push({x,y,r,spin:x<0?1:-1});
  }
  islands.sort((a,b)=>a.y-b.y);
  const triangles=[];
  for(const m of islands)for(const {u,v,w} of m.faces){
    for(const i of [u,v,w]){
      const [x,y,z]=m.verts[i];
      triangles.push([x,y,z,0,0,0,0]);
    }
  }
  // Independent courses, expressed in the same units as the Keelspires.
  // The second boat sails in the opposite direction on the outer circuit.
  const courses=[{radius:1.01,phase:2.32,rate:-.114},{radius:1.264,phase:-.69,rate:.091}];
  const fleet=new Float32Array(8);
  function sail(t){
    courses.forEach(({radius,phase,rate},i)=>{
      const a=phase+t*rate,s=Math.sign(rate);
      fleet.set([radius*cos(a),radius*sin(a),-s*sin(a),s*cos(a)],4*i);
    });
  }
  function cutterMesh(vessel){
    const body=[];
    const plank=[.27,.111,.055],gold=[.94,.64,.31],mast=[.19,.105,.064];
    function tri(a,b,c,color){
      for(const v of [a,b,c])body.push(...v,...color,1);
    }
    function quad(a,b,c,d,color){
      tri(a,b,c,color);tri(a,c,d,color);
    }
    const deck=[[-.106,-.025],[-.067,-.041],[.047,-.035],[.136,0],[.047,.035],[-.067,.041],[-.106,.025]];
    const rail=(i,h,f=1)=>[deck[i][0]*f,deck[i][1]*f,h];
    for(let i=0;i<deck.length;i++){
      const j=(i+1)%deck.length;
      quad(rail(i,-.044,.7),rail(j,-.044,.7),rail(j,.038),rail(i,.038),plank);
      quad(rail(i,.026,1.02),rail(j,.026,1.02),rail(j,.037,1.02),rail(i,.037,1.02),gold);
      tri(rail(i,.038),rail(j,.038),[0,0,.038],[.62,.36,.17]);
    }
    quad([-.005,-.004,.02],[.005,.004,.02],[.005,.004,.28],[-.005,-.004,.28],mast);
    quad([-.005,.004,.02],[.005,-.004,.02],[.005,-.004,.28],[-.005,.004,.28],mast);
    const cloth=vessel?[.98,.206,.093]:[1.,.967,.772];
    const shade=vessel?[.72,.07,.036]:[.886,.656,.376];
    // Bent panels catch the wind, with a narrow jib ahead of the mast.
    const side=vessel?1:-1;
    for(const [height,foot,reach] of [[.207,.126,.051],[.256,-.116,-.072]]){
      const panel=(u,v)=>[foot*u,side*(reach*u+.035*sin(pi*u)*(1-v)),.056+(height-.056)*v*(1-u)+.015*u];
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6;
        quad(panel(a,0),panel(b,0),panel(b,1),panel(a,1),j<2?shade:cloth);
      }
    }
    tri([0,0,.28],[0,0,.244],[-.062,.024,.27],vessel?[1,.86,.45]:[.98,.181,.06]);
    return {body:new Float32Array(body),vessel};
  }
  const surface=buffer(),cutters=[cutterMesh(0),cutterMesh(1)];
  const needleSea={dx:.48,dy:-.877,wavelength:.785};
  let render,bounds;
  function init(){
    try{render=portalOcean(surface,{kind:"needle",sites,triangles,cutters,...needleSea})}
    catch(e){render=null;console.warn("Using the canvas Needle",e)}
  }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",init);
  init();
  const models=islands.map(s=>({...s,screen:s.verts.map(()=>[0,0,0])}));
  function rocks(g,back){
    for(const m of models) {
      if ((m.y<-.32)!==back)continue;
      const projected=project(m.x,m.y,m.h*.5);
      if(abs(projected[0]-W/2)>R*1.75+m.r*projected[2])continue;
      for(let i=0;i<m.verts.length;i++)m.screen[i]=project(...m.verts[i]);
      for(const mesh of m.faces) {
        if(mesh.u<m.n || mesh.v<m.n || mesh.w<m.n)continue; // Submerged skirt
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
  const texels=62;
  function makeSea(){
    const N=texels*10, c=buffer(N),g=c.getContext("2d");
    const pixels=g.createImageData(N,N),data=pixels.data;
    for(let i=0;i<N;i++){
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
      const outline=verts.slice(n,2*n);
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
      const [sx,y,scale,dy]=rim.view.waterAt(left,row);
      const width=(right-left)*scale;
      g.drawImage(water,(5+sx)*texels,(7+y)*texels,width*texels,max(1,dy*stride*texels),left,row,right-left,stride+.15);
    }
  }
  function cutter(g,t,far){
    const j=far*4,x=fleet[j],y=fleet[j+1],z=.012*sin(2*t+j);
    const angle=Math.atan2(fleet[j+3],fleet[j+2]);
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
      if((sin(a)>0)!==front || (!front && abs(cos(a))<.41))continue;
      const d=.52+dev*.21+.046*sin(3*a+.07*t);
      const point=project(.018+d*cos(a),d*sin(a),1.47+.022*cos(5*a)+dev*.052);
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
  // Keep a painted water and rock pass only on devices without WebGL.
  const layers=[];
  let needsPaint=true;
  function prepare(c){
    const g=c.getContext("2d");g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,W,H);
    g.lineJoin="round";g.lineCap="round";return g;
  }
  let lastFrame=0,time=0;
  function layout(camera) {
    R=camera.r;
    rim=portalRim(canvas,camera);
    ({W,H,DPR,iris}=rim);
    project=rim.view.project;
    bounds=oceanBounds(rim);
    needsPaint=true;
    return rim.labelAt(...project(0,0,.54));
  }
  function paintLayers(){
    // A still texture underneath the animated surface, made once.
    if(!layers.length)layers.push(buffer(),buffer(),buffer());
    for(const c of layers)if(c.width!==canvas.width)c.width=c.height=canvas.width;
    if(!water)water=makeSea();
    paintSea(prepare(layers[0]));
    rocks(prepare(layers[1]),true);
    rocks(prepare(layers[2]),false);
    needsPaint=false;
  }
  const drawLayer=c=>ctx.drawImage(c,0,0,W,H);
  function draw(now) {
    if(lastFrame)time+=min((now-lastFrame)/1000,.06);
    lastFrame=now;
    const g=ctx;
    sail(time);
    rim.begin(g);
    if(render && render(rim.view,time/4.75,bounds,fleet)){
      g.drawImage(surface,0,0,W,H);
      cloudBand(g,time,false);
    }else{
      if(needsPaint)paintLayers();
      drawLayer(layers[0]);
      paintBlueSwell(g,rim.view,time,sites);
      drawLayer(layers[1]);
      for(let i=0;i<2;i++)if(fleet[i*4+1]<0)cutter(g,time,i);
      cloudBand(g,time,false);
      drawLayer(layers[2]);
      for(let i=0;i<2;i++)if(fleet[i*4+1]>=0)cutter(g,time,i);
    }
    seaSpray(g,rim.view,sites,time/4.75,needleSea);
    cloudBand(g,time,true);
    birds(g,time);
    rim.end(g);
  }
  function release(){
    for(const c of [canvas,surface,...layers])c.width=c.height=1;
    lastFrame=0;
  }
  return {layout,draw,release,ready:true};
}
