// The Red Sea. The long swell, breaking crests, run-up and spray all use
// the same clock and windward contact points on the projected ocean.
function createRedSeaScene(canvas) {
  "use strict";
  const g=canvas.getContext("2d"),surface=document.createElement("canvas");
  const {cos,sin,exp,max,min,PI}=Math,tau=PI*2;
  const period=4.35,length=.86,dx=.48,dy=-Math.sqrt(1-dx*dx);
  const phase=(x,y)=>(dx*x+dy*y)/length;
  let seed=4201;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Leave the middle open. Smaller, distant outcrops come into view on a pan.
  const sites=[
    [-1.025,-1.29,.237,.82,1],[.88,.265,.205,.65,-1],
    [.77,-2.12,.121,.38,1],[-.86,1.42,.153,.52,-1],
    [2.21,-.99,.105,.33,-1]
  ].map(([x,y,r,h,spin])=>({x,y,r,h,spin,contact:phase(x-r*dx,y-r*dy)}));
  const triangles=[];
  // Pumice above, split mineral shelves at the waterline. Sink the skirt
  // below the troughs so each crest can climb the fluted faces of the rock.
  function rock(x,y,r,h,n){
    const cut=random()*tau,lean=r*(random()-.5)*.59;
    const ribs=Array.from({length:n},(_,i)=>{
      const a=cut+tau*(i+.4*random())/n;
      return [cos(a),sin(a),.75+.46*random()];
    });
    let last;
    for(const [level,size] of [[-.14,1.15],[0,1],[.09,.84],[.145,.71],[.22,.65],
      [.28,.49],[.46,.4],[.53,.35],[.55,.39],[.74,.23],[.91,.145],[.985,.065],[1,0]]){
      const row=ribs.map(([u,v,k])=>{
        const d=r*size*k*(.87+.25*random());
        return [x+u*d+level*lean,y+v*d*.92-.07*r*level,
          level<0?level:h*(level+size*(random()-.5)*.063)];
      });
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        triangles.push(last[i],last[j],row[i],row[i],last[j],row[j]);
      }
      last=row;
    }
  }
  for(const s of sites){
    rock(s.x,s.y,s.r,s.h,23);
    for(let i=0;i<5;i++){
      const a=i*2.4+s.spin,d=s.r*(.59+.36*random());
      rock(s.x+d*cos(a),s.y+d*sin(a),s.r*(.22+.23*random()),s.h*(.10+.32*random()),10);
    }
  }
  let rim,view,render,bounds,last=0,time=0;
  function init(){
    try{render=redWater(surface,sites,triangles,dx,dy,length)}
    catch(e){render=null;console.warn("Using the canvas Red Sea",e)}
  }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",init);
  init();
  function layout(camera){
    rim=portalRim(canvas,camera);
    view=rim.view;
    // Only shade the rectangle visible through the moving brass rim.
    const size=Math.min(1080,Math.round(rim.W*rim.DPR));
    let left=size,right=0,top=size,bottom=0;
    for(let i=0;i<32;i++){
      const a=tau*i/32;
      const [x,y]=rim.rimPoint(rim.iris*cos(a),rim.iris*sin(a));
      left=min(left,x*size/rim.W);right=max(right,x*size/rim.W);
      top=min(top,y*size/rim.H);bottom=max(bottom,y*size/rim.H);
    }
    bounds={size,x:Math.floor(left)-8,y:size-Math.ceil(bottom)-8,
      width:Math.ceil(right-left)+16,height:Math.ceil(bottom-top)+16};
    return rim.labelAt(...view.project(0,-.60));
  }
  const droplets=Array.from({length:420},()=>[random(),random(),random(),random(),random()]);
  // Ballistic arcs on the incoming face. The splash spreads around the foot
  // as the wave splits. Different droplets fall back at different times.
  function spray(s,age){
    const size=s.r/.23;
    if(age>1.54)return;
    for(const [a,b,c,d,e] of droplets){
      const angle=(a-.5)*2.15;
      const t=age-.28*angle**2-.25*b;
      const duration=.41+.68*c;
      if(t<0 || t>duration)continue;
      const f=t/duration,k=4*f*(1-f);
      const u=-dx*cos(angle)+dy*sin(angle),v=-dy*cos(angle)-dx*sin(angle);
      const r=s.r*(.81+.18*d)+size*t*(.06+.31*e);
      const z=(.075+.431*c*c)*k*size+.082*(1-f);
      const [x,y,scale]=view.project(s.x+r*u,s.y+r*v,z);
      const width=max(.54,scale*size*(.003+d*.0105));
      g.globalAlpha=(1-f)*(.52+.48*d);
      g.fillStyle=e>.68?"#ffd6b3":b>.45?"#ff6753":"#de2228";
      g.beginPath();g.ellipse(x,y,width,width*(1.24+1.68*(1-k)),angle,0,tau);g.fill();
    }
    g.globalAlpha=1;
  }
  function draw(now){
    if(last)time+=min((now-last)/1000,.08);
    last=now;
    const cycle=time/period;
    rim.begin(g);
    if(render && render(view,cycle,bounds))g.drawImage(surface,0,0,rim.W,rim.H);
    else paintedSea(cycle);
    for(const s of sites){
      const offset=cycle-s.contact+.06;
      spray(s,(offset-Math.floor(offset))*period);
    }
    rim.end(g);
  }
  function release(){
    canvas.width=canvas.height=surface.width=surface.height=1;
    last=0;
  }
  // Canvas fallback for browsers without WebGL 2. Paint crest after crest,
  // then the same rock mesh and two counter-streaming ribbons of froth.
  function paintedSea(cycle){
    const project=view.project;
    const [sx,sy,k]=project(-.7,-2.3);
    const gradient=g.createRadialGradient(sx,sy,0,sx,sy,k*4.5);
    gradient.addColorStop(0,"#ad4752");gradient.addColorStop(.48,"#781524");gradient.addColorStop(1,"#370a19");
    g.fillStyle=gradient;g.fillRect(0,0,rim.W,rim.H);
    for(let j=-159;j<133;j++){
      const y=j*.032;
      g.beginPath();
      const crest=cos(tau*(dy*y/length-cycle));
      for(let i=-62;i<=62;i++){
        const x=i*.054,v=y-dx/dy*x+.115*sin(3*x+3*y+time*.71)+.067*cos(5*x-1.7*y-time*.55);
        const z=.058*crest+.038*sin(11*v+7*x+time*2.3)+.017*cos(24*x-13*y+time*3.9);
        const [u,w]=project(x,v,z);
        g.lineTo(u,w);
      }
      g.lineWidth=k*(.026+.013*(crest+1)+.016*sin(j*31));
      g.strokeStyle=crest>.94?"#ff736337":crest>.45?"#bf293669":"#33041957";
      g.stroke();
    }
    for(const [a,b,c,d,e] of droplets){
      for(let n=0;n<9;n++){
        const x=(a-.5)*4.6+sin(time*.7+n)*.086,y=(b-.5)*5.8-.97+n*.065;
        const crest=cos(tau*(phase(x,y)-cycle)+.75*sin(x*5+y*8));
        const [px,py,m]=project(x,y,.062*crest);
        g.lineWidth=.5+d*1.13;
        g.strokeStyle=crest>.55?(e>.32?"#ffb8ae96":"#ff4129bc"):e>.59?"#9eacc04e":"#36031883";
        g.beginPath();g.moveTo(px,py);g.lineTo(px+m*.114*c,py+m*(.044*c+.02*(d-.5)));g.stroke();
      }
    }
    for(const s of sites)for(let i=0;i<230;i++){
      const [a,b,c,d]=droplets[i],spin=s.spin;
      const spread=cycle-s.contact+b*.63;
      const q=spread-Math.floor(spread);
      const r=s.r*(.81+1.44*q+.29*c);
      const angle=tau*a+spin*(cycle*4.8-4*q);
      g.lineWidth=.63+k*.024*d*(1-q);
      g.strokeStyle=c>.63?"#ff968297":"#ff2631a9";
      g.beginPath();
      for(let j=0;j<8;j++){
        const u=angle+spin*j*.062,v=r*(1+.062*sin(6*u+time)-.019*j+.034*sin(b*18+23*u));
        const [px,py]=project(s.x+v*cos(u),s.y+v*sin(u),.035);
        g.lineTo(px,py);
      }
      g.stroke();
    }
    for(let i=0;i<triangles.length;i+=3){
      const points=triangles.slice(i,i+3).map(([x,y,h])=>view.project(x,y,max(0,h)));
      const [a,b,c]=points;
      if((b[0]-a[0])*(c[1]-a[1])<(c[0]-a[0])*(b[1]-a[1]))continue;
      const shade=sin(i*17.13)*.14+.46+.33*sin(i*.57);
      g.strokeStyle=g.fillStyle="rgb("+(40+142*shade)+","+(28+115*shade)+","+(30+100*shade)+")";
      g.lineWidth=.5;g.beginPath();
      for(const p of points)g.lineTo(p[0],p[1]);
      g.closePath();g.fill();g.stroke();
    }
  }
  return {layout,draw,release,ready:true};
}

