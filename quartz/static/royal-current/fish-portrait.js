// A little underwater view in the migration card. The same five palettes
// also pick out the fish from overhead. Lengths here are in body lengths.
const FishPortrait=(()=>{
  "use strict";
  const species={
    fangs:{back:"#244367",side:"#76bfd3",belly:"#e4fff7",fin:"#eead53",depth:.79,beat:1.25},
    k5:{back:"#215150",side:"#e1a84c",belly:"#fff2ab",fin:"#ed762e",depth:1,beat:1.42},
    west:{back:"#123657",side:"#399eaa",belly:"#a3e0db",fin:"#6bbdbb",depth:1.14,beat:.63},
    east:{back:"#162950",side:"#418daf",belly:"#d5ebef",fin:"#f9c468",depth:.8,beat:.77},
    riptide:{back:"#192d3b",side:"#50828c",belly:"#ded6b2",fin:"#f56f38",depth:1.13,beat:1.02}
  };
  const tau=2*Math.PI;
  const {sin,cos}=Math;
  function polygon(ctx,points,fill,join=false){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
    if(join){
      ctx.strokeStyle=fill;
      ctx.lineWidth=.7;
      ctx.stroke();
    }
  }
  function dot(ctx,x,y,r,fill){
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }
  function tint(hex,k){
    const col=parseInt(hex.slice(1),16);
    return "rgb("+((col>>16)*k|0)+","+((col>>8&255)*k|0)+","+((col&255)*k|0)+")";
  }
  // K5's metalwork follows the existing gill, scale rows and fin socket.
  // Flexing the rear of the gill uncovers a sliver of luminous mineral.
  function k5Inlays(ctx,project,sections,t){
    const pulse=2.18*t;
    const breath=.5-.5*cos(pulse);
    const bronze="#985a2b", gold="#e5ae55", edge="#fff1a0", patina="#194448";
    const glow=lag=>tint("#76ffde",.75-.22*cos(pulse-lag));
    // Three swept scales taper into the natural stripe. All vertices
    // ride the same moving cross-sections as the skin beneath them.
    for(let i=5;i>=3;i--){
      const [u,h,w,y]=sections[i];
      const scale=1-(i-3)*0.168;
      const point=(a,b)=>{
        const v=.16+(b-.16)*scale;
        return project(u+a*h*scale,y+h*v,w*Math.sqrt(1-v*v));
      };
      const root=point(.05,.12), tip=point(.45,.86), lip=point(.28,.44);
      polygon(ctx,[point(-.085,.65),tip,lip,root],bronze,true);
      polygon(ctx,[point(-.085,.65),tip,point(.13,.60),root],gold);
      polygon(ctx,[point(-.085,.65),tip,point(.11,.62)],edge);
      polygon(ctx,[point(-.018,.57),tip,point(.19,.43),root],patina);
      const light=glow(.83*(i-2));
      polygon(ctx,[point(.045,.49),point(.32,.76),point(.12,.41),point(.052,.22)],light);
      polygon(ctx,[root,point(.38,.235),point(.87,.18),point(.31,.17)],light);
    }
    const gill=(u,y)=>project(u,y,.083+(u-.115)*(.34+.12*breath)-3*y*y);
    const crown=gill(.118,.082), chin=gill(.14,-.093);
    const lip=gill(.14,.008), hinge=gill(.215+.009*breath,.008);
    const high=gill(.197,.046), low=gill(.196,-.056);
    polygon(ctx,[crown,high,hinge,low,chin,lip],patina,true);
    polygon(ctx,[crown,high,gill(.174,.037),lip],edge);
    polygon(ctx,[lip,gill(.174,.037),gill(.154,-.038),chin],gold);
    polygon(ctx,[chin,gill(.154,-.038),low],bronze);
    // Nested crescents leave a fine, dark seam between the brass and stone.
    const shell=(u,y)=>gill(u+.007*breath*(1-Math.abs(y)*13),y);
    polygon(ctx,[high,hinge,low,shell(.19,-.015),shell(.19,.016)],gold);
    polygon(ctx,[high,hinge,shell(.202,.012)],edge);
    polygon(ctx,[gill(.143,.054),shell(.189,.021),shell(.19,-.014),gill(.151,-.065),
      gill(.167,-.015),gill(.166,.019)],glow(0));
    const [x,y]=shell(.182,.006);
    const light=ctx.createRadialGradient(x,y,1,x,y,14+breath*10);
    light.addColorStop(0,"rgba(106,255,221,"+(.18+.48*breath)+")");
    light.addColorStop(1,"#49eddb00");
    ctx.fillStyle=light;
    ctx.fillRect(x-25,y-25,50,50);
  }
  // Sweep a tapered set of rings along a bending spine. A wave travels
  // down the narrowing tail stock while the head holds its line.
  function model(ctx,id,t){
    const s=species[id], heavy=id==="riptide", bill=id==="east", speckled=id==="west";
    const phase=tau*s.beat*t+.34*sin(t*1.52);
    const yaw=.34+.23*sin(t*.87), pitch=.047*sin(t*1.54)-.025, roll=.10+.12*cos(t*1.34);
    const length=(bill?356:397)+13*sin(t*.94);
    const cx=(bill?219:252)+16*sin(t*1.12)+6*sin(t*2.2);
    const cy=123+9*sin(t*1.38)+4*cos(t*.94);
    function project(u,y,z){
      const bend=phase-u*5.2;
      const offset=(.008+.21*u*u*u)*sin(bend);
      const swing=.50*u*u*sin(bend-.46);
      const a=y*cos(roll)-z*sin(roll), b=z*cos(roll)+y*sin(roll);
      const x=.44-u+.042*u*u*u*sin(bend)**2+b*sin(swing);
      const d=offset+b*cos(swing);
      const X=x*cos(yaw)-d*sin(yaw), Z=d*cos(yaw)+x*sin(yaw);
      const k=length/(1-Z*.36);
      return [cx+k*(X*cos(pitch)-a*sin(pitch)),cy-k*(a*cos(pitch)+X*sin(pitch)),Z];
    }
    const poly=(coords,color)=>polygon(ctx,coords.map(p=>project(...p)),color,true);
    // The paired fins and deeply forked tail all share the body's pose.
    const root=[.75,.006,0],tail=[.878,0,0];
    for(const sign of [1,-1]){
      const peak=[1,sign*(bill?.17:.148),0], corner=[.853,sign*.081,0];
      poly([root,corner,peak],tint(s.fin,.87));
      poly([root,peak,tail],tint(s.fin,.59));
      poly([root,[.84,sign*.077,0],peak],tint(s.fin,1.18));
    }
    const fins=heavy?5:bill?7:3;
    for(let i=0;i<fins;i++){
      const u=.21+i*.059,h=s.depth*(.146-.003*i-.0032*i*i);
      const tip=[u+.117,h+(bill?.13-i*.012:heavy?.074-i*.006:.058-i*.009),0];
      poly([[u-.04,h*.78,0],tip,[u+.113,h*.6,0]],tint(s.fin,.65));
      poly([[u-.037,h*.78,0],tip,[u+.035,h*.87,0]],s.fin);
    }
    for(const sign of [1,-1]){
      poly([[.5,sign*.056,0],[.686,sign*.112,0],[.616,sign*.03,0]],tint(s.fin,.89));
      for(let j=0;j<4;j++){
        const u=.60+j*.039,h=.072-j*.011;
        poly([[u-.025,sign*h*.67,0],[u+.057,sign*(h+.019),0],[u+.042,sign*h*.5,0]],s.fin);
      }
    }
    if(bill)poly([[0,.02,0],[-.194,.044,0],[.08,-.016,0]],"#9cbac1");
    // Distance from nose, height, width, and shift of the cross-section.
    const sections=[[0,heavy?.049:.017,.018,-.017],[.07,.083,.067,-.005],
      [.16,.125,.096,0],[.26,.143,.109,.008],[.375,.136,.1,.011],
      [.51,.106,.072,.009],[.635,.055,.038,.004],[.735,.025,.017,.004],[.79,.027,.014,0]];
    const rings=sections.map(([u,h,w,y])=>Array.from({length:12},(_,j)=>
      project(u,y+s.depth*h*cos(tau*j/12),w*sin(tau*j/12))));
    const facets=[];
    function face(a,b,c,base,variation){
      const ux=b[0]-a[0],uy=a[1]-b[1],uz=(b[2]-a[2])*length;
      const vx=c[0]-a[0],vy=a[1]-c[1],vz=(c[2]-a[2])*length;
      const nz=ux*vy-vx*uy;
      if(nz<=0)return;
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz;
      const sun=(.33*nx+.83*ny+.42*nz)/Math.hypot(nx,ny,nz);
      const light=.68+.55*sun+variation;
      facets.push({points:[a,b,c],z:a[2]+b[2]+c[2],fill:tint(base,light)});
    }
    for(let i=1;i<rings.length;i++)for(let j=0;j<12;j++){
      const next=(j+1)%12;
      const a=rings[i-1][j],b=rings[i][j],c=rings[i][next],d=rings[i-1][next];
      const row=Math.min(j,11-j);
      const color=row<2?s.back:row<4?s.side:s.belly;
      const glint=.085*sin(i*12.4+j*5.3)+.063*sin(4*i+j+t*2.45);
      face(a,b,c,color,glint);
      face(c,d,a,row===2 && heavy && i%2===0?s.back:color,glint+.076);
    }
    const nose=project(-.014,-.019,0);
    for(let j=0;j<12;j++){
      const tip=Math.min(j,11-j);
      face(nose,rings[0][j],rings[0][(j+1)%12],tip<3?s.back:tip===3?"#13212a":s.belly,0);
    }
    for(const f of facets.sort((a,b)=>a.z-b.z))polygon(ctx,f.points,f.fill,true);
    // Gilt lateral line, gill plates and surface markings on the near flank.
    for(let i=3;i<8;i++){
      const [u,h,w,y]=sections[i],[v,H,W,Y]=sections[i+1];
      poly([[u,y+.12*h,w],[v,Y+.1*H,W],[v,Y+.19*H,W],[u,y+.20*h,w]],
        heavy?s.fin:tint(s.belly,1.06));
      if(speckled)for(let j=0;j<3;j++){
        const [px,py]=project(u+(v-u)*(j+1)/4,y+.48*h+.012*sin(i+j),w*.91);
        dot(ctx,px,py,1.8+(i+j)%2,"#a1f5f0");
      }
      if(heavy || id==="k5"){
        poly([[u,y+.84*h,w*.66],[u+.04,y+.81*h,w*.69],[u+.014,y+.28*h,w]],tint(s.back,1.25));
      }
    }
    if(id==="k5")k5Inlays(ctx,project,sections,t);
    else {
      poly([[.116,.079,.078],[.193,.042,.105],[.19,-.063,.097],[.133,-.09,.079]],tint(s.side,1.22));
      poly([[.18,.092,.092],[.211,.017,.107],[.182,-.098,.082],[.197,0,.112]],s.back);
    }
    const fin=[.415,-.137+.026*sin(phase),.18+.05*sin(phase+.8)];
    poly([[.22,.005,.112],fin,[.285,-.08,.125]],tint(s.fin,.59));
    poly([[.22,.005,.112],fin,[.295,-.036,.163]],s.fin);
    poly([[.22,.005,.112],[.295,-.036,.163],[.37,-.098,.17]],tint(s.fin,1.32));
    if(id==="k5"){
      // A bronze socket wraps around the moving fin's leading ray.
      const [x,y]=project(.23,-.004,.116);
      const [fx,fy]=project(...fin);
      const angle=Math.atan2(fy-y,fx-x);
      ctx.beginPath();
      ctx.arc(x,y,8,angle+.86,angle+tau-.86);
      ctx.strokeStyle="#8b532b";
      ctx.lineWidth=6;
      ctx.stroke();
      ctx.strokeStyle="#ffe29a";
      ctx.lineWidth=2;
      ctx.stroke();
    }
    poly([[0,-.018,.014],[.115,-.046,.076],[.02,-.043,.04]],"#0b1f2b");
    if(heavy)for(let i=0;i<4;i++){
      const a=.017+i*.018;
      poly([[a,-.02-i*.005,.04+i*.01],[a+.011,-.023-i*.005,.046+i*.01],
        [a+.008,-.038-i*.003,.047+i*.01]],"#ffe7ae");
    }
    const [ex,ey]=project(.082,.023,.074);
    dot(ctx,ex,ey,11,"#13212a");
    dot(ctx,ex,ey,8.1,heavy?"#ff9d38":"#eacd7d");
    dot(ctx,ex+1,ey,5.4,"#071520");
    dot(ctx,ex+3.1,ey-2.9,2.1,"#fffdd5");
  }
  // A shaft of light breaks across the school just below the surface.
  function paint(canvas,p,t){
    const ctx=canvas.getContext("2d");
    const green=p.kelp>.3;
    const water=ctx.createLinearGradient(0,0,20,242);
    water.addColorStop(0,green?"#66b69c":"#53b3c2");
    water.addColorStop(.42,green?"#1d6060":"#13526a");
    water.addColorStop(1,"#061827");
    ctx.fillStyle=water;
    ctx.fillRect(0,0,540,242);
    for(let i=0;i<18;i++){
      const x=(i*233)%750-45+9*sin(i+t*.68),d=63+45*sin(i*3.1+2);
      const glow=ctx.createLinearGradient(0,0,0,201);
      glow.addColorStop(0,"rgba(196,254,235,"+(.092+.065*sin(i+1.3*t))+")");
      glow.addColorStop(1,"#abdcd900");
      polygon(ctx,[[x,0],[x+d*.66,0],[x+d-109,203],[x-162,203]],glow);
    }
    for(let i=0;i<25;i++){
      const x=i*24-20,y=4+4*cos(.047*x+t)+4*sin(.078*x-t*1.5);
      polygon(ctx,[[x-18,0],[x+34,0],[x+18,y+3],[x,y+8]],i%2?"#96f6e151":"#bcffff35");
    }
    for(let i=0;i<14;i++){
      const x=(768+i*431+t*(9+i%6))%650-55,y=50+(i*57)%150+4*sin(.92*t+i);
      const r=10+(i*19)%15;
      polygon(ctx,[[x+r,y],[x,y-r*.21],[x-r,y+r*.24],[x-r,y-r*.26],[x,y+r*.21]],"#072f4642");
    }
    for(let i=0;i<20;i++){
      const x=i*32-42, h=(10+Math.abs(x-270)*.35)*(1+.32*cos(i*53));
      const pt=[x+14,261-h];
      polygon(ctx,[[x-31,245],pt,[x+67,244]],"#092638");
      polygon(ctx,[[x-31,245],pt,[x+15,245]],"#103749");
      polygon(ctx,[[x-31,245],pt,[x-19,237-h*.4]],"#1b4c59");
    }
    if(green)for(let i=0;i<9;i++){
      let x=i%2?2+i*6:540-i*7;
      for(let j=0;j<8;j++){
        const u=x+6*cos(t*1.25+i+j*.71),y=247-j*12;
        polygon(ctx,[[x-4,y],[u-5,y-13],[u+5,y-13],[x+4,y]],(i+j)%2?"#185652":"#1c6761");
        x=u;
      }
    }
    model(ctx,p.id,t);
    for(let i=0;i<72;i++){
      const x=548-(i*211+t*(14+i%15))%568, y=(719+i*29-(t*(2+i%4))%260)%260;
      dot(ctx,x,y+5*sin(t+i),.7+i%4*.34,"rgba(190,246,248,"+(.24+.18*sin(i+t))+")");
    }
    const edge=ctx.createRadialGradient(270,108,90,270,108,293);
    edge.addColorStop(0,"#05192a00");
    edge.addColorStop(1,"#020e23a3");
    ctx.fillStyle=edge;
    ctx.fillRect(0,0,540,242);
  }
  return {species,paint};
})();
