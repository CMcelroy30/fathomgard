// The sea lies between the chart and its ink. Render only the part on
// screen, using the same perspective as the landmarks and the ship pins.
const AstralSea=(()=>{
  "use strict";
  const el=document.getElementById("astralRim");
  let canvas=el.querySelector("canvas");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let seed=729;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const vertex=`#version 300 es
    out vec2 uv;
    void main(){
      vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(p*2.-1.,0.,1.);
      uv=vec2(p.x,1.-p.y);
    }
  `;
  const fragment=`#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform vec2 viewport;
    uniform vec4 rect;
    uniform vec3 camera;
    uniform sampler2D field;
    uniform float time;
    uniform float width;
    float noise(vec2 p){
      vec2 f=fract(p);
      return textureLod(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).r;
    }
    float cloud(vec2 p){
      float n=0.,a=.51;
      for(int i=0;i<5;i++){
        n+=a*noise(p);
        p=mat2(1.62,-1.31,1.31,1.62)*p+3.32;
        a*=.51;
      }
      return n;
    }
    float bell(float d){return exp(-d*d);}
    // Seed the core, temperature and phase of each star independently.
    // The bright points have a narrow diffraction cross and a soft halo.
    vec3 stars(vec2 p,float cell,float size,float chance,float rays){
      vec2 q=p/cell;
      vec4 s=textureLod(field,(floor(q)+.5)/256.,0.);
      if(s.w>chance)return vec3(0.);
      vec2 delta=abs((fract(q)-.17-.66*s.xy)*cell);
      float dist=length(delta);
      float flicker=.83+.17*sin(6.28*s.y+time*(.58+1.4*s.x));
      float r=size*(.49+.82*s.z*s.z)*flicker;
      float halo=bell(dist/(r*3.6));
      float star=bell(dist/r)*1.38+.169*halo;
      if(rays>.0) {
        vec2 beam=delta/r;
        star+=rays*(exp(-beam.x*3.2-beam.y*.27)+exp(-beam.y*3.2-beam.x*.39))*
              (1.-smoothstep(.115,.17,dist/cell));
      }
      vec3 tint=mix(vec3(.33,.68,1.),vec3(.88,1.,.96),s.y);
      if(s.x>.89)tint=vec3(1.,.843,.607);
      return tint*star*(.48+.84*s.z)*flicker;
    }
    void main(){
      // Inverse of the perspective transform used for the chart.
      vec2 screen=uv*viewport;
      float dy=(screen.y-camera.x)/(camera.z+(screen.y-camera.x)*camera.y);
      float k=1.-dy*camera.y;
      vec2 q=vec2((screen.x-.5*viewport.x)*k+.5*viewport.x,dy+camera.x)-rect.xy;
      vec2 centered=q-.5*rect.zw;
      float radius=min(rect.w*.055,width*1.56);
      vec2 b=abs(centered)-.5*rect.zw+radius;
      float distance=length(max(b,vec2(0.)))+min(max(b.x,b.y),0.)-radius;
      float d=distance/width;
      if(d<-.86){color=vec4(0.);return;}

      // The more distant lights move a little less than the edge of the world.
      vec2 sky=screen-.18*(rect.xy+.5*rect.zw);
      vec3 mist=vec3(.0025,.005,.016);
      vec3 skyLight=stars(sky+39.,87.,1.21,.32,.51)+stars(sky*.91,26.,.73,.30,0.);
      if(d>5.){color=vec4(mist+skyLight,1.);return;}
      // Warp the dust lanes with slowly flowing layers of cloud. Their
      // position is anchored to the painting, independent of pan and pitch.
      vec2 sheet=centered/rect.z*21.;
      vec2 p=sheet+vec2(.004,-.009)*time;
      float tide=noise(p*.33+vec2(.021*time,4.29));
      float shoal=smoothstep(.28,.78,tide);
      float whorl=cloud(p*.77);
      float swell=cloud(p*2.23+vec2(1.12*whorl,.4));
      vec2 warp=vec2(whorl,swell)-.49;
      float folds=cloud(p*3.4+warp*3.22);
      float grain=cloud(sheet*12.+warp*5.71+vec2(.013,-.009)*time);
      float veil=1.-smoothstep(2.7,4.92,d);
      float ridge=.16+.97*warp.x+.58*warp.y+.21*(folds-.5)+.33*shoal;
      float outflow=d-ridge;
      float cloudiness=.5*swell+.3*folds+.2*grain;
      vec3 cyan=vec3(.043,.476,.54),blue=vec3(.16,.216,.48);
      vec3 dust=mix(blue,cyan,smoothstep(.27,.68,whorl+.25*warp.y));
      float vapor=smoothstep(.29,.79,cloudiness+.07*grain);
      float arc=bell((outflow-.17)/(.32+.72*swell));
      float body=bell((outflow-.48)/1.58);
      mist+=veil*(vec3(.075,.08,.24)*body*(.19+.8*grain)*swell
                 +dust*(.18*body+.79*arc)*vapor);
      // Fine folds of light break up in the darker gaps between the clouds.
      float strand=outflow+.43*(folds-.5)+.13*(grain-.5);
      float silk=.68*bell(strand*11.)+.6*bell((strand-.15-.44*warp.y)*19.);
      silk+=.38*bell((strand-.55+.32*warp.y)*30.);
      mist+=mix(dust,vec3(.66,.94,1.),.43)*vapor*vapor*silk;
      mist+=dust*.32*bell(outflow*1.9)*smoothstep(.43,.74,grain);

      // Long translucent streamers follow the curve of the boundary.
      // Give the lower sky some quiet space behind the calendar.
      float arcLight=smoothstep(.28,.67,whorl+.16*warp.y);
      float wave=.11+.36*tide+.43*shoal+.9*warp.x+.34*warp.y;
      float fineWarp=.05*(grain-.5)+.12*(folds-.5);
      float edge=d-wave-fineWarp;
      float threads=bell(edge*29.)+.47*bell((edge+.085+.095*warp.y)*45.);
      threads+=.32*bell((edge-.13-.28*warp.x)*38.);
      vec3 gleam=mix(vec3(.21,.46,1.),vec3(.31,.94,.91),arcLight);
      mist=mist*(.36+.49*shoal)+gleam*(.21*threads+.12*bell(edge*8.))
          *(.23+arcLight)*smoothstep(-.22,.05,d);
      float shade=1.-.54*smoothstep(viewport.y-145.,viewport.y-67.,screen.y);
      mist*=shade;
      float alpha=1.-smoothstep(.01,.31+.27*whorl+.13*grain,-d);
      alpha=max(alpha,.15*arc*veil);
      vec2 pos=centered/pow(rect.z/1280.,.62);
      float unit=pow(rect.z/1280.,-.62)*k;
      float dense=bell((d-ridge*.71)*1.43);
      float band=shade*veil*(.123*body+.75*dense)*(.53+.53*shoal);
      vec3 fine=stars(pos,4.7,.65*unit,.52,0.)+stars(pos+12.,8.2,.94*unit,.5,0.);
      vec3 gems=stars(pos+104.,38.,1.47*unit,.42,.69)+stars(pos-86.,92.,2.41*unit,.49,1.25);
      float inner=smoothstep(-.86,-.2,d);
      // Premultiplied light lets a few pinpricks stray across the water.
      vec3 points=inner*(skyLight*max(alpha,.19)+band*(fine*(.69+.81*grain)+gems));
      color=vec4(mist*alpha+points,max(alpha,min(1.,max(points.r,max(points.g,points.b)))));
    }
  `;
  function createSky(){
    const gl=canvas.getContext("webgl2",{antialias:false,alpha:true,depth:false});
    if(!gl)return null;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=name=>gl.getUniformLocation(program,name);
    const viewport=loc("viewport"),rect=loc("rect"),camera=loc("camera");
    const clock=loc("time"),width=loc("width");
    const field=Uint8Array.from({length:256*256*4},()=>Math.floor(256*random()));
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,field);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return ({left,top,w,h,W,H,cy,s,c,size},seconds)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(viewport,W,H);
      gl.uniform4f(rect,left,top,w,h);
      gl.uniform3f(camera,cy,s,c);
      gl.uniform1f(clock,seconds);
      gl.uniform1f(width,size);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  // On browsers without WebGL, use the same projected shoreline and
  // layered stars. Build the star tile once, independent of camera motion.
  function createPaintedSky(){
    const {sin,cos}=Math;
    const g=canvas.getContext("2d");
    const dust=document.createElement("canvas");
    dust.width=dust.height=540;
    const brush=dust.getContext("2d");
    for(let i=0;i<2400;i++){
      const x=random()*540,y=random()*540,r=.28+1.28*random()**7;
      brush.fillStyle=i%3?"#b2dafa":"#afffef";
      brush.globalAlpha=.34+.66*random();
      brush.beginPath();brush.arc(x,y,r,0,2*Math.PI);brush.fill();
    }
    const pattern=g.createPattern(dust,"repeat");
    // Stipple a band once, then project it down each visible shore.
    const band=document.createElement("canvas");
    band.width=1536;band.height=320;
    const paint=band.getContext("2d");
    paint.globalCompositeOperation="lighter";
    for(let i=0;i<13000;i++){
      const x=random()*band.width;
      const height=sin(x/81)+.54*sin(.053*x)+.35*cos(.11*x);
      const y=224-19*height+Math.log(1-random())*(random()<.82?29:-9);
      if(y>283)continue;
      if(i<2500){
        const r=9+random()*42;
        const glow=paint.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,sin(.022*x)<0?"#209dca0d":"#4765e309");
        glow.addColorStop(1,"#08104000");
        paint.fillStyle=glow;
        paint.fillRect(x-r,y-r,r*2,r*2);
      }else{
        const r=.37+1.31*random()**7;
        paint.fillStyle=i%3?"#b8ddffb0":"#a8f7fe92";
        paint.beginPath();paint.arc(x,y,r,0,2*Math.PI);paint.fill();
        if(r>1.58){paint.fillRect(x-.5,y-5,1,10);paint.fillRect(x-4,y-.5,8,1)}
      }
    }
    const ribbon=g.createPattern(band,"repeat-x");
    return ({left,top,w,h,W,H,cy,s,c,size},seconds)=>{
      g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      g.clearRect(0,0,W,H);
      const outer=new Path2D(),shore=new Path2D();
      outer.rect(-1,-1,W+2,H+2);
      const corners=[];
      for(const [x,y] of [[0,0],[w,0],[w,h],[0,h]]){
        const d=Math.min(top+y-cy,(H+450-cy)/(c+(H+450-cy)*s)),k=1/(1-d*s);
        const pt=[W/2+(left+x-W/2)*k,cy+c*d*k];
        shore.lineTo(...pt);corners.push(pt);
      }
      shore.closePath();
      outer.addPath(shore);
      g.save();
      g.clip(outer,"evenodd");
      g.fillStyle="#01040b";g.fillRect(0,0,W,H);
      g.translate(left*.2,top*.2);
      g.globalAlpha=.22;g.fillStyle=pattern;g.fillRect(-left*.2,-top*.2,W,H);
      g.restore();
      g.lineJoin="round";
      g.strokeStyle="#01091d35";
      for(let j=1;j<=15;j++){
        g.lineWidth=size*j*.059;
        g.stroke(shore);
      }
      g.save();
      g.globalCompositeOperation="lighter";
      const brightness=.67+.12*Math.sin(seconds*.78);
      g.fillStyle=ribbon;
      for(let i=0;i<4;i++){
        const [x,y]=corners[i],[u,v]=corners[(i+1)%4];
        const len=Math.hypot(u-x,v-y),scale=Math.min(1.25,Math.max(.49,size/69));
        g.save();
        g.translate(x,y);g.rotate(Math.atan2(v-y,u-x));
        g.scale(scale,scale);g.translate(0,-239);
        g.globalAlpha=brightness;
        g.fillRect(0,0,len/scale,band.height);
        // Overlap the ends with a short falloff to soften the corners.
        for(let j=0;j<18;j++){
          g.globalAlpha=brightness*(1-j/18)**2;
          g.fillRect(-8*(j+1),0,8.3,band.height);
          g.fillRect(len/scale+j*8-.3,0,8.3,band.height);
        }
        g.restore();
      }
      g.restore();
    };
  }

  let render,data,frame=0,last=-Infinity;
  function init(){
    try{render=createSky()}
    catch(error){
      console.warn("Using the painted Astral Sea",error);
      const fresh=document.createElement("canvas");
      canvas.replaceWith(fresh);canvas=fresh;
    }
    render??=createPaintedSky();
  }
  init();
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0});
  canvas.addEventListener("webglcontextrestored",()=>{init();refresh()});
  function refresh(){
    if(!data || document.hidden)return;
    const now=performance.now();
    render(data,reduced.matches?0:now/1000);
    last=now;
    if(!frame && !reduced.matches)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!data || reduced.matches || document.hidden)return;
    if(now-last>=50)refresh();
    else frame=requestAnimationFrame(tick);
  }
  reduced.addEventListener("change",refresh);
  document.addEventListener("visibilitychange",refresh);

  function draw({left,top,w,h,W,H},camera){
    const cy=camera.pitch?camera.cy:H/2;
    const s=camera.pitch?camera.sin/camera.f:0,c=camera.pitch?camera.cos:1;
    const size=Math.min(120,Math.max(17,.033*Math.sqrt(w*Math.min(w,1280))));
    // Stop drawing altogether when all four corners are inside the map.
    const above=cy/(c-cy*s),below=(H-cy)/(c+(H-cy)*s);
    const pad=size*1.1;
    const dx=W*.5*s*above;
    if(left+pad < -dx && left+w-pad>W+dx && top+pad<cy-above && top+h-pad>cy+below){
      data=null;el.hidden=true;
      if(frame)cancelAnimationFrame(frame);
      frame=0;return;
    }
    el.hidden=false;
    const dpr=Math.min(window.devicePixelRatio||1,2,2304/Math.max(W,H));
    const width=Math.round(W*dpr),height=Math.round(H*dpr);
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }else if(data && data.left===left && data.top===top && data.w===w && data.h===h &&
             data.W===W && data.H===H && data.s===s && data.cy===cy)return;
    data={left,top,w,h,W,H,cy,s,c,size};
    refresh();
  }
  return {draw};
})();
