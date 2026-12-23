// The full chart is a single coordinate system at every level of detail.
// The small overview stays underneath while sharper sections arrive.
const WorldChart=(()=>{
  "use strict";
  const width=16384,height=9829,size=1024;
  const base=document.getElementById("chart");
  const layer=document.getElementById("tiles");
  const visible=new Map();
  const failed=()=>{ document.getElementById("chartError").hidden=false; };
  base.addEventListener("error",failed);
  if (base.complete && !base.naturalWidth) failed();

  function section(col,row,w,h,key) {
    const tile=new Image();
    tile.alt="";
    tile.decoding="async";
    // Each interior edge includes one extra pixel of its neighbor.
    const x=Math.max(0,col*size-1), y=Math.max(0,row*size-1);
    const right=Math.min(w,(col+1)*size+1),bottom=Math.min(h,(row+1)*size+1);
    Object.assign(tile.style,{
      left:x/w*100+"%",top:y/h*100+"%",
      width:(right-x)/w*100+"%",height:(bottom-y)/h*100+"%"
    });
    // A late response after a pan must not cover the new level.
    tile.onload=()=>{if (visible.get(key)===tile) layer.append(tile);};
    tile.src="assets/sea-16k/"+key+".webp";
    return tile;
  }

  function draw(left,top,w,h,viewportWidth,viewportHeight) {
    const needed=w*(window.devicePixelRatio||1);
    const level=needed<=2048 ? 0 : needed<=4096 ? 4096 : needed<=8192 ? 8192 : width;
    const keep=new Set();
    if (level) {
      const rows=Math.ceil(level*height/width);
      const x0=Math.max(0,Math.floor(-left/w*level/size));
      const y0=Math.max(0,Math.floor(-top/h*rows/size));
      const x1=Math.ceil(Math.min(1,(viewportWidth-left)/w)*level/size);
      const y1=Math.ceil(Math.min(1,(viewportHeight-top)/h)*rows/size);
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
        const key=level+"/"+x+"_"+y;
        keep.add(key);
        if (!visible.has(key)) visible.set(key,section(x,y,level,rows,key));
      }
    }
    for (const [key,tile] of visible) {
      if (keep.has(key)) continue;
      tile.remove();
      visible.delete(key);
    }
  }
  return {width,height,draw};
})();
