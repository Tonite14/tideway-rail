/* Compose the filmed inserts and carriage plates in a shared 832 × 466 frame. */
const RAIL_FILM_SECONDS = 48.5;
const RAIL_CHAPTER_ENDS = [4.6, 11.8, 25, RAIL_FILM_SECONDS];
const WINDOW_REVEAL_SECONDS = 38.4;
function filmRateAt(seconds) {
  return seconds < WINDOW_REVEAL_SECONDS ? 1.5 : 1.8;
}
function createRailReel(canvas, onFrame, onMediaFailure) {
  const ctx = canvas.getContext("2d", {alpha:false});
  const width = 832, height = 466, duration = RAIL_FILM_SECONDS;
  const stops = RAIL_CHAPTER_ENDS;
  const plates = {}, parts = {};
  const requests=new Map();
  const impacts=[
    {at:14.94, length:.38, side:-.004, lift:.009},
    {at:16.02, length:.36, side:.006, lift:.012},
    {at:18.69, length:.41, side:.012, lift:.009},
    {at:46.26, length:.50, side:-.030, lift:.024}
  ];
  const saveData=navigator.connection?.saveData===true;
  let visible=false, reduced=false, raf=0;
  let target=0, time=0, lastFrame=0;
  const unit = n => Math.max(0,Math.min(1,n));
  const ease = (n,a,b) => {const u=unit((n-a)/(b-a));return u*u*(3-2*u)};

  function matte(name, source, box, outline) {
    const [x,y,w,h]=box, tile=document.createElement("canvas");
    tile.width=w;tile.height=h;
    const pen=tile.getContext("2d");
    pen.translate(-x,-y);pen.clip(new Path2D(outline),"evenodd");
    pen.drawImage(plates[source],0,0,width,height);
    parts[name]={tile,x,y};
  }
  function cutParts() {
    matte("ring","gangway",[695,0,70,198],
      "M727 -4 L748 -4 Q747 50 747 99 Q745 106 750 113 C773 135 762 180 744 192 Q711 210 702 170 Q694 139 710 115 Q718 105 723 103 Z M729 120 C715 129 714 165 725 178 C745 193 756 148 745 126 Q738 116 729 120Z");
  }
  function plate(name){ctx.drawImage(plates[name],0,0,width,height)}
  function closeUp(zoom,x,y){
    ctx.translate(x,y);ctx.scale(zoom,zoom);ctx.translate(-x,-y);
  }
  function loadPlate(name,file=name){
    if(requests.has(name))return;
    const img=new Image();
    requests.set(name,img);
    img.onload=()=>{
      plates[name]=img;
      if(name==="gangway")cutParts();
      request();
    };
    img.onerror=()=>{
      if(name==="carriage" || name==="empty-aisle")onMediaFailure();
      for(const clip of clips)if(name===clip.previewName)clip.checkFailure();
      setTimeout(()=>{requests.delete(name);if(visible)prepare(time)},3500);
    };
    img.src="assets/"+file+".webp";
  }
  function makeClip(name,start,length,columns=5,rows=4){
    const video=document.createElement("video");
    video.muted=true;
    video.playsInline=true;
    video.preload="auto";
    let playPending=false,manual=false,loadingVideo=false,nativeShown=false;
    const active=t=>t>=start && t<start+length;
    const preview=name+"-preview";
    const file=saveData?name+"-mobile":name==="rain-window"?"rain-window-hd":name;
    const previewFile=(saveData?name+"-mobile":name)+"-preview";
    function checkFailure(){
      const sheet=requests.get(preview);
      if(video.error && sheet?.complete && !sheet.naturalWidth)onMediaFailure();
    }
    function refresh(){if(time>=start-.25 && time<start+length)request()}
    video.addEventListener("seeked",refresh);
    video.addEventListener("loadeddata",refresh);
    video.addEventListener("error",checkFailure);
    return {
      start,length,active,previewName:preview,
      load(){
        if(loadingVideo)return;
        loadingVideo=true;
        video.src="assets/"+file+".mp4";
        video.load();
      },
      preview(){loadPlate(preview,previewFile)},
      checkFailure,
      ready(t){
        if(plates[preview])return true;
        if(video.readyState<2 || video.seeking || video.error)return false;
        const seconds=Math.max(0,Math.min(t-start,length-1/24));
        if(Math.abs(seconds-video.currentTime)<(reduced ? .025 : .14))return true;
        video.currentTime=seconds;
        return false;
      },
      pause(){if(!video.paused)video.pause()},
      paint(t){
        const rate=filmRateAt(t);
        if(video.playbackRate!==rate)video.playbackRate=rate;
        const seconds=Math.max(0,Math.min(t-start,length-1/24));
        const drift=seconds-video.currentTime;
        const playable=video.readyState>=2 && !video.error;
        if(playable && !video.seeking && Math.abs(drift)>(reduced ? .025 : .14))video.currentTime=seconds;
        if(playable && ((!video.seeking && Math.abs(drift)<(reduced ? .025 : .17)) ||
            (!reduced && nativeShown && Math.abs(drift)<.24))){
          ctx.drawImage(video,0,0,width,height);
          nativeShown=true;
        }else{
          const sheet=plates[preview],w=sheet.naturalWidth/columns,h=sheet.naturalHeight/rows;
          const i=Math.round(unit(seconds/(length-1/24))*(columns*rows-1));
          ctx.drawImage(sheet,(i%columns)*w,Math.floor(i/columns)*h,w,h,0,0,width,height);
        }
        const limit=stops.find(end=>target<end)??duration;
        if(time<limit && !reduced && visible && !document.hidden && playable && video.paused && !playPending && !manual && seconds<length-.05){
          playPending=true;
          video.play().catch(error=>{if(error.name!=="AbortError")manual=true}).finally(()=>{playPending=false});
        }
      }
    };
  }
  const threshold=makeClip("door",4.15,173/24);
  const approach=makeClip("approach",11.35,195/24);
  const windowFilm=makeClip("rain-window",26.8,521/24,8,16);
  const clips=[threshold,approach,windowFilm];

  // Each pivot is attached to the same receding rail. Impulses move from the
  // far straps to the near ones and decay on the playback clock after contact.
  const straps=[
    [458,120,.13,14.0],[477,103,.19,15.4],[500,81,.26,16.4],
    [532,55,.34,17.5],[576,20,.44,18.5],[641,-35,.58,19.35],
    [733,-90,.82,20.15],[367,112,.15,14.8],[327,78,.27,16.8],[265,27,.43,18.0],[174,-49,.67,19.55]
  ];
  function hangingRing(x,y,scale,hit,t) {
    const age=t-hit;
    const rotation=age<=0?0:Math.sin(age*(5.2-scale))*.44*Math.exp(-age*.48);
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(rotation);
    ctx.drawImage(parts.ring.tile,-40,0);ctx.restore();
  }
  function passage(t){
    const age=t-approach.start;
    if(age<approach.length){
      approach.paint(t);
      blackout(.87*ease(age,approach.length-.33,approach.length));
      return;
    }

    ctx.save();closeUp(1.025,416,230);plate("empty-aisle");
    if(parts.ring)for(const [x,y,s,hit] of straps)hangingRing(x,y,s,hit,t);
    ctx.restore();
    blackout(.87*(1-ease(age,approach.length,approach.length+.54)));
  }
  function blackout(amount){
    ctx.save();ctx.globalAlpha=unit(amount);ctx.fillStyle="#020506";
    ctx.fillRect(0,0,width,height);ctx.restore();
  }
  // A passing wall is transmitted through the pane. Its perspective converges
  // toward the far window jamb; the reflected aisle and sill stay in the carriage.
  let tunnelLayer;
  function tunnelOutside(t){
    const age=t-windowFilm.start;
    const wall=plates["tunnel-wall"];
    if(!wall || age<0 || age>=10.6)return;
    const exposure=ease(age,.3,2.0)*(1-ease(age,8.75,10.6));
    if(!tunnelLayer){
      const surface=document.createElement("canvas");
      surface.width=660;surface.height=height;
      tunnelLayer=surface.getContext("2d",{alpha:false});
    }
    const across=x=>720*(x-170)/(x+230);
    const offset=wall.naturalWidth-434-age*72;
    for(let x=172;x<832;x+=12){
      const sx=across(x), sw=across(x+12)-sx;
      const top=-30-(x-172)*.46, bottom=305+(x-172)*.34;
      tunnelLayer.drawImage(wall,offset+sx,0,sw,wall.naturalHeight,x-172,top,12,bottom-top);
    }
    // Blend once after projection so fractional mobile zoom cannot expose strip edges.
    ctx.save();
    ctx.beginPath();ctx.moveTo(189,0);ctx.lineTo(832,0);ctx.lineTo(832,381);
    ctx.quadraticCurveTo(745,385,632,427);ctx.lineTo(205,301);
    ctx.quadraticCurveTo(176,293,175,250);ctx.lineTo(174,38);ctx.closePath();ctx.clip();
    ctx.globalCompositeOperation="screen";
    ctx.globalAlpha=.52*exposure;
    ctx.drawImage(tunnelLayer.canvas,172,0);
    ctx.restore();
  }
  // Move the image inside its frame without shifting the sticky screen or its controls.
  function positionCamera(t, ratio, viewW, viewH, framing){
    const impact=!reduced && impacts.find(({at,length})=>t>at && t<at+length);
    let x=0,y=0;
    if(impact){
      const phase=(t-impact.at)/impact.length;
      const decay=(1-phase)**2;
      const size=Math.min(viewW,viewH);
      x=size*impact.side*Math.sin(phase*Math.PI*2.6)*decay;
      y=size*impact.lift*Math.sin(phase*Math.PI*3.1)*decay;
    }
    // Keep the visible frame covered even when the source exactly fits one axis.
    const overscan=Math.max(Math.abs(x)/viewW,Math.abs(y)/viewH);
    const scale=1+2*overscan;
    ctx.setTransform(ratio*scale,0,0,ratio*scale,
      (viewW-width*ratio)*framing*scale-viewW*overscan+x,
      (viewH-height*ratio)*.46*scale-viewH*overscan+y);
  }
  function draw(t){
    if(!ctx)return false;
    const clip=t>=windowFilm.start?windowFilm:approach.active(t)?approach:threshold.active(t)?threshold:null;
    if(clip && !clip.ready(t))return false;
    if(t<threshold.start && !plates.carriage)return false;
    if(t>=approach.start+approach.length && t<windowFilm.start && !plates["empty-aisle"])return false;
    const viewW=canvas.width,viewH=canvas.height;
    const ratio=Math.max(viewW/width,viewH/height);
    // Portrait view keeps the landing heel and the gripping fingers in frame.
    const atDoor=t>=threshold.start && t<approach.start;
    const insertFocus=atDoor ? .14 : t>=14.10 && t<16.39 ? .14 : t>=16.39 && t<19.48 ? .08 : 0;
    const framing=.50+insertFocus+.15*ease(t,26.6,27.15)+.055*ease(t,40.0,41.9)-.16*ease(t,43.5,45.1);
    positionCamera(t,ratio,viewW,viewH,framing);
    ctx.fillStyle="#080d0c";ctx.fillRect(0,0,width,height);
    for(const clip of clips)if(!clip.active(t))clip.pause();
    if(t<4.65 && plates.carriage){
      ctx.save();closeUp(1+.14*ease(t,0,4.65),415,207);plate("carriage");ctx.restore();
    }
    if(t>=threshold.start && t<approach.start){
      ctx.save();ctx.globalAlpha=plates.carriage?ease(t,threshold.start,4.65):1;threshold.paint(t);ctx.restore();
    }
    if(t>=approach.start && t<26.8){
      passage(t);blackout(.99*ease(t,23.8,26.65));
    }
    if(t>=windowFilm.start){windowFilm.paint(t);tunnelOutside(t)}
    canvas.classList.add("has-frame");
    return true;
  }
  function resize(){
    const box=canvas.getBoundingClientRect();
    const density=Math.min(devicePixelRatio||1,3,2560/Math.max(1,box.width,box.height));
    const w=Math.max(1,Math.round(box.width*density)),h=Math.max(1,Math.round(box.height*density));
    if(canvas.width===w && canvas.height===h)return;
    canvas.width=w;canvas.height=h;
    canvas.classList.remove("has-frame");
    if(visible)draw(time);
  }
  function prepare(t){
    if(t>=windowFilm.start-2.4 && t<windowFilm.start+10.6)loadPlate("tunnel-wall");
    if(t<threshold.start)loadPlate("carriage","carriage-fast");
    for(const clip of clips){
      if(t>=clip.start-2.4 && t<clip.start+clip.length){
        clip.preview();
        clip.load();
      }
    }
    if(t>=approach.start+approach.length-2 && t<windowFilm.start){
      loadPlate("empty-aisle");loadPlate("gangway");
    }
  }
  function tick(now){
    raf=0;if(!visible||document.hidden)return;
    // At 1.8× a 24 fps insert presents over 43 source frames per second.
    if(lastFrame && now-lastFrame<15){raf=requestAnimationFrame(tick);return}
    const dt=lastFrame?Math.min(.12,(now-lastFrame)/1000):0;lastFrame=now;
    const limit=stops.find(end=>target<end)??duration;
    const next=reduced?target:Math.min(limit,time+dt*filmRateAt(time));
    prepare(next);
    if(!draw(next)){lastFrame=0;return}
    time=next;onFrame(time);
    if(!reduced && time<limit)raf=requestAnimationFrame(tick);
    else {lastFrame=0;for(const clip of clips)clip.pause()}
  }
  function request(){if(!raf && visible && !document.hidden)raf=requestAnimationFrame(tick)}
  new ResizeObserver(resize).observe(canvas);
  const preload=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      if(!visible)loadPlate("carriage","carriage-fast");
      preload.disconnect();
    }
  },{rootMargin:"150% 0px"});
  preload.observe(canvas);
  return function seek(progress,isVisible,reduce,atChapterLink){
    const next=progress>.9998?duration:progress*duration;
    if(reduce || atChapterLink)time=next;
    else if(next<target-.025)time=Math.min(time,next);
    target=next;visible=isVisible;reduced=reduce;
    for(const clip of clips)if(reduced || !visible || document.hidden || !clip.active(time))clip.pause();
    if(!visible||document.hidden){cancelAnimationFrame(raf);raf=0;lastFrame=0;return}
    prepare(time);request();
  };
}
