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
  let renderer;
  function init(){
    try { renderer=reefRenderer(surface,reefs); }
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
    const rendered=renderer && renderer(view,time,rim);
    if(rendered)g.drawImage(surface,0,0,rim.W,rim.H);
    g.save();
    if(!rendered)simpleReef();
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

// Lit rock strata, rippling surface, and depth-dependent absorption.
// The sea and the formations sample the same waterline and sunlight.
function reefRenderer(canvas,reefs) {
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,"#version 300 es\nprecision highp float;\n"+source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 local;
    layout(location=1) in vec4 material;
    uniform vec3 origin;
    uniform mat4 projection;
    uniform float t;
    out vec3 point;
    out vec3 stone;
    flat out vec4 paint;
    void main(){
      paint=material;
      point=material.a<0.?local:local+origin;
      stone=local;
      float wet=smoothstep(0.,.39,-point.z);
      point.xy+=wet*.009*vec2(sin(29.*point.y+t*1.45),sin(19.*point.x+t*.81));
      gl_Position=projection*vec4(point,1.);
    }
  `);
  shader(gl.FRAGMENT_SHADER,`
    in vec3 point;
    in vec3 stone;
    flat in vec4 paint;
    uniform float t;
    uniform vec3 eye;
    uniform vec3 land[3];
    uniform sampler2D grain;
    out vec4 color;
    float noise(vec2 p){
      vec2 f=fract(p);
      return textureLod(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).x;
    }
    float fbm(vec2 p) {
      return .51*noise(p)+.27*noise(p*2.13)+.14*noise(p*4.16)+.08*noise(p*8.5);
    }
    float ridge(float x,float width){return 1.-smoothstep(0.,width,abs(x));}
    // Each fragment below the waves looks out through the water surface
    // at a different spot as the viewer passes across the opening.
    float shelf(vec2 p,vec3 reef) {
      vec2 d=p-reef.xy;
      return length(d*vec2(.95,1.14))/reef.z;
    }
    void main(){
      float d=max(0.,-point.z);
      vec2 p=mix(point.xy,eye.xy,d/(eye.z+d));
      vec2 current=vec2(t*.054,-t*.036);
      float swell=fbm(p*2.86+current);
      float ripple=noise(p*vec2(10.,22.)+.64*swell+t*.23);
      float chop=noise(p*vec2(24.,48.)+1.27*ripple+t*.39);
      float salt=noise(p*vec2(63.,100.)+chop-t*.51);
      float sun=smoothstep(.6,.87,.42*ripple+.29*chop+.29*salt);
      float shine=exp(-.45*dot(p+vec2(1.27,1.84),p+vec2(1.27,1.84)));
      float shore=min(shelf(p,land[0]),min(shelf(p,land[1]),shelf(p,land[2])));
      shore+=.47*(swell-.54)+.15*(ripple-.5);
      float bank=exp(-1.02*max(0.,shore-.78));
      float cove=length((p+vec2(.03,.23))*vec2(.83,.93));
      float edge=smoothstep(.22,2.86,cove+.91*(swell-.54));
      vec3 deep=mix(vec3(.012,.081,.164),vec3(.055,.399,.46),edge);
      vec3 sea=mix(deep,vec3(.031,.72,.70),bank*.89);
      vec3 reflection=vec3(.66,.93,.93)*(sun*(.24+.43*shine)+.12*shine);
      reflection+=vec3(.06,.18,.18)*(.5*chop+.38*swell+.12*salt);
      float glimmer=fbm(p*9.+.39*vec2(swell,ripple)-current);
      float lace=ridge(glimmer-.49,.066)*smoothstep(.19,.82,chop);
      float surf=ridge(shore-1.02-.044*sin(t*1.6+3.*ripple),.24);
      float foam=surf*(.42+.58*salt)*smoothstep(.15,.72,ripple+.31*chop);
      sea+=vec3(.41,.69,.64)*lace*(.04+.4*bank);
      sea+=vec3(.11,.22,.26)*(swell-.5);
      if(paint.a<0.){
        color=vec4(mix(sea+reflection,vec3(.96,1.,.97),foam),1.);
        return;
      }
      vec3 N=normalize(cross(dFdx(point),dFdy(point)));
      if(dot(eye-point,N)<0.)N=-N;
      vec2 s=stone.xy+stone.z*vec2(.47,-.79);
      float rough=fbm(s*75.);
      float veins=fbm(s*vec2(27.,119.)+.66*rough);
      float grit=noise(s*465.);
      float light=max(dot(N,normalize(vec3(-.59,-.36,.87))),0.);
      float wet=smoothstep(-.016,.046,-point.z);
      float lustre=pow(max(0.,dot(N,normalize(vec3(-.31,.13,.96)))),13.);
      float caustic=ridge(fbm(p*13.+t*.26+.33*sin(p*31.-t*.32))-.49,.052);
      float scale=.81*rough+.62*veins+.28*grit;
      vec3 c;
      if(paint.a==0.) {
        vec3 chalk=mix(vec3(.45,.32,.25),vec3(.93,.83,.58),veins);
        vec3 slate=mix(vec3(.056,.108,.15),vec3(.35,.56,.56),veins);
        vec3 rock=mix(chalk,slate,wet);
        float seam=smoothstep(.55,.75,rough-.18*veins+.19*paint.r);
        rock=mix(rock,vec3(.48,.19,.085),.64*seam);
        c=rock*(.24+light*.95+paint.b*.12)*max(.09,scale*1.32-.26);
        c+=vec3(.56,.88,.94)*lustre*(.08+.29*grit);
        c+=vec3(.3,.74,.72)*caustic*light*wet*.33;
        c+=vec3(.17,.48,.4)*smoothstep(.82,.97,veins+grit*.27)*wet;
        c+=vec3(.57,.82,.79)*ridge(point.z+.022*(rough-.5),.023)*(.3+.9*veins);
        c+=vec3(.15,.94,1.)*smoothstep(.78,.99,grit*rough+.2*veins)*wet;
      } else {
        float tip=step(2.5,paint.a);
        c=paint.rgb*(.44+.42*light+.35*tip+.44*grit);
        c+=vec3(.28,.28,.22)*(tip+.3*light)*rough;
        c*=.85+.15*sin(t*.86+point.x*17.)*wet;
      }
      // Red light disappears first. Farther down the column, the small
      // colonies become silhouettes beneath the caustics on the surface.
      vec3 transmission=exp(-d*vec3(2.12,1.31,1.05));
      vec3 scattered=mix(deep,sea,.31);
      c=mix(scattered,c,transmission);
      c+=wet*reflection;
      c=mix(c,vec3(.91,1.,.95),wet*foam*.68);
      color=vec4(c,1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const variable=n=>gl.getUniformLocation(program,n);
  const origin=variable("origin"),eye=variable("eye"),projection=variable("projection"),clock=variable("t");
  let seed=117;
  const pixels=Uint8Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const land=variable("land[0]");
  const quad=[-16,-16,0,0,0,0,-1, 16,-16,0,0,0,0,-1, -16,16,0,0,0,0,-1, 16,16,0,0,0,0,-1];
  const vertices=new Float32Array(reefs.reduce((total,item)=>total+item.body.length,quad.length));
  vertices.set(quad);
  let cursor=quad.length;
  for(const item of reefs){
    vertices.set(item.body,cursor);
    item.first=cursor/7;
    cursor+=item.body.length;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
  return (view,time,rim)=>{
    if(gl.isContextLost())return false;
    const size=Math.min(1216,Math.round(rim.W*rim.DPR));
    if(canvas.width!==size)canvas.width=canvas.height=size;
    gl.viewport(0,0,size,size);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(eye,view.eye);
    gl.uniform3fv(land,reefs.slice(0,3).flatMap(item=>[item.offset[0],item.offset[1],item.r]));
    gl.uniformMatrix4fv(projection,false,view.matrix);
    gl.uniform1f(clock,time);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    for(const item of reefs){
      gl.uniform3fv(origin,item.offset);
      gl.drawArrays(gl.TRIANGLES,item.first,item.body.length/7);
    }
    return true;
  };
}
