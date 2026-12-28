"use strict";
// Limit the wave mesh to the part visible through the tilted rim.
function oceanBounds(rim){
  const {min,max,cos,sin}=Math,tau=2*Math.PI;
  const size=Math.min(1440,Math.round(rim.W*rim.DPR));
  let left=size,right=0,top=size,bottom=0;
  for(let i=0;i<32;i++){
    const a=tau*i/32;
    const [x,y]=rim.rimPoint(rim.iris*cos(a),rim.iris*sin(a));
    left=min(left,x*size/rim.W);right=max(right,x*size/rim.W);
    top=min(top,y*size/rim.H);bottom=max(bottom,y*size/rim.H);
  }
  return {size,x:Math.floor(left)-8,y:size-Math.ceil(bottom)-8,
    width:Math.ceil(right-left)+16,height:Math.ceil(bottom-top)+16};
}

// One wave field for the exposed seas. Each scene supplies its own
// shores and materials. Compile only the passes needed for the selected vista.
function portalOcean(surface,{kind,sites,triangles,reefs,cutters,dx,dy,wavelength,iceChart}){
  const reef=kind==="coral",needle=kind==="needle";
  const gl=surface.getContext("webgl2",{alpha:reef,antialias:true,depth:true});
  if(!gl)return null;
  const program=gl.createProgram();
  const common=`#version 300 es
    #define ${kind.toUpperCase()}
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
    out vec3 waterNormal;
    out float crest;
    #if defined(CORAL) || defined(NEEDLE)
    layout(location=1) in vec4 pigment;
    flat out vec4 paint;
    uniform vec3 offset;
    #endif
    #ifdef NEEDLE
    uniform int vessel;
    uniform vec4 fleet[2];
    #endif
    float elevation(vec2 p,out float crest){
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
      #ifdef CORAL
      h*=.47;
      #endif
      #ifdef NEEDLE
      h*=.79;
      #endif
      #ifdef FANGS
      h*=.29;
      #endif
      return h;
    }
    void main(){
      world=vertex;crest=0.;
      waterNormal=vec3(0.,0.,1.);
      #ifdef FANGS
      // Brash ice follows the swells. Keep the larger ice shelves steady.
      if(stone && vertex.z<-.5){
        world.z+=1.+elevation(world.xy,crest);
        world.xy+=.012*vec2(cos(3.*cycle+world.y),sin(4.*cycle+world.x));
      }
      #endif
      #if defined(CORAL) || defined(NEEDLE)
      paint=pigment;
      #endif
      #ifdef CORAL
      world+=offset;
      #endif
      #ifdef NEEDLE
      if(vessel>=0){
        vec4 ship=fleet[vessel];
        float lift=elevation(ship.xy,crest);
        float roll=.105*sin(cycle*10.+ship.x*7.);
        vec2 hull=vec2(vertex.x,vertex.y+vertex.z*roll);
        world.xy=ship.xy+mat2(ship.z,ship.w,-ship.w,ship.z)*hull;
        world.z=vertex.z+lift+.09*vertex.x*sin(7.*cycle+ship.y*3.);
      }
      #endif
      if(!stone){
        const int n=${grid+1};
        vec2 uv=vec2(gl_VertexID%n,gl_VertexID/n)/${grid}.0*2.-1.;
        vec2 p=uv*(2.82+6.2*pow(abs(uv),vec2(5.)))-vec2(0.,.66);
        world=vec3(p,elevation(p,crest));
        // Interpolate the slope of the swell across each triangle. At
        // close range flat faces would turn reflections into a visible grid.
        const float stepSize=.006;
        float unused;
        float east=elevation(p+vec2(stepSize,0.),unused);
        float south=elevation(p+vec2(0.,stepSize),unused);
        waterNormal=vec3(world.z-east,world.z-south,stepSize);
      }
      gl_Position=projection*vec4(world,1.);
    }
  `);
  shader(gl.FRAGMENT_SHADER,`
    uniform vec3 eye;
    uniform bool stone;
    in vec3 world;
    in vec3 waterNormal;
    in float crest;
    #ifdef CORAL
    flat in vec4 paint;
    uniform vec3 offset;
    uniform sampler2D bed;
    #endif
    #ifdef NEEDLE
    flat in vec4 paint;
    uniform vec4 fleet[2];
    #endif
    #ifdef FANGS
    uniform sampler2D ice;
    #endif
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
    #ifdef NEEDLE
    // Weathered pumice and cooler, iron-rich strata in the shade.
    vec3 needleRock(vec3 n){
      vec2 uv=vec2(.77*world.x+.56*world.y,world.z+.19*world.y);
      float grit=fbm(uv*215.);
      float ribs=fbm(uv*vec2(46.,9.)+grit*.42);
      float seams=uv.y+.073*world.x+.038*ribs+.009*grit;
      float layer=smoothstep(.48,.91,sin(51.*seams+1.11*sin(16.*seams)));
      float pock=noise(uv*83.+ribs*.49);
      float pit=smoothstep(.65,.89,pock+grit*.085);
      float sun=max(0.,dot(n,normalize(vec3(-.79,.13,.67))));
      float fill=max(0.,dot(n,normalize(vec3(.26,.75,.64))));
      vec3 shade=vec3(.145,.14,.185)+vec3(.21,.117,.061)*fill;
      vec3 lit=mix(vec3(.66,.373,.198),vec3(1.04,.875,.60),ribs);
      vec3 rock=mix(shade,lit,sun);
      rock=mix(rock,vec3(.3,.12,.07)*(.43+sun),.45*layer);
      rock*=.45+.77*grit+.42*ribs;
      rock*=1.-.57*pit;
      float moss=smoothstep(.45,.78,n.z+.77*(noise(world.xy*19.)-.5));
      rock=mix(rock,vec3(.42,.53,.16)*(.48+sun+.27*ribs),moss*.87);
      float high=smoothstep(1.2,2.1,world.z);
      rock+=high*vec3(.26,.25,.19)*(.28+.61*sun+.41*ribs);
      rock=mix(vec3(.045,.115,.15)+rock*.43,rock,smoothstep(.03,.17,world.z+.034*grit));
      return mix(rock,vec3(.48,.79,.81),.68*smoothstep(1.25,3.35,length(world.xy)));
    }
    #endif
    #ifdef CORAL
    vec4 coral(vec3 n){
      vec3 q=world-offset;
      vec2 uv=q.xy+q.z*vec2(.47,-.79);
      float rough=fbm(uv*53.);
      float veins=fbm(uv*vec2(22.,93.)+.53*rough);
      float grit=noise(uv*381.);
      float light=max(0.,dot(n,normalize(vec3(-.64,.06,.89))));
      float wet=smoothstep(-.013,.031,-world.z);
      vec3 c;
      if(paint.a==0.){
        vec3 chalk=mix(vec3(.44,.25,.18),vec3(.98,.82,.61),veins);
        vec3 slate=mix(vec3(.06,.21,.27),vec3(.3,.56,.5),veins);
        c=mix(chalk,slate,wet)*(.28+.83*light+.1*paint.b);
        c*=.41+.64*rough+.38*veins+.18*grit;
        c*=1.-.44*smoothstep(.69,.91,rough+grit*.23);
        c+=vec3(.2,.72,.64)*smoothstep(.77,.92,veins+.22*grit)*wet;
      }else{
        float tip=step(2.5,paint.a);
        float polyps=smoothstep(.64,.93,grit+.14*rough);
        c=paint.rgb*(.65+.42*light+.31*tip+.26*veins);
        c+=vec3(.33,.32,.19)*(.35*light+tip+polyps)*rough;
      }
      // Thin ribbons of focused sunlight travel over the submerged faces.
      vec2 ray=world.xy-world.z*vec2(.37,.19);
      float caustic=fbm(ray*9.+cycle*.71+.43*sin(ray*24.-cycle*1.8));
      c+=vec3(.35,.94,.84)*pulse((caustic-.49)*22.)*light*wet*.67;
      float d=max(0.,-world.z);
      c=mix(vec3(.024,.182,.279),c,exp(-d*vec3(1.87,.73,.54)));
      return vec4(c,exp(-.75*max(0.,d-.08)));
    }
    #endif
    #ifdef FANGS
    // Snow collects on the windward shelves. Exposed fracture faces
    // catch blue light from below, with darker vertical fissures.
    vec3 glacier(vec3 n) {
      vec2 p=world.xy;
      vec2 wall=vec2(p.x-.74*p.y,world.z-.08*p.x);
      float sun=clamp(dot(n,normalize(vec3(-.73,-.36,.71))),0.,1.);
      float speckle=noise((p+world.z*.5)*343.);
      float drift=fbm(p*vec2(13.,25.)+p.yx*7.5);
      float stripe=fbm(wall*vec2(158.,8.)+.24*drift);
      float cut=smoothstep(.55,.79,stripe+.065*speckle);
      float lamina=sin(331.*wall.y+3.1*drift+1.7*stripe);
      vec3 face=mix(vec3(.025,.235,.415),vec3(.43,.88,.96),.22+sun*.69+.29*stripe);
      face*=.96+.045*lamina+.096*speckle-.42*cut;
      face+=vec3(.13,.23,.21)*smoothstep(.045,.13,world.z);
      face=mix(vec3(.025,.48,.65),face,smoothstep(-.017,.044,world.z));
      vec3 snow=mix(vec3(.43,.669,.86),vec3(1.04,1.055,1.05),sun+.077*drift);
      float windswept=fbm((p+vec2(-p.y*.47,p.x*.44))*vec2(44.,116.)+.66*drift);
      snow+=.28*(windswept-.47)+.084*(speckle-.5);
      float seam=abs(sin(p.x*24.-p.y*17.+1.63*drift+.11*windswept));
      float fault=1.-smoothstep(.014,.15,seam);
      float snowpack=noise(p*vec2(6.,11.)+.65*drift);
      snow-=vec3(.48,.23,.087)*fault*smoothstep(.28,.79,snowpack);
      snow-=vec3(.155,.081,.038)*smoothstep(.57,.92,snowpack+.23*(windswept-.5));
      return mix(face,snow,smoothstep(.51,.88,n.z+.13*(drift-.46)));
    }
    #endif
    #ifdef RED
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
    #endif
    void main(){
      vec2 p=world.xy;
      vec3 v=normalize(eye-world);
      vec3 normal=normalize(stone?cross(dFdx(world),dFdy(world)):waterNormal);
      if(dot(normal,v)<0.)normal=-normal;
      vec3 sun=normalize(vec3(-.51,-.46,.83));
      if(stone){
        #ifdef FANGS
        outColor=vec4(glacier(normal),1.);
        #endif
        #ifdef RED
        outColor=vec4(pumice(normal),1.);
        #endif
        #ifdef NEEDLE
        outColor=vec4(paint.a>0.?paint.rgb:needleRock(normal),1.);
        #endif
        #ifdef CORAL
        outColor=coral(normal);
        #endif
        return;
      }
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
      #ifdef FANGS
      // Sample the actual fractured coastline under the chop. The chart
      // stores the submerged shelf, the waterline and the cast shadow.
      vec2 q=p+.026*normal.xy+.029*warp;
      vec3 coast=texture(ice,(q+vec2(4.,5.))/8.).rgb;
      vec3 water=mix(vec3(.018,.074,.161),vec3(.085,.315,.44),light);
      water=mix(water,vec3(.056,.68,.775),coast.r*(.71+.28*chop));
      water*=1.-.48*coast.b;
      water+=vec3(.23,.47,.54)*(.27*sky*sky+.31*(bump-.39));
      water+=vec3(.72,.9,1.)*(.24*silver+.87*shine)*(.22+.82*grainy);
      float lace=smoothstep(.44,.82,chop+.19*grainy+.25*crest);
      float foam=coast.g*(.11+lace*.82)+.71*lace*smoothstep(.69,1.17,crest+.71*warp);
      outColor=vec4(mix(water,vec3(.86,.976,1.),foam),1.);
      #else
      vec4 site=shore(p);
      vec2 r=p-site.xy;
      float d=length(r)-site.z;
      #ifdef RED
      vec3 water=mix(vec3(.154,.01,.027),vec3(.612,.049,.055),light);
      water+=vec3(.132,.032,.043)*max(0.,dot(normal,sun))*chop;
      #else
      float shelf=exp(-max(0.,d+.22*warp)*2.98);
      float scattered=.57*warp+.38*(bump-.5)+.38*crest;
      #ifdef CORAL
      float cove=smoothstep(.12,2.63,length(p+vec2(.04,.39))+.52*warp);
      vec3 water=mix(vec3(.014,.113,.203),vec3(.022,.48,.58),cove);
      water=mix(water,vec3(.018,.79,.69),shelf*.89);
      water+=vec3(.072,.27,.28)*scattered;
      // Refract the entire underwater scene with the moving surface normal.
      // Depth testing leaves the exposed crowns in front of the surf.
      vec2 size=vec2(textureSize(bed,0));
      vec2 stBed=gl_FragCoord.xy/size;
      vec4 reef=texture(bed,stBed+normal.xy*.019);
      water=mix(water,reef.rgb,reef.a*.92);
      water+=vec3(.02,.11,.15)*reef.a*scattered;
      #else
      vec3 water=mix(vec3(.014,.113,.211),vec3(.058,.476,.559),light);
      water=mix(water,vec3(.07,.72,.66),shelf*.92);
      water+=vec3(.036,.21,.19)*scattered;
      // A tapering shadow from the summit breaks up in the passing chop.
      vec2 shadeAxis=normalize(vec2(1.,.34));
      vec2 shadePoint=p+vec2(.069*warp,.108*(chop-.5));
      float along=dot(shadeAxis,shadePoint);
      float across=abs(dot(shadePoint,vec2(-shadeAxis.y,shadeAxis.x)));
      float width=.46-.21*clamp(along,0.,1.85);
      float shade=smoothstep(-.11,.24,along)*(1.-smoothstep(1.27,1.91,along));
      water*=1.-shade*(1.-smoothstep(width-.05,width+.066,across))*.64;
      #endif
      #endif
      float clouds=fbm(reflected.xy*3.5+vec2(.01*cycle,1.21));
      water=mix(water,vec3(.58,.61,.69),(.04+.36*sky*sky)*clouds);
      #ifdef RED
      water+=vec3(.63,.71,.78)*(.31*silver+.89*shine)*(.18+1.06*grainy);
      #else
      water+=vec3(.63,.71,.78)*(.19*silver+.61*shine)*(.17+.86*grainy);
      #endif
      water+=vec3(.085,.084,.105)*smoothstep(1.,3.6,-p.y);

      // Ragged seams of foam tumble off the travelling crests.
      float broken=smoothstep(.52,.92,crest+.63*warp+.66*(chop-.47));
      float lacy=1.-smoothstep(.02,.14,abs(chop-.56+.16*(grainy-.5)));
      float surf=broken*(.12+.39*lacy+.38*grainy);
      vec2 outward=normalize(r);
      float front=dot(-dir,outward);
      float lee=smoothstep(-.31,1.,-front);
      float reach=site.z*(1.87+1.5*lee);
      #ifndef RED
      reach=min(.31,site.z*1.42)*(.84+.71*lee);
      #endif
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
        #ifdef RED
        water=mix(water,vec3(.79,.058,.088),near*(.21+.22*coil));
        #else
        water=mix(water,vec3(.19,.88,.83),near*(.045+.18*coil));
        #endif
      }
      #ifdef RED
      float froth=smoothstep(.13,.89,surf+.085*(grainy-.5));
      vec3 foam=mix(vec3(.76,.024,.064),vec3(.98,.43,.408),smoothstep(.32,1.,surf));
      foam+=vec3(.22,.35,.34)*smoothstep(.61,.94,grainy+.21*chop)*surf;
      #else
      #ifdef NEEDLE
      // A wake follows the previous arc of the hull, even through a turn.
      for(int i=0;i<2;i++){
        vec2 hull=fleet[i].xy,tail=-fleet[i].zw;
        float angle=atan(dot(p,tail),dot(p,normalize(hull)));
        float aft=angle*length(hull);
        float side=abs(length(p)-length(hull)+.045*warp);
        float spread=.027+.197*max(0.,aft);
        float V=pulse((side-spread)*68.);
        float churn=pulse(side*29.)*(1.-smoothstep(.09,.37,aft));
        float fade=smoothstep(-.086,.056,aft)*(1.-smoothstep(.11,.68,aft));
        surf=max(surf,fade*(1.18*V+.93*churn)*(.94+.65*grainy));
        water*=1.-.46*pulse((aft-.038)*8.)*pulse(side*17.);
      }
      #endif
      float froth=smoothstep(.13,.93,surf+.085*(grainy-.5));
      vec3 foam=mix(vec3(.28,.785,.788),vec3(.97,1.,.954),smoothstep(.19,.85,surf));
      foam+=vec3(.28,.34,.31)*smoothstep(.53,.91,grainy+.19*chop)*surf;
      #endif
      outColor=vec4(mix(water,foam,froth),1.);
      #endif
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const projection=loc("projection"),eye=loc("eye"),clock=loc("cycle"),stone=loc("stone");
  gl.uniform2f(loc("wave"),dx/wavelength,dy/wavelength);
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
  // The seafloor pass stores lit coral and depth attenuation in RGBA.
  // Keep its depth buffer when drawing the breakers over the top.
  const offset=loc("offset"),fleet=loc("fleet[0]"),vessel=loc("vessel");
  const shore=loc("rocks[0]");
  if(iceChart){
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,iceChart);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(loc("ice"),1);
  }
  const bed=reef?gl.createTexture():null;
  if(reef){
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,bed);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(loc("bed"),1);
  }
  const stride=reef||needle?7:3;
  const models=reef?reefs:[{body:new Float32Array(triangles.flat())},...(cutters||[])];
  const data=new Float32Array(models.reduce((n,m)=>n+m.body.length,0));
  let cursor=0;
  for(const model of models){
    model.first=cursor/stride;
    data.set(model.body,cursor);
    cursor+=model.body.length;
  }
  const mesh=gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,stride*4,0);
  gl.enableVertexAttribArray(0);
  if(stride===7){
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
    gl.enableVertexAttribArray(1);
  }
  gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST);
  const shores=new Float32Array(sites.length*4);
  function drawGeometry(){
    gl.uniform1i(stone,1);
    gl.bindVertexArray(mesh);
    for(const m of models){
      if(reef)gl.uniform3fv(offset,m.offset);
      if(needle)gl.uniform1i(vessel,m.vessel??-1);
      gl.drawArrays(gl.TRIANGLES,m.first,m.body.length/stride);
    }
    gl.bindVertexArray(null);
  }
  return (view,cycle,{size,x,y,width,height},ships)=>{
    if(gl.isContextLost())return false;
    if(surface.width!==size){
      surface.width=surface.height=size;
      if(reef)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.viewport(0,0,size,size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x,y,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(projection,false,view.matrix);gl.uniform3fv(eye,view.eye);
    gl.uniform1f(clock,cycle);
    sites.forEach((s,i)=>{
      shores[4*i]=reef?s.offset[0]:s.x;
      shores[4*i+1]=reef?s.offset[1]:s.y;
      shores[4*i+2]=s.r;
      shores[4*i+3]=s.spin;
    });
    gl.uniform4fv(shore,shores);
    if(needle){
      gl.uniform4fv(fleet,ships);
      gl.uniform1i(vessel,-1);
    }
    if(reef){
      drawGeometry();
      const left=Math.max(0,x),bottom=Math.max(0,y);
      gl.copyTexSubImage2D(gl.TEXTURE_2D,0,left,bottom,left,bottom,
        Math.min(x+width,size)-left,Math.min(y+height,size)-bottom);
    }
    gl.uniform1i(stone,0);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    if(!reef)drawGeometry();
    return true;
  };
}

// Let the crest run along the windward edge. Derive every droplet's arc
// from the local wave phase so scrubbing the voyage has no effect on it.
function seaSpray(g,view,sites,cycle,{dx,dy,wavelength},strength=1){
  const {sin,cos,floor,max}=Math;
  g.save();
  for(const site of sites){
    const {r}=site,[x,y]=site.offset||[site.x,site.y];
    const phase=cycle-(dx*x+dy*y-r)/wavelength+.06;
    const age=phase-floor(phase);
    if(age>.47)continue;
    const scale=strength*Math.min(1,r/.26);
    for(let j=0;j<220;j++){
      const a=1.18*sin(j*52.21);
      const d=.5+.5*sin(j*9.842);
      const t=(age-.12*a*a-.067*d)/(.155+.105*d);
      if(t<0 || t>=1)continue;
      const u=-dx*cos(a)+dy*sin(a),v=-dy*cos(a)-dx*sin(a);
      const distance=r*(.94+.12*sin(j*8.18))+scale*t*(.105+.097*cos(j*7.77));
      const h=scale*((.09+.25*d)*4*t*(1-t)+.045*(1-t));
      const [sx,sy,k]=view.project(x+distance*u,y+distance*v,h);
      const s=max(.48,k*(.004+.005*sin(j*1.7)**2)*scale);
      g.fillStyle=j%3?"#efffff":"#9bece5";
      g.globalAlpha=(1-t)*(.34+.56*d);
      g.beginPath();g.ellipse(sx,sy,s,s*(1+Math.abs(t-.5)),a,0,2*Math.PI);g.fill();
    }
  }
  g.restore();
}

// A lighter moving surface for browsers that cannot create a WebGL context.
function paintBlueSwell(g,view,time,sites){
  const {cos,sin}=Math;
  g.save();
  for(let i=-80;i<=56;i++){
    const y=i*.063;
    const phase=cos(y*9+time*1.26);
    g.beginPath();
    for(let j=-62;j<=62;j++){
      const x=.047*j;
      const v=y+.36*x+.09*cos(3.7*x+y*2+time*.64)+.047*sin(7*x-2*y+time*.91);
      const [sx,sy]=view.project(x,v,.057*phase+.016*cos(13*x+5*y-time*1.81));
      g.lineTo(sx,sy);
    }
    g.lineWidth=.044*view.project(0,y)[2];
    g.strokeStyle=phase>0?"#8ae7ff":"#001833";
    g.globalAlpha=.19*phase*phase;
    g.stroke();
  }
  for(const site of sites){
    const {r,spin}=site,[x,y]=site.offset||[site.x,site.y];
    for(let i=0;i<115;i++){
      const a=i*2.4+spin*time*.47,q=(i*.181+time*.23)%1;
      const d=r*(.86+.32*q)+.153*q;
      g.lineWidth=.83+.96*(1-q);
      g.strokeStyle=i%3?"#bff9f4":"#ffffff";g.globalAlpha=(1-q)*.86;
      g.beginPath();
      for(let j=0;j<6;j++){
        const u=a+spin*j*.051,v=d+.023*sin(u*17+time+i);
        const [sx,sy]=view.project(x+v*cos(u),y+v*sin(u),.017*sin(time*1.32+a));
        g.lineTo(sx,sy);
      }
      g.stroke();
    }
  }
  g.restore();
}
