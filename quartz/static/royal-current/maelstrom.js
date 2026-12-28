// The vortex occupies part of a much wider sea below the chart.
const vortexSize=.99,vortexY=-.61;
function createMaelstromScene(canvas) {
  "use strict";
  const g=canvas.getContext("2d");
  const water=document.createElement("canvas");
  let renderer=null;
  function init() {
    try { renderer=stormWater(water); }
    catch(error) { renderer=null; console.warn("Using the canvas vortex",error); }
  }
  water.addEventListener("webglcontextlost",event=>event.preventDefault());
  water.addEventListener("webglcontextrestored",init);
  init();
  let rim, view, last=0,time=0;
  function layout(camera) {
    rim=portalRim(canvas,camera);
    view=rim.view;
    return rim.labelAt(...view.project(0,vortexY-.27));
  }
  function draw(now) {
    if(last)time+=Math.min((now-last)*.001,.08);
    last=now;
    rim.begin(g);
    if(renderer && renderer(view,time,rim)){
      g.drawImage(water,0,0,rim.W,rim.H);
    }else {
      paintStormFallback(g,view,time);
    }
    rim.end(g);
  }
  function release(){
    canvas.width=canvas.height=water.width=water.height=1;
    last=0;
  }
  return {layout,draw,release,ready:true};
}

// Non-WebGL browsers get the same projected funnel and flow, rendered as
// strips from the bottom up. Nearer strips cover the far side of the drop.
function paintStormFallback(g,view,t) {
  const r=view.project(0,vortexY)[2]*vortexSize;
  const {sin,cos,log,exp}=Math;
  const tau=2*Math.PI, count=112;
  function point(radius,a,z) {
    const dx=radius*cos(a),dy=radius*sin(a);
    return view.project(dx*vortexSize,vortexY+dy*vortexSize,z*vortexSize);
  }
  function band(radius) {
    const q=radius*radius;
    const drop=.046-.056/(q-.026);
    const twist=2.64*log(q+.085);
    const ring=[];
    for(let i=0;i<count;i++){
      const a=tau*i/count;
      const swell=sin(4*(a-twist)+.35*t+.56*sin(11*a+t));
      const chop=sin(19*a-18*twist+.92*t)*cos(35*a+2*t);
      ring.push(point(radius,a,drop+.014*swell+.009*chop));
    }
    return ring;
  }
  g.fillStyle="#020710";g.fillRect(0,0,g.canvas.width,g.canvas.height);
  let previous=band(.193),seed=457;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=1;j<=113;j++){
    const radius=.193*exp(j*.03),q=radius*radius;
    const z=.046-.056/(q-.026),strength=exp(z*1.36);
    const row=band(radius);
    g.globalAlpha=1;
    g.fillStyle=g.strokeStyle="rgb("+[11*strength,56*strength,79*strength+6].join(",")+")";
    g.lineWidth=.85;
    g.beginPath();
    for(let i=0;i<count;i++){
      const k=(i+1)%count,a=previous[i],b=row[i],c=row[k];
      if((b[0]-a[0])*(c[1]-a[1])<(c[0]-a[0])*(b[1]-a[1]))continue;
      g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.lineTo(...previous[k]);g.closePath();
    }
    g.fill();g.stroke();
    previous=row;
    if(strength<.03)continue;
    const phase=2.64*log(q+.085);
    for(let i=0;i<46;i++){
      const start=tau*(i+.8*random())/46+phase-.16*t;
      const foam=.5+.5*cos(4*(start-phase)+.28*t+sin(7*start+.4*t)*.64+random()*.68);
      const light=foam**3*(.24+.5*random())+.16*random();
      const angle=start+.032*sin(11*start-2*t);
      const len=.07+.22*random();
      g.globalAlpha=strength*light;
      g.strokeStyle=foam>.83?"#cdeaf1":"#65becd";
      g.lineWidth=.6+random()*r*Math.min(radius,1.3)*.026;
      g.beginPath();
      const d=z+.012*sin(angle*11+t);
      g.moveTo(...point(radius,angle,d));
      g.lineTo(...point(radius*.985,angle-len*.5,d-.006));
      g.lineTo(...point(radius*.967,angle-len,d-.008));
      g.stroke();
    }
  }
  g.globalAlpha=1;
}

