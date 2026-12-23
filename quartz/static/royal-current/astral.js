// Keep the rim below the route, landmark and ship layers.
(() => {
  "use strict";
  const rim=document.createElement("div");
  rim.id="astralRim";
  rim.setAttribute("aria-hidden","true");
  const canvas=document.createElement("canvas");
  rim.append(canvas);
  const w=1600,h=960,pad=96,scale=2;
  canvas.width=(w+pad*2)*scale;
  canvas.height=(h+pad*2)*scale;
  const ctx=canvas.getContext("2d");
  ctx.scale(scale,scale);
  ctx.translate(pad,pad);
  ctx.fillStyle="#010206";
  ctx.fillRect(-pad,-pad,w+2*pad,h+2*pad);
  // A soft opening in the black surround leaves the original artwork intact.
  ctx.save();
  ctx.globalCompositeOperation="destination-out";
  ctx.filter="blur("+12*scale+"px)";
  ctx.beginPath();
  ctx.roundRect(20,20,w-40,h-40,148);
  ctx.fill();
  ctx.restore();

  // A fixed seed keeps the stipple in place as the camera moves. The border
  // is the peak of the density curve, with a longer tail over the ocean.
  let seed=729;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const palette=["#a7daff","#a6efe4","#97bff9","#d6edff","#f6ffff"];
  function star(x,y,r,alpha) {
    ctx.fillStyle=palette[Math.floor(random()*palette.length)];
    ctx.globalAlpha=alpha;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  for(let side=0;side<4;side++) {
    const length=side%2 ? h : w;
    ctx.save();
    ctx.translate([0,w,w,0][side],[0,0,h,h][side]);
    ctx.rotate(side*Math.PI/2);
    const crest=x=>15+4*Math.sin(x/50+side)+2*Math.sin(x/18);
    // Very faint blue dust behind the stars joins the corner wisps.
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    for(let x=124;x<length-124;x+=6) {
      const y=crest(x);
      ctx.globalAlpha=.45*Math.min(1,(Math.min(x,length-x)-124)/82);
      const glow=ctx.createRadialGradient(x,y,0,x,y,28);
      glow.addColorStop(0,"#438cd229");
      glow.addColorStop(.38,"#24789615");
      glow.addColorStop(1,"#00598500");
      ctx.fillStyle=glow;
      ctx.fillRect(x-28,y-28,56,56);
    }
    ctx.restore();
    for(let i=0;i<length*3.7;i++) {
      const x=random()*length;
      // Taper the handoff to the mirrored PNG at each corner.
      const end=Math.min(x,length-x);
      if (end<115+random()*105) continue;
      const d=random()<.26 ? -12 : 17;
      const y=crest(x)-d*Math.log(1-random());
      if (y < -78 || y>140) continue;
      star(x,y,.32+Math.pow(random(),6)*1.1,.36+random()*.64);
    }
    ctx.restore();
  }
  // Only a few distant points in the dark beyond the rim.
  for(let i=0;i<92;i++) {
    const x=random()*(w+2*pad)-pad, y=random()*(h+2*pad)-pad;
    if (x<0 || x>w || y<0 || y>h) star(x,y,.6+random()*.5,.3+random()*.5);
  }
  for(const sx of [1,-1]) for(const sy of [1,-1]) {
    const corner=new Image();
    corner.src="assets/astral-sea-corner.png";
    corner.alt="";
    corner.style[sx===1?"left":"right"]="0";
    corner.style[sy===1?"top":"bottom"]="0";
    corner.style.transform="scale("+sx+","+sy+")";
    rim.append(corner);
  }
  document.getElementById("landmarks").before(rim);
})();
