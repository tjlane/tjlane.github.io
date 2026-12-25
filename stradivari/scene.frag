#version 300 es
precision highp float;
in vec3 P,N;
flat in float M,AO;
uniform vec3 eye;
uniform sampler2D wood,walnut;
// Center, three facets per side, two end caps, top, base and three back panels.
uniform int options[14];
uniform int passMode;
out vec4 color;
const vec3 warm=vec3(1.,.92,.81);
const vec3 cool=vec3(.84,.90,1.);
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float sat(float x){return clamp(x,0.,1.);}
float spot(vec3 v,vec3 axis,float n){return pow(max(0.,dot(v,normalize(axis))),n);}
float boxlight(float x,float w,float b){return 1.-smoothstep(w,w+b,abs(x));}
float env(vec3 r){
 float s=.08+.14*r.y+.32*smoothstep(.32,.56,r.y);
 s+=boxlight(r.x+.52,.21,.06)*smoothstep(.05,.3,r.z)*1.36;
 s+=boxlight(r.x-.81,.08,.05)*smoothstep(-.44,.0,r.z)*.82;
 s+=boxlight(r.y-.47,.12,.05)*1.23;
 s+=boxlight(r.y+.51,.06,.04)*.48;
 s+=spot(r,vec3(-.43,.68,.6),26.)*1.8;
 return max(.06,s);
}
void main(){
 vec3 v=normalize(eye-P),n=normalize(N);
 if(dot(n,v)<0.) n=-n;
 float C=.9961947,S=.08715574;
 vec3 p=vec3(P.x,(P.y-56.)*C-P.z*S,(P.y-56.)*S+P.z*C);
 int m=int(M+.5);
 float h=sat(P.y/1270.),grain=hash(gl_FragCoord.xy)-.5;
 float key=sat(dot(n,normalize(vec3(-.78,.86,.58))));
 float fill=sat(dot(n,normalize(vec3(.83,.6,.19))));
 vec3 R=reflect(-v,n);
 float F=pow(1.-sat(dot(n,v)),4.);
 float rim=spot(R,vec3(1.,.23,-.4),14.)+spot(R,vec3(-.9,.52,-.6),10.);
 float gleam=spot(R,vec3(-.72,.8,.68),9.)+spot(R,vec3(.7,.6,.58),16.)*.43;
 float light=.4+.59*key+.32*fill+.12*h;
 vec3 c=vec3(.035);
 if(passMode==3&&m!=1&&m!=2&&m!=14){color=vec4(0.,0.,0.,1.);return;}
 if(m==1||m==2||m==14){
   vec2 uv=vec2(.5+p.x/715.,.03+.94*p.y/1219.);
   if(p.z<0.)uv.x=1.-uv.x;
   if(m==2&&abs(n.y)>.45)uv=vec2(.5+p.x/720.,.36+p.z/1160.);
   float ax=abs(p.x);
   int panel=0;
   if(m==14)panel=p.x<0.?7:8;
   else if(m==2)panel=p.y>600.?9:10;
   else if(p.z<0.)panel=ax<=58.?12:(p.x<0.?11:13);
   else if(ax>145.1)panel=(p.x<0.?1:4)+(ax<=204.?0:(ax<=257.?1:2));
   if(passMode==3){color=vec4(vec3(float(panel+1)*16./255.),1.);return;}
   int finish=options[panel];
   if(passMode==1)finish=(panel==0||panel==7||panel==8)?0:1;
   if(passMode==2)finish=2;
   bool dark=finish==1||finish==3;
   if(m==14){
      float arch=atan((p.z-9.)/55.,(abs(p.x)-306.)/44.);
      uv.x=(p.x>0.?.82:.18)+arch*.075;
      if(abs(n.y)>.5)uv.x=.66+p.z/660.;
   }
   vec3 woodColor=dark?texture(walnut,uv).rgb:texture(wood,uv).rgb;
   float band=1.+.03*sin(p.x*.041+p.y*.003);
   float shade=.73+.31*h+.07*sin(h*3.14);
   float gloss=gleam*.22+rim*.24+F*.145+spot(R,vec3(-1.,.04,.63),15.)*.08;
   if(p.z>90.){
     vec4 d=length(vec2(0.))+vec4(length(p.xy-vec2(0.,1009.)),length(p.xy-vec2(0.,869.)),length(p.xy-vec2(0.,647.)),length(p.xy-vec2(0.,257.)))-vec4(51.9,86.,109.,110.5);
     float ds=min(min(d.x,d.y),min(d.z,d.w));shade*=.52+.48*smoothstep(-2.,7.,ds);
     if(abs(p.x)>145.)shade*=.93;
   }
   if(m==2&&abs(n.y)<.45)shade*=.89;
   float sweep=1.-smoothstep(-290.,370.,p.x-170.*(h-.55));
   shade*=.78+.31*sweep;
   if(p.z>0.&&p.x>145.)shade*=.83;
   if(p.z>0.&&p.x< -145.)shade*=1.07;
   c=woodColor*vec3(1.035,.905,.854)*light*shade*band*1.14+warm*gloss;
   c+=vec3(.094,.071,.049)*sweep*h;
   if(m==2&&abs(n.y)>.5)c*=.82;
   if(dark){
     float edge=m==14?.87+.12*key:1.;
     c=woodColor*vec3(.865,.825,.812)*(.25+.88*light)*edge*(.36+.74*shade)*band;
     c+=gloss*.63*warm+.046*sweep*h*warm;
     if(m==14)c+=warm*.084*boxlight(R.x-.24,.095,.22)*sat(R.z*3.);
   }
   if(finish==2){
     c=vec3(.125,.123,.125)*(.22+light*.78)*shade+.61*gloss*warm;
     c+=vec3(.025,.023,.02)*h*sweep+grain*.012;
   }else c+=grain*.024;
   // A darker warm stain on the same walnut grain; match the fallback renderer.
   if(finish==3)c*=vec3(.68,.62,.55);
 }else if(m==4){
   // Binding posts on the crossover box
   float level=env(R)*.72+.19+key*.24;
   c=vec3(1.,.726,.275)*level+vec3(.11,.018,.004)+vec3(.16,.36,.66)*max(0.,level-1.)*1.15;
 }else{
   float s=gleam*.265+rim*.27+F*.21;
   float k=.065*light;
   if(m==3){k=.056*light+.02;s+=.083*boxlight(R.x-.44,.04,.19)*sat(R.z*3.)+.075*spot(R,vec3(.93,.3,-.2),24.)+.105*spot(R,vec3(-.94,.15,.55),40.)+.115*boxlight(R.x+.8,.04,.09)*sat(R.z*3.);}
   if(m==5){k=.081*light;s*=.75;}
   if(m==9||m==10){
     k=(m==9?.128:.25)*light;
     s=s*1.14+.047*env(R);
     k+=grain*.034;
   }
   if(m==7){k=.083*light;s=.15*gleam+.09*rim+.081*key*key+.03*F;}
   if(m==8){k=.023;s=0.;}
   if(m==11){c=vec3(.68,.043,.012)*light+warm*s;}
   else if(m==6||m==12||m==13){
     float dy=p.y>760.?p.y-869.:(p.y>490.?p.y-647.:p.y-257.);
     vec2 t=vec2(p.x,dy);float r=length(t),a=atan(dy,p.x);
     float rad=p.y>760.?57.:(p.y>490.?77.:82.5);
     float q=r/rad;
     float l=.5+.5*cos(a+1.);
     if(m==6){k=.071+.17*l+.04*(1.-q)-.084*pow(q,5.);s=0.;}
     if(m==13){k=.124+(.068-.06*q)*l-.05*pow(q,6.)+.026*sin(2.*a+.5)*q;s=.017*gleam;}
     if(m==12){k=.048+.105*key;s=.13*gleam+.03*F;}
     k+=grain*.032+.007*sin(r*3.);
   }
   if(m!=11)c=vec3(k)*vec3(.977,.978,1.)+s*mix(warm,cool,.51);
 }
 c*=AO*(.69+.31*smoothstep(-10.,115.,P.y));
 color=vec4(c,1.);
}
