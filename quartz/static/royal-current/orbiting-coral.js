// Orbiting Coral, viewed through a section of the Over Ocean. Coordinates
// run right, down from the waves and toward the glass. The little shelves,
// fans and reef fragments share a depth buffer and a moving light field.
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
    const crown=y<-.31;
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
    // A shallow cant keeps successive fragments from reading as flat tiers.
    const c=cos(tilt),s=sin(tilt);
    for(let i=0;i<body.length;i+=7){
      const u=body[i],v=body[i+1],w=body[i+2];
      body[i]=r*(c*u-s*v);
      body[i+1]=r*(s*u+c*v+.27*w);
      body[i+2]=r*(.96*w-.27*v);
    }
    reef.body=new Float32Array(body);
  }
  colony(-.04,-.394,.025,.268,-.065,2);
  colony(.63,-.419,-.74,.18,.16);
  colony(-.76,-.458,-.51,.12,-.21);
  colony(-.60,.16,.26,.255,.30,2);
  colony(.535,.074,.08,.206,-.29,2);
  colony(.105,.297,-.13,.113,.13,2);
  colony(-.247,.51,.19,.182,-.22,2);
  colony(.39,.69,-.18,.159,.28);
  colony(-.02,.882,-.26,.107,-.08);
  colony(.94,.58,.55,.39,-.38);
  colony(-1.19,.65,.65,.45,.42);
  for(let i=0;i<67;i++){
    const a=i*2.4,y=-.23+1.4*random();
    const d=.25+random()*.97;
    colony(cos(a)*d,y,min(.12,sin(a)*d-.87),(.022+random()**2*.148)*(y>.6?.78:1),random()-.5,0);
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
    const [x,y,k]=rim.rimPoint(0,0);
    const side=.34*Math.tanh(camera.x/camera.r);
    const down=.23*Math.tanh(camera.y/camera.r);
    view={x,y,r:rim.rad*k,side,down};
    const focus=project(0,.007,.025);
    return rim.labelAt(x+focus[0]*view.r,y+focus[1]*view.r);
  }
  function project(u,v,z){
    const s=1/(1-z*.23);
    return [(u+view.side*(z-.61))*s,(v+view.down*(z-.61))*s];
  }
  function drift(reef){
    const {x,y,z,r,phase}=reef;
    const a=(y<-.31?0:.19)*sin(.13*time+phase);
    reef.offset=[x*cos(a)-z*sin(a),y+.024*sin(.59*time+phase)*min(1,.1/r),z*cos(a)+x*sin(a)];
  }
  // Tiny suspended particles and shoals pass the rock at different depths.
  function life(){
    g.globalCompositeOperation="screen";
    // Cool light spills out from the living colonies on the undersides.
    for(const item of reefs){
      if(item.r<.12 || item.y>.61)continue;
      const [x,y,z]=item.offset;
      const [sx,sy]=project(x+.18*item.r,y+.38*item.r,z+.39*item.r);
      const glow=g.createRadialGradient(sx,sy,0,sx,sy,item.r*.67);
      glow.addColorStop(0,"#3adbe686");
      glow.addColorStop(.43,"#246ad34a");
      glow.addColorStop(1,"#092d7e00");
      g.globalAlpha=.47+.20*sin(time*.83+item.phase);
      g.fillStyle=glow;
      g.fillRect(sx-item.r,sy-item.r,item.r*2,item.r*2);
    }
    for(const [u,v,z,a] of motes){
      const y=(v*1.74+1.74-(time*(.012+.021*z))%1.74)%1.74-.47;
      const [sx,sy]=project(u+.044*sin(time*.39+a+y*3),y,z*.68);
      g.globalAlpha=(.32+.26*sin(a+time*1.24))*(1-.49*abs(y));
      g.fillStyle="#aeffff";
      g.beginPath();g.arc(sx,sy,.0011+.0026*z,0,tau);g.fill();
    }
    g.globalCompositeOperation="source-over";
    for(let i=0;i<27;i++){
      const [u,v,z,a]=motes[i],dir=i<16?1:-1;
      const x=dir*((time*.089+1.48+u*.23)%3.4-1.7);
      const [sx,sy]=project(x,(i<16?-.153:.42)+.1*(v-.5)+.072*sin(x*4+time*.3)+.009*sin(a+time),.36+z*.24);
      g.save();
      g.translate(sx,sy);g.rotate(.24*cos(x*4+time*.3));
      const k=.009+.012*z;
      g.scale(dir*k,k);
      g.globalAlpha=dir>0?.76:.46;
      g.fillStyle="#052739";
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
    const top=-.425-.61*view.down;
    const bg=g.createLinearGradient(0,top-.575,0,top+1.425);
    for(const [h,c] of [[0,"#83c5cb"],[.27,"#08798d"],[.32,"#44bcc0"],[.6,"#09516d"],[1,"#03172e"]])bg.addColorStop(h,c);
    g.fillStyle=bg;g.fillRect(-2,-2,4,4);
    const rays=g.createLinearGradient(0,top,0,top+1.25);
    rays.addColorStop(0,"#c0ffff");rays.addColorStop(1,"#22948800");
    g.fillStyle=rays;
    for(const [x,y,z,a] of motes){
      const b=x+.038*sin(time*.32+a),w=.009+.079*y;
      g.globalAlpha=.13*z;
      g.beginPath();g.moveTo(b,top);g.lineTo(b+w,top);
      g.lineTo(b*1.6+.72+w*1.7,top+1.25);g.lineTo(b*1.6+.72,top+1.25);g.fill();
    }
    g.fillStyle="#dcffff";
    for(const [x,y,z,a] of motes){
      g.globalAlpha=.64*z;
      g.fillRect(x+sin(a+time*.54)*.12,top-y*.68+.013*sin(17*x+time),.015+z*.123,.005);
    }
    for(const item of [...reefs].sort((a,b)=>a.offset[2]-b.offset[2])){
      const [x,y,z]=item.offset;
      if(!item.sprite) {
        const c=document.createElement("canvas"),m=c.getContext("2d");
        const scale=item.r>.12?140:58;
        c.width=c.height=scale*4;
        m.translate(scale*2,scale*2);m.scale(scale/item.r,scale/item.r);
        const b=item.body,faces=[];
        for(let i=0;i<b.length;i+=21)faces.push(i);
        faces.sort((i,j)=>(b[i+2]+b[i+9]+b[i+16])-(b[j+2]+b[j+9]+b[j+16]));
        for(const i of faces){
          const w=sin(i*54)*.23+.81;
          const rgb=b[i+6]>0?b.subarray(i+3,i+6):b[i+1]+y<-.42?[.79,.63,.44]:[.19,.32,.37];
          m.fillStyle=m.strokeStyle="rgb("+Array.from(rgb,u=>Math.round(u*255*w)).join(",")+")";
          m.lineWidth=.65*item.r/scale;
          m.beginPath();m.moveTo(b[i],b[i+1]);m.lineTo(b[i+7],b[i+8]);m.lineTo(b[i+14],b[i+15]);m.closePath();
          m.fill();m.stroke();
        }
        item.sprite=c;
      }
      const [sx,sy]=project(x,y,z),s=2*item.r/(1-z*.23);
      g.globalAlpha=exp(-.91*max(0,.2-z)-1.44*max(0,y));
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
    g.translate(view.x,view.y);g.scale(view.r,view.r);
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
    uniform vec3 frame;
    uniform vec2 eye;
    out vec3 point;
    out vec3 stone;
    out vec2 uv;
    flat out vec4 paint;
    void main(){
      paint=material;
      point=local+origin;
      stone=local;
      float w=1.-point.z*.23;
      uv=(point.xy+eye*(point.z-.61))/w;
      if(material.a<0.) {
        uv=local.xy;
        w=1.;
      }
      gl_Position=vec4((frame.xy+vec2(uv.x,-uv.y)*frame.z)*w,-point.z*.56,w);
    }
  `);
  shader(gl.FRAGMENT_SHADER,`
    in vec3 point;
    in vec3 stone;
    in vec2 uv;
    flat in vec4 paint;
    uniform float t;
    uniform vec2 eye;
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
    float waves(vec2 p){
      float s=t*.32;
      return fbm(p*vec2(9.,32.)+vec2(-s,s*.5))
        +.24*noise(p*vec2(39.,97.)+s)+.17*noise(p*vec2(66.,206.)-s);
    }
    vec3 ocean(vec2 p,float surf,float rays){
      float h=max(0.,surf);
      float sun=exp(-2.1*pow(abs(p.x+.54-.35*h),2.));
      vec3 blue=mix(vec3(.02,.34,.45),vec3(.19,.69,.74),sun);
      vec3 depth=vec3(.003,.028,.079);
      vec3 water=mix(depth,blue,exp(-2.35*h));
      water+=vec3(.09,.41,.48)*rays*(.48+sun)*exp(-1.54*h);
      water+=vec3(.65,.95,1.)*exp(-14.*h)*(.08+.38*sun);
      if(surf<.023){
        float w=waves(p);
        float ripple=waves(p*1.73+vec2(w*.09,0.)+t*.025);
        float lace=ridge(ripple+.23*w-.91,.075);
        float white=smoothstep(.84,1.06,w+.27*(ripple-.5));
        vec3 sea=mix(vec3(.013,.22,.32),vec3(.18,.73,.74),smoothstep(.35,.91,w));
        sea+=vec3(.74,.87,.90)*(.46*white+.16*lace)*(.56+sun);
        sea+=vec3(.83,.90,.95)*smoothstep(.62,1.04,ripple)*sun*sun;
        sea+=vec3(.48,.78,.81)*smoothstep(.06,.53,-surf)*.66;
        water=mix(sea,water,smoothstep(-.008,.018,surf));
        water+=vec3(.51,.8,.9)*ridge(surf+.006*(ripple-.6),.009)*smoothstep(.2,.83,w);
      }
      return water;
    }
    void main() {
      vec2 p=uv+eye*.61;
      float w=noise(vec2(p.x*4.5-t*.42,t*.26))-.5;
      float surf=p.y+.425-.055*w-.014*(noise(vec2(p.x*31.+t,t*.53))-.5);
      float d=max(surf,0.);
      float shaft=(p.x+.55-.34*d)/(1.+.55*d);
      float rays=fbm(vec2(shaft*27.+.25*t,d*.65+t*.23));
      rays=pow(rays,2.4)+.26*noise(vec2(shaft*91.-.23*t,t*.22+d*.64));
      vec3 water=ocean(p,surf,rays);
      if(paint.a<0.){color=vec4(water,1.);return;}
      vec3 N=normalize(cross(dFdx(point),dFdy(point)));
      if(N.z<0.)N=-N;
      vec2 s=stone.xy+stone.z*vec2(.47,-.79);
      float rough=fbm(s*75.);
      float veins=fbm(s*vec2(27.,119.)+.66*rough);
      float grit=noise(s*465.);
      float light=max(dot(N,normalize(vec3(-.59,-.87,.27))),0.);
      float wet=smoothstep(-.046,.014,surf);
      float lustre=pow(max(0.,dot(N,normalize(vec3(-.31,-.48,.76)))),13.);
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
        c+=vec3(.57,.82,.79)*ridge(surf+.022*(rough-.5),.023)*(.3+.9*veins);
        c+=vec3(.15,.94,1.)*smoothstep(.78,.99,grit*rough+.2*veins)*wet;
      } else {
        float tip=step(2.5,paint.a);
        c=paint.rgb*(.44+.42*light+.35*tip+.44*grit);
        c+=vec3(.28,.28,.22)*(tip+.3*light)*rough;
        c*=.85+.15*sin(t*.86+point.x*17.)*wet;
      }
      float distance=max(0.,.4-point.z);
      float haze=1.-exp(-(.95*distance+1.11*d*d+.07*d));
      vec3 fog=mix(vec3(.39,.73,.75),water*.72,wet);
      float fade=mix(distance*.22,haze,wet);
      if(paint.a>0.)fade*=.65+.33*smoothstep(.3,1.3,d);
      c=mix(c,fog,clamp(fade,0.,1.));
      c+=vec3(.05,.25,.31)*rays*wet*exp(-1.8*d);
      color=vec4(c,1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const variable=n=>gl.getUniformLocation(program,n);
  const origin=variable("origin"),eye=variable("eye"),frame=variable("frame"),clock=variable("t");
  let seed=117;
  const pixels=Uint8Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const quad=[-2,-2,0,0,0,0,-1, 2,-2,0,0,0,0,-1, -2,2,0,0,0,0,-1, 2,2,0,0,0,0,-1];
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
    gl.uniform2f(eye,view.side,view.down);
    gl.uniform3f(frame,view.x*2/rim.W-1,1-view.y*2/rim.H,view.r*2/rim.W);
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
