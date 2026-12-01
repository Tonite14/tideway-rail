const modal = document.querySelector("#modal");
const content = document.querySelector("#modal-content");
const film = document.querySelector("#film");
const audioButton = document.querySelector("#audio");
const filmAudio = document.querySelector("#film-audio");
const phone = document.querySelector("#intercom");
const phoneBeats = [...phone.querySelectorAll(".beat")];
const phoneStops = [0, .52];
const firstRing = .24;
const phoneCuts = [firstRing];
const screen = film.querySelector(".screen");
const canvas = document.querySelector("#reel");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const stops = [
  {name:"汐崎站", en:"SHIOSAKI", image:"station-spread", text:"从木造候车室穿过去就是一号站台。提前十分钟到站，可以在檐下坐一会儿，看列车从松林后面拐进来。", time:"始发站　·　行程起点"},
  {name:"白岬灯塔", en:"SHIRAMISAKI", image:"cape", text:"下车后沿海崖步道走八分钟，就能到达灯塔脚下。留在车上的旅客，请从左侧车窗欣赏白岬全景。", time:"中途站　·　出发后 18 分钟"},
  {name:"夕凪港", en:"YUNAGI", image:"yunagi", text:"渔船停在老海堤内侧。沿着缆绳和浮标走到堤岸尽头，能看见列车来时经过的那座灯塔。", time:"终点站　·　出发后 42 分钟"}
];
const runs = [["09:00","09:18","09:42"],["12:30","12:48","13:12"],["16:00","16:18","16:42"]];
let chosen = null;
try { const saved = Number.parseInt(sessionStorage.getItem("tideway-departure"),10); if (runs[saved]) chosen=saved; } catch {}
function openModal(markup){
  content.innerHTML=markup;
  modal.setAttribute("aria-labelledby","dialog-title");
  if (!modal.open) modal.showModal();
  document.querySelector("#close-dialog").focus();
}
function ticketView(){
  if (chosen !== null) {
    openModal('<small class="modal-eyebrow">TIDEWAY RAIL · DAY PASS</small><h2 id="dialog-title">你的海岸车票</h2><p>汐崎站　—　夕凪港</p><div class="issued"><strong>'+runs[chosen][0]+'</strong><p>一号站台　·　靠海侧 07A</p></div><p class="small">这是一张本次旅程的虚构纪念票。</p><button class="ticket-button" id="change-run">更换班次</button>');
    document.querySelector("#change-run").onclick=ticketForm;
  } else ticketForm();
}
function ticketForm(){
  openModal('<small class="modal-eyebrow">COASTAL DAY PASS</small><h2 id="dialog-title">领取观光车票</h2><p>汐崎站　—　夕凪港</p><p class="small">选一班车，领取属于你的虚构纪念票。</p><form id="reserve"><label for="departure">出发班次</label><select id="departure"><option value="0">09:00　晨间列车</option><option value="1">12:30　午后列车</option><option value="2">16:00　黄昏列车</option></select><button class="ticket-button" type="submit">领取纪念车票</button></form>');
  const select=document.querySelector("#departure");select.value=chosen??2;
  document.querySelector("#reserve").onsubmit=e=>{
    e.preventDefault();chosen=Number(select.value);
    try {sessionStorage.setItem("tideway-departure",chosen);} catch {}
    updateTicket();ticketView();
  };
}
function updateTicket(){if(chosen!==null){const button=document.querySelector('[data-dialog="ticket"]');button.lastChild.textContent="我的车票";document.querySelector("#end-seat").textContent="07A　靠窗席";}}
updateTicket();
document.querySelector('[data-dialog="ticket"]').onclick=ticketView;
document.querySelector('[data-dialog="schedule"]').onclick=()=>openModal('<small class="modal-eyebrow">COASTAL TIMETABLE</small><h2 id="dialog-title">列车时刻</h2><table><thead><tr><th>汐崎站</th><th>白岬灯塔</th><th>夕凪港</th></tr></thead><tbody>'+runs.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table><p class="small">每日三班，全程 42 分钟。请在一号站台候车。</p><button id="from-schedule" class="ticket-button">选择班次</button>');
content.addEventListener("click",e=>{if(e.target.id==="from-schedule")ticketForm()});
document.querySelectorAll("[data-stop]").forEach(button=>button.onclick=()=>{
  const stop=stops[Number(button.dataset.stop)];
  openModal('<img src="assets/'+stop.image+'.webp" alt="'+stop.name+'风景"><small class="modal-eyebrow">'+stop.en+'</small><h2 id="dialog-title">'+stop.name+'</h2><p>'+stop.text+'</p><p class="small">'+stop.time+'</p>');
});
document.querySelector("#close-dialog").onclick=()=>modal.close();
modal.addEventListener("click",e=>{if(e.target===modal)modal.close()});

let sound=null;
let startingSound=false;
let storyVisible=false,filmVisible=false,phoneProgress=0,phoneApproach=0,filmTime=0;
function makeAmbience(){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(navigator.audioSession){
    try{navigator.audioSession.type="playback"}catch{}
  }
  const ctx=new Context();
  const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const track=ctx.createBuffer(1,noise.length,ctx.sampleRate);
  const samples=noise.getChannelData(0);
  const rail=track.getChannelData(0);
  let last=0;
  for(let i=0;i<samples.length;i++){
    const white=Math.random()*2-1;
    last=last*.94+white*.13;
    samples[i]=.67*white+.33*last;
    const phase=(i/ctx.sampleRate)%1;
    const sinceJoint=phase<.18?phase:phase-.18;
    const impact=Math.exp(-sinceJoint*32)*(phase<.18?1:.70);
    const ring=Math.sin(2*Math.PI*238*sinceJoint)+.45*Math.sin(2*Math.PI*713*sinceJoint);
    rail[i]=last*.72+white*.035+impact*(.28*ring+.17*white);
  }
  const train=ctx.createGain();train.connect(master);
  const wheels=ctx.createBufferSource();wheels.buffer=track;wheels.loop=true;
  const filter=ctx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=1400;wheels.connect(filter);filter.connect(train);wheels.start();
  const hum=ctx.createOscillator(),level=ctx.createGain();hum.type="triangle";hum.frequency.value=108;level.gain.value=.12;hum.connect(level);level.connect(train);hum.start();
  const rain=ctx.createBufferSource(),rainFilter=ctx.createBiquadFilter(),rainGain=ctx.createGain();
  rain.buffer=noise;rain.loop=true;rainFilter.type="bandpass";rainFilter.frequency.value=2100;rainFilter.Q.value=.7;
  rainGain.gain.value=0;rain.connect(rainFilter);rainFilter.connect(rainGain);rainGain.connect(master);rain.start();
  const effects=ctx.createGain();
  effects.gain.value=0;
  effects.connect(ctx.destination);
  const reflection=ctx.createDelay(.1),wall=ctx.createBiquadFilter(),returnLevel=ctx.createGain();
  reflection.delayTime.value=.054;wall.type="lowpass";wall.frequency.value=1450;returnLevel.gain.value=.27;
  reflection.connect(wall);wall.connect(returnLevel);returnLevel.connect(effects);
  return {ctx,master,train,filter,hum,effects,reflection,noise,rainGain,enabled:false,mix:new Map()};
}
function setSound(on){
  sound.enabled=on;
  audioButton.setAttribute("aria-pressed",String(on));
  audioButton.querySelector("span").textContent=on?"关闭车厢环境音":"开启车厢环境音";
  filmAudio.setAttribute("aria-pressed",String(on));
  filmAudio.querySelector("span").textContent=on?"关闭声音":"开启声音";
  updateScene();
}
async function toggleSound(){
  if(startingSound)return;
  if(sound?.enabled && sound.ctx.state==="running"){setSound(false);return}
  startingSound=true;
  try{
    sound??=makeAmbience();
    await sound.ctx.resume();
    setSound(true);
  }catch{
    if(sound)setSound(false);
    for(const button of [audioButton,filmAudio])button.querySelector("span").textContent="重试开启声音";
  }finally{startingSound=false}
}
audioButton.onclick=toggleSound;
filmAudio.onclick=toggleSound;
const clamp=x=>Math.min(1,Math.max(0,x));
function ramp(x,a,b){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
function progress(section){
  const rect=section.getBoundingClientRect();
  return clamp(-rect.top/Math.max(1,rect.height-section.firstElementChild.clientHeight));
}
// Position runs from 0 to 1 within each reel. Trigger sounds only on an actual
// forward crossing; returning to a tab or dragging the scrollbar never plays a backlog.
const filmCues=[
  [2.63,"receiverTap",.68,.13], [3.22,"aisleTap",-.62,.19], [10.38,"creak",.42,.16],
  [13.92,"metal",.38,.13], [14.44,"creak",.38,.12],
  [16.95,"step",.19,.19], [17.37,"scuff",.12,.18],
  [23.12,"shoulderPass",.58,.26],
  [42.45,"cloth",.77,.20], [45.42,"cloth",.72,.27], [45.91,"fiber",.72,.18],
  [46.26,"step",.18,.31], [46.41,"scuff",.42,.32]
];
// Use the same two inharmonic resonances for both taps. The handset cuts off
// the upper partial and the decay; only the strike in the aisle reaches the wall.
function tapHandstrap(inReceiver,pan,level,t){
  const {ctx,effects,reflection}=sound;
  const ear=ctx.createStereoPanner?.()||ctx.createGain();
  if(ear.pan)ear.pan.value=pan;
  ear.connect(effects);
  if(!inReceiver)ear.connect(reflection);
  const modes=[[1170, 1, inReceiver ? .135 : .49], [2870, inReceiver ? .028 : .27, inReceiver ? .07 : .26]];
  for(const [pitch,weight,decay] of modes){
    const tone=ctx.createOscillator(),envelope=ctx.createGain();
    tone.frequency.value=pitch;
    envelope.gain.setValueAtTime(.0001,t);
    envelope.gain.exponentialRampToValueAtTime(level*weight,t+.005);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+decay);
    tone.connect(envelope);envelope.connect(ear);
    tone.onended=()=>{tone.disconnect();envelope.disconnect()};
    tone.start(t);tone.stop(t+decay+.01);
  }
}
function shoulderPass(pan,level,t){
  const {ctx,noise,effects}=sound;
  const brush=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),position=ctx.createPanner();
  // Positive Z is behind the listener. The high frequencies recede on mono speakers too.
  const end=t+.82;
  position.panningModel="HRTF";position.distanceModel="inverse";position.refDistance=.6;
  if(position.positionZ){
    position.positionX.setValueAtTime(pan,t);position.positionX.linearRampToValueAtTime(.18,end);
    position.positionZ.setValueAtTime(-.24,t);position.positionZ.linearRampToValueAtTime(1.4,end);
  }else{position.setPosition(pan,0,.4)}
  filter.type="bandpass";filter.Q.value=.78;
  filter.frequency.setValueAtTime(1900,t);filter.frequency.exponentialRampToValueAtTime(420,end);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(level,t+.12);
  gain.gain.exponentialRampToValueAtTime(.0001,end);
  brush.buffer=noise;brush.connect(filter);filter.connect(gain);gain.connect(position);position.connect(effects);
  brush.onended=()=>{brush.disconnect();filter.disconnect();gain.disconnect();position.disconnect()};
  brush.start(t,.27);brush.stop(end+.01);
}
function foley(kind,pan,level,delay=0){
  const {ctx,effects,noise}=sound;
  const t=ctx.currentTime+delay;
  if(kind==="receiverTap"||kind==="aisleTap")return tapHandstrap(kind==="receiverTap",pan,level,t);
  if(kind==="shoulderPass")return shoulderPass(pan,level,t);
  const tonal=kind==="ring"||kind==="metal"||kind==="step";
  const src=tonal?ctx.createOscillator():ctx.createBufferSource();
  const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),ear=ctx.createStereoPanner?.()||ctx.createGain();
  const duration={ring:.38,door:.73,step:.22,metal:.65,creak:.9,water:.16,cloth:.54,fiber:.11,scuff:.33}[kind];
  if(tonal){
    const pitch={ring:661,metal:1260,step:155}[kind];
    src.type=kind==="metal"?"sine":"triangle";
    src.frequency.setValueAtTime(pitch,t);
    src.frequency.exponentialRampToValueAtTime(kind==="step"?68:pitch*.96,t+duration);
  }else{src.buffer=noise;src.loop=true;}
  filter.type=tonal?"lowpass":"bandpass";
  filter.frequency.setValueAtTime({ring:1400,metal:2300,step:750,door:580,creak:920,water:1800,cloth:1450,fiber:2650,scuff:950}[kind],t);
  if(!tonal) filter.frequency.exponentialRampToValueAtTime(kind==="water"?520:170,t+duration);
  const peak=level*(tonal ? .78 : 2.1);
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(peak,t+(kind==="cloth" ? .15 : .024));
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  if(ear.pan)ear.pan.value=pan;
  src.connect(filter);filter.connect(gain);gain.connect(ear);ear.connect(effects);
  if(["metal","door","creak","step"].includes(kind))ear.connect(sound.reflection);
  if(kind==="step"){
    // The sole hits the boards before the lower carriage resonance dies away.
    const sole=ctx.createBufferSource(),attack=ctx.createGain(),surface=ctx.createBiquadFilter();
    sole.buffer=noise;surface.type="bandpass";surface.frequency.value=650+level*1800;
    attack.gain.setValueAtTime(.001,t);attack.gain.exponentialRampToValueAtTime(level*.78,t+.008);
    attack.gain.exponentialRampToValueAtTime(.001,t+.095);
    sole.connect(surface);surface.connect(attack);attack.connect(ear);
    sole.onended=()=>{sole.disconnect();surface.disconnect();attack.disconnect()};
    sole.start(t,Math.random());sole.stop(t+.105);
  }
  src.onended=()=>[src,filter,gain,ear].forEach(node=>node.disconnect());
  if(tonal)src.start(t);else src.start(t,Math.random()*2);
  src.stop(t+duration+.02);
}
function playCrossing(cues,previous,current,maxStep=.13){
  if(previous===null || current<=previous || current-previous>maxStep)return;
  const hit=cues.filter(([at])=>at>previous && at<=current).at(-1);
  if(hit)foley(hit[1],hit[2],hit[3]);
}
let previousPhone=null,previousFilm=null;
function mixAudio(){
  if(!sound)return false;
  const audible=sound.enabled && !document.hidden && storyVisible && !(filmVisible && filmTime>=47.48);
  const listening=phoneApproach*(1-ramp(phoneProgress,.12,.42));
  const darkHandoff=ramp(filmTime,21.4,25.7)*(1-ramp(filmTime,27.7,31.5));
  const amount=filmVisible ? .69-.24*ramp(filmTime,24,33)-.25*darkHandoff : .64-.12*phoneProgress-.24*listening;
  function target(param,value,seconds){
    if(sound.mix.get(param)===value)return;
    sound.mix.set(param,value);
    param.setTargetAtTime(value,sound.ctx.currentTime,seconds);
  }
  target(sound.master.gain,audible?amount:0,audible ? .12 : .012);
  target(sound.effects.gain,audible?1:0,.012);
  target(sound.train.gain,filmVisible?1-ramp(filmTime,23.3,25.2)*(1-ramp(filmTime,36.4,38.4)):1,.16);
  target(sound.rainGain.gain,filmVisible ? .17*(1-ramp(filmTime,4,8))+.27*ramp(filmTime,23.7,25.4) : .17*phoneApproach,.25);
  target(sound.filter.frequency,filmVisible?1650-520*ramp(filmTime,24,30)-590*darkHandoff:1500-600*listening,.18);
  target(sound.hum.frequency,filmVisible?98:108,.20);
  return audible;
}
const ticketFooter=document.querySelector("footer");
ticketFooter.hidden=true;
let finaleUnavailable=false;
const filmScroll=paceFilmScroll(film,screen,reduceMotion,()=>filmTime,()=>finaleUnavailable);
const seekReel=createRailReel(canvas,t=>{
  const justFinished=t>=RAIL_FILM_SECONDS && filmTime<RAIL_FILM_SECONDS;
  filmTime=t;
  const ticketLocked=t<RAIL_FILM_SECONDS && !finaleUnavailable;
  if(ticketFooter.hidden!==ticketLocked)ticketFooter.hidden=ticketLocked;
  if(justFinished)filmScroll.finish();
  const silent=t>=24.46;
  screen.classList.toggle("silent",silent);
  screen.classList.toggle("ended",t>=47.48);
  const description=t<1.2?"你伸手握住听筒":t<3.22?"听筒离开挂钩，里面传来轻响":t<5.94?"窗玻璃里，一枚吊环轻轻摆动。你循声回头":t<8.45?"车厢过道静了下来，远门敞着":t<9.78?"半张脸探出远门，它沿过道右侧俯身靠近":t<10.65?"它沉到座椅边缘下面，肩膀也看不见了":t<11.56?"指尖先从椅沿绕出来，脸还藏在下面":t<12.53?"一只眼睛从指节后面抬起，肩膀随后升高":t<13.92?"它偏着头伸出手，指尖碰到右侧扶手":t<16.7?"指节逐个扣紧扶手，肩膀悬住":t<20?"手掌仍钉在扶手上，肘弯折起，身体猛地摆进过道":t<23.8?"灯下，一只深陷的眼睛近得能看清眼皮的褶皱":t<26.8?"它的肩膀擦过镜头，挡住了光":t<38.4?"从靠窗座位望去，几颗雨滴汇合，沿窗里空过道的倒影滑下":t<42.1?"车厢短暂回亮，玻璃里远处的吊环下多出一道轮廓":t<43.05?"倒悬的脸从窗框边缘探近，眼睛转向你":t<45.28?"视线沿窗面往下，倒影从上方滑出，肩头渐渐进入视野":t<46.23?"手指扣拢，肩上的粗布被攥成深褶":t<47.48?"身体被拖离窗边，整扇车窗退到过道远处，停住":"黑场";
  if(canvas.getAttribute("aria-label")!==description)canvas.setAttribute("aria-label",description);
  if(mixAudio() && filmVisible)playCrossing(filmCues,previousFilm,t,.42);
  previousFilm=t;
},()=>{finaleUnavailable=true;ticketFooter.hidden=false});
const harborView=document.querySelector(".harbor-view");
const harborSequence=harborView.parentElement;
function updateHarborView(){
  const box=harborSequence.getBoundingClientRect();
  const h=harborView.clientHeight;
  if(!h || box.top>=innerHeight || box.bottom<=0)return 0;
  const distance=-box.top/h;
  const pullback=ramp(distance,-.1,1.0);
  const approach=1-phone.getBoundingClientRect().top/h;
  const receiver=ramp(approach,.02,.96);
  harborView.style.setProperty("--entry",ramp(-distance,0,1));
  harborView.style.setProperty("--window-scale",reduceMotion.matches?1:1.42-.42*pullback);
  harborView.style.setProperty("--receiver",receiver);
  harborView.style.setProperty("--receiver-scale",reduceMotion.matches?1:1+.065*ramp(approach,.56,1.4));
  return receiver;
}
let scheduled=false;
function updateScene(){
  scheduled=false;
  phoneApproach=updateHarborView();
  const ph=progress(phone),p=progress(film);
  phoneBeats.forEach((el,i)=>{
    const arrival=phoneCuts[i-1],departure=phoneCuts[i];
    const fadeIn=arrival===undefined?1:ramp(ph,arrival-.047,arrival+.047);
    const fadeOut=departure===undefined?1:1-ramp(ph,departure-.047,departure+.047);
    const opacity=fadeIn*fadeOut*(1-ramp(ph,.76,1));
    el.style.opacity=opacity;
    el.setAttribute("aria-hidden",String(opacity<.5));
  });
  const rect=film.getBoundingClientRect();
  if(rect.top>=innerHeight){
    filmTime=0;
    if(!finaleUnavailable)ticketFooter.hidden=true;
  }
  const entry=clamp(1-rect.top/innerHeight);
  screen.style.pointerEvents=entry>.93?"":"none";
  screen.style.setProperty("--entry-opacity",ramp(entry,.02,.96));
  screen.style.setProperty("--entry-shift",(-Math.max(0,Math.min(rect.top,innerHeight)))+"px");
  filmVisible=entry>.93 && rect.bottom>0;
  storyVisible=document.querySelector("#guide").getBoundingClientRect().top<innerHeight && rect.bottom>0;
  phoneProgress=ph;
  seekReel(filmScroll.progressForPlayback(p),filmVisible,reduceMotion.matches,filmScroll.consumeChapterLink());
  if(mixAudio() && !filmVisible){
    if(previousPhone!==null && previousPhone<firstRing && ph>=firstRing && ph<.65){
      foley("ring",-.7,.19);
      foley("ring",-.7,.22,.31);
    }
  }
  previousPhone=ph;
}
function queueScene(){if(!scheduled){scheduled=true;requestAnimationFrame(updateScene)}}
function bindSceneTap(scene, label, next) {
  const button=document.createElement("button");
  button.type="button";
  button.className="scene-next";
  button.setAttribute("aria-label",label);
  button.title=label;
  button.textContent="↓";
  scene.append(button);
  let start=null, dragged=false;
  scene.addEventListener("pointerdown",e=>{
    if(!e.isPrimary){dragged=true;return}
    start=[e.clientX,e.clientY];dragged=false;
  });
  scene.addEventListener("pointermove",e=>{
    if(start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>10)dragged=true;
  });
  scene.addEventListener("pointerup",()=>{start=null});
  scene.addEventListener("pointercancel",()=>{start=null;dragged=true});
  scene.addEventListener("click",e=>{
    if(e.defaultPrevented || e.button!==0 || e.ctrlKey || e.metaKey || (e.detail && dragged))return;
    if(e.target.closest("a,button,select,input") && !button.contains(e.target))return;
    if(!button.contains(e.target) && window.getSelection()?.toString())return;
    next();
  });
}
function showScene(scene){
  scene.scrollIntoView({behavior:reduceMotion.matches?"instant":"smooth",block:"start"});
}
const delayBoard=document.querySelector(".delay");
const crossing=document.querySelector("#crossing"), quay=document.querySelector("#quay");
bindSceneTap(document.querySelector(".return-view"),"继续前往白岬道口",()=>showScene(crossing));
bindSceneTap(crossing,"继续前往港边站台",()=>showScene(quay));
bindSceneTap(quay,"继续前往到站显示",()=>showScene(delayBoard));
bindSceneTap(delayBoard,"往车窗边看",()=>showScene(phone));
bindSceneTap(phone.firstElementChild,"接听车内电话",()=>{
  const next=phoneStops.slice(1).find(mark=>progress(phone)<mark-.03);
  if(next===undefined){showScene(film);return}
  const rect=phone.getBoundingClientRect();
  const top=scrollY+rect.top+next*(rect.height-phone.firstElementChild.clientHeight);
  window.scrollTo({top,behavior:reduceMotion.matches?"instant":"smooth"});
});
bindSceneTap(screen,"继续观看或前往票根",()=>{filmScroll.tapForward();queueScene()});
window.addEventListener("scroll",queueScene,{passive:true});window.addEventListener("resize",queueScene);
reduceMotion.addEventListener("change",queueScene);
document.addEventListener("visibilitychange",updateScene);
document.querySelector("#restart").onclick=e=>{
  e.preventDefault();
  if(sound)setSound(false);
  if(!finaleUnavailable)ticketFooter.hidden=true;
  window.scrollTo({top:0,behavior:"instant"});
  document.querySelector(".wordmark").focus({preventScroll:true});
};
updateScene();
