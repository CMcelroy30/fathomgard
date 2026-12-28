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
    try{render=portalOcean(surface,{kind:"red",sites,triangles,dx,dy,wavelength:length})}
    catch(e){render=null;console.warn("Using the canvas Red Sea",e)}
  }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",init);
  init();
  function layout(camera){
    rim=portalRim(canvas,camera);
    view=rim.view;
    bounds=oceanBounds(rim);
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
