// The Fangs are a northward spur of the Ice Giant Teeth. Cut the shelves
// into tilted plates along long fractures, leaving open leads between them.
function createFangsScene(canvas){
  "use strict";
  const g=canvas.getContext("2d"),surface=document.createElement("canvas");
  const {sin,cos,PI,hypot,min,max}=Math;
  let seed=29034;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sea={dx:-.46,dy:-.888,wavelength:.51};
  // East, south, half spans, freeboard, bearing, number of splits.
  const field=[
    [.27,-2.88,.115,.158,.056,.33,0],
    [-.34,-2.33,.214,.17,.067,.42,0],
    [.24,-1.98,.27,.29,.128,-.77,0],
    [.83,-1.75,.225,.126,.048,.11,0],
    [-.57,-1.64,.255,.445,.133,.72,1],
    [-.25,-1.26,.138,.105,.065,.48,0],
    [1.04,-1.24,.146,.166,.102,-.41,0],
    [.48,-1.05,.415,.27,.138,.23,0],
    [-1.01,-1.17,.132,.09,.057,.54,0],
    [-.85,-.55,.37,.42,.123,.39,0],
    [-.416,-.245,.174,.245,.081,-.25,0],
    [.726,-.26,.154,.236,.054,-.26,0],
    [1.42,-.29,.166,.27,.092,-.77,0],
    [-1.23,.159,.266,.18,.082,-.51,0],
    [-.83,.423,.39,.227,.104,.11,0],
    [.066,.32,.484,.372,.151,-.28,1],
    [.843,.503,.282,.165,.067,.54,0],
    [-.188,.962,.215,.158,.047,.31,0],
    [-1.85,.53,.33,.224,.089,.75,0],
    [1.8,-1.72,.28,.225,.08,.3,0],
    [-1.76,-2.02,.141,.105,.06,.07,0],
    [-.114,.717,.145,.102,.038,.21,0],
    [.413,.86,.159,.138,.084,.77,0],
    [1.06,.157,.126,.134,.042,.36,0],
    [.814,-1.05,.105,.101,.037,.63,0],
    [.22,-1.51,.16,.14,.064,-.39,0],
    [-.354,-1.85,.126,.216,.065,.56,0],
    [-.693,-.947,.087,.186,.071,.72,0],
    [-.943,.675,.196,.159,.052,.11,0],
    [-1.076,-.09,.155,.097,.069,-.34,0],
    [.49,-.352,.116,.151,.035,.1,0],
    [.51,-2.326,.127,.082,.038,-.41,0]
  ];
  const triangles=[],plates=[];
  const outline=new Path2D();
  const mid=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function split(poly,angle,gap){
    const nx=cos(angle),ny=sin(angle);
    const projection=p=>nx*p[0]+ny*p[1];
    const extent=poly.map(projection);
    const line=min(...extent)+(max(...extent)-min(...extent))*(.29+.37*random());
    return [-1,1].map(side=>{
      const half=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length];
        const u=(projection(a)-line)*side-gap,v=(projection(b)-line)*side-gap;
        if(u>=0)half.push(a);
        if((u<0)!==(v<0))half.push(mid(a,b,u/(u-v)));
      }
      return half;
    });
  }
  function plate(poly,h,drifting){
    const n=poly.length;
    const cx=poly.reduce((s,p)=>s+p[0]/n,0),cy=poly.reduce((s,p)=>s+p[1]/n,0);
    const pitch=random()*.19-.13;
    const slope=random()*.29-.145;
    const height=(x,y)=>max(.4*h,h+(x-cx)*slope+(y-cy)*pitch);
    const floor=[],edge=[],lip=[],cap=[];
    for(const [x,y] of poly){
      const z=height(x,y);
      const dx=x-cx,dy=y-cy;
      const ice=(s,v)=>[cx+s*dx,cy+s*dy,v-(drifting?1:0)];
      floor.push(ice(1.03,-.07));
      edge.push(ice(1,0));
      lip.push(ice(.94+.1*random(),(.65+.23*random())*z));
      const k=.78+.15*random();
      cap.push(ice(k,height(cx+k*dx,cy+k*dy)));
    }
    const crown=mid([cx,cy],poly[Math.floor(random()*n)],.24);
    crown.push(height(...crown)-(drifting?1:0));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const band=(a,b)=>triangles.push(a[i],a[j],b[j],b[j],b[i],a[i]);
      band(floor,edge);band(edge,lip);band(lip,cap);
      triangles.push(cap[i],cap[j],crown);
    }
    if(!drifting){
      outline.moveTo(...poly[0]);
      for(const p of poly.slice(1))outline.lineTo(...p);
      outline.closePath();
    }
    plates.push({cx,cy,edge,lip,cap,crown,drifting});
  }
  function floe(x,y,rx,ry,h,a,cuts,chip=false){
    // Uneven outlines with broad planar faces and chipped corners.
    const count=chip?5:16;
    const poly=[];
    for(let i=0;i<count;i++){
      const t=(i+.56*random())*PI*2/count;
      const cut=.58+.54*random();
      const dx=rx*(cos(t)*cut+.1*sin(3*t)),dy=ry*sin(t)*cut;
      poly.push([x+dx*cos(a)-dy*sin(a),y+dy*cos(a)+dx*sin(a)]);
    }
    let pieces=[poly];
    for(let i=0;i<cuts;i++){
      const start=pieces.shift();
      pieces.push(...split(start,a+.23+i*1.28,.019+.023*random()));
    }
    for(const p of pieces){
      if(p.length<3)continue;
      // Break the outline, including split faces, at two smaller scales.
      let shore=p;
      for(let pass=0;!chip && pass<2;pass++){
        const path=[];
        shore.forEach((v,i)=>{
          const b=shore[(i+1)%shore.length];
          const dx=b[0]-v[0],dy=b[1]-v[1],d=hypot(dx,dy);
          path.push(v);
          if(d<.044)return;
          const m=mid(v,b,.34+.32*random());
          const jitter=(random()-.5)*min(.48,.049/d);
          path.push([m[0]+dy*jitter,m[1]-dx*jitter]);
        });
        shore=path;
      }
      plate(shore,h*(.65+.45*random()),chip);
    }
  }
  for(const [x,y,w,d,h,a,cuts] of field)floe(x,y,w*.86,d*.84,h*.82,a,cuts);
  // Small splinters gather unevenly in the sheltered water downwind.
  for(let i=0;i<440;i++){
    const [x,y,w,d]=field[Math.floor(random()*field.length)];
    const a=2*PI*random(),r=1.09+random()**2*1.8;
    const u=x+w*cos(a)*r-.13,v=y+d*sin(a)*r-.085;
    if(field.some(([px,py,rx,ry])=>hypot(u-px,v-py)<max(rx,ry)*.95))continue;
    const s=.007+.051*random()**3;
    floe(u,v,s,s*(.47+.79*random()),.009+s*.33,random()*PI,0,true);
  }
  plates.sort((a,b)=>a.cy-b.cy);
  // A world-space texture follows each coastline through every camera move.
  // Red measures the shallow shelf, green the wash, blue the ice's shadow.
  function chart(){
    const c=document.createElement("canvas");
    c.width=c.height=1024;
    const ctx=c.getContext("2d");
    ctx.fillStyle="black";ctx.fillRect(0,0,1024,1024);
    ctx.setTransform(128,0,0,128,512,640);
    ctx.lineJoin="round";
    ctx.globalCompositeOperation="lighter";
    for(let j=22;j>0;j--){
      ctx.lineWidth=.010*j;
      ctx.strokeStyle="rgb(9,"+(j<=6?35:0)+",0)";
      ctx.stroke(outline);
    }
    ctx.fillStyle="rgb(205,215,0)";ctx.fill(outline);
    for(let j=0;j<7;j++){
      ctx.translate(.011,.009);ctx.fillStyle="rgb(0,0,34)";ctx.fill(outline);
    }
    return c;
  }
  const sites=field.slice(0,16).map(([x,y,w,d],i)=>({x,y,r:min(w,d)*.79,spin:i%2?1:-1}));
  let render,rim,bounds,t=0,last=0;
  function init(){
    try{render=portalOcean(surface,{kind:"fangs",sites,triangles,iceChart:chart(),...sea})}
    catch(e){render=null;console.warn("Using canvas ice",e)}
  }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",init);
  init();
  function layout(camera){
    rim=portalRim(canvas,camera);
    bounds=oceanBounds(rim);
    return rim.labelAt(...rim.view.project(0,-.64));
  }
  function fallback(){
    const {W,H,view}=rim;
    const grad=g.createLinearGradient(0,0,0,H);
    grad.addColorStop(0,"#365d75");grad.addColorStop(1,"#031b35");
    g.fillStyle=grad;g.fillRect(0,0,W,H);
    paintBlueSwell(g,view,t,sites);
    function face(points,paint){
      g.beginPath();
      for(const p of points)g.lineTo(p[0],p[1]);
      g.closePath();g.fillStyle=g.strokeStyle=paint;
      g.lineWidth=.65;g.fill();g.stroke();
    }
    for(const s of plates){
      const bob=s.drifting?1+.019*cos(t+9*s.cx-7*s.cy):0;
      const project=([x,y,z])=>view.project(x,y,z+bob);
      const base=s.edge.map(project),lip=s.lip.map(project),cap=s.cap.map(project);
      const crown=project(s.crown);
      g.shadowColor="#32c5ea";g.shadowBlur=s.drifting?2:10;
      face(base,"#59bbda");g.shadowBlur=0;
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length;
        const k=(i+Math.floor(s.cx*172))&3;
        face([base[i],base[j],lip[j],lip[i]],["#276992","#529dbd","#539bc7","#a3d2eb"][k]);
        face([lip[i],lip[j],cap[j],cap[i]],["#78b1cd","#b9e8fa","#8bbfe6","#68b2df"][k]);
      }
      for(let i=0;i<cap.length;i++){
        const a=cap[i],b=cap[(i+1)%cap.length];
        face([a,b,crown],s.cx%1<.4?"#d8ebfb":"#c6e8fb");
      }
    }
  }
  function draw(now){
    if(last)t+=min((now-last)/1000,.065);
    last=now;
    rim.begin(g);
    if(render && render(rim.view,t/5.1,bounds))g.drawImage(surface,0,0,rim.W,rim.H);
    else fallback();
    rim.end(g);
  }
  function release(){
    canvas.width=canvas.height=surface.width=surface.height=1;
    last=0;
  }
  return {layout,draw,release,ready:true};
}
