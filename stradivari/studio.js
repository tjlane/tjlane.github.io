import {view,build} from './shape.js';
import {Vector3} from './three.core.min.js';
const $=s=>document.querySelector(s),stage=$('#stage'),canvas=$('canvas'),still=$('#still'),obj=$('#object'),play=$('#play'),dialog=$('dialog');
const modes={studio:[32,13,1590,0,665,-50],front:[0,5,1590,0,665,-50],side:[90,0,1590,0,665,-50],rear:[180,8,1590,0,665,-50],black:[12,6,244,0,1070,19],cherry:[40,10,400,208,805,22],walnut:[-11,7,530,24,505,64],midrange:[-9,9,369,0,931,30],radiator:[9,7,463,0,710,49],woofer:[-12,9,478,0,321,83]};
let state=[...modes.studio],mode='studio',playing=false,draw3d,pick3d,frame=0,animation,last=0,pointers=new Map(),stillId=36,shownIndex=36,tap=null,clipFade=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>(x%360+360)%360,reduce=matchMedia('(prefers-reduced-motion: reduce)');
const original=[1,0,0,0,0,0,0,1,1,0,0,0,0,0];
// Keep the original numeric IDs so saved projects remain compatible.
const finishNames=['Cherry','Walnut','Black','Dark stained walnut'];
const finishCycle=[0,1,3,2];
let panelColors=original.slice();
try{
 const saved=JSON.parse(localStorage.getItem('stradivari:panels'));
 if(Array.isArray(saved)&&saved.length===14&&saved.every(v=>finishCycle.includes(v)))panelColors=saved;
}catch{}
const file=index=>'views/'+String(index).padStart(2,'0')+'.webp';
const panels=$('#panels'),finishes=[...document.querySelectorAll('[data-finish]')];
const selection=()=>panels.value==='all'?original.map((_,i)=>i):panels.value.split(',').map(Number);
const custom=()=>panelColors.some((v,i)=>original[i]!==v);
function finishControls(){
 for(const b of finishes)b.setAttribute('aria-pressed',selection().every(i=>panelColors[i]===Number(b.dataset.finish)));
 $('#resetFinish').disabled=!custom();
 still.alt='Stradivari with a '+finishNames[panelColors[0]].toLowerCase()+' center baffle and four satin black drivers';
}
function cyclePanel(i){
 if(!Number.isInteger(i)||i<0||i>=panelColors.length)return;
 panels.value=String(i);
 panelColors[i]=finishCycle[(finishCycle.indexOf(panelColors[i])+1)%finishCycle.length];
 refreshFinish();
 $('#finishStatus').textContent=panels.selectedOptions[0].textContent+' · '+finishNames[panelColors[i]];
}
function refreshFinish(){
 try{localStorage.setItem('stradivari:panels',JSON.stringify(panelColors))}catch{}
 finishControls();
 request();
}
finishes.forEach(b=>b.onclick=()=>{
 for(const i of selection())panelColors[i]=Number(b.dataset.finish);
 refreshFinish();
});
panels.onchange=()=>{
 finishControls();
 const i=selection()[0];
 if(i>=11)choose('rear');
 else if(i===9){playing=false;mode='';update();animate([-24,49,1590,0,665,-50],650);}
 else if(i===10)choose('front');
 else if((i===7||i===8)&&selection().length===1){
   playing=false;mode='';update();animate([i===7?-62:62,10,1590,0,665,-50],650);
 }else if(i===7||mode==='rear'||mode==='side'||Math.abs(wrap(state[0]+180)-180)>80||state[2]<1000)choose('studio');
};
$('#resetFinish').onclick=()=>{panelColors=original.slice();refreshFinish()};
const controls=[...document.querySelectorAll('[data-mode]')];
function update(){
 for(const button of controls)button.setAttribute('aria-pressed',button.dataset.mode===mode);
 play.setAttribute('aria-pressed',String(playing));
 play.title=play.ariaLabel=playing?'Pause rotation':'Auto-rotate';
}
function show(index){
 const src=file(index),id=src+panelColors.join('');
 if(id===stillId)return;
 stillId=id;
 const display=url=>{if(stillId===id){shownIndex=index;still.src=url}};
 if(custom())Finishes.render(index,panelColors.slice(),src).then(display).catch(()=>display(src));
 else display(src);
}
function shadow(mvp){
 const outline=(x,z,dx=0,dz=0)=>[[-x,-z],[x,-z],[x,z],[-x,z]].map(([a,b],i)=>{
   const p=new Vector3(a+dx,1,b-61+dz).applyMatrix4(mvp);
   return (i?'L':'M')+(500+500*p.x)+' '+(500-500*p.y)
 }).join('')+'Z';
 $('#foot').setAttribute('d',outline(339,179));
 $('#soft').setAttribute('d',outline(385,216,16,-6));
 $('#cast').setAttribute('d',outline(549,259,167,-122));
}
function render(){
 let [az,el,scale,x,y,z]=state;
 const magnify=1590/scale;
 let close=magnify>1.1;
 if(!draw3d){
  let id=mode?36+Object.keys(modes).indexOf(mode):Math.round(wrap(az)/10)%36;
  if(!mode){az=id*10;el=12}
  show(id);
  still.style.height=100*(mode?modes[mode][2]:1590)/scale+'%';
 }
 const {mvp,eye}=view(az,el,scale,[x,y,z],1);
 if(draw3d&&!$('#speaker').hidden)draw3d(mvp,eye);
 stage.classList.toggle('zoom',close);
 let fade=clipFade=clamp((magnify-1.08)/.86,0,1);
 obj.style.clipPath=fade?'inset('+(fade*17)+'% '+(fade*23)+'% round '+(22*fade)+'px)':'none';
 $('#shadow').style.opacity=clamp((1.13-magnify)*9,0,1);
 if(!close)shadow(mvp);
 $('#zoomIn').disabled=scale<=195;
 $('#zoomOut').disabled=scale>=1960;
}
function request(){if(!frame) frame=requestAnimationFrame(tick)}
function tick(t){
 frame=0;
 if(animation){
   const {from,to,start,ms}=animation;
   const f=clamp((t-start)/ms,0,1),s=f*f*(3-2*f);
   state=from.map((n,i)=>n+s*(to[i]-n));
   if(f===1)animation=null;
 }else if(playing){state[0]+=Math.min(t-last,80)*.023}
 last=t;render();
 if(playing||animation) request();
}
function animate(to,ms){
 animation=null;
 if(!draw3d||reduce.matches)state=[...to];
 else{
   to=[...to];to[0]=state[0]+wrap(to[0]-state[0]+180)-180;
   animation={from:[...state],to,start:performance.now(),ms};
 }
 request()
}
function choose(key){
 playing=false;
 if(key===mode&&['cherry','black','walnut'].includes(key))key='studio';
 mode=key;update();animate(modes[key],700)
}
function rotate(dx,dy){
 playing=false;animation=null;
 if(!draw3d&&state[2]<800)state=[state[0],12,1590,0,665,-50];
 mode='';state[0]+=dx;state[1]=clamp(state[1]+dy,-12,62);
 update();request();
}
function changeZoom(ratio){
 playing=false;animation=null;state[2]=clamp(state[2]*ratio,195,1960);
 if(state[2]>900&&state[4]!==665){
  state.splice(3,3,0,665,-50);mode='';
 }
 update();request();
}
controls.forEach(b=>b.onclick=()=>choose(b.dataset.mode));
document.querySelectorAll('[data-inspect]').forEach(b=>b.onclick=()=>{
 dialog.close();
 mode='';
 choose(b.dataset.inspect);
 stage.focus({preventScroll:true});
});
$('#reset').onclick=()=>choose('studio');
$('#zoomIn').onclick=()=>changeZoom(.79);
$('#zoomOut').onclick=()=>changeZoom(1/.79);
play.onclick=()=>{
 if(!playing){
   if(state[2]<1180||state[4]!==665)state=[...modes.studio];
   animation=null;mode='';playing=true;last=performance.now();request()
 }else {playing=false;request()}
 update()
};
$('#notes').onclick=()=>{playing=false;update();dialog.showModal();dialog.scrollTop=0};
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close();else if(e.target===dialog&&e.clientX>dialog.getBoundingClientRect().right)dialog.close()};
async function pickPanel(clientX,clientY){
 // Respect the visible crop when inspecting individual driver details.
 const bounds=obj.getBoundingClientRect(),u=(clientX-bounds.left)/bounds.width,v=(clientY-bounds.top)/bounds.height;
 if(u<clipFade*.23||u>=1-clipFade*.23||v<clipFade*.17||v>=1-clipFade*.17)return;
 if(pick3d){cyclePanel(pick3d(u,v));return}
 // The static turntable uses the original image's pixel mask, including occlusion by hardware.
 if(!still.complete||!still.naturalWidth)return;
 const image=still.getBoundingClientRect(),index=shownIndex;
 try{cyclePanel(await Finishes.pick(index,(clientX-image.left)/image.width,(clientY-image.top)/image.height,file(index)))}
 catch{/* Ignore a missing mask; the finish selector is still available. */}
}
stage.onpointerdown=e=>{
 if(e.button!==0)return;
 tap=pointers.size===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
 stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);playing=false;animation=null;update();
};
const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
stage.onpointermove=e=>{
 const old=pointers.get(e.pointerId);if(!old)return;
 const size=pointers.size===2?gap():0;
 pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(size){changeZoom(size/Math.max(1,gap()));return}
 let dx=e.clientX-old[0],dy=e.clientY-old[1];
 if(tap?.id===e.pointerId){
   dx=e.clientX-tap.x;dy=e.clientY-tap.y;
   if(Math.hypot(dx,dy)<8)return;
   tap=null; // Movement beyond the threshold belongs to the rotation gesture.
 }
 const speed=245/stage.offsetWidth;
 if(dx||dy)rotate(-dx*speed,dy*speed*.6);
};
stage.onpointerup=e=>{
 if(tap?.id===e.pointerId && pointers.size===1 && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<8){
  pickPanel(e.clientX,e.clientY);
 }
 tap=null;pointers.delete(e.pointerId);request();
};
stage.onpointercancel=stage.onlostpointercapture=e=>{if(tap?.id===e.pointerId)tap=null;pointers.delete(e.pointerId);request()};
stage.onwheel=e=>{e.preventDefault();changeZoom(Math.exp(clamp(e.deltaY*.0014,-.23,.23)))};
window.onkeydown=e=>{
 if(dialog.open||$('#speaker').hidden||e.target===panels)return;
 const act={ArrowLeft:()=>rotate(-10,0),ArrowRight:()=>rotate(10,0),ArrowUp:()=>rotate(0,7),ArrowDown:()=>rotate(0,-7),Home:()=>choose('studio'),Escape:()=>choose('studio'),'+':()=>changeZoom(.8),'=':()=>changeZoom(.8),'-':()=>changeZoom(1.25)}[e.key];
 if(act){e.preventDefault();act()}
};
window.addEventListener('resize',request);
function switchPage(){
 const isXO=location.hash==='#crossover';
 $('#speaker').hidden=isXO;
 $('#crossover').hidden=!isXO;
 if(dialog.open)dialog.close();
 if(isXO){playing=false;animation=null;update();window.dispatchEvent(new Event('showcrossover'))}
 else request();
 document.title=isXO?'Stradivari · Crossover — Lane Audio':'Stradivari — Lane Audio';
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',switchPage);
finishControls();
switchPage();
update();render();
async function start(){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
 if(!gl)throw Error('No WebGL2');
 const tex=new Image();tex.src='cherry.jpg';
 const walnut=new Image();walnut.src='walnut.jpg';
 const [vs,fs]=await Promise.all(['vert','frag'].map(async ext=>(await fetch('scene.'+ext)).text()));
 const program=gl.createProgram();
 for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 await Promise.all([tex.decode(),walnut.decode()]);
 const buffer=gl.createBuffer(),mesh=build(),count=mesh.length/10;
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
 let stride=0;
 [3,3,2,1,1].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,stride);stride+=n*4});
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tex);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,walnut);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.uniform1i(gl.getUniformLocation(program,'walnut'),1);
 gl.enable(gl.DEPTH_TEST);
 const finishLoc=gl.getUniformLocation(program,'options[0]');
 const matLoc=gl.getUniformLocation(program,'mvp'),eyeLoc=gl.getUniformLocation(program,'eye');
 const passLoc=gl.getUniformLocation(program,'passMode');
 // A single-sample, one-pixel picking target. The mask pass uses the exact same
 // depth test, geometry and panel boundaries as the visible render. Shifting
 // the viewport puts the requested pixel inside this tiny framebuffer.
 const pickBuffer=gl.createFramebuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,pickBuffer);
 for(const [attachment,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){
  const rb=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,format,1,1);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,rb);
 }
 const pickReady=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 if(!pickReady)throw Error('Panel picking unavailable');
 const pixel=new Uint8Array(4);
 pick3d=(u,v)=>{
  const w=canvas.width,h=canvas.height,x=Math.floor(u*w),y=h-1-Math.floor(v*h);
  if(x<0||x>=w||y<0||y>=h)return -1;
  gl.bindFramebuffer(gl.FRAMEBUFFER,pickBuffer);
  gl.viewport(-x,-y,w,h);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1i(passLoc,3);
  gl.drawArrays(gl.TRIANGLES,0,count);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  gl.uniform1i(passLoc,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  const label=Math.round(pixel[0]/16);
  return label>=1&&label<=panelColors.length?label-1:-1;
 };
 draw3d=(mvp,eye)=>{
  const size=Math.min((pointers.size||animation||playing)?920:2100,Math.round(stage.offsetWidth*Math.min(2.25,Math.max(1.35,window.devicePixelRatio))));
  if(canvas.width!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1i(passLoc,0);gl.uniform1iv(finishLoc,panelColors);
  gl.uniformMatrix4fv(matLoc,false,mvp.elements);gl.uniform3fv(eyeLoc,eye.toArray());
  gl.drawArrays(gl.TRIANGLES,0,count);
 };
 render();
 if(gl.getError()!==gl.NO_ERROR)throw Error('GPU unavailable');
 canvas.hidden=false;still.hidden=true;
}
function fallback(){
 pick3d=null;draw3d=null;canvas.hidden=true;still.hidden=false;render();
 let next=0;
 function preload(){if(next>=36)return;let i=new Image();i.onload=i.onerror=preload;i.src=file(next++)}
 preload();preload();
}
canvas.addEventListener('webglcontextlost',fallback);
start().catch(fallback);
