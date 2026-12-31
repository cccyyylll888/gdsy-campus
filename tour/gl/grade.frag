#version 330
uniform sampler2D baseTex;
uniform sampler2D normTex;
uniform sampler2D depthTex;
uniform vec2 pixel;
uniform vec3 eye;
uniform mat4 invVP;
uniform vec2 planes;
uniform float focusPix;
uniform float EV;
uniform float mood;
uniform float air;
in vec2 uv;
out vec4 master;

const float PI=3.14159265358979;
uniform vec3 sunDir;
uniform sampler2D skyTex;
uniform float skySpin;
vec3 clouds(vec3 d, float lod){
 vec2 st=vec2(.5-atan(d.y,d.x)*.15915494+skySpin,.5-asin(clamp(d.z,-1.,1.))*.318309886);
 return textureLod(skyTex,st,lod).rgb;
}
vec3 firmament(vec3 rd,float lod){
 vec3 sky=max(vec3(.008),clouds(normalize(vec3(rd.xy,max(.036,rd.z*1.23+.05))),lod));
 float sun=clamp(dot(rd,sunDir),0.,1.);
 vec3 haze=mix(vec3(.65,.788,.924),vec3(.99,.912,.756),pow(sun,6.)*.65);
 sky=sky*vec3(1.256,1.521,1.571)+vec3(.024,.036,.043);
 return mix(haze*1.33,sky,smoothstep(-.038,.201,rd.z))+.137*pow(sun,33.)*vec3(1.,.86,.72);
}
vec3 pointAt(vec2 coords,float depth){
 vec4 ws=invVP*vec4(coords*2.-1.,depth*2.-1.,1.);
 return ws.xyz/ws.w;
}
float visibility(vec3 pt,vec3 n,float depth){
 float r=clamp(focusPix*3.46/depth,7.,127.);
 vec2 dir=vec2(.967,.254);
 float occl=0.;
 for(int j=0;j<18;j++){
  float t=(float(j)+.5)/18.;
  float size=1.22+t*t*r;
  vec2 q=uv+round(dir*size)*pixel;
  float dep=textureLod(depthTex,q,0.).r;
  vec3 v=pointAt(q,dep)-pt;
  float v2=dot(v,v)+.000022;
  float w=max(.0,(dot(v,n)-.006)*inversesqrt(v2)-.065);
  float dist=1.+v2*.258;
  occl+=w/dist;
  dir=mat2(-.7373688,.6754903,-.6754903,-.7373688)*dir;
 }
 return max(.279,exp(-3.81*occl/18.));
}
vec3 film(vec3 x){
 // Smooth film shoulder with retained hue on sunlit facades
 x=max(vec3(.0),x);
 vec3 y=(x*(2.12*x+.21))/(x*(2.185*x+1.086)+.126);
 y=pow(clamp(y,.0,1.),vec3(.489));
 return y;
}
// A branch or a roof crossing the solar disc blocks lens flare. Sample
// the disc in viewing angles, not in pixels, to keep the halo stable on zoom.
float sunWindow(){
#ifdef GL_ES
 float forwardSun=dot(front,sunDir);
 if(forwardSun<=0.)return 0.;
 vec2 span=vec2(dot(rightVec,rightVec),dot(upVec,upVec));
 vec2 center=.5+.5*vec2(dot(rightVec,sunDir),dot(upVec,sunDir))/(span*forwardSun);
 vec2 edge=min(center,1.-center);
 float onScreen=smoothstep(0.,.035,min(edge.x,edge.y));
 if(onScreen<=0.)return 0.;
 vec2 rayStep=.00265*inversesqrt(span)/forwardSun;
 float sky=0.;
 for(int i=0;i<9;i++){
  vec2 tap=vec2(i%3-1,i/3-1);
  sky+=step(1.,textureLod(depthTex,center+tap*rayStep,0.).r);
 }
 return onScreen*(sky/9.);
#else
 return 0.;
#endif
}
void main(){
 float dem=texture(depthTex,uv).r;
 vec3 pt=pointAt(uv,dem);
 vec3 rd=normalize(pt-eye);
 float sun=clamp(dot(rd,sunDir),.0,1.);
 vec3 haze=mix(vec3(.65,.788,.924),vec3(.99,.912,.756),pow(sun,6.)*.65);
 vec3 color;
 haze=mix(haze,vec3(.924,.787,.621),mood*.476);
 if (dem<.99999999){
  float dd=length(pt-eye);
  color=texture(baseTex,uv).rgb;
  vec4 norms=texture(normTex,uv);
  vec3 n=normalize(norms.xyz*2.-1.);
  float dep=planes.x*planes.y/(planes.y-dem*(planes.y-planes.x));
  float ao=visibility(pt,n,dep);
  color*=mix(1.,ao,norms.w);
  float f=1.-exp(-pow(.000913*air*max(.0,dd-12.),1.463));
  color=mix(color,haze*vec3(.775,.841,.936),f);
 }else {
  color=firmament(rd,.192);
  color=mix(color,color*vec3(1.127,.997,.853)+vec3(.298,.153,.058)*(1.-smoothstep(-.11,.516,rd.z)),mood);
 }
 vec2 pos=uv-.5;
 color*=exp2(EV+.126)*(1.-dot(pos,pos)*.285);
 vec3 warm=mix(vec3(1.,.92,.81),vec3(1.,.655,.318),mood);
 float glow=(.008+.015*mood)*pow(sun,20.);
 if(sun>.78){
  float aperture=sunWindow();
  float peak=pow(sun,364.);
  glow+=aperture*(.061+.154*mood)*pow(sun,47.);
  if(dem>=1.)glow+=(.25+.93*mood)*peak+6.*smoothstep(.999965,.999994,sun);
 }
 color+=warm*glow;
 color=film(color);
 float lum=dot(color,vec3(.229,.684,.087));
 color=mix(vec3(lum),color,1.022);
 color=color*vec3(1.066,1.057,1.032)-vec3(.037,.035,.019);
 color+=vec3(.002,.003,.005);
 master=vec4(color,1.);
}
