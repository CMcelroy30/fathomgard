// Petrified lightning over the Glasswater Expanse. The two map entrances
// share one miniature. Nothing here advances the simulation or its weather.
function createGlasswaterScene(canvas){
  "use strict";
  const {sin,cos,PI,min,max,exp}=Math;
  const g=canvas.getContext("2d");
  const layer=()=>document.createElement("canvas");
  const sky=layer(),reflection=layer(),stone=layer();
  let water,rim,project,time=0,last=0,seed=6273;
  function init(){
    try{water=glassSurface(sky)}
    catch(e){water=null;console.warn("Using the canvas sea",e)}
  }
  sky.addEventListener("webglcontextlost",event=>event.preventDefault());
  sky.addEventListener("webglcontextrestored",init);
  init();
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const signed=()=>random()*2-1;
  const bolts=[];
  // A continuous crooked spine with smaller fractures between the major
  // kinks. Each node has its own cross-section, shared by adjacent faces.
  function bolt(x,y,radius,turns){
    const paths=[],base=[x,y,0,radius];
    const trunk=[base];
    for(const [dx,dy,z] of turns)trunk.push([x+dx,y+dy,z,radius*(.68+random()*.41)]);
    function fracture(a,b,level,path){
      if(!level){path.push(b);return}
      const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
      const p=[(a[0]+b[0])*.5+d*.104*signed(),(a[1]+b[1])*.5+d*.088*signed(),
        (a[2]+b[2])*.5,(a[3]+b[3])*(.43+.17*random())];
      fracture(a,p,level-1,path);fracture(p,b,level-1,path);
    }
    function vein(nodes,level){
      const path=[nodes[0]];
      for(let j=1;j<nodes.length;j++)fracture(nodes[j-1],nodes[j],level,path);
      paths.push(path.map(([x,y,z,r])=>{
        const offset=random()*.47;
        return Array.from({length:7},(_,i)=>{
          const a=2*PI*i/7+offset,s=r*(.62+.56*random());
          return [x+cos(a)*s,y+sin(a)*s,z];
        });
      }));
    }
    for(let i=2;i<trunk.length-1;i+=2){
      const [a,b,h,r]=trunk[i],side=(trunk[i-1][0]<a?1:-1)*(i===4?-1:1);
      const dy=signed()*.22,step=.10+.20*random(),reach=.38+random()*.37;
      const j=[a+side*step*.57,b+dy*.5,h-.18,r*.34];
      vein([[a,b,h,r*.58],j,[a+side*step*.41,b+dy,h-reach*.54,r*.23],
        [a+side*step,b+dy*.92,max(.04,h-reach),.001]],2);
      vein([j,[j[0]+side*.13,b+dy,h-.28,.004],[j[0]+side*.18,b+dy+.05,h-.41,.001]],1);
    }
    // Basalt splinters fan out at the waterline.
    for(let i=0;i<10;i++){
      const a=random()*2*PI,s=radius*(1.1+2.4*random()),h=radius*(1+random()*4.7);
      vein([[x+s*cos(a),y+s*sin(a),0,radius*.57],[x+s*cos(a)*.62,y+s*sin(a)*.62,h*.5,radius*.47],[x,y,h,.001]],1);
    }
    trunk[0][3]*=1.85;
    vein(trunk,3);
    bolts.push({x,y,radius,paths});
  }
  bolt(-.15,-2.58,.021,[[.05,.02,.45],[-.06,.1,.76],[.09,.06,.91],[.03,.09,1.22],[.22,.13,1.78],[.13,.06,3.42]]);
  bolt(-1.69,-1.41,.026,[[.04,-.09,.39],[.18,.1,.73],[.12,.02,.92],[.36,0,1.4],[.27,.15,1.54],[.39,.19,3.57]]);
  bolt(1.6,-1.06,.018,[[-.03,-.1,.29],[.13,-.2,.68],[.01,-.12,.92],[.27,.02,1.33],[.19,-.04,1.58],[.45,-.08,3.8]]);
  bolt(.77,-.48,.031,[[.05,-.08,.36],[-.17,.02,.71],[-.08,.03,.78],[-.21,-.04,1.12],[.02,.09,1.5],[-.08,.04,1.62],[.24,.05,2.18],[.17,.11,3.85]]);
  bolt(-.85,.31,.034,[[-.06,-.02,.44],[.17,.03,.87],[.036,.03,1.01],[.24,-.03,1.55],[.18,.14,1.79],[.39,.1,2.14],[.24,.15,2.28],[.38,.13,3.85]]);

  function triangle(ctx,a,b,c,paint){
    ctx.fillStyle=ctx.strokeStyle=paint;
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
    ctx.fill();ctx.stroke();
  }
  const colors=["#fff7df","#c5d5df","#8699ac","#56677b","#354256","#273043","#192230","#121e31"];
  function pillars(layer,mirror){
    const ctx=layer.getContext("2d");
    ctx.setTransform(rim.DPR,0,0,rim.DPR,0,0);ctx.clearRect(0,0,rim.W,rim.H);
    ctx.lineJoin="round";ctx.lineWidth=.38;
    for(const {paths} of bolts)for(const path of paths){
      let previous;
      for(const ring of path){
        const row=ring.map(([x,y,z])=>project(x,y,mirror?-z:z));
        if(previous)for(let i=0;i<7;i++){
          const j=(i+1)%7,a=previous[i],b=previous[j],c=row[i],d=row[j];
          const sign=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
          if(mirror?sign<0:sign>0)continue;
          const face=[5,4,2,0,2,7,6][i];
          const shift=Math.round(sin(ring[i][2]*32+i*2));
          triangle(ctx,a,b,c,colors[min(7,max(0,face+shift))]);
          triangle(ctx,b,d,c,colors[min(7,max(0,face-shift))]);
        }
        previous=row;
      }
    }
  }
  function layout(camera) {
    rim=portalRim(canvas,camera,[reflection,stone]);
    project=rim.view.project;
    pillars(reflection,true);pillars(stone,false);
    return rim.labelAt(...project(0,-.5,.15));
  }
  const flecks=Array.from({length:1150},()=>[signed()*3,signed()*3.7-.84,random()*6.28,random()]);
  function simpleWater(){
    const {W,H}=rim;
    const [sx,sy,r]=project(-.72,-2.1);
    const sea=g.createRadialGradient(sx,sy,.01*r,sx,sy,3.65*r);
    for(const [at,c] of [[0,"#ffebcd"],[.18,"#bccad0"],[.49,"#68869c"],[.76,"#425f74"],[1,"#173351"]])sea.addColorStop(at,c);
    g.fillStyle=sea;g.fillRect(0,0,W,H);
    for(const [u,v,a,k] of flecks){
      const [x,y,s]=project(u+.042*sin(time*.24+a),v+.023*sin(time*.38+k));
      g.globalAlpha=.09+.17*k*sin(a+time*.42)**4;
      g.fillStyle=k>.6?"#fff8d6":"#254967";g.fillRect(x,y,(.03+.23*k)*s,1);
    }
    g.globalAlpha=1;
  }
  function draw(now){
    if(last)time+=min((now-last)/1000,.08);
    last=now;
    const {W,H,DPR}=rim;
    rim.begin(g);
    if(water && water(rim,time))g.drawImage(sky,0,0,W,H);
    else simpleWater();
    // The reflections are projected mirrored geometry. Only their images in
    // the surface bend in the long lazy ripples, never the stone itself.
    const stride=2/DPR;
    for(let y=0;y<H-stride;y+=stride){
      const p=y/rim.rad;
      const a=sin(63*p+time*.61)+.38*sin(219*p-time*.79);
      const b=sin(18*p-time*.31);
      g.globalAlpha=.34+.09*b+.07*a;
      const dx=(a*1.63+b*.84)*rim.rad/240;
      g.drawImage(reflection,0,y*DPR,reflection.width,2,dx,y,W,stride+.19);
    }
    for(const {x,y,radius:r} of bolts){
      for(let i=0;i<5;i++){
        const d=(i+time*.52)%5;
        g.globalAlpha=.68*(1-d*.2)**2;
        const radius=r*(2.54+d*1.34);
        g.beginPath();
        for(let j=0;j<=68;j++){
          const angle=PI*2*j/68;
          const [u,v]=project(x+radius*cos(angle),y+radius*sin(angle));
          g.lineTo(u,v);
        }
        g.lineWidth=.86;g.strokeStyle="#efffff";g.stroke();
      }
    }
    g.globalAlpha=1;g.drawImage(stone,0,0,W,H);
    rim.end(g);
  }
  function release(){
    for(const c of [canvas,stone,sky,reflection])c.width=c.height=1;
    last=0;
  }
  return {layout,draw,release,ready:true};
}

