// Orbiting Coral, looking down through the surface into a column of reefs.
function createCoralScene(canvas) {
  "use strict";
  const g=canvas.getContext("2d"),surface=document.createElement("canvas");
  let seed=2780;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {cos,sin,min,max,abs,exp,hypot,PI}=Math,tau=PI*2;
  const reefs=[];
  const palette=[
    [.92,.36,.27],[.98,.64,.29],[.98,.44,.43],
    [.19,.84,.78],[.56,.46,.92],[.43,.66,.92]
  ];
  function colony(x,y,z,r,tilt,detail=1) {
    const body=[],phase=tau*random();
    const reef={x,y,z,r,phase,body};
    reefs.push(reef);
    // The material's fourth channel selects stone, shelf or antler coral.
    function tri(a,b,c,paint) {
      for(const p of [a,b,c])body.push(...p,...paint);
    }
    function strip(a,b,paint){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        tri(a[i],b[i],a[j],paint);
        tri(a[j],b[i],b[j],paint);
      }
    }
    function stone(dx,dy,dz,w,h,n) {
      const flutes=Array.from({length:n},(_,i)=>{
        const a=(i+.48*random())*tau/n;
        return [cos(a),sin(a),.76+.42*random(),.23*(random()-.5)];
      });
      const drift=.6*(random()-.5),bias=1.3*random();
      let last;
      for(const [level,size] of [[-.53,0],[-.46,.42],[-.35,.92],[-.25,1.01],[-.18,.89],
                                  [-.08,.93],[.08,.75],[.17,.78],[.36,.55],[.69,.18],[.78,0]]){
        const ring=flutes.map(([u,v,k,j])=>{
          const m=size*(.88+.2*random())*k;
          return [dx+w*(u*m+drift*level),dy+h*(level+m*(j+.1*random())),dz+.84*w*v*m];
        });
        if(last)strip(last,ring,[bias,level,random(),0]);
        last=ring;
      }
    }
    // Antlers branch outward through space, with warm tips in the sun
    // and luminescent growth on the shaded undersides.
    function fan(start,a,len,width,tier,tint,bend) {
      const b=a+.43*(random()-.5);
      const end=[start[0]+len*sin(b),start[1]-len*cos(b),start[2]+len*(bend+random()*.34-.17)];
      const side=[width*cos(b),width*sin(b),0];
      const point=(p,s)=>p.map((v,i)=>v+s*side[i]);
      const paint=[...tint,tier===0?3:2];
      tri(point(start,-1),point(start,1),point(end,-.74),paint);
      tri(point(start,1),point(end,.74),point(end,-.74),paint);
      if(tier===0)return;
      const d=.32+random()*.52;
      fan(end,b-d,len*(.6+.3*random()),width*.75,tier-1,tint,bend);
      fan(end,b+.61*d,len*(.61+.32*random()),width*.76,tier-1,tint,bend);
      if(tier>1 && random()<.49)fan(end,b+.03,len*.65,width*.68,tier-1,tint,-bend);
    }
    function plate(p,s,tint) {
      const row=[];
      for(let i=0;i<10;i++){
        const a=i*tau/10,k=(.81+.34*random())*s;
        row.push([p[0]+cos(a)*k,p[1]-.22*k+.14*k*sin(a)+.09*k*sin(3*a),p[2]+sin(a)*k]);
      }
      for(let i=0;i<row.length;i++){
        const j=(i+1)%row.length;
        tri(p,row[i],row[j],[...tint,1]);
        const down=a=>[a[0],a[1]+.125*s,a[2]];
        tri(row[i],down(row[i]),row[j],[...tint,2]);
      }
    }
    const crown=z>-.075;
    stone(0,0,0,.92,crown?1.21:.86,detail===2?27:12);
    for(let i=0;i<detail*5+2;i++){
      const a=i*2.4, u=cos(a),v=sin(a);
      const w=.17+.32*random(),h=(.36+.8*random())*(crown?1.18:.69);
      stone(.64*u,.04*random()-.08,.57*v,w,h,detail===2?12:7);
    }
    if(crown && detail>0){
      for(let i=0;i<6;i++)stone(.69*random()-.44,-.27-.22*random(),-.13+.28*random(),.12+.15*random(),.62+.74*random(),10);
    }
    for(let i=0;i<detail*10;i++){
      const a=PI*random(),u=cos(a),v=sin(a),below=i%5===1;
      const p=[u*.82,below?.21:-.26-random()*.07,v*.69];
      const tint=palette[below?3+i%3:crown?i%3:3+i%3];
      const size=.052+random()*.148;
      fan(p,(below?PI:0)+u*.61,size,.009+size*.086,detail+2,tint,random()-.4);
      if(!below)for(let j=0;j<4;j++){
        plate([p[0]+.22*random()-.1,p[1]+.09-.057*j,p[2]+.08+.14*random()],.043+.109*random(),tint);
      }
    }
    // Grow table corals over the exposed shoulders as well as the sides.
    // Keep this detail independent of the drift and placement of other reefs.
    const placementSeed=seed;
    for(let i=0;i<detail*7;i++){
      const a=i*2.4,u=cos(a),v=sin(a),d=.33+.46*random();
      const p=[u*d,-(crown?.79:.49)+d*.36,v*d*.85];
      const tint=palette[(crown?0:3)+i%3];
      const size=.09+.09*random();
      for(let j=0;j<4;j++){
        const span=size*(1-j*.15);
        plate([p[0]+.1*sin(j*2),p[1]-.052*j,p[2]+.09*cos(j*2)],span,
          tint.map(c=>c*(.63+.17*j)));
      }
      if(i%2===0)fan(p,u*.46,size*1.12,.019,detail+2,tint,v*.76);
    }
    seed=placementSeed;
    // A shallow cant keeps successive fragments from reading as flat tiers.
    const c=cos(tilt),s=sin(tilt);
    for(let i=0;i<body.length;i+=7){
      const u=body[i],v=body[i+1],w=body[i+2];
      body[i]=r*(c*u-s*v);
      body[i+1]=r*(.96*w-.27*v);
      body[i+2]=-r*(s*u+c*v+.27*w);
    }
    reef.body=new Float32Array(body);
  }
  // The two largest colonies break the surface. The smaller moons wind
  // downward around the same column in the clear water between them.
  colony(-.42,-1.19,.007,.565,-.085,2);
  colony(1.04,-1.67,-.018,.318,.15,2);
  colony(-1.62,-.33,-.025,.221,-.29);
  colony(.91,-.32,-.22,.419,-.18,2);
  colony(-.99,.09,-.38,.392,.18,2);
  colony(.33,.54,-.64,.243,.28,2);
  colony(-.21,-.27,-.89,.303,-.16,2);
  colony(.32,-1.21,-.57,.228,.11,2);
  colony(-.15,-1.73,-1.32,.165,-.18);
  colony(-.66,-1.06,-1.74,.192,.26);
  colony(.35,-.84,-1.94,.137,-.22);
  colony(.17,-1.39,-2.44,.114,.08);
  colony(-.17,-1.64,-2.82,.121,.23);
  for(let i=0;i<61;i++){
    const a=i*2.4,d=.48+random()*1.65;
    const drop=.13+random()**2*2.52;
    colony(cos(a)*d,-.77+sin(a)*d-.44*drop,-drop,.035+random()**3*.142,random()-.5,0);
  }
  const sites=reefs.slice(0,3);
  sites.forEach((s,i)=>s.spin=i===1?-1:1);
  const reefSea={dx:.39,dy:-.921,wavelength:.65};
  let renderer,bounds;
  function init(){
    try { renderer=portalOcean(surface,{kind:"coral",sites,reefs,...reefSea}); }
    catch(e){renderer=null;console.warn("Using the canvas reef",e)}
  }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",init);
  init();
  const motes=Array.from({length:170},()=>[random()*2.6-1.3,random(),random(),random()*tau]);
  let last=0,time=0,rim,view;
  function layout(camera) {
    rim=portalRim(canvas,camera);
    view=rim.view;
    bounds=oceanBounds(rim);
    return rim.labelAt(...view.project(-.06,-.73,.012));
  }
  function drift(reef){
    const {x,y,z,r,phase}=reef;
    const a=(z>-.1?.023:.175)*sin(.114*time+phase);
    reef.offset=[x*cos(a)-(y+.79)*sin(a),x*sin(a)+(y+.79)*cos(a)-.79,
      z+.015*sin(.63*time+phase)*min(1,.1/r)];
  }
  function life(){
    g.globalCompositeOperation="screen";
    for(const item of reefs){
      const [x,y,z]=item.offset;
      if(item.r<.2 || z< -1.1)continue;
      const [sx,sy,k]=view.project(x+.32*item.r,y+.65*item.r,z);
      const r=item.r*k*.81;
      const glow=g.createRadialGradient(sx,sy,0,sx,sy,r);
      glow.addColorStop(0,"#3adbe66e");glow.addColorStop(.48,"#246ad344");glow.addColorStop(1,"#12228800");
      g.fillStyle=glow;g.globalAlpha=.52+.16*sin(time+item.phase);
      g.fillRect(sx-r,sy-r,2*r,2*r);
    }
    // Moving points of sunlight on the sea surface pass across the dimmer
    // submerged reefs. Two shoals pass between the tops of the colonies.
    for(const [u,v,z,a] of motes){
      const [sx,sy,k]=view.project(u*1.85+.047*sin(time*.38+a),v*4.9-3.46,0);
      g.globalAlpha=.76*(.5+.5*sin(a+time*1.31))**5;
      g.fillStyle="#e6fff7";
      g.fillRect(sx,sy,k*(.008+.031*z),.59+z);
    }
    g.globalCompositeOperation="source-over";
    for(let i=0;i<29;i++){
      const [u,v,z,a]=motes[i],dir=i<17?1:-1;
      const x=dir*((time*.162+2.26+u*.43)%6.4-3.2);
      const y=(i<17?.48:-2.17)+.26*(v-.5)+.14*sin(x*2.7+time*.24)+.009*sin(a+time);
      const [sx,sy,k]=view.project(x,y,-.044);
      g.save();
      g.translate(sx,sy);g.rotate(.25*cos(x*2.7+time*.24));
      const size=(.017+.019*z)*k;
      g.scale(dir*size,size);
      g.globalAlpha=.81;
      g.fillStyle="#042538";
      g.beginPath();g.moveTo(-.61,0);g.quadraticCurveTo(.17,-.62,1,0);g.quadraticCurveTo(.32,.49,-.61,0);
      const flap=.19+.21*sin(7*time+a);
      g.lineTo(-1.15,flap);g.lineTo(-1.08,-flap);g.fill();
      g.fillStyle="#f9da97";g.fillRect(-.35,-.22,.82,.093);
      g.restore();
    }
    g.globalAlpha=1;
  }
  // Without WebGL, project the same colonies back to front. Cache the
  // shaded geometry in local space so drifting it only costs a drawImage.
  function simpleReef(){
    const [cx,cy,k]=view.project(0,-.62);
    const bg=g.createRadialGradient(cx,cy,0,cx,cy,k*2.79);
    for(const [h,c] of [[0,"#052036"],[.38,"#083d59"],[.76,"#107b87"],[1,"#459da0"]])bg.addColorStop(h,c);
    g.fillStyle=bg;g.fillRect(0,0,rim.W,rim.H);
    paintBlueSwell(g,view,time,sites);
    for(const item of [...reefs].sort((a,b)=>a.offset[1]*view.ss+a.z*view.cs-b.offset[1]*view.ss-b.z*view.cs)){
      const [x,y,z]=item.offset;
      const [sx,sy,k]=view.project(x,y,z),s=2*item.r*k;
      if(!item.sprite || Math.abs(item.tilt-view.cs)>.055){
        const c=document.createElement("canvas"),m=c.getContext("2d");
        const scale=item.r>.18?122:46;
        c.width=c.height=scale*4;
        m.translate(scale*2,scale*2);m.scale(scale/item.r,scale/item.r);
        const b=item.body,faces=[],h=i=>b[i+1]*view.ss+b[i+2]*view.cs;
        for(let i=0;i<b.length;i+=21)faces.push(i);
        faces.sort((i,j)=>h(i)+h(i+7)+h(i+14)-h(j)-h(j+7)-h(j+14));
        const vertical=i=>b[i+1]*view.cs-b[i+2]*view.ss;
        for(const i of faces){
          const w=sin(i*54)*.23+.81;
          const rgb=b[i+6]>0?b.subarray(i+3,i+6):b[i+2]+z>.01?[.79,.63,.44]:[.19,.49,.52];
          m.fillStyle=m.strokeStyle="rgb("+Array.from(rgb,u=>Math.round(u*255*w)).join(",")+")";
          m.lineWidth=.65*item.r/scale;
          m.beginPath();m.moveTo(b[i],vertical(i));m.lineTo(b[i+7],vertical(i+7));m.lineTo(b[i+14],vertical(i+14));m.closePath();
          m.fill();m.stroke();
        }
        item.sprite=c;item.tilt=view.cs;
      }
      g.globalAlpha=exp(1.16*min(0,z));
      g.drawImage(item.sprite,sx-s,sy-s,s*2,s*2);
    }
    g.globalAlpha=1;
  }
  function draw(now){
    if(last)time+=min(.08,(now-last)/1000);
    last=now;
    reefs.forEach(drift);
    rim.begin(g);
    const rendered=renderer && renderer(view,time/4.92,bounds);
    if(rendered)g.drawImage(surface,0,0,rim.W,rim.H);
    g.save();
    if(!rendered)simpleReef();
    seaSpray(g,view,sites,time/4.92,reefSea,.58);
    life();
    g.restore();
    rim.end(g);
  }
  function release(){
    canvas.width=canvas.height=surface.width=surface.height=1;
    for(const item of reefs)item.sprite=null;
    last=0;
  }
  return {layout,draw,release,ready:true};
}