// Both the wave geometry and the whitening of its crests use the same
// flow coordinates. Along a parcel's path r² decreases uniformly; angular
// speed and the vertical fall increase as it reaches the throat.
function stormWater(surface){
  const gl=surface.getContext("webgl2",{alpha:false,antialias:false,depth:true});
  if(!gl)return null;
  const common=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform float t;
    uniform vec2 pose;
    uniform sampler2D grain;
    const float tau=6.283185307;
    float noise(vec2 p){
      vec2 f=fract(p);
      return textureLod(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).x;
    }
    // Tile exactly once around a polar seam. Coordinates can stream
    // indefinitely without having to rotate or loop a still image.
    float field(vec2 p,float across,float along){
      vec2 uv=vec2(p.x*across,p.y*along);
      vec2 f=fract(uv); f=f*f*(3.-2.*f);
      vec2 cell=floor(uv);
      float x=mod(cell.x,across);
      float y=cell.y+f.y+.5;
      if(x<across-1.)return textureLod(grain,vec2(x+.5+f.x,y)/256.,0.).x;
      return mix(textureLod(grain,vec2(x+.5,y)/256.,0.).x,textureLod(grain,vec2(.5,y)/256.,0.).x,f.x);
    }
    vec2 flow(float a,float q){
      return vec2(a/tau-.42*log(q+.085),q+.19*t);
    }
    // Two scales of wind chop travel over the spiralling current.
    vec2 chop(vec2 xy,float q){
      float a=.43*t-.7*log(q+.21);
      return mat2(cos(a),sin(a),-sin(a),cos(a))*xy;
    }
    float swell(vec2 uv){
      return noise(uv*11.+t*.44)*.52+noise(uv*23.-t*.34)*.31+noise(uv*51.+t*.71)*.17;
    }
    vec2 wave(vec2 p){
      float drift=field(p+vec2(0.,-.047*t),5.,1.95);
      p.x+=.026*drift;
      float lift=field(p,11.,3.1);
      float saddle=field(p+vec2(.012*t,0.),19.,6.);
      return vec2(lift*.69+saddle*.31,drift);
    }
    // Three smaller whirlpools ride the outer shear zone.
    vec2 eddy(float i){
      float a=.26+2.17*i-.095*t;
      return vec2(cos(a),sin(a))*(.79+.048*i);
    }
    vec3 incline(vec3 p) {
      float v=pose.x*p.y-pose.y*p.z, depth=pose.y*p.y+pose.x*p.z;
      return vec3(p.x,v,depth);
    }
  `;
  const vertex=common+`
    uniform mat4 projection;
    uniform vec2 vortex;
    out vec3 point;
    const int columns=384;
    void main(){
      float a=tau*float(gl_VertexID%columns)/float(columns);
      float k=float(gl_VertexID/columns)/192.;
      float r=.192+2.62*pow(k,1.58)+5.*pow(k,11.);
      vec2 xy=r*vec2(cos(a),sin(a));
      float q=r*r;
      vec2 skin=chop(xy,q);
      float roll=swell(skin);
      vec2 w=wave(flow(a,q)+.014*roll);
      float z=.046-.056/(q-.026);
      z+=.052*(w.x-.48)+.036*(w.y-.5)+.092*(roll-.5);
      z+=.017*sin(4.*a-11.*log(q+.14)+.52*t+1.9*roll);
      for(int i=0;i<3;i++){
        vec2 d=xy-eddy(float(i));
        z-=.061*exp(-dot(d,d)*367.);
      }
      point=vec3(xy,z);
      gl_Position=projection*vec4(vortex.x*point+vec3(0.,vortex.y,0.),1.);
    }
  `;
  const fragment=common+`
    in vec3 point;
    out vec4 color;
    float ridge(float h,float width){return 1.-smoothstep(0.,width,abs(h));}
    void main() {
      vec2 xy=point.xy;
      float q=dot(xy,xy),r=sqrt(q);
      float a=atan(xy.y,xy.x);
      vec2 skin=chop(xy,q);
      float roll=swell(skin);
      vec2 uv=flow(a,q)+.014*roll;
      vec2 w=wave(uv);
      float crest=w.x;
      float gust=w.y;
      // Broken fronts, thin foam filaments, and small cross-waves
      // riding over the slower, broad swell.
      float ripples=noise(skin*84.-t*.8);
      float fizz=noise(skin*185.+t*1.1);
      float spray=noise(skin*347.-t*1.35);
      float salt=.4*roll+.31*ripples+.19*fizz+.10*spray;
      vec2 p=uv+vec2(.024*gust+.015*crest+.044*(roll-.5)+.021*(salt-.5),.006*gust);
      float n=field(p,22.,6.);
      float n2=field(p+vec2(.013*n,-.009*t),47.,13.);
      float n3=field(p+vec2(.006*n2,.018*n),93.,26.);
      float rip=field(p+vec2(.003*n3,0.),188.,58.);
      float f=n*.52+n2*.27+n3*.14+rip*.07;
      float vein=sin(4.*a-10.7*log(q+.085)+.24*t+1.35*gust+.55*n+.18*n2+2.2*roll);
      float breaker=smoothstep(.48,.99,vein);
      float white=ridge(f-.54,.058)*smoothstep(.29,.74,n2+.15*n);
      float lace=ridge(crest-.63+.16*(f-.5)+.14*(salt-.5),.041);
      float front=.42*crest+.22*breaker+.33*f+.29*(roll-.48)+.51*(salt-.5);
      float froth=smoothstep(.63,.81,front+.14*(fizz-.5));
      froth+=lace*.63 + white*.25 + smoothstep(.72,.87,salt)*.95;
      froth+=.49*ridge(vein-.64,.19)*smoothstep(.31,.66,salt);
      froth*=clamp(1.25*(salt+.39*fizz+.23*spray),.24,1.3);
      float micro=0.;
      for(int i=0;i<3;i++){
        vec2 d=xy-eddy(float(i));
        float s=length(d);
        float twist=sin(2.*atan(d.y,d.x)-130.*s-3.3*t+.65*n3+2.*salt);
        micro+=smoothstep(.45,1.,twist)*(1.-smoothstep(.03,.14,s))*.75-.88*exp(-s*s*1230.);
      }
      float depth=max(-point.z,0.);
      float slope=.112*r/((q-.026)*(q-.026));
      vec3 normal=normalize(vec3(-xy*slope/r,1.));
      // Light a continuous sheet of short waves. A face normal on the
      // underlying mesh would show through the surface on the near lip.
      vec2 tangent=normalize(vec2(-xy.y,xy.x)+.19*xy);
      float chopAlong=noise(skin*46.+t*.42)-.5;
      float chopAcross=1.25*(roll-.5)+.68*(ripples-.5)+.40*(fizz-.5)
                       +.55*(f-.5)+.48*(n3-.5);
      vec3 N=normalize(normal+vec3(tangent*chopAlong*.49+xy/r*chopAcross,0.));
      vec3 lamp=normalize(vec3(-.68,-.8,1.12));
      float light=clamp(.22+.78*dot(N,lamp),0.,1.);
      float sky=exp(-.88*dot(xy+vec2(.53,.77),xy+vec2(.53,.77)));
      float mirror=clamp(incline(N).z,0.,1.);
      float glare=pow(max(dot(normalize(incline(N)),normalize(vec3(-.32,-.38,.84))),0.),28.);
      float fold=clamp(.31*crest+.17*(f-.45)+.10*vein+.16*gust+.30*light+.31*(roll-.5),0.,1.);
      vec3 dark=vec3(.014,.065,.106), lit=vec3(.105,.369,.462);
      vec3 water=mix(dark,lit,fold*fold);
      water+=vec3(.24,.32,.36)*(pow(1.-mirror,3.)+.15*light)*.64;
      water+=vec3(.70,.76,.80)*(glare*.39+sky*(.25+.28*glare));
      water+=vec3(.05,.15,.16)*breaker*(.35+.7*n);
      float fringe=clamp(froth*(.38+.75*light+.12*n3)+micro,0.,1.);
      vec3 foam=mix(vec3(.40,.68,.76),vec3(.96,1.,.99),.61*light+.38*sky+.28*rip);
      water=mix(water,foam,fringe*.84);
      water*=1.+.6*min(0.,micro);
      vec3 abyss=vec3(.003,.012,.026);
      // Windblown spindrift and falling ropes of foam catch light even
      // after the sea surface has dropped out of the direct sun.
      vec2 threads=uv+vec2(.016*gust+.005*roll+.004*n2,.03*f);
      float plume=field(threads,31.,4.)*.57+field(threads,64.,6.)*.30
                 +field(threads,119.,12.)*.13;
      float streak=smoothstep(.56,.85,plume+.11*n3)*smoothstep(.15,.71,depth);
      water=mix(abyss,water,exp(-depth*1.27));
      water+=vec3(.61,.83,.88)*streak*exp(-depth*1.27)*.60;
      float haze=exp(-3.*depth)*sky*(.28+.36*noise(skin*8.+t*.31));
      water=mix(water,vec3(.64,.75,.79),haze*.46);
      // Beyond the breaking lip, longer ocean swells let the eye
      // follow the sweep in from open water.
      float outside=smoothstep(.99,1.66,r+.15*(roll-.5));
      float swellLight=.29*roll+.14*ripples+.52*gust+.16*fizz;
      vec3 sea=mix(vec3(.008,.058,.129),vec3(.12,.365,.477),swellLight);
      sea+=vec3(.33,.46,.50)*(.19*glare+.38*sky+.43*smoothstep(.65,.86,swellLight));
      sea+=vec3(.52,.75,.74)*smoothstep(.65,.86,salt+.12*roll);
      float outerCurl=sin(5.*a-12.*log(r+.09)+1.55*n3+1.9*roll+.51*t);
      sea+=vec3(.28,.46,.51)*smoothstep(.37,1.,outerCurl)*(.25+.71*f)*exp(-.46*r);
      water=mix(water,sea,.69*outside);
      color=vec4(water,1.);
    }
  `;
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform=name=>gl.getUniformLocation(program,name);
  const pose=uniform("pose"),projection=uniform("projection"),clock=uniform("t");
  gl.uniform2f(uniform("vortex"),vortexSize,vortexY);
  const columns=384,rows=192;
  const indices=new Uint32Array(columns*rows*6);
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<columns;i++){
    const a=j*columns+i,b=j*columns+(i+1)%columns;
    indices[k++]=a;indices[k++]=b;indices[k++]=a+columns;
    indices[k++]=b;indices[k++]=b+columns;indices[k++]=a+columns;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  let seed=7289;
  const pixels=Uint8Array.from({length:256*256},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.003,.012,.026,1);
  return (view,t,rim)=>{
    if(gl.isContextLost())return false;
    const size=Math.min(1280,Math.round(rim.W*rim.DPR));
    if(surface.width!==size)surface.width=surface.height=size;
    gl.viewport(0,0,size,size);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(pose,view.cs,view.ss);
    gl.uniformMatrix4fv(projection,false,view.matrix);
    gl.uniform1f(clock,t);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    return true;
  };
}
