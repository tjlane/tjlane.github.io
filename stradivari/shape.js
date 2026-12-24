// Cabinet coordinates in mm. The baffle faces +Z.
import * as T from './three.core.min.js';
const {PI:pi,cos,sin}=Math, rad=pi/180;
export function build(){
 const data=[], X=new T.Matrix4(), V=new T.Vector3(), N=new T.Vector3();
 let origin=new T.Matrix4();
 const material={wood:1,cap:2,ebony:3,gold:4,black:5,cone:6,rubber:7,shadow:8,plate:9,steel:10,red:11,mesh:12,flat:13,walnut:14};
 function add(g,m,x=0,y=0,z=0,ry=0,rz=0,occ=1){
   X.makeTranslation(x,y,z).multiply(new T.Matrix4().makeRotationY(ry)).multiply(new T.Matrix4().makeRotationZ(rz)).premultiply(origin);
   const {position:p,normal:n,uv}=g.attributes;
   for(let i=0;i<(g.index?.count||p.count);i++){
     const k=g.index?g.index.getX(i):i;
     V.fromBufferAttribute(p,k).applyMatrix4(X); N.fromBufferAttribute(n,k).transformDirection(X);
     data.push(V.x,V.y,V.z,N.x,N.y,N.z,uv?.getX(k)||0,uv?.getY(k)||0,material[m],occ);
   }
 }
 function box(x,y,z,w,h,d,m,bevel=0,occ=1){
  if(!bevel) return add(new T.BoxGeometry(w,h,d),m,x,y,z,0,0,occ);
  const b=bevel,a=w/2-b,c=h/2-b;
  const path=new T.Shape();path.moveTo(-a,-c);path.lineTo(a,-c);path.lineTo(a,c);path.lineTo(-a,c);path.closePath();
  add(new T.ExtrudeGeometry(path,{depth:d-2*b,bevelEnabled:true,bevelSegments:5,bevelSize:b,bevelThickness:b}),m,x,y,z-d/2+b,0,0,occ);
 }
 function turn(x,y,profile,m,occ=1,segments=112,rot=0){
  const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),segments);
  g.rotateX(pi/2);
  // Lathe profile runs outside to inside. Normalize the front-facing side.
  if(profile[0][0]<profile.at(-1)[0])throw Error('profile direction');
  add(g,m,x,y,0,0,rot,occ)
 }
 function round(x,y,r,z,t,m,occ=1,segments=112){
  add(new T.TorusGeometry(r,t,10,segments),m,x,y,z,0,0,occ)
 }
 function disk(x,y,r,z,m,occ=1,n=128,rot=0){add(new T.CircleGeometry(r,n),m,x,y,z,0,rot,occ)}
 function fasteners(x,y,r,z,count,size,bright=false,phase=pi/count){
  for(let i=0;i<count;i++){
    const a=2*pi*i/count+phase, xx=x+cos(a)*r, yy=y+sin(a)*r;
    disk(xx,yy,size*1.24,z+.1,'shadow',1,20);
    turn(xx,yy,[[size,z+.2],[size*.9,z+1.05],[size*.61,z+1.2],[0,z+1.2]],bright?'gold':'steel',.84,20);
    disk(xx,yy,size*.52,z+1.25,'shadow',1,6,a)
  }
 }
 // Base, slim isolation feet and wedge to support the 5 degree rake
 for(let x of [-264,264])for(let z of [-185,67]){
  box(x,7,z,51,14,45,'ebony',3,.6);box(x,11,z,50,2,46,'gold',.5,.58)
 }
 box(0,22,-61,694,19,368,'ebony',4);
 box(0,32,-61,680,2.5,357,'steel',1,.68);
 box(0,38,-61,687,10,360,'black',2.5);
 const wedge=new T.Shape();wedge.moveTo(-101,43);wedge.lineTo(105,43);wedge.lineTo(105,66);wedge.lineTo(-101,48);wedge.closePath();
 add(new T.ExtrudeGeometry(wedge,{depth:580,bevelEnabled:false}),'ebony',290,0,0,-pi/2);
 origin.makeTranslation(0,56,0).multiply(new T.Matrix4().makeRotationX(-5*rad));
 const cabinet=origin.clone(),H=1219;
 const side=[[145,105.5],[204,98.25],[257,84.05],[307,63.85],[307,-45.75],[58,-105.5]];
 const outline=[...side,...side.slice().reverse().map(([x,z])=>[-x,z])];
 // Perimeter strips including real bevel radii along the cap
 function ring(points,y0,y1,m,b=0){
   let path=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));path.closePath();
   const g=new T.ExtrudeGeometry(path,{depth:y1-y0-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:6});
   g.rotateX(-pi/2);add(g,m,0,y0+b,0)
 }
 ring(outline,22,H-22,'wood');
 for(let j of [0,H-24]){
   ring(outline,j,j+24,'cap',1.7);
   ring(outline,j===0?23:H-25,j===0?25:H-23,'ebony',.25);
 }
 for(let sign of [-1,1]){
   origin=cabinet.clone();
   const edge=[];
   for(let i=0;i<=40;i++){let t=i*pi/40;edge.push([sign*(306+42*sin(t)),9+54.9*cos(t)])}
   ring(edge,0,H,'walnut',2);
   for(let [x,z,a] of [[145,105.5,3.5],[204,98.25,11],[257,84.05,18.5],[306.8,64,22]]){
    origin=cabinet.clone().multiply(new T.Matrix4().makeTranslation(sign*x,0,z)).multiply(new T.Matrix4().makeRotationY(sign*a*rad));
    box(0,H/2,0,1.4,H-48,1.1,'ebony',0,.7)
   }
 }
 // Crossover housing and terminal plate
 origin=cabinet.clone().multiply(new T.Matrix4().makeTranslation(0,0,-105.5)).multiply(new T.Matrix4().makeRotationY(pi));
 box(0,84,43,178,165,93,'ebony',5);
 box(0,86,90,140,121,6,'plate',2);
 for(let x of [-59,59])for(let y of [37,135]){disk(x,y,3,93.2,'steel');disk(x,y,1.5,93.4,'shadow',1,6)}
 for(let x of [-31,31])for(let y of [62,109]){
  turn(x,y,[[16,93],[15,98],[0,98]],x<0?'red':'rubber');
  turn(x,y,[[9,98],[9,110],[0,110]],'gold');
  turn(x,y,[[13,105],[13,119],[10,122],[0,122]],'gold',1,12);
  round(x,y,8,122,1,'gold',1,32);disk(x,y,5,122.25,'shadow',1,32)
 }
 // Drive units and passive radiator
 origin=cabinet.clone().multiply(new T.Matrix4().makeTranslation(0,H,105.5));
 // Radii refer to the outside edge of the flange, including its perimeter bead.
 function frame(y,r,w,count,boltRadius=r-w*.52,phase=pi/count,size=3.85){
   turn(0,y,[[r,.2],[r-.65,1.3],[r-1,3.8],[r-2.4,5.4],[r-3.1,5.7],[r-w+1,5.7],[r-w,5],[r-w-2,2]],'plate');
   round(0,y,r-.65,.9,.65,'rubber',.57);
   round(0,y,r-2,4.95,.35,'steel');
   round(0,y,r-w+.5,5.25,.9,'shadow');
   fasteners(0,y,boltRadius,5.9,count,size,false,phase);
 }
 // Satori TW29TXN-B-8. Six faceplate fasteners on a 92 mm pitch circle.
 frame(-210,51.9,12,6,46,0,3.3);
 turn(0,-210,[[41,4],[40,5.5],[38,5.7],[31,5.7],[24,3.2],[21.5,2.6],[16,2.4],[0,2.4]],'black',1.15);
 round(0,-210,22,2.9,.65,'plate');round(0,-210,16,3,1.65,'rubber');
 turn(0,-210,Array.from({length:29},(_,i)=>[14.5*cos(i*pi/56),3+11*sin(i*pi/56)]),'mesh',1.3);
 round(0,-210,14.5,3.4,.6,'plate');
 fasteners(0,-210,29,5.65,3,3.1,false,pi/6);
 // Curved guard strips meet in pairs at the rim, leaving the center open.
 for(let i=0;i<3;i++){
   const a=i*2*pi/3;
   const end=new T.Vector3(1.15,28.5,5.7);
   const point=new T.Vector3(-1.15,28.5,5.7);
   const axis=new T.Vector3(0,0,1);
   const toNext=v=>v.applyAxisAngle(axis,-2*pi/3);
   const bow=new T.CatmullRomCurve3([
     end,new T.Vector3(1.15,21,10.5),new T.Vector3(2.6,12,14.2),
     new T.Vector3(7.8,4.5,15.5),
     toNext(new T.Vector3(-2.6,12,14.2)),toNext(new T.Vector3(-1.15,21,10.5)),toNext(point)
   ]);
   add(new T.TubeGeometry(bow,52,1.13,10,false),'plate',0,-210,0,0,a,1.34);
 }
 // AudioTechnology midrange, SEAS passive radiator and PURIFI woofer.
 for(let [y,r,w,passive,count,bolt] of [[-350,86,15,false,6,78],[-572,109,15,true,8,101],[ -962,110.5,14,false,8,105]]){
   frame(y,r,w,count,bolt);
   const R=r-w-1,b=passive?16:13;
   turn(0,y,Array.from({length:25},(_,i)=>[R-b*.5+b*.5*cos(i*pi/24),3+b*.58*sin(i*pi/24)]),'rubber');
   const c=R-b;
   // Recess the inner cone optically using a curved normal profile
   turn(0,y,Array.from({length:33},(_,i)=>{let t=1-i/32;return [t*c,0.4+(passive?1.5:3.4)*t*t]}),passive?'flat':'cone');
   round(0,y,c,3,.95,'black',.7);
   if(!passive){
    const d=y===-350?25.5:c*.39;
    turn(0,y,Array.from({length:25},(_,i)=>[d*cos(i*pi/48),1.4+9*sin(i*pi/48)]),'mesh');
    round(0,y,d,1.5,.9,'rubber');
   }
 }
 // Inlaid waveform
 for(let i=-4;i<=4;i++){
   const h=[38,23,33,18,9][Math.abs(i)];box(5.7*i,-1143,.8,2.7,h,1.6,'steel',.5)
 }
 return new Float32Array(data)
}
export function view(az,el,scale,focus,aspect){
 const a=az*rad,e=el*rad,dist=2970;
 const target=new T.Vector3(...focus),dir=new T.Vector3(sin(a)*cos(e),sin(e),cos(a)*cos(e));
 const cam=new T.PerspectiveCamera(2*Math.atan(scale/(2*dist))/rad,aspect,20,8000);
 cam.position.copy(target).addScaledVector(dir,dist);cam.lookAt(target);cam.updateMatrixWorld();
 const mat=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
 return {mvp:mat,eye:cam.position,cam}
}
