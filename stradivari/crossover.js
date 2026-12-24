(()=>{
'use strict';
const $=q=>document.querySelector(q), plot=$('#plot');
const fields=[
 ['low','Woofer / midrange',180,500,10,300,'Hz'],
 ['high','Midrange / tweeter',2000,4000,50,2600,'Hz'],
 ['midPad','Midrange attenuation',0,12,.1,5.6,'dB'],
 ['highPad','Tweeter attenuation',0,12,.1,7.1,'dB'],
 ['midSens','Midrange estimate',86,96,.1,92,'dB'],
 ['angle','Vertical angle',-25,25,1,0,'°']
];
const colors=['#eda077','#7bcbbc','#9fb7ff','#fff0cc'];
const names=['Woofer','Midrange','Tweeter','Sum'];
const fmt=f=>f>=1000?Number((f/1000).toFixed(2))+'k':Math.round(f);
let model,params,points,kind=0,branch=0,freq=1000,order=2;
const log=Math.log10;
const rel=f=>log(f/20)/3;
const minmax=(a,x,b)=>Math.min(b,Math.max(a,x));
const sign=(n,p=1)=>{const v=+n.toFixed(p);return (v>0?'+':'')+v.toFixed(p)};
$('#inputs').innerHTML=fields.map(([key,label,min,max,step,v,unit])=>
 '<div><label for="'+key+'">'+label+'<output for="'+key+'" id="'+key+'Value"></output></label>'+
 '<input type="range" id="'+key+'" min="'+min+'" max="'+max+'" value="'+v+'" step="'+step+'"></div>').join('');
const ns='http://www.w3.org/2000/svg';
function svg(parent,tag,attr={},content=''){
 const el=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attr))el.setAttribute(k,v);
 if(content)el.textContent=content;
 parent.append(el);
 return el;
}
function solve(){
 params={order,reverse:$('#reverse').checked};
 document.querySelectorAll('#filterOrder button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.order)===order));
 $('#orderHelp').textContent=order===2?'Linkwitz–Riley LR2 · Reverse midrange polarity for nominal aligned summation.':'Linkwitz–Riley LR4 · Normal midrange polarity is the nominal starting point.';
 $('#orderAssumption').textContent='Each edge uses a '+(order===2?'second-order Linkwitz–Riley prototype with a 12 dB/octave roll-off. Eight reactive components in total: two each for the woofer and tweeter, four for the midrange.':'fourth-order Linkwitz–Riley prototype with a 24 dB/octave roll-off. Sixteen reactive components in total: four each for the woofer and tweeter, eight for the midrange.');
 fields.forEach(([k,,,,step,,unit])=>{
  const v=Number($('#'+k).value);
  params[k]=v;
  $('#'+k+'Value').textContent=v.toFixed(step<1?1:0)+(unit==='°'?'':' ')+unit;
 });
 model=Network.design(params);
 const freqs=new Set([params.low,params.high,3400,300,1000]);
 for(let i=0;i<=900;i++)freqs.add(20*10**(i/300));
 points=[...freqs].sort((a,b)=>a-b).map(f=>({f,...model.at(f)}));
 graph();circuit();
}
let cursor,legend,geom;
function graph(){
 if(!plot.clientWidth||!points)return;
 const W=plot.clientWidth,H=plot.clientHeight;
 const narrow=W<520,L=narrow?32:40,R=W-(narrow?14:23),T=34,B=H-33;
 const x=f=>L+rel(f)*(R-L);
 const places=narrow?[20,100,500,2000,5000,20000]:[20,50,100,200,500,1000,2000,5000,10000,20000];
 let maxZ=Math.max(...points.map(p=>p.z));
 const top=kind?Math.ceil(Math.max(10,maxZ*1.05)/2)*2:12,bottom=kind?0:-48;
 const y=value=>B-(value-bottom)/(top-bottom)*(B-T);
 geom={L,R,x,y,T,B};
 plot.replaceChildren();
 const root=svg(plot,'svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H,'aria-hidden':true});
 const line=(x1,y1,x2,y2,color='#ffffff1b',dash='none')=>svg(root,'line',{x1,y1,x2,y2,stroke:color,'stroke-dasharray':dash});
 const label=(x,y,val,anchor='middle',cls='')=>svg(root,'text',{x,y,'text-anchor':anchor,class:cls},val);
 if($('#speech').checked){
  svg(root,'rect',{x:x(300),y:T,width:x(3400)-x(300),height:B-T,fill:'#c0ab7918'});
  label((x(300)+x(3400))/2,T-13,narrow?'Speech':'Speech · 300–3,400 Hz','middle','goldtype');
 }
 for(let i=0;i<=5;i++){
  const v=top-i*(top-bottom)/5;
  line(L,y(v),R,y(v),Math.abs(v)<.01?'#ffffff47':'#ffffff1c');
  label(L-8,y(v)+4,String(+v.toFixed(1)),'end');
 }
 label(1,T-13,kind?'Ω':'dB','start');
 for(let f of places){
  line(x(f),T,x(f),B);
  label(x(f),B+21,fmt(f),f===20000?'end':f===20?'start':'middle');
 }
 for(const f of [params.low,params.high]){
  line(x(f),T,x(f),B,'#e6c28f88','4 5');
 }
 const clip=svg(svg(root,'defs'),'clipPath',{id:'plotBounds'});
 svg(clip,'rect',{x:L,y:T,width:R-L,height:B-T});
 const layer=svg(root,'g',{'clip-path':'url(#plotBounds)'});
 const traces=kind?[p=>p.z]:[p=>p.levels[0],p=>p.levels[1],p=>p.levels[2],p=>p.sum];
 traces.forEach((read,j)=>{
  const d=points.map((p,i)=>(i?'L':'M')+x(p.f).toFixed(2)+' '+y(read(p)).toFixed(2)).join('');
  svg(layer,'path',{d,fill:'none',stroke:kind?'#edd3a0':colors[j],'stroke-width':kind||j===3?2.7:2.1,'stroke-linejoin':'round'});
 });
 cursor=svg(root,'g');
 let band=points.filter(p=>p.f>=300&&p.f<=3400).map(p=>p.sum);
 const minimum=points.reduce((a,b)=>a.z<b.z?a:b);
 const speech=$('#speech').checked;
 $('#reading').textContent=kind?'Minimum modeled load of '+minimum.z.toFixed(2)+' Ω at '+Math.round(minimum.f)+' Hz. The actual impedance depends on the installed drivers.':
 (speech?'Speech band · '+(Math.max(...band)-Math.min(...band)).toFixed(2)+' dB peak to peak. ':'')+'Splits at '+params.low+' Hz and '+params.high.toLocaleString('en-US')+' Hz. '+(narrow?'Touch':'Hover over')+' the plot for levels.';
 inspect()
}
function inspect(){
 if(!cursor||!geom)return;
 const {x,y,L,R,T,B}=geom,px=x(freq),p=model.at(freq);
 cursor.replaceChildren();
 svg(cursor,'line',{x1:px,x2:px,y1:T,y2:B,stroke:'#e9dfcb8a','stroke-dasharray':'2 3'});
 const list=kind?[p.z]:[...p.levels,p.sum];
 list.forEach((val,j)=>{
  const py=y(val);
  if(py>=T&&py<=B)svg(cursor,'circle',{cx:px,cy:py,r:3.6,fill:kind?'#edd3a0':colors[j],stroke:'#151515','stroke-width':1.2});
 });
 const cx=minmax(L+35,px,R-35);
 svg(cursor,'rect',{x:cx-35,y:B-24,width:70,height:21,rx:6,fill:'#ecd5ac'});
 svg(cursor,'text',{x:cx,y:B-9,'text-anchor':'middle',class:'cursorText'},Math.round(freq).toLocaleString('en-US')+' Hz');
 plot.setAttribute('aria-valuenow',Math.round(freq));
 plot.setAttribute('aria-valuetext',Math.round(freq)+' Hz, '+(kind?p.z.toFixed(2)+' ohms':p.sum.toFixed(2)+' dB summed'));
 $('#legend').innerHTML=kind?'<span>Magnitude <strong>'+p.z.toFixed(2)+' Ω</strong></span><span>Phase <strong>'+sign(p.phase)+'°</strong></span>':
 list.map((v,i)=>'<span><i style="background:'+colors[i]+'"></i>'+names[i]+' <strong>'+sign(v)+' dB</strong></span>').join('');
}
function move(e){
 if(!geom)return;
 const u=minmax(0,(e.clientX-plot.getBoundingClientRect().left-geom.L)/(geom.R-geom.L),1);
 freq=Math.round(20*10**(3*u));inspect()
}
plot.onpointerdown=move;plot.onpointermove=move;
plot.onkeydown=e=>{
 const positions={ArrowLeft:freq/1.04,ArrowRight:freq*1.04,Home:20,End:20000};
 if(e.key in positions){e.preventDefault();freq=minmax(20,positions[e.key],20000);inspect()}
};
function changeGraph(index){
 kind=index;$('#levelTab').setAttribute('aria-pressed',!kind);$('#loadTab').setAttribute('aria-pressed',!!kind);
 graph()
}
$('#levelTab').onclick=()=>changeGraph(0);
$('#loadTab').onclick=()=>changeGraph(1);
$('#speech').onchange=graph;
$('#reverse').onchange=solve;
document.querySelectorAll('#filterOrder button').forEach(b=>b.onclick=()=>{
 const next=Number(b.dataset.order);
 if(next!==order){order=next;$('#reverse').checked=order===2;solve()}
});
$('#inputs').oninput=solve;
const branchButtons=[...document.querySelectorAll('#branch button')];
branchButtons.forEach((b,i)=>b.onclick=()=>{branch=i;circuit()});
function circuit(){
 branchButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===branch));
 const {stages,rs,rp}=model.branches[branch],p=params;
 $('#device').innerHTML=[
  '<strong>PURIFI PTT8.0X08-NAB-02</strong> · Low-pass at '+p.low+' Hz · 75 L enclosure',
  '<strong>AudioTechnology 18H52-06-13-SDKA</strong> · Band-pass from '+p.low+' to '+p.high+' Hz · 18 L with SEAS SP22R',
  '<strong>Satori TW29TXN-B-8</strong> · High-pass at '+p.high+' Hz · 29 mm dome'
 ][branch];
 const target=$('#diagramXO');target.replaceChildren();
 const root=svg(target,'svg',{viewBox:'0 0 840 216',role:'img','aria-label':names[branch]+' circuit. Series and shunt stages listed below.'});
 const wire=d=>svg(root,'path',{d,stroke:'#ecdeca','stroke-width':1.8,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
 const caption=(x,y,val,a='middle')=>svg(root,'text',{x,y,'text-anchor':a},val);
 const dot=(x,y)=>svg(root,'circle',{cx:x,cy:y,r:3.6,fill:'#efca90'});
 const symbol=(type,x,y,vertical=false)=>{
  const g=svg(root,'g',{transform:'translate('+x+' '+y+') rotate('+(vertical?90:0)+')'});
  const d=type==='L'?'M-32 0H-24a6 8 0 0 1 12 0a6 8 0 0 1 12 0a6 8 0 0 1 12 0a6 8 0 0 1 12 0H32':type==='C'?'M-32 0H-4M-4 -13V13M4 -13V13M4 0H32':'M-32 0H-21l4 -8 7 16 7 -16 7 16 7 -16 7 16 4 -8H32';
  svg(g,'path',{d,fill:'none',stroke:'#f0d49f','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'});
 };
 const rail=55,ground=181;
 caption(23,32,'In');wire('M23 181H796');dot(23,55);dot(23,181);
 caption(23,204,'−');caption(23,83,'+');
 const fmt=n=>Number(n.toPrecision(4));
 let table='';
 stages.forEach(({L,C},i)=>{
  const series=i%2===0,types=[...(L?['L']:[]),...(C?['C']:[])],start=i<2?23:266,end=stages.length===2?509:i<2?266:509;
  const lineValues=[];
  let prev=start;
  types.forEach((type,k)=>{
   const id=type+(i+1),offset=(k-(types.length-1)/2);
   const val=type==='L'?fmt(L)+' mH':fmt(C)+' µF';
   lineValues.push(id+' = '+val);
   if(series){
    const x=(start+end)/2+offset*94;
    wire('M'+prev+' 55H'+(x-32));symbol(type,x,rail);caption(x,27,id);prev=x+32;
   }else{
    const x=end+offset*66;
    wire('M'+x+' 55V86M'+x+' 150V181');symbol(type,x,118,true);
    dot(x,55);dot(x,181);caption(x+16,123,id,'start');
   }
  });
  if(series)wire('M'+prev+' 55H'+end);
  table+='<div><span>Stage '+(i+1)+' · '+(series?'Series':'Shunt')+'</span>'+lineValues.join('<br>')+'</div>';
 });
 if(rs>0){
  wire('M509 55H581M645 55H796M705 55V86M705 150V181');
  symbol('R',613,rail);caption(613,28,'Rs');symbol('R',705,118,true);caption(720,123,'Rp','start');dot(705,55);dot(705,181);
  table+='<div><span>Output L-pad</span>Rs = '+fmt(rs)+' Ω<br>Rp = '+fmt(rp)+' Ω</div>';
 }else wire('M509 55H796');
 wire('M796 55V86M796 150V181');symbol('R',796,118,true);caption(796,30,'8 Ω');caption(796,204,'Load');
 caption(773,80,branch===1&&params.reverse?'−':'+');
 caption(773,168,branch===1&&params.reverse?'+':'−');
 $('#values').innerHTML=table;
 $('#padNote').textContent=(branch===1?'The two parts in each series stage connect end to end. The parts in each shunt stage connect in parallel to the return. ':'')+
  (rs?'Rs is in series with the driver. Rp goes across its terminals. ':'No attenuation on this branch. ')+
  'Values are theoretical. The SPICE file includes all three electrical branches.';
}
function download(name,body,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type}));
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$('#spice').onclick=()=>download('Stradivari-LR'+params.order+'-'+params.low+'-'+params.high+'.cir',model.spice(),'text/plain');
$('#csv').onclick=()=>{
 const out=['frequency_Hz,woofer_dB,midrange_dB,tweeter_dB,sum_dB,impedance_ohm,phase_deg,low_Hz,high_Hz,mid_pad_dB,tweeter_pad_dB,mid_sensitivity_dB,angle_deg,mid_reversed,filter_order'];
 for(const p of points)out.push([...[p.f,...p.levels,p.sum,p.z,p.phase].map(v=>v.toFixed(5)),params.low,params.high,params.midPad,params.highPad,params.midSens,params.angle,Number(params.reverse),params.order].join(','));
 download('Stradivari-LR'+params.order+'-response.csv',out.join('\r\n'),'text/csv')
};
$('#resetSim').onclick=()=>{
 fields.forEach(([k,,,,,initial])=>$('#'+k).value=initial);
 order=2;$('#speech').checked=true;$('#reverse').checked=true;branch=0;freq=1000;solve();changeGraph(0)
};
window.addEventListener('showcrossover',graph);
new ResizeObserver(graph).observe(plot);
solve()
})();
