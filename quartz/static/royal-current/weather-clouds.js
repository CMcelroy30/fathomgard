// Light the changing surface of the clouds in chart coordinates. The chart
// controls position, size and strength. Only the air inside each front flows.
const WeatherClouds=(()=>{
  "use strict";
  const vertex=`#version 300 es
    uniform mat2 axes;
    uniform vec2 center;
    out vec2 local;
    void main(){
      local=1.2*vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);
      vec2 pos=center+axes*local;
      gl_Position=vec4((pos-.5)*vec2(2.,-2.),0.,1.);
    }
  `;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D air;
    uniform float seconds, strength, direction;
    uniform vec2 seed;
    uniform int kind;
    in vec2 local;
    out vec4 color;
    // Red is seamless, multiscale vapour. Green and blue are independent
    // coarse currents that advect and bend it. All three wrap without cuts.
    float cloud(vec2 q){return textureLod(air,q/8.,0.).r-.5;}
    vec2 flow(vec2 q){
      vec2 f=fract(q);
      return textureLod(air,(floor(q)+f*f*(3.-2.*f)+.5)/256.,0.).gb-.5;
    }
    float bell(float x){return exp(-x*x);}
    // Silver crests and slate shadows carry the relief. Let the chart show
    // through the broad, flatter midtones between them.
    vec4 silverMist(float value,float alpha){
      float lit=smoothstep(.19,.91,value);
      vec3 shade=mix(vec3(.08,.19,.26),vec3(.60,.72,.78),smoothstep(.12,.66,value));
      vec3 tint=mix(shade,vec3(.94,.99,1.),smoothstep(.57,.92,value));
      return vec4(tint,1.)*(alpha*(.38+.53*abs(lit*2.-1.)));
    }
    void front(vec2 p){
      bool gale=kind==2, snow=kind==3, heavy=kind==1;
      float t=seconds*(gale?.48:snow?.26:.145)*direction;
      vec2 wind=vec2(t,0.);
      // A bowed front. Its fast leading wisps shear past deeper billows.
      vec2 bend=flow(1.85*p-.57*wind+seed);
      p.y+=.19*sin(3.2*p.x+seed.x+1.3*bend.y)+.19*bend.x;
      vec2 q=p*vec2(gale?.96:2.32,gale?2.15:1.18);
      vec2 roll=flow(q-.65*wind+.6*bend+seed);
      vec2 low=q+seed-wind+roll*.39+bend*.26;
      // Turbulence peels off the larger rolls. Keep the fine eddies in
      // their moving frame so the surface holds together as it drifts.
      vec2 eddy=flow(low*4.+.83*roll+.07*wind);
      low+=.128*eddy;
      vec2 high=low*1.76-wind*.72+roll*.49;
      float bank=cloud(low);
      float mist=cloud(high);
      float wisps=cloud(vec2(.65,2.24)*high-wind*.14);
      float curl=cloud(5.35*low+1.7*eddy+.48*roll);
      float fringe=cloud(10.73*low+2.2*eddy-.42*wind);
      float tuft=.63*curl+.37*fringe;
      float height=.63*bank+.34*mist+.14*wisps+.34*tuft;
      float radius=length(p*vec2(1.,gale?1.15:1.)+bend*.13);
      float edge=1.-smoothstep(.61,1.12,radius);
      float depth=smoothstep(-.24,.15,height+.18-.39*radius*radius);
      // Sample towards the light in both layers. Moving highlights trace
      // new crests, while sheltered water picks up a soft blue shadow.
      vec2 sun=vec2(.061,.105);
      float light=(bank-cloud(low-sun))*.98+(mist-cloud(high-1.72*sun))*.57;
      float value=clamp(.48+1.18*light+height*.69-p.y*.51+wisps*.33+tuft*1.4,0.,1.);
      if(heavy)value=max(0.,value-.055);
      if(gale || snow){
        value=.35+.64*value;
        depth*=smoothstep(-.25,.14,wisps*.55+mist*.4+bank*.68);
      }
      float shadow=smoothstep(-.32,.3,bank+.29*p.y)*.32;
      float alpha=edge*(depth+shadow*(1.-depth))*strength;
      color=silverMist(value,alpha*(1.-smoothstep(1.05,1.19,length(local))));
    }
    void typhoon(vec2 p){
      float r=length(p);
      if(r<.001){color=vec4(0.);return;}
      vec2 drift=flow(p*3.1+seed-seconds*.16);
      // Log-polar flow. Air moves inward along curved bands, accelerating
      // near the wall. A unit vector keeps the angular coordinate seamless.
      float rad=r+.043*dot(p/r,drift)*smoothstep(.08,.36,r);
      float along=log(rad+.083);
      float a=1.51*along+1.22*rad-seconds*.19+.24*drift.y;
      vec2 turn=mat2(cos(a),sin(a),-sin(a),cos(a))*(p/r);
      vec2 q=turn*1.65+seed+vec2(along*1.84+seconds*.225,.42*along);
      vec2 eddy=flow(q*1.8+seconds*.15);
      // Two scales of breaking cloud move inwards with the bands. Add
      // small eddies in chart space to interrupt the smooth radial streaks.
      vec2 detail=p*8.+seed-vec2(-p.y,p.x)*sin(.6*seconds)*.75;
      vec2 roll=flow(detail*1.8+drift);
      float fluff=cloud(detail+roll*.64+seconds*.21);
      float lace=cloud(detail*2.41+roll*.91+fluff);
      float ridge=cloud(q+eddy*.38+fluff*.38);
      float fine=cloud(q*2.6+eddy*.61+vec2(seconds*.39,0.)+fluff*.48);
      float bands=turn.x*(4.*turn.x*turn.x-3.);
      float wall=bell((rad-.165)*11.);
      float eye=smoothstep(.076,.132,rad+.025*fine+.024*fluff);
      float depth=.95-rad+ridge*.67+fine*.39+.46*fluff+.28*lace+(.09+.23*rad)*bands;
      float alpha=eye*(1.-smoothstep(.73,1.07,rad))*smoothstep(.08,.54,depth);
      float value=clamp(.45+ridge*1.09+fine*.91+fluff*.82+lace*.55+.15*bands+.45*wall-.09*p.y,0.,1.);
      color=silverMist(value,alpha);
    }
    void main(){
      if(dot(local,local)>1.43)discard;
      if(kind==4)typhoon(local*vec2(1.,direction));
      else front(local);
    }
  `;

  // A small periodic texture saves five octaves of work per pixel per frame.
  function texture(grain){
    const data=new Uint8ClampedArray(256*256*4);
    const ease=f=>f*f*(3-2*f);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      let value=0,amp=.64;
      for(let n=8;n<=256;n*=2){
        const u=x*n/256,v=y*n/256;
        const l=Math.floor(u),r=(l+1)%n,t=Math.floor(v)*256,b=((Math.floor(v)+1)%n)*256;
        const f=ease(u-l),g=ease(v-Math.floor(v));
        value+=amp*((1-g)*((1-f)*grain[t+l]+f*grain[t+r])+g*((1-f)*grain[b+l]+f*grain[b+r]));
        amp*=.55;
      }
      const k=y*256+x;
      data[k*4]=255*(.5+value);
      data[k*4+1]=255*(grain[(k+15004)%65536]+.5);
      data[k*4+2]=255*(grain[(k+38742)%65536]+.5);
      data[k*4+3]=255;
    }
    return new Uint8Array(data.buffer);
  }

  const kind={rain:0,heavy:1,gale:2,frost:3,cyclone:4};
  function create(canvas,grain){
    const gl=canvas.getContext("webgl2",{antialias:false,depth:false});
    if(!gl)return null;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=name=>gl.getUniformLocation(program,name);
    const center=loc("center"),axes=loc("axes"),clock=loc("seconds");
    const mode=loc("kind"),seed=loc("seed"),strength=loc("strength"),direction=loc("direction");
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,texture(grain));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return (cells,{x,y,w,h},time)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(clock,time);
      for(const {p,key} of cells){
        const c=Math.cos(p.angle||0),s=Math.sin(p.angle||0);
        gl.uniform2f(center,(p.x-x)/w,(p.y-y)/h);
        gl.uniformMatrix2fv(axes,false,[c*p.rx/w,s*p.rx/h,-s*p.ry/w,c*p.ry/h]);
        gl.uniform2f(seed,key%89,key%137);
        gl.uniform1i(mode,kind[p.kind]);
        gl.uniform1f(strength,p.strength??1);
        gl.uniform1f(direction,p.kind==="cyclone"?(p.y<350?-1:1):Math.sign(p.vx));
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      }
    };
  }
  return {create};
})();