// Cloud reflections and low-amplitude capillary waves on the sea plane.
function glassSurface(surface) {
  const gl=surface.getContext("webgl2",{alpha:false,depth:false,antialias:false});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,code){
    const s=gl.createShader(type);
    gl.shaderSource(s,"#version 300 es\nprecision highp float;\n"+code);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    uniform mat4 projection;
    out vec2 sea;
    void main(){
      sea=vec2(gl_VertexID%2,gl_VertexID/2)*32.-16.;
      gl_Position=projection*vec4(sea,0.,1.);
    }
  `);
  shader(gl.FRAGMENT_SHADER,`
    in vec2 sea;
    uniform float t;
    out vec4 color;
    float hash(vec2 p) {
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
    }
    float clouds(vec2 p){
      float a=0.,weight=.52;
      for(int i=0;i<5;i++){
        a+=weight*n(p);
        p=mat2(1.78,.96,-.96,1.78)*p+2.;
        weight*=.48;
      }
      return a;
    }
    void main(){
      vec2 p=sea;
      float longWave=n(p*vec2(1.7,6.)+vec2(t*.055,t*.18));
      float swell=n(p*vec2(3.,13.)+vec2(.34*longWave,-t*.26));
      float ripple=n(p*vec2(7.,34.)+vec2(swell,1.28*longWave+.36*t));
      float chop=n(p*vec2(19.,72.)+vec2(.38*t,1.44*ripple+.68*swell-.28*t));
      float grain=n(p*vec2(55.,148.)+chop+t*.47);
      float normal=.38*longWave+.28*swell+.22*ripple+.08*chop+.04*grain-.5;
      vec2 sky=p+vec2(.12*(swell-.5)+.09*(chop-.5),normal*1.35);
      float cloud=clouds(sky*vec2(.63,.71)+vec2(.73,1.42));
      float shadow=smoothstep(.28,.77,cloud+.085*normal);
      float distance=length((sky+vec2(.79,2.32))*vec2(.94,.43));
      float light=exp(-distance*distance*1.18);
      vec3 deep=vec3(.077,.194,.284);
      vec3 mirror=mix(vec3(.22,.34,.46),vec3(.64,.74,.79),shadow);
      vec3 water=mix(deep,mirror,clamp(.60-.13*p.y+.34*normal,.16,1.));
      water+=vec3(.063,.098,.1)*smoothstep(.75,2.7,p.y);
      water+=vec3(.99,.83,.64)*light*(.11+.27*shadow);
      float facets=ripple*.3+chop*.22+grain*.15+swell*.21+longWave*.12;
      float glint=smoothstep(.58,.78,facets+.12*light);
      water+=vec3(1.,.93,.77)*glint*(.045+.84*light*light);
      water+=vec3(.86,.91,1.)*smoothstep(.68,.87,grain*.32+chop*.41+ripple*.27)*.16;
      water+=vec3(.14,.18,.2)*normal;
      color=vec4(water,1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const clock=gl.getUniformLocation(program,"t"),projection=gl.getUniformLocation(program,"projection");
  return (rim,time)=>{
    if(gl.isContextLost())return false;
    const size=Math.min(1160,Math.round(rim.W*rim.DPR));
    if(surface.width!==size)surface.width=surface.height=size;
    gl.viewport(0,0,size,size);
    gl.uniformMatrix4fv(projection,false,rim.view.matrix);gl.uniform1f(clock,time);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return true;
  };
}