function redWater(surface,sites,triangles,dx,dy,wavelength){
  const gl=surface.getContext("webgl2",{alpha:false,antialias:true,depth:true});
  if(!gl)return null;
  const program=gl.createProgram();
  const common=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform float cycle;
    uniform vec2 wave;
    uniform vec4 rocks[${sites.length}];
    uniform sampler2D grain;
    const float tau=6.283185307;
    float noise(vec2 p){
      vec2 f=fract(p);
      return textureLod(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).r;
    }
    // Signed distance to the nearest shore and its local circulation.
    vec4 shore(vec2 p){
      vec4 site=rocks[0];
      float best=length(p-site.xy)-site.z;
      for(int i=1;i<${sites.length};i++){
        vec4 s=rocks[i];
        float d=length(p-s.xy)-s.z;
        if(d<best){site=s;best=d;}
      }
      return site;
    }
    float age(vec4 site){
      return fract(cycle-dot(site.xy-normalize(wave)*site.z,wave)+.42)-.36;
    }
    float pulse(float t){return exp(-t*t);}
  `;
  function shader(type,code){
    const s=gl.createShader(type);
    gl.shaderSource(s,common+code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  const grid=244;
  shader(gl.VERTEX_SHADER,`
    uniform mat4 projection;
    uniform bool stone;
    layout(location=0) in vec3 vertex;
    out vec3 world;
    out float crest;
    void main(){
      world=vertex;crest=0.;
      if(!stone){
        const int n=${grid+1};
        vec2 uv=vec2(gl_VertexID%n,gl_VertexID/n)/${grid}.0*2.-1.;
        vec2 p=uv*(2.82+6.2*pow(abs(uv),vec2(5.)))-vec2(0.,.66);
        vec4 site=shore(p);
        vec2 rel=p-site.xy;
        float d=length(rel)-site.z;
        vec2 drift=p-normalize(wave)*cycle*.49;
        float bend=noise(drift*1.81)-.5;
        float swell=noise(drift*1.02-2.71)-.5;
        float a=tau*(dot(p,wave)-cycle)+(1.72*bend+3.64*swell)*smoothstep(.0,.58,d);
        float b=tau*(dot(p,vec2(-.29,-1.71))-1.37*cycle)+3.32*bend;
        float c=tau*(dot(p,vec2(1.72,-3.29))-2.19*cycle)+4.*swell;
        float breaker=(cos(a)+.27*cos(2.*a))*(.71+.66*swell-.33*bend);
        float h=.049*breaker+.022*sin(b)+.012*sin(c)+.049*bend+.066*swell;
        float impact=pulse((age(site)-.12)*8.);
        float facing=max(0.,-dot(normalize(rel),normalize(wave)));
        // The wave piles up at the impact face, then radiates back out.
        h+=.105*impact*facing*pulse(d*10.);
        h+=.029*exp(-max(0.,d)*5.)*sin(d*31.-tau*cycle*3.);
        crest=.67*breaker+.23*sin(b)+.14*sin(c);
        world=vec3(p,h);
      }
      gl_Position=projection*vec4(world,1.);
    }
  `);
  shader(gl.FRAGMENT_SHADER,`
    uniform vec3 eye;
    uniform bool stone;
    in vec3 world;
    in float crest;
    out vec4 outColor;
    float fbm(vec2 p){
      float f=0.,a=.53;
      for(int i=0;i<4;i++){
        f+=noise(p)*a;
        p=mat2(1.68,-1.23,1.23,1.68)*p+3.6;
        a*=.5;
      }
      return f;
    }
    vec3 pumice(vec3 n){
      vec2 uv=world.xy+world.z*vec2(.63,-.72);
      float seams=world.z+.11*world.x-.19*world.y+.032*noise(uv*19.);
      float mineral=smoothstep(.77,.97,sin(47.*seams+.86*sin(seams*12.)));
      float pits=noise(uv*90.);
      float grit=fbm(uv*240.);
      vec3 clay=mix(vec3(.47,.345,.297),vec3(.84,.76,.67),noise(uv*13.));
      clay*=1.-.56*mineral;
      float light=.4+.73*max(0.,dot(n,normalize(vec3(-.85,.26,.54))));
      vec3 pale=clay*light*(.27+grit*1.31+.23*pits);
      pale*=1.-.71*smoothstep(.68,.86,pits+.08*grit);
      vec3 wet=vec3(.103,.054,.071)+vec3(.47,.27,.19)*grit*light;
      return mix(wet,pale,smoothstep(.015,.235,world.z+.05*grit));
    }
    void main(){
      vec2 p=world.xy;
      vec3 v=normalize(eye-world);
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      if(dot(normal,v)<0.)normal=-normal;
      vec3 sun=normalize(vec3(-.51,-.46,.83));
      if(stone){outColor=vec4(pumice(normal),1.);return;}
      vec2 dir=normalize(wave);
      vec2 flow=p-dir*cycle*.65;
      vec2 st=vec2(dot(flow,vec2(-dir.y,dir.x)),dot(flow,dir));
      float warp=fbm(flow*3.2+.25*cycle)-.5;
      float bump=fbm(st*vec2(6.,19.)+warp*2.);
      float chop=fbm(st*vec2(19.,48.)+bump*1.91+warp*2.+cycle*.58);
      float grainy=noise(st*vec2(103.,201.)+4.*chop);
      normal=normalize(normal+vec3(.49*(bump-.5)+.23*warp,.69*(chop-.5)+.28*(grainy-.5),0.));
      vec3 reflected=reflect(-v,normal);
      float sky=smoothstep(-.13,.96,-reflected.y+.23*reflected.x);
      float silver=pow(max(dot(reflected,sun),0.),9.);
      float shine=pow(max(dot(reflected,sun),0.),61.);
      float light=clamp(.35+.48*crest+.45*warp+.48*(bump-.5),0.,1.);
      vec3 water=mix(vec3(.154,.01,.027),vec3(.612,.049,.055),light);
      water+=vec3(.132,.032,.043)*max(0.,dot(normal,sun))*chop;
      float clouds=fbm(reflected.xy*3.5+vec2(.01*cycle,1.21));
      water=mix(water,vec3(.58,.61,.69),(.04+.36*sky*sky)*clouds);
      water+=vec3(.63,.71,.78)*(.31*silver+.89*shine)*(.18+1.06*grainy);
      water+=vec3(.085,.084,.105)*smoothstep(1.,3.6,-p.y);

      // Ragged seams of foam tumble off the travelling crests.
      float broken=smoothstep(.52,.92,crest+.63*warp+.66*(chop-.47));
      float lacy=1.-smoothstep(.02,.14,abs(chop-.56+.16*(grainy-.5)));
      float surf=broken*(.12+.39*lacy+.38*grainy);
      vec4 site=shore(p);
      vec2 r=p-site.xy;
      float d=length(r)-site.z;
      vec2 outward=normalize(r);
      float front=dot(-dir,outward);
      float lee=smoothstep(-.31,1.,-front);
      float reach=site.z*(1.87+1.5*lee);
      float near=1.-smoothstep(.06,reach+.12,d);
      float shadow=length((r-vec2(.076,.076))*vec2(.94,1.));
      water*=.57+.43*smoothstep(.0,.19,shadow-site.z);
      if(near>.0){
        float u=age(site);
        float phase=d*(1.-.52*lee)+.118*warp+.054*(bump-.5)+.019*(chop-.5);
        float hit=pulse((u-.14)*7.4)*smoothstep(-.23,.94,front);
        // Curl the foam around the submerged skirt. Wrap the angle on
        // the unit circle so the eddy has no break along a radial seam.
        float theta=site.w*(cycle*4.63-6.95*log(1.+max(-.2,phase)*2.52));
        vec2 local=mat2(cos(theta),-sin(theta),sin(theta),cos(theta))*outward;
        vec2 stream=local*(1.+phase*2.4)+warp*.22;
        float folds=fbm(stream*1.53+.34*chop);
        float vein=fbm(stream*3.15+vec2(folds,bump)*.62);
        float cells=abs(fbm(stream*5.22+vein+.23*chop)-.5);
        float lace=(1.-smoothstep(.0,.068,cells))*(.45+.55*grainy);
        float coil=smoothstep(.42,.79,vein*.52+folds*.48+.13*grainy);
        coil*=.71+.61*lace;
        float band=1.-smoothstep(.003,.125+hit*.17,phase);
        float splash=band*(.22+.62*folds+hit*.34+.24*grainy+.18*lace);
        float swirls=near*(.77*coil+.19*folds+.23*lace+.092*chop);
        surf=max(surf,max(splash,swirls));
        water=mix(water,vec3(.79,.058,.088),near*(.21+.22*coil));
      }
      float froth=smoothstep(.13,.89,surf+.085*(grainy-.5));
      vec3 foam=mix(vec3(.76,.024,.064),vec3(.98,.43,.408),smoothstep(.32,1.,surf));
      foam+=vec3(.22,.35,.34)*smoothstep(.61,.94,grainy+.21*chop)*surf;
      outColor=vec4(mix(water,foam,froth),1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const projection=loc("projection"),eye=loc("eye"),clock=loc("cycle"),stone=loc("stone");
  gl.uniform2f(loc("wave"),dx/wavelength,dy/wavelength);
  gl.uniform4fv(loc("rocks[0]"),new Float32Array(sites.flatMap(s=>[s.x,s.y,s.r,s.spin])));
  let seed=6199;
  const grain=Uint8Array.from({length:256*256},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,grain);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const indices=new Uint16Array(grid*grid*6);
  for(let j=0,k=0;j<grid;j++)for(let i=0;i<grid;i++){
    const a=j*(grid+1)+i,b=a+grid+1;
    indices.set([a,a+1,b,b,b+1,a+1],k);
    k+=6;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(triangles.flat()),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.enable(gl.DEPTH_TEST);
  return (view,cycle,{size,x,y,width,height})=>{
    if(gl.isContextLost())return false;
    if(surface.width!==size)surface.width=surface.height=size;
    gl.viewport(0,0,size,size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x,y,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(projection,false,view.matrix);gl.uniform3fv(eye,view.eye);
    gl.uniform1f(clock,cycle);
    gl.uniform1i(stone,0);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    gl.uniform1i(stone,1);
    gl.enableVertexAttribArray(0);
    gl.drawArrays(gl.TRIANGLES,0,triangles.length);
    gl.disableVertexAttribArray(0);
    return true;
  };
}
