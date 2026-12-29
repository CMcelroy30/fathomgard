// Small schools below the glass of the chart. The voyage clock moves their
// actual fishing grounds. A separate short clock keeps fins and water alive
// even when one day takes a whole day to pass.
const Shoals=(()=>{
  "use strict";
  const {sin,cos,PI}=Math, tau=2*PI;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function ease(x){x=clamp(x);return x*x*(3-2*x)}
  function poly(ctx,fill,...xy){
    ctx.fillStyle=fill;
    ctx.beginPath();
    for(let i=0;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
    ctx.closePath();
    ctx.fill();
  }
  function arc(ctx,r,x,y,from,to,h){
    ctx.beginPath();
    ctx.ellipse(x,y,r,r*h,0,from,to);
    ctx.stroke();
  }
  // Body coordinates run stern to snout. The fork beats well behind the
  // shoulders, the stock follows, and the pectoral fins scull in opposition.
  function swimmer(ctx,id,s,beat,roll,depth,detail){
    const tusk=id==="east", brute=id==="riptide";
    const bend=sin(beat)*.132,stock=sin(beat+.84)*.076,bank=.041*roll;
    const shoulder=(brute?.15:id==="west"?.133:.10)*(.96+.10*roll);
    const base="#062238";
    ctx.globalAlpha=depth*.53;
    ctx.fillStyle=base;
    ctx.beginPath();
    ctx.ellipse(-.01,.067+.09*(1-depth),.39,shoulder+.015,0,0,tau);
    ctx.fill();
    ctx.globalAlpha=depth;
    poly(ctx,base,-.35,stock,.08,-shoulder,.28,-shoulder*.8,.49,-.036,
      .49,.035,.28,shoulder*.8,.08,shoulder,-.35,stock+.05);
    poly(ctx,s.fin,-.27,stock,-.55,bend-.145,-.46,bend,-.55,bend+.145);
    poly(ctx,s.back,-.34,stock,-.53,bend-.121,-.46,bend,-.53,bend+.121);
    for(const side of [-1,1]){
      const reach=side*(shoulder+.126+.024*sin(beat*2+side));
      poly(ctx,s.fin,.19,side*.07,-.075,reach,.065,side*.071);
    }
    poly(ctx,s.side,-.4,stock,.045,-shoulder,.26,-shoulder*.82,.455,-.047,
      .48,0,.42,.06,.21,shoulder*.91,.02,shoulder);
    poly(ctx,s.back,-.395,stock,.07,-.75*shoulder,.245,-shoulder*.55,.465,0,.07,.87*shoulder);
    poly(ctx,s.belly,-.35,stock,.048,-shoulder,.255,-shoulder*.82,.17,-.57*shoulder);
    poly(ctx,s.fin,-.285,stock,.10,bank,.03,bank+.032);
    if(tusk)poly(ctx,s.belly,.38,-.02,.68,.008,.4,.015);
    if(detail){
      poly(ctx,s.side,.20,-.07,.24,.04,.37,.046,.44,0);
      poly(ctx,base,.16,-.08,.22,.012,.19,.099,.193,.008);
      for(let i=0;i<3;i++){
        const x=.06-i*.079, y=bank+stock*i*.165;
        poly(ctx,brute?s.fin:s.side,x,y,x-.085,y-.055,x-.03,y+.025);
      }
      for(const side of [-1,1]){
        ctx.fillStyle=base;
        ctx.beginPath();
        ctx.arc(.338,side*shoulder*.54,.028,0,tau);ctx.fill();
        ctx.fillStyle="#ffe79e";
        ctx.beginPath();
        ctx.arc(.345,side*shoulder*.54,.014,0,tau);ctx.fill();
      }
    }
    // A scale catches the light briefly as a fish rolls toward the surface.
    ctx.globalAlpha=depth*.68*ease((roll-.32)*1.7);
    poly(ctx,"#fff7d9",-.28,stock,.07,-shoulder,.33,-.04,.09,bank+.025);
  }

  function wake(ctx,len,shine,time,phase,width){
    ctx.lineCap="round";
    ctx.strokeStyle="#c6f6f4";
    ctx.lineWidth=width;
    ctx.globalAlpha=shine*.52;
    for(const side of [-1,1]){
      ctx.beginPath();
      ctx.moveTo(.25*len,side*.14*len);
      ctx.quadraticCurveTo(-.2*len,side*.27*len,-.69*len,side*(.3+.03*sin(phase))*len);
      ctx.stroke();
    }
    // Two small, broken rings trail a rising back.
    for(let n=0;n<2;n++){
      const f=time+n*.5-Math.floor(time+n*.5);
      const r=len*(.13+.47*f),x=len*(.08-f);
      ctx.globalAlpha=shine*(1-f)*.7;
      arc(ctx,r,x,0,.2,2.63,.8);
      arc(ctx,r,x,0,3.4,5.8,.8);
    }
  }

  // A back breaking the surface leaves a widening ring and a short spray.
  function splash(ctx,x,y,f,len,pen){
    if(f>=1)return;
    const r=len*(.22+1.12*Math.sqrt(f));
    ctx.strokeStyle="#eafffc";
    ctx.fillStyle="#fffde9";
    ctx.globalAlpha=.72*(1-f)**2;
    ctx.lineWidth=pen;
    arc(ctx,r,x,y,.09,2.46,.65);
    arc(ctx,r,x,y,2.74,5.76,.65);
    arc(ctx,r*.75,x,y,4.6,7.82,.65);
    for(let n=0;n<10;n++){
      const life=f*(2.5+sin(n*4)*.9);
      if(life>=1)continue;
      const reach=len*(.16+.82*life),rise=len*1.55*life*(1-life);
      ctx.beginPath();
      ctx.arc(x+reach*cos(n*2.4),y+reach*.5*sin(n*2.4)-rise,pen*(1.33-life),0,tau);
      ctx.fill();
    }
  }

  // A staggered set of lanes gives each pod a loose formation. Individuals
  // emerge from depth at the rear and dive again at the leading edge.
  function formation(id,offshore){
    let seed=179;
    for(const ch of id)seed=Math.imul(seed,31)+ch.charCodeAt(0);
    const roll=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const files=offshore?3:id==="riptide"?5:7, ranks=offshore?3:id==="riptide"?4:5;
    const fish=[];
    for(let i=0;i<files;i++)for(let j=0;j<ranks;j++){
      const lane=(i-(files-1)/2)/files*1.61;
      fish.push({lane:lane+.12*(roll()-.5),start:(j+.47*(i%2)+.39*roll())/ranks,
        size:.77+roll()*.39,phase:tau*roll(),glint:roll(),column:i%2,
        orbit:(j+i*.618)/ranks});
    }
    return fish;
  }
  function school(layer,t){
    const {ctx,p,fish,unit,canvas}=layer;
    const {id,rx,ry,heading}=p;
    const s=FishPortrait.species[id];
    const strong=id==="riptide", large=p.offshore;
    const home=p.stage==="feeding" || p.stage==="spawning";
    // Use elliptical coordinates for the lanes, but keep the nose on
    // the chart's true bearing, including the turns around the Maelstrom.
    const a=home?0:Math.atan2(sin(heading)*rx,cos(heading)*ry),c=cos(a),b=sin(a);
    const drive=strong?.186:large?.105:.153;
    const length=large?23:strong?14.4:8.8;
    const pulse=strong?.021:.012;
    const size=1+.26*clamp(1.55-unit);
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const zoom=canvas.width/(rx*3.1);
    ctx.setTransform(zoom,0,0,zoom,canvas.width/2,canvas.height/2);
    const pen=Math.max(.19,.67/unit);
    let rise;
    for(const f of fish){
      // Slight delays across the lanes carry each bank and turn from the
      // first few fish to the rest without changing the encounter center.
      const wave=t*1.66-f.lane*1.7-f.column*.48;
      const step=f.start+t*drive+pulse*sin(wave)+.026*sin(t*1.3+f.phase)+.03*sin(wave*.46+f.lane*4);
      const cycle=step-Math.floor(step),u=2*cycle-1;
      const sweep=.099*sin(wave-2*u)+.043*cos(wave*.73-3*u);
      const v=f.lane+sweep+.052*sin(f.phase+t*1.53);
      const chord=Math.sqrt(1-v*v);
      let x=u*chord,y=v;
      let dx=chord,dy=-.198*cos(wave-2*u)+.129*sin(wave*.73-3*u);
      let surface=ease(cycle*5)*ease((1-cycle)*5);
      if(home){
        // Curl inward over food. Pairs travel on tighter spirals at spawn.
        const spawn=p.stage==="spawning";
        const phi=(f.orbit+t*drive*(.64-.25*f.lane)+.033*sin(wave+f.phase))*tau;
        const r=.59+f.lane*.45+.047*cos(phi*2+f.phase);
        const k=spawn?.86:1;
        x=cos(phi)*r*k; y=sin(phi)*r*.94*k+sweep*.44;
        dx=-sin(phi);dy=.94*cos(phi);
        surface=.72+.28*sin(phi+f.phase);
      }
      const X=rx*(c*x-b*y),Y=ry*(b*x+c*y);
      const direction=Math.atan2(ry*(b*dx+c*dy),rx*(c*dx-b*dy));
      const roll=sin(2.78*t+f.phase-3.4*u+f.lane*1.7);
      // Dip beneath the rock faces at the western spires and K3. This
      // affects only what breaks the surface, never the catch boundary.
      if(strong && p.y>260 && p.y<400){
        const gap=p.x<600?p.x+X-424:843-p.x-X;
        surface*=1-(1-ease((gap+4)/14))*ease((p.y-260)/30)*ease((400-p.y)/36);
      }
      const depth=surface*(.79+.18*sin(wave-.7*u+f.phase));
      if(depth<.025)continue;
      const beat=f.phase+t*tau*s.beat*(strong?1.94:1.39)*(1.21-.23*f.size)+.71*sin(wave);
      const len=length*f.size*size*(.80+.20*depth)*(home?.82:1);
      if(f.glint>.7 && depth>.62 && (!rise || depth>rise.depth))rise={X,Y,len,depth};
      ctx.save();
      ctx.translate(X,Y);
      ctx.rotate(direction+.057*sin(beat));
      const shine=ease((depth-.61)*3.1);
      if(shine>.035)wake(ctx,len,shine,t*1.12+f.glint,beat,pen);
      ctx.scale(len,len);
      swimmer(ctx,id,s,beat,roll,depth,len*unit>22);
      ctx.restore();
    }
    const event=(t+fish[0].phase)%(p.stage==="feeding"?2.8:5.6);
    if(event<layer.event)layer.ring=rise;
    layer.event=event;
    if(t>0 && layer.ring && event<1){
      ctx.save();
      splash(ctx,layer.ring.X,layer.ring.Y,event,layer.ring.len,pen);
      ctx.restore();
    }
  }

  function create(container,portrait,view){
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const layers=new Map(), sea=document.getElementById("sea");
    let frame,active,selected,seconds=0,last,stillPortrait;
    function add(p){
      const canvas=document.createElement("canvas");
      canvas.dataset.school=p.id;
      container.append(canvas);
      const layer={canvas,ctx:canvas.getContext("2d"),fish:formation(p.id,p.offshore)};
      layers.set(p.id,layer);
      return layer;
    }
    function stop(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;
      last=undefined;
    }
    function drawFrame(now){
      frame=0;
      if(document.hidden || container.hidden || MapPortals.immersion>=1)return;
      if(last!==undefined)seconds+=Math.min(.06,Math.max(0,now-last)/1000);
      last=now;
      let moving=false;
      const t=reduced.matches?0:seconds;
      for(const layer of layers.values()){
        if(layer.canvas.hidden)continue;
        // Resizing clears a canvas. Only do that in the frame that also
        // repaints it, so a pinch never exposes an empty school.
        if(layer.width!==layer.canvas.width){
          layer.canvas.width=layer.width;
          layer.canvas.height=Math.round(layer.width*layer.p.ry/layer.p.rx);
          layer.still=null;
        }
        // In reduced motion a pan only repositions the canvas. Keep its
        // existing ink until the calendar changes pose or the scale changes.
        const {heading,stage,x,y}=layer.p;
        const pose=reduced.matches?[heading,stage,x,y,layer.unit].join("/"):null;
        if(pose && layer.still===pose)continue;
        layer.still=pose;
        school(layer,t);
        moving=true;
      }
      if(selected && !portrait.hidden){
        const key=reduced.matches?selected.id+(selected.kelp>.3):null;
        if(!key || key!==stillPortrait)FishPortrait.paint(portrait,selected,t);
        stillPortrait=key;
        moving=true;
      }
      if(moving && !reduced.matches)frame=requestAnimationFrame(drawFrame);
    }
    function refresh(){
      stop();
      drawFrame(performance.now());
    }
    reduced.addEventListener("change",refresh);
    document.addEventListener("visibilitychange",refresh);
    function select(id){
      active=id;
      selected=layers.get(active)?.p;
      portrait.hidden=!selected;
      if(selected)refresh();
    }
    function draw(schools){
      container.hidden=!schools.length || !view.scale || MapPortals.immersion>=1;
      if(container.hidden){
        stop();
        return;
      }
      const {scale,scaleY,left,top}=view;
      const W=sea.clientWidth,H=sea.clientHeight;
      const a=MapPortals.unproject(0,0),b=MapPortals.unproject(W,0),d=MapPortals.unproject(0,H);
      for(const p of schools){
        const layer=layers.get(p.id)||add(p);
        const canvas=layer.canvas;
        layer.p=p;
        if(active===p.id)selected=p;
        // Only paint the small region around each school. Allow the camera
        // to move independently and leave the expensive deep zoom offscreen.
        const w=p.rx*3.1*scale,h=p.ry*3.1*scaleY;
        const x=p.x*scale-w/2,y=p.y*scaleY-h/2;
        canvas.hidden=x+left+w<a.x || x+left>b.x || y+top+h<a.y || y+top>d.y;
        if(canvas.hidden)continue;
        layer.unit=scale;
        layer.width=Math.max(128,Math.min(1024,Math.round(w*Math.max(devicePixelRatio,1.5)/32)*32));
        canvas.style.width=w+"px";
        canvas.style.height=h+"px";
        canvas.style.transform="translate("+x+"px,"+y+"px)";
      }
      if(!frame)drawFrame(performance.now());
    }
    return {select,draw};
  }
  return {create};
})();
