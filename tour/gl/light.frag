#version 330
uniform sampler2DArray maps;
uniform vec3 eye;
uniform vec4 shootZone;
uniform float clockT;
uniform float mood;
uniform sampler2D reflectionTex;
uniform float mirrorClip;
uniform float planeHeight;
uniform vec2 viewportPx;
vec4 reflectedPixel(vec2 uvp){
 return textureLod(reflectionTex,uvp,0.);
}

uniform mat4 lightFine;
uniform mat4 lightFar;
uniform sampler2DShadow shadowA;
uniform sampler2DShadow shadowB;
uniform vec2 widths;
uniform float texel;
in vec2 uv;
in vec3 P;
in vec3 N;
flat in vec4 T;
flat in vec4 M;
flat in float mid;
layout(location=0) out vec4 col;
layout(location=1) out vec4 normal;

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
 sky=sky*vec3(.91,1.024,1.042)*.92;
 return mix(haze*1.33,sky,smoothstep(-.038,.201,rd.z))+.137*pow(sun,33.)*vec3(1.,.86,.72);
}

uniform sampler2DArray aoAtlas;
uniform mat4 aoView[24];
uniform vec3 aoVec[24];
uniform float aoWidth;
uniform float aoStep;
uniform int aoN;
float skyLight(vec3 p,vec3 n){
 float shade=0.;
 float w=0.;
 for(int i=0;i<aoN;i++){
  float ndl=dot(aoVec[i],n);
  float weight=max(.0,ndl)*.83+.17;
  vec3 uvw=(aoView[i]*vec4(p+n*aoStep*1.036,1.)).xyz*.5+.5;
  float inside=1.-smoothstep(.448,.499,max(abs(uvw.x-.5),abs(uvw.y-.5)));
  float depth=textureLod(aoAtlas,vec3(clamp(uvw.xy,.003,.997),float(i)),.0).r;
  float h=(uvw.z-depth)*1400.;
  float thresh=aoStep*1.209;
  float occl=smoothstep(thresh*.413,thresh*1.09,h);
  occl*=mix(1.,.7,smoothstep(4.,21.,h));
  occl*=1.-smoothstep(28.,78.,h);
  shade+=occl*weight*inside;
  w+=weight;
 }
 return w>0. ? clamp(1.-shade/w,.02,1.) : 1.;
}

uniform int reflecting;
uniform samplerCube probeEnv;
uniform vec3 probeOrigin;
vec3 probe(vec3 org,vec3 refl,float lod,vec3 sky){
 float farwall=clamp(37.+.56*distance(probeOrigin,org),20.,66.);
 if(refl.z<-.014)farwall=min(farwall,max(6.,org.z/-refl.z));
 vec3 ray=normalize(org+farwall*refl-probeOrigin);
 vec4 c=textureLod(probeEnv,ray,lod);
 return sky*(1.-c.a)+c.rgb;
}

float hash3(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float h2(vec2 p){return hash3(vec3(p.xyx));}
float value2(vec2 p){
 vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
}
// Paving dimensions are metres. Integrate the seam over the pixel footprint
// so thin joints fade at grazing angles instead of breaking up into dots.
float slabJoint(vec2 q, vec2 pitch, float gap, vec2 footprint){
 vec2 d=abs(fract(q/pitch+.5)-.5)*pitch;
 vec2 w=max(footprint,vec2(.0001));
 vec2 coverage=(1.-smoothstep(.5*gap-.5*w,.5*gap+.5*w,d))*min(vec2(1.),gap/w);
 return max(coverage.x,coverage.y);
}
// Same bays as the saw cuts in 12-roads. Average the physical widths
// across each pixel to prevent isolated black samples at grazing angles.
vec2 roadBay(float x){
 return x< -82.?vec2(-93.96,-82.25):x< -57.?vec2(-81.87,-57.19):
          x< -28.?vec2(-56.78,-31.23):x< -7.4?vec2(-26.63,-7.59):
          x<30.?vec2(-7.17,27.51):vec2(32.2,65.2);
}
float crossCut(float x, vec2 run){
 return run.x+5.77*max(1.,round((x-run.x)/5.77));
}
float roadCuts(vec2 xy, vec2 footprint){
 float x=xy.x;
 vec2 run=roadBay(x);
 if(x<run.x || x>run.y)return 0.;
 float center=crossCut(x,run);
 vec2 d=abs(xy-vec2(center,33.65));
 vec2 w=max(footprint,vec2(.0001));
 vec2 gap=vec2(.009,.011);
 vec2 cov=(1.-smoothstep(.5*(gap-w),.5*(gap+w),d))*min(vec2(1.),gap/w);
 if(center>=run.y || d.y>2.81)cov.x=0.;
 return max(cov.x,cov.y);
}
float pcf(sampler2DShadow tex,vec3 v, float r){
 float total=0.;
 total+=texture(tex,v+vec3(-.75,-.24,0)*r);
 total+=texture(tex,v+vec3(.27,-.79,0)*r);
 total+=texture(tex,v+vec3(.78,.26,0)*r);
 total+=texture(tex,v+vec3(-.25,.79,0)*r);
 total+=texture(tex,v);
 return total*.2;
}
float visibility(vec3 p,vec3 n,float ndl){
 float v=1.;
 vec3 proj=(lightFine*vec4(p,1.)).xyz*.5+.5;
 float d=max(abs(proj.x-.5),abs(proj.y-.5));
 float bias=1.22-min(1.,abs(ndl))*.71;
 if(d<.4975){
  vec3 t=(lightFine*vec4(n,0.)).xyz;
  proj+=t*widths.x*texel*.49*bias;
  proj.z-=widths.x*texel*.00054*bias+.000001;
  v=pcf(shadowA,proj,texel*1.56);
  if(d<.46) return v;
 }
 vec3 q=(lightFar*vec4(p+n*widths.y*texel*bias,1.)).xyz*.5+.5;
 float dist=max(abs(q.x-.5),abs(q.y-.5));
 if(dist>.4999)return .82;
 q.z-=widths.y*texel*.00055*bias+.000005;
 return mix(v,pcf(shadowB,q,texel*1.18),smoothstep(.46,.497,d));
}

// Intersect the actual broken line of the glazing. The hue and Fresnel term are
// accumulated on the geometry behind each sheet, without alpha sorting artefacts.
vec3 windowBand14(vec3 shade,vec3 cam,vec3 to,float z0,float z1,vec2 a,vec2 b){
 vec2 axis=b-a;
 vec2 normal2=normalize(vec2(axis.y,-axis.x));
 float r=dot(normal2,to.xy-cam.xy);
 if(abs(r)<.001)return shade;
 float t=dot(normal2,a-cam.xy)/r;
 if(t<.0001 || t>.99996)return shade;
 vec3 p=mix(cam,to,t);
 if(p.z<z0 || p.z>z1)return shade;
 float u=dot(p.xy-a,axis)/dot(axis,axis);
 if(u<0.||u>=1.)return shade;
 vec3 v=normalize(to-cam),nn=vec3(normal2,0.);
 float incidence=abs(dot(v,nn));
 float f=.119+.756*pow(1.-incidence,4.);
 float dust=value2(p.xz*1.24+p.y*13.71);
 vec3 R=reflect(v,nn);R.z+=.0019*sin(p.x*2.2)+.0042*(dust-.5);
 vec3 blue=firmament(normalize(R),2.);
 vec3 env=mix(vec3(.113,.131,.112),min(blue,vec3(1.08)),smoothstep(.043,.41,R.z));
 if(reflecting==1 && r<0.)env=mix(env,probe(p,R,1.47,blue),.631);
 // The open stair has blue solar-control glazing. The south face catches
 // the sky above the trees. Close to the glass, see the handrails behind it.
 if(a.x>80.0 || a.x< -88.0){
  float outsideFace=1.0-step(0.0,r);
  float upper=smoothstep(0.06,0.60,R.z);
  float k=mix(.19,.55,upper)*outsideFace;
  f=max(f,k);
  vec3 skyTint=mix(vec3(.026,.066,.065),vec3(.102,.387,.736),upper);
  env=mix(env*.84+vec3(.0,.026,.046),skyTint,.57*outsideFace);
  float film=mix(.904,1.0,incidence)*(.987+.021*dust);
  float plane=clamp(.9+.08*sin(1.7*floor(p.z/1.31)+floor(p.x*.71+p.y*.71)),.83,1.02);
  return shade*mix(vec3(.69,.79,.829),vec3(.29,.515,.635),outsideFace)*film*(1.-f)+
         env*f*plane+vec3(.003,.014,.017)*(.88+.4*dust);
 }
 float edge=1.-smoothstep(.0,.034,min(abs(p.z-z0),abs(p.z-z1)));
 float film=mix(.813,1.,smoothstep(.14,.837,incidence))*(.974+.042*dust);
 return shade*vec3(.483,.541,.568)*film*(1.-f)+env*f*.583+vec3(.008,.015,.018)*(.82+.35*dust)+vec3(.021,.027,.031)*edge;
}
// Test pane intersections in their original compositing order. Keep a single
// reflection path so WebGL drivers need not compile it for every pane.
struct WindowPane { vec4 line; vec2 z; };
const WindowPane panes[20]=WindowPane[20](
 WindowPane(vec4(83.60,34.181,86.44,34.181),vec2(.865,21.54)),
 WindowPane(vec4(86.44,34.181,86.44,40.517),vec2(.865,21.54)),
 WindowPane(vec4(86.194,40.739,84.033,40.739),vec2(.865,21.54)),
 WindowPane(vec4(50.6,47.11,62.65,47.11),vec2(5.12,7.39)),
 WindowPane(vec4(-80.88,47.52,-70.62,47.52),vec2(1.13,3.26)),
 WindowPane(vec4(-70.62,57.31,-80.88,57.31),vec2(1.13,3.26)),
 WindowPane(vec4(-89.315,43.865,-86.272,43.865),vec2(.647,21.325)),
 WindowPane(vec4(-89.315,49.74,-89.315,43.865),vec2(.647,21.325)),
 WindowPane(vec4(15.512,170.899,19.235,171.465),vec2(.34,3.26)),
 WindowPane(vec4(19.235,171.465,22.628,172.672),vec2(.34,3.26)),
 WindowPane(vec4(22.628,172.672,27.064,173.101),vec2(.34,3.26)),
 WindowPane(vec4(29.612,173.101,31.06,173.101),vec2(.34,3.26)),
 WindowPane(vec4(31.06,173.101,31.06,178.712),vec2(.34,3.26)),
 WindowPane(vec4(4.33,170.71,7.722,170.971),vec2(4.388,7.124)),
 WindowPane(vec4(7.722,170.971,15.49,171.003),vec2(4.388,7.124)),
 WindowPane(vec4(15.49,171.003,19.264,172.759),vec2(4.388,7.124)),
 WindowPane(vec4(19.264,172.759,24.433,175.122),vec2(4.388,7.124)),
 WindowPane(vec4(24.433,175.122,30.805,175.338),vec2(4.388,7.124)),
 WindowPane(vec4(30.805,177.94,30.805,178.054),vec2(4.39,7.124)),
 WindowPane(vec4(30.805,178.054,32.691,178.054),vec2(4.39,7.124))
);
vec3 glaze14(vec3 base){
 vec3 lo=min(eye,P), hi=max(eye,P);
 if(lo.z>21.54 || hi.z<.34 || hi.y<43.865 || lo.y>178.8)return base;
 int mask=0;
 if(lo.z<7.39 && hi.z>5.12 && lo.x<62.65 && hi.x>50.6)mask|=1;
 if(lo.z<3.26 && hi.z>1.13 && lo.x< -70.62 && hi.x> -80.88)mask|=6;
 if(lo.z<=21.54 && hi.z>=.865){
  if(hi.x>=83.60 && lo.x<=86.44 && hi.y>=44.181 && lo.y<=50.739)mask|=7<<3;
  if(hi.x>=87.50 && lo.x<=90.34 && hi.y>=87.10 && lo.y<=93.658)mask|=7<<6;
 }
 if(lo.x< -86.272 && hi.x> -89.315 && lo.y<49.74 && hi.y>43.865 &&
    lo.z<21.325 && hi.z>.647)mask|=3<<9;
 if(hi.y>=170.6 && lo.y<=178.8 && hi.x>=4.2 && lo.x<=36.41 && lo.z<=7.3 && hi.z>=.251){
  if(lo.z<4.1)mask|=31<<11;
  if(hi.z>4.23)mask|=127<<16;
 }
 for(int i=0;mask!=0 && i<23;i++,mask>>=1){
  if((mask & 1)==0)continue;
  int idx=i<3?i+3:(i<9?(i-3)%3:i-3);
  WindowPane pane=panes[idx];
  vec2 offset=i<3 || i>=9 ? vec2(0.) : (i<6? vec2(0.,10.) : vec2(3.9,52.919));
  base=windowBand14(base,eye,P,pane.z.x,pane.z.y,pane.line.xy+offset,pane.line.zw+offset);
 }
 return base;
}

vec2 diningXY(vec2 xy){
 vec2 p=xy-vec2(-165.1,-127.6);
 return vec2(dot(p,vec2(.9971888,.0749297)),dot(p,vec2(-.0749297,.9971888)));
}

// Use projected UV footprint in both the eye and the light pass.
// A distant branch loses contrast as its leaves shrink below one texel.
float leafCutoff(vec2 st){
 vec2 w=fwidth(st);
 float span=max(w.x,w.y);
 // The denser leaf and cluster masks retain gaps when reduced to 16–64 px.
 if(mid>=74. && mid<=89.)
  return .438+.053*smoothstep(.003,.047,span)-.16*smoothstep(.105,.48,span);
 return mix(.36,.30,smoothstep(.014,.095,span));
}
void main(){
 if(mid==505.)discard;
 // Only the narrow straight cuts are integrated into the asphalt below.
 // Retain the physical frames at the drains and both raised curbs.
 if(mid==497. && P.x> -94. && P.x<65.3 && abs(P.y-33.65)<2.82){
  if(abs(P.z-.1056)<.000045 && abs(P.y-33.65)<.006)discard;
  if(abs(P.z-.1054)<.000045 && abs(P.x-crossCut(P.x,roadBay(P.x)))<.005)discard;
 }
 vec3 V=eye-P;
 float distanceTo=length(V);
 V/=distanceTo;
 vec3 n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 vec3 fN=n;
 int kind=int(T.a+.5);
 // The outer coated glazing stays visible from the yard. The window bays
 // behind it open only from the corresponding dining floor.
 if(mid>=42. && mid<=48. && eye.x> -181. && eye.x< -141. && eye.y> -144. && eye.y< -121.){
   vec2 panel=diningXY(P.xy), viewer=diningXY(eye.xy);
   bool south=abs(panel.y+14.11)<.05;
   bool north=abs(panel.y-4.76)<.05;
   bool lower=south && P.z>.82 && P.z<4.10 && eye.z>.44 && eye.z<4.22;
   bool upper=(south && P.z>5.62 && P.z<8.92 && eye.z>4.92 && eye.z<9.1)
           || ((north || south) && P.z>10.43 && P.z<13.73 && eye.z>9.48 && eye.z<13.5);
   if((lower || upper) && panel.x>(lower?-13.7:-8.08) && panel.x<(lower?21.6:17.34)
      && viewer.y> -13.96 && viewer.y<4.63 && viewer.x>(lower?-13.78:-8.2) && viewer.x<22.43)discard;
 }
 if(mirrorClip>.001 && (P.z<mirrorClip+.003 || kind==4))discard;
 vec3 c=T.rgb;
 float rough=M.z;
 float metal=max(M.w,0.);
 if(M.w== -1. && distance(P,shootZone.xyz)<shootZone.w)discard;
 if(M.w== -2. && distance(P,shootZone.xyz)>shootZone.w+.2)discard;
 float opacity=1.;
 // Only change the lighting normal. Preserve the geometric normal for occlusion.
 vec3 ddx=dFdx(P), ddy=dFdy(P);
 vec3 footprint=abs(ddx)+abs(ddy);
 float pixelSpan=max(length(ddx),length(ddy));
 float heightMM=0.;
 bool bitumen=mid==59. || mid==183.;
 bool concrete=mid>=180. && mid<=182.;
 bool stone=mid>=54. && mid<=58.;
 bool facade=mid<=11. || mid==32. || mid==33. || mid==428. || mid==429.;
 float grain=1.;
 if (M.x>=0.){
  vec2 tx=texture(maps, vec3(uv,M.x),kind==3 ? -.62 : 0.).rg;
  grain=tx.r*M.y;
  if(kind==3){
   if(tx.g<leafCutoff(uv))discard;
   // Undo coverage weighting only after mip filtering.
   grain=clamp(grain/max(tx.g,.25),.27,1.48);
  }
  else if(mid>142.5&&mid<147.5)grain=grain*grain;
  else if(mid==126.)grain=grain*grain;
  else if(mid==61.||mid==62.||mid==64.||(mid>117.5&&mid<121.5)){
   float jitter=value2(P.xy*.413)*.44+value2(P.xy*.104)*.63;
   c*=vec3(.77+jitter*.471,.78+jitter*.389,.74+jitter*.38);
   grain=mix(1.,max(.14,grain),.806);
  } else if(mid<=11.||mid==28.||mid==29.){
   float w=value2(P.xy*2.3+P.z*.117)*.69+value2(P.xy*.53+P.z*.163)*.31;
   if(mid==29.||mid==28.) w=.5+(w-.5)*1.92;
   grain*=.924+.151*w;
  }
  c*=grain;
  // Bark mottling and shallow fluting on full-sized stems, with moss near the ground.
  if(mid>=67. && mid<=69.){
   float u=P.x+P.y*.714;
   float barkA=value2(vec2(u*28.,P.z*3.1)+.96*value2(P.xy*8.4+P.z*.67));
   float barkB=value2(vec2((P.x-P.y)*6.26,P.z*3.6));
   float mottle=value2(P.xy*5.16+P.z*4.569)*.621+value2(P.xy*23.+P.z*22.1)*.379;
   float old=smoothstep(.5,.83,mottle)*smoothstep(.16,.55,barkB);
   float age=value2(P.xy*.69);
   c*=mix(vec3(.8,.68,.57),vec3(1.18,1.18,1.06),age);
   c*=.43+.71*barkA+.36*barkB;
   // Keep fine ridges visible under the shaded side of a trunk.
   float ridge=value2(vec2((P.x-.86*P.y)*96.+barkB*3.,P.z*8.64));
   float fleck=value2(vec2(P.x+P.y,P.z)*74.);
   c*=.77+.29*ridge+.17*fleck;
   c=mix(c,vec3(.296,.263,.188),.797*old);
   float root=smoothstep(.06,.55,P.z+.10*(barkB-.5));
   c*=mix(vec3(.32,.43,.27),vec3(1.),root);
   c*=mix(vec3(.79,.91,.74),vec3(1.),smoothstep(.28,.91,P.z+old*.34));
  }
  if((bitumen || concrete) && abs(n.z)>.78){
   // Use two scales of the source aggregate, with different orientations.
   vec2 xy=P.xy;
   vec2 t=mat2(.796,.605,-.605,.796)*uv*2.41+.32;
   float other=texture(maps,vec3(t,M.x)).r*M.y;
   float relief=mix(grain,other,.42);
   c*=mix(1.,clamp((relief+.14)/(grain+.14),.51,1.86),.68);
   float broad=value2(xy*.315+.57);
   float cloud=value2(xy*1.41+.9*broad);
   float streak=value2(xy*vec2(.73,6.8)+cloud*.43);
   float age=.57*broad+.32*cloud+.11*streak;
   float fine=1.-smoothstep(.006,.065,pixelSpan);
   float grit=(value2(xy*92.)-.5)*fine;
   float fleck=(value2(xy*29.3+.71)-.5)*(1.-smoothstep(.02,.089,pixelSpan));
   float chip=max(0.,fleck+grit-.40);
   float edge=0.;
   float wear=0.;
   if(mid==59. && xy.y>30.68 && xy.y<36.62 && P.z>.100 && P.z<.103){
    // Dezheng frontage. The blacktop is lighter along the worn lanes.
    float lateral=abs(xy.y-33.65+.039*(cloud-.5));
    edge=smoothstep(2.40,2.955,lateral+(.08*streak-.04));
    wear=1.-smoothstep(.068,.54,abs(abs(lateral-1.426)-.746)+.07*streak);
    float repair=1.-smoothstep(.015,.085,abs(xy.y-33.65)+.027*cloud);
    float cut=roadCuts(xy,footprint.xy);
    c*=mix(vec3(1.29,1.26,1.21),vec3(.76,.70,.62),edge)*(1.+.118*wear-.17*repair-.58*cut);
   }
   if(mid==181. && xy.x> -37. && xy.x<76. && xy.y< -32. && xy.y> -38.){
    edge=smoothstep(2.235,2.86,abs(xy.y+34.98)+.09*cloud);
    c*=mix(vec3(1.),vec3(.78,.79,.67),edge);
   }
   float bleach=smoothstep(.28,.74,age);
   c*=mix(vec3(.817,.836,.834),vec3(1.183,1.143,1.101),bleach);
   c*=1.+.178*grit+.135*fleck+(bitumen?.42:.19)*chip;
   rough=clamp(rough+.074*(cloud-.5)+.07*edge-.092*wear-.058*grit,.52,.94);
   heightMM=(bitumen?1.85:1.04)*(relief-1.)+.47*grit+.21*fleck;
  }else if(stone){
   // The plaza is laid in square slabs. Paths use narrower courses.
   float shade=value2(P.xy*.41+.11);
   heightMM=(grain-1.)*1.12;
   if(abs(n.z)>.84 && mid!=58. && mid!=57.){
    vec2 pitch=mid==54.?vec2(.6):mid==56.?vec2(.50,.25):vec2(.60,.30);
    float joint=slabJoint(P.xy,pitch,mid==54.?.006:.005,footprint.xy);
    float slab=(h2(floor(P.xy/pitch)+.324)-.5)*(1.-smoothstep(.03,.21,pixelSpan));
    float mineral=(value2(P.xy*83.)-.5)*(1.-smoothstep(.01,.04,pixelSpan));
    c*=mix(vec3(.962,.969,.984),vec3(1.027,1.001,.973),shade);
    c*=(1.+.125*slab+.146*mineral)*(1.-.53*joint);
    rough=clamp(rough+.092*slab+.15*joint-.072*shade,.38,.94);
    heightMM+=.44*mineral-2.*joint;
   }
   // Boxue's green-grey clay pavers have their own modeled joints.
   if(P.x> -90.5 && P.x< -33. && P.y>36.59 && P.y<45.7 && P.z>.108){
    if(mid==55. && P.z<.16)c*=vec3(.782,.802,.673);
    if(mid==57. && P.z<1.6)c=mix(vec3(.323,.309,.25),vec3(.421,.4,.365),smoothstep(.16,.31,P.z))*(.955+.085*shade);
   }
  }else if(facade){
   bool ceramic=mid<=3. || (mid>=7. && mid<=11.) || mid==428. || mid==429.;
   float side=1.-smoothstep(.24,.86,abs(fN.z));
   // Use the existing UVs to keep rain traces vertical even on the curved blocks.
   vec2 plane=vec2(uv.x*3.,P.z);
   float stain=value2(plane*vec2(1.37,.431));
   float trail=value2(plane*vec2(13.68,.887)+stain*.18);
   float run=smoothstep(.45,.892,stain*.53+trail*.47);
   float dust=1.-smoothstep(.145,1.14,P.z+.23*(trail-.5));
   c*=mix(vec3(1.),vec3(1.012,.999,.984)*(1.-.104*run-.118*dust),side);
   rough=clamp(rough+.047*(trail-.5)-.09*(grain-1.),.28,.94);
   if(ceramic)heightMM=(grain-1.)*(mid<4.?1.66:3.14);
   if(mid==4.){
    float quartz=(value2(plane*167.)-.5)*(1.-smoothstep(.004,.027,pixelSpan));
    c*=1.+.182*quartz;
    heightMM+=.41*quartz;
   }
   // The lower border of the Lexue hall uses cool tiles below the warm balustrades.
   if(mid==0. && P.x>38.59 && P.x<61.04 && P.y>41.49 && P.y<41.694 && P.z>3.39 && P.z<5.33)
     c*=vec3(.607,.677,.772);
  }
  if (mid==112.||mid==113.)c*=.77+.241*value2(P.xy*.57)+.119*value2(P.xy*5.53);

 }
 if(kind==3 && M.w== -2.){
  // Each physical blade carries its own UVs, midrib, veins and waxy margins.
  float wing=abs(uv.x-.5);
  float width=clamp(fwidth(uv.x),.004,.13);
  float taper=1.-.64*uv.y;
  float spine=1.-smoothstep(.004*taper,.014*taper+.66*width,wing);
  float arch=uv.y-.51*wing+.23*wing*wing-.037*(uv.x-.5);
  float sideVeins=1.-smoothstep(.009,.042+width,abs(fract(arch*(7.+arch)+.35)-.5));
  float detail=1.-smoothstep(.014,.106,width);
  float margin=smoothstep(.39,.515,wing);
  grain=.79+.2*uv.y+.1*value2(uv*vec2(18.,37.))+.11*value2(uv*vec2(5.,9.));
  c*=grain*mix(vec3(1.),vec3(.86,.915,.78),margin);
  c=mix(c,vec3(.29,.39,.094),(.53*spine+.13*sideVeins)*detail);
 }
 // Street paint shares the road grain. Fade small chips beyond their
 // pixel footprint and keep white signs and raised speed cushions intact.
 bool whiteDash=mid==1. && P.x>73. && P.x<136. && abs(P.z-.0958)<.00005;
 if((whiteDash || mid==27. || mid==60.) && P.z>.093 && P.z<.098 && abs(n.z)>.9){
  float wear=value2(P.xy*vec2(5.3,2.7));
  float grit=value2(P.xy*83.);
  float chips=smoothstep(.59,.91,.76*grit+.24*wear);
  c*=.97-.13*wear-.43*chips*(1.-smoothstep(.009,.060,pixelSpan));
  rough=mix(rough,.82,.33+.39*wear);
 }
 // Convert a sub-millimetre height field into a tangent-space slope.
 vec2 dh=vec2(dFdx(heightMM),dFdy(heightMM));
 if(bitumen || concrete || stone || facade){
  vec3 tx=cross(ddy,fN),ty=cross(fN,ddx);
  float area=dot(ddx,tx);
  vec3 slope=(tx*dh.x+ty*dh.y)*(.001*sign(area)/max(abs(area),1.e-9));
  float detail=1.-smoothstep(.016,.113,pixelSpan);
  n=normalize(fN-slope*(detail/max(1.,5.6*length(slope))));
 }
 float nl=dot(n,sunDir);
 // On two-sided leaves bias the shadow lookup towards the light,
 // including when the camera sees the underside of the leaf.
 float vis=visibility(P,kind==3&&nl<0.?-n:n,nl);
 float up=n.z*.5+.5;
 float ambient=.345+.087*up;
 vec3 indirect=mix(vec3(.256,.207,.165),vec3(.284,.376,.469),smoothstep(-.88,.91,n.z));
 vec3 direct=vec3(1.416,1.325,1.168)*max(.0,nl)*vis;
 vec3 spec=vec3(0.);
 vec3 H=normalize(sunDir+V);
 vec3 refl=reflect(-V,n);
 float nv=clamp(dot(n,V),.0,1.);
 if(kind==7){
  float t=uv.x;
  float ratio=uv.y>70.? 3.67:1.87;
  float seed=uv.y;
  if(seed>128.){
   float g=value2(vec2(t*35.1-clockT*46.61,seed*1.1));
   float v=value2(vec2(t*60.3-clockT*65.+g*4.,seed*6.19));
   if(v*.73+g*.27<.373+.395*t)discard;
   float high=pow(1.-nv,2.43);
   vec3 wet=mix(vec3(.071,.219,.228),vec3(.512,.772,.861),v*.941+high*.57);
   col=vec4(wet*(.723+g*.48)+vec3(1.11*high*g),1.);
   normal=vec4(fN*.5+.5,0.);
   return;
  }
  float flow=t*25.81-clockT*ratio*25.81+seed*11.4;
  float pulse=value2(vec2(flow*.39,seed*13.5));
  float tiny=fract(flow+sin(flow*.401+seed*3.46)*.91);
  float spray=smoothstep(.23,.905,t);
  if(seed>70.)spray=.956;
  if(tiny<(spray*.295+.194*spray*pulse) || pulse<.166*spray)discard;
  float glint=smoothstep(.38,.819,pulse);
  float flare=pow(max(.0,dot(n,normalize(V+sunDir))),6.);
  vec3 body=mix(vec3(.31,.492,.458),vec3(.93,1.184,1.416),.19+glint*.762);
  float lit=.43+.413*vis;
  if(length(P.xy-vec2(47.986,-2.024))<2.387){
   float tr=value2(vec2(t*47.-clockT*119.,seed*37.))*.7+.3*value2(vec2(t*56.+clockT*18.,seed*3.1));
   float spark=pow(max(.01,abs(dot(n,V))),6.);
   if(tr<.354)discard;
   float edge=pow(1.-nv,2.);
   vec3 flowCol=mix(vec3(.093,.107,.096),vec3(.506,.589,.654),tr);
   float bodyL=clamp(.16+(pulse-.42)*1.33+edge*.73+tr*.35,.055,1.36);
   vec3 caustic=flowCol*(bodyL*1.421+.1)+vec3(1.73*edge*glint+.712*spark*tr+flare*2.24);
   col=vec4(caustic,1.);
   normal=vec4(fN*.5+.5,0.);
   return;
  }
  vec3 fine=body*(.99+flare*5.93+3.242*smoothstep(.69,.81,pulse)+.69*(1.-nv))*lit;
  if(seed>70.)fine*=1.286;
  col=vec4(fine,1.);
  normal=vec4(fN*.5+.5,0.);
  return;
 }else if(kind==8){
  vec3 S=normalize(P-vec3(47.986,-2.024,3.238));
  float knot=.651*S.z+.915*S.y+.639*sin(S.x*2.47-S.y*.462)+.497*sin(S.z*2.47+S.x*1.33-S.y*1.43);
  knot+=.18*value2(S.yz*5.14+S.x*.19)+.073*value2(S.xy*12.528+S.z*.139);
  float band=value2(vec2(7.386*knot+1.436*value2(S.xy*9.),.416*S.z-.641*S.y));
  float irid=value2(vec2(68.4*knot+1.476*value2(S.xy*23.),S.z+.483*S.y));
  vec3 vein=mix(vec3(.178,.069,.073),vec3(.681,.217,.159),smoothstep(.123,.703,band));
  vein=mix(vein,vec3(.172,.082,.052),smoothstep(.76,.892,irid)*.705);
  c=mix(vein,vec3(.567,.185,.145),.498)*(.471+.719*grain)*vec3(1.021,.729,.699);
  vec3 blue=firmament(refl,2.66);
  vec3 ve=mix(vec3(.026,.049,.028),blue,smoothstep(.1,.441,refl.z));
  if(reflecting==1)ve=mix(ve,probe(P,refl,1.6,blue),.838);
  spec=ve*(.145+.454*pow(1.-nv,3.3))+vec3(1.,.897,.773)*pow(max(.0,dot(n,H)),177.)*vis;
 }else if(kind==3){
  // Broad diffuse lobe for groups of leaves with varied orientations.
  // Thin backlit leaves carry warmer transmitted light into the canopy.
  float frontLit=max(nl,0.);
  float behind=max(-nl,0.);
  float forward=pow(max(.0,dot(-V,sunDir)),5.);
  float patchLight=value2(P.xy*1.53+P.z*2.03);
  float tissue=smoothstep(.44,1.28,grain);
  vec3 warm=vec3(1.13,1.17,.72);
  vec3 trans=warm*(.53+.73*forward)*(.72+.45*tissue);
  direct=(vec3(1.27,1.29,1.07)*(.28+.72*frontLit)+trans*behind)*vis;
  indirect=mix(vec3(.166,.201,.135),vec3(.241,.312,.295),up);
  c*=mix(vec3(.73,.81,.83),vec3(1.19,1.13,.94),patchLight);
   if(mid>=74. && mid<=89.){
    // Vary tint across whole boughs, with softer shading within a leaf spray.
    float flush=value2(P.xy*.218+P.z*vec2(.17,-.12));
    float tip=smoothstep(.08,.96,uv.y);
    c*=mix(vec3(.78,.88,1.17),vec3(1.13,.98,.87),flush);
    c*=.81+.21*tip+.11*tissue;
    direct=mix(direct,vec3(.84,.88,.71)*vis,.42);
    indirect=mix(indirect,vec3(.192,.244,.225),.38);
   }
   spec=vec3(M.w== -2. ? .098 : .042)*pow(max(.0,dot(n,H)),24.)*frontLit*vis*(.47+tissue);
 }else if(kind==1){
  // Glazing: variations in panel flatness, sky, ground and drapery
  float f=pow(1.-nv,4.5);
  bool gymGlass=mid>=42. && mid<=48. && P.x> -39.30 && P.x< -36.8 &&
                P.y> -26. && P.y<21. && P.z<18.4;
  float highBay=smoothstep(4.25,10.6,P.z);
  if(gymGlass)c*=mix(vec3(.43,.53,.71),vec3(.67,1.095,1.24),highBay);
  float pane=hash3(vec3(floor(dot(P,vec3(1.,1.,0.))*.737),floor(P.z*.682),mid));
  vec3 r=normalize(refl+.022*(pane-.5)+.004*sin(P*1.592));
  vec3 env=firmament(r,2.79)*.72;
  float horizon=clamp(.29-P.z*.008,.035,.292)+.08*value2(r.xy*19.);
  vec3 lower=mix(vec3(.043,.056,.053),vec3(.138,.163,.162),.15+pane*.83);
  env=mix(lower,env,smoothstep(horizon-.026,horizon+.021,r.z));
  if(reflecting==1){
   vec3 g=probe(P,r,1.28,firmament(r,1.7)*.84);
   env=mix(env,g,exp(-pow(length(P-probeOrigin)/71.,2.))*.942);
  }
  float curtains=smoothstep(48.5,49.,mid);
  float stripe=.901+.081*sin((P.x+P.y)*37.1);
  c*=mix(1.,stripe,curtains);
  spec=env*(vec3(.276,.321,.353)+f*vec3(.39,.51,.52))*(.695+.341*vis)*(1.-.66*curtains);
  if(gymGlass)spec*=mix(vec3(.55,.68,.83),vec3(.77,1.06,1.21),highBay);
  direct*=.217;
  indirect*=.763;
 }else if(kind==4){
  bool isLake=(P.x< -92.&&P.x> -144.&&P.y>82.&&P.y<121.);
  bool inRing=distance(P.xy,vec2(2.196,-2.024))<6.53;
  bool isCourt=(P.x>29.61&&P.x<58.1&&P.y> -8.62&&P.y<4.31);
  vec2 w=P.xy;
  vec2 longW=vec2(value2(w*vec2(2.1,10.2)+clockT*.31)-.5,value2(w*vec2(8.1,2.7)-clockT*.25)-.5);
  vec2 wave=vec2(value2(w*vec2(17.2,38.1)-clockT*.47)-.5,value2(w*vec2(46.1,11.4)+clockT*.57)-.5);
  wave=longW*.78+wave*.38;
  float froth=0.;
  float ripple=0.;
  // The five sprays share the same reference line as the Blender cylinders.
  if(isCourt && abs(P.x-56.084)<2.3 && abs(P.z-.437)<.05){
   float nearest=clamp(round((P.y+6.342)/2.159),0.,4.);
   vec2 d=vec2(P.x-56.084,P.y+6.342-nearest*2.159);
   float rr=length(d);
   float delta=rr-.85;
   float v=sin(delta*69.-clockT*19.+value2(P.xy*14.)*1.37);
   float agitation=exp(-abs(delta)*4.27);
   wave+=d/max(.01,rr)*v*.83*agitation;
   float v2=value2(P.xy*63.+clockT*1.85);
   float c2=value2(P.xy*22.-clockT*1.22);
   float impact=delta+.062*(v2-.5)+.159*(c2-.5);
   froth=(.05+.99*v2)*(.471+c2)*exp(-impact*impact*51.8);
   ripple=agitation*(.56*v+.24);
  }
  if(isCourt&&abs(P.x-47.986)<2.7){
   vec2 d=P.xy-vec2(47.986,-2.024);
   float rr=length(d);
   float dr=rr-(P.z>2.?.71:P.z>1.?.91:1.153);
   float spl=pow(.5+.5*cos(atan(d.y,d.x+.0001)*16.),4.)*.94;
   froth+=exp(-dr*dr*73.)*spl*value2(P.xy*47.+clockT*2.3);
   wave+=d/max(.01,rr)*sin(48.*dr-clockT*17.)*.43*exp(-abs(dr)*3.21);
  }
  if(isLake){
   wave+=vec2(.091*sin(53.*w.x+2.4*w.y-clockT*1.6),.063*sin(72.*w.y+3.3*w.x-clockT*1.8));
  }
  if(inRing){
   vec2 dp=P.xy-vec2(2.196,-2.024);
   wave*=.416;
   wave+=dp/max(.01,length(dp))*.17*sin(length(dp)*28.-clockT*2.02);
  }
  n=normalize(n+vec3(wave*(isLake?.057:isCourt?.108:.069),0.));
  vec3 r=reflect(-V,n);
  float fr=.049+.76*pow(1.-max(.009,dot(n,V)),4.);
  vec3 sky=firmament(r,2.3);
  vec3 env=mix(vec3(.062,.105,.079),sky*.72,smoothstep(.015,.39,r.z));
  if(reflecting==1)env=mix(env,probe(P,r,isLake?1.62:1.27,sky),exp(-pow(length(P-probeOrigin)/44.,2.)));
  if(planeHeight>.01 && abs(planeHeight-P.z)<.021 && fN.z>.94){
   vec2 st=gl_FragCoord.xy/viewportPx+wave*vec2(.013,.028)*clamp(19./distanceTo,.36,1.26);
   float margin=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
   vec4 ref=reflectedPixel(clamp(st,.0001,.9999));
   vec3 found=ref.rgb+max(0.,1.-ref.a)*sky*.71;
   env=mix(env,found,smoothstep(.0001,.025,margin));
  }
  spec=env*((isLake?.253:isCourt?.142:.094)+fr)*mix(.69,1.,max(fN.z,0.));
  if(P.z<-.8){spec*=vec3(.296,.357,.154);c*=vec3(.87,1.063,.79);}
  direct*=isLake?.33:.54;
  c*=.676+wave.x*.32+ripple*.74;
  if(inRing){c*=vec3(.408,.314,.362);spec*=1.34;}
  if(isLake)c*=vec3(.683,.984,.661);
  if(mid==66. && P.x>49.)c*=vec3(1.043,1.142,.834);
  float sparkle=pow(max(0.,dot(r,sunDir)),424.)*vis*2.7;
  spec+=vec3(.753,.987,1.033)*froth*(.44+.89*vis)+vec3(1.,.98,.86)*sparkle;
 }else{
  vec3 tint=mix(vec3(1.),c,metal);
  float fresnel=pow(1.-nv,5.);
  float ph=pow(max(dot(n,H),0.),min(817.,2./max(.001,pow(rough,3.71))));
  float sheen=ph*vis*(.04+.062*(1./max(.04,rough*rough)));
  spec=tint*sheen*max(0.,nl);
  if(bitumen || concrete || stone){
   // Broad sky sheen on worn aggregate, strongest at a low viewing angle.
   float skyFill=smoothstep(.12,.63,n.z);
   float amount=(bitumen?.021:concrete?.015:.019)*skyFill;
   spec*=bitumen?.39:.59;
   spec+=vec3(.73,.841,.96)*amount*(.24+1.62*fresnel)*(.24+.76*vis);
  }else if(kind==2){
   float edge=.09+.77*fresnel;
   vec3 sky=mix(vec3(.139,.124,.092),min(firmament(refl,5.),vec3(2.36)),smoothstep(.018,.23,refl.z));
   if(reflecting==1 && metal>.3){
    vec3 re=probe(P,refl,rough*6.2,sky);
    sky=mix(sky,re,exp(-pow(length(P-probeOrigin)/51.,2.))*.847);
   }
   spec+=tint*sky*(.537*metal+edge);
   if(mid==21.)spec*=vec3(1.045,.741,.337);
   if(mid==21.||mid==22.){
    c*=.842;
    spec+=tint*(.071+.16*(n.z*.5+.5))*vis;
   }
  }
 }
 float openness=skyLight(P,kind==3?vec3(0,0,1):n);
 float access=mix(.137,1.,openness);
 // Local coordinates for Wanyou, the teaching blocks and the library.
 vec2 northXY=P.xy-vec2(0.,10.);
 if(northXY.y>36.9 && northXY.y<92.4 && P.z<4.5 && (P.x< -27. || P.x>27.) && P.x<85. && P.x> -86.){
  float t=smoothstep(36.9,41.1,northXY.y)*(1.-smoothstep(3.98,4.5,P.z));
  access*=mix(1.,.539,t*(1.-smoothstep(.31,.78,openness)));
 }
 if(kind==3) access=mix(.29,1.,openness);
 if(kind==6) access=1.;
 bool grassBlade=mid>129.5&&mid<137.5;
 if(grassBlade){
  access=mix(.35,.96,openness);
  direct=vec3(1.173,1.125,.773)*(.61+.39*abs(nl))*vis;
  indirect=vec3(.31,.384,.348);
 }
 // Continuous patches of dried grass across both the turf and individual blades.
 if(grassBlade||(mid>=61.&&mid<=63.)||(mid>=118.&&mid<=121.)){
  float meadow=value2(P.xy*.67+vec2(2.5,-.7));
  float tufts=value2(P.xy*4.7);
  float dry=smoothstep(.42,.79,meadow*.62+tufts*.38);
  c*=mix(vec3(.83,.89,.91),vec3(1.43,1.07,.77),dry);
  c*=.86+.24*tufts;
 }
 if(mid>=418.5&&mid<421.5){
  float oxide=value2(P.xy*26.53+P.z*16.12);
  float scuff=value2(P.zy*129.43+P.x*72.08);
  float grain2=value2(P.xz*250.72+P.y*42.4);
  float w=.019*scuff+.021*grain2-.019;
  vec3 nn=normalize(n+vec3(w,w*.48,-w*.44));
  vec3 rr=reflect(-V,nn);
  float sheen=pow(max(.0,dot(nn,normalize(V+vec3(.32,.64,.746)))),10.75);
  float top=pow(max(.0,dot(nn,normalize(V+vec3(-.28,-.19,.91)))),5.);
  float r=.047*pow(1.-nv,3.);
  access=.296+.704*access;
  c*=vec3(.853,.825,.915)*(.627+.311*oxide+.208*scuff+.148*grain2);
  spec=vec3(.121,.135,.166)*(.766*sheen+top*.558+r)*(.401+scuff*.586+.417*grain2);
  spec+=vec3(.034,.035,.039)*smoothstep(.23,.86,rr.z)*(.118+oxide*.44);
 }
 if(P.x>11. && P.x<58.18 && abs(P.y+2.024)<17.921){
  float edge1=abs(P.y+2.024);
  if(P.z<3. && kind!=3 && edge1>6.4){
   float w=smoothstep(6.4,7.32,edge1);
   indirect+=vec3(.056,.074,.073)*w;
   access=mix(access,access*.527+.473,w);
   if(P.z<.26 && edge1>8.94&&edge1<11.986 && abs(n.z)>.8){
     c*=vec3(.759,.971,.876)*(.906+.202*value2(P.xy*6.184));
   }
  }
  if(P.z<1.8 && edge1<8.948 && abs(n.z)<.6 && P.z>.24 && P.x>28.4 && (mid==2.||mid==3.||mid==4.)){
   c*=vec3(1.137,.967,1.044);
  }
 }
 if(mid==125. || mid==127.) access=.53+.47*access;
 if(northXY.y>42.&&northXY.y<91.&&abs(P.x)<31.&&P.z<25.52){
  float fill=smoothstep(41.,55.,northXY.y)*(1.-smoothstep(81.,92.,northXY.y))*(1.-smoothstep(15.,32.,abs(P.x)));
  indirect+=vec3(.197,.234,.242)*fill*clamp(.75+.41*n.z,.0,1.);
  access=mix(access,.607+access*.393,fill);
 }
 if(northXY.y>149. && northXY.y<211. && P.x>-23. && P.x<45. && P.z<25.){
   vec2 dg=northXY-vec2(-10.682,153.36);
   vec2 r=vec2(.97719*dg.x+.21237*dg.y, -.21237*dg.x+.97719*dg.y);
   if(P.z < -.03 && r.x>-3.998 && r.x<52.842 && r.y>-.5 && r.y<31.72){
     float fill=1.-smoothstep(2.72,3.24,abs(r.x));
     float ext=fill*(1.-smoothstep(18.6,25.5,r.y))*smoothstep(-4.72,-2.98,P.z);
     vec2 delta=vec2(mod(r.x-.412+3.01,6.02)-3.01,mod(r.y-4.355+3.736,7.439)-3.719);
     float lamps=exp(-dot(delta*vec2(.462,.53),delta*vec2(.462,.53)));
     vec3 under=vec3(.246,.262,.277)*(.771+.413*max(n.z,0.)+.273*max(-n.z,0.));
     indirect=mix(under+vec3(.356,.331,.304)*lamps*(1.+n.z*.25),indirect,ext);
     access=max(access,.582+.248*lamps);direct*=ext;spec*=.58+.42*ext;
   }else if(northXY.y>158.8&&P.z>0. && P.x> -8.19 && northXY.y<204.9){
     float band=smoothstep(158.9,163.2,northXY.y)*(1.-smoothstep(23.6,24.1,P.z));
     float q=smoothstep(-8.,-4.,P.x)*(1.-smoothstep(39.3,42.5,P.x));
     indirect+=band*q*vec3(.365,.309,.264)*clamp(.73+n.z*.404,.32,1.2);
     access=mix(access,.594+.406*access,q*band*.785);
     if(P.x>7.77&&P.x<31.061&&northXY.y<175.63&&P.z>.267&&P.z<.329 && abs(n.z)>.81){
      // Grey semi-polished library floor. Diffuse ceiling light and blurred internal reflections.
      c*=vec3(.483,.514,.517)*(.911+.127*value2(northXY*21.));
      vec3 rr=reflect(-V,n);
      vec3 ambientRoom=vec3(.22,.22,.198)*(.461+.539*rr.z);
      if(reflecting==1)ambientRoom=mix(ambientRoom,probe(P,rr,3.1,ambientRoom),.682);
      spec+=ambientRoom*(.136+.288*pow(1.-nv,4.3));
     }
     if(P.z>=8.23&&P.z<16.1&&northXY.y>169.964&&northXY.y<178.341&&P.x>11.37&&P.x<25.76){
      float q=clamp((northXY.y-171.)*.233,.0,1.)*smoothstep(11.5,16.,P.x);
      indirect*=vec3(.559,.492,.432)+vec3(.527,.486,.417)*q;
      if(P.z>15.1&&kind!=5)c*=.326;
     }
   }
 }
 if(northXY.y>155. && northXY.y<202. && P.x>-12. && P.x<44. && P.z>0.){
   float first=smoothstep(159.1,164.1,northXY.y)*(1.-smoothstep(167.,173.8,northXY.y));
   if(P.z<7.911 && P.x>5.001){
      float e=smoothstep(18.,26.,P.x);
      float damp=first*(.113+e*.408);
      indirect*=vec3(1.-damp,1.-.947*damp,1.-.884*damp);
      access*=1.-.39*damp;
      if((eye.y-10.)<160.) spec*=1.-.26*damp;
      if(kind==5) c*=vec3(2.12,1.931,1.539);
   }
   // Light reflected by the grey floor and the suspended ceiling in the lift lobby.
   if(P.z>8.174 && P.z<12.187 && northXY.y>167. && northXY.y<196. && P.x>-4.6&&P.x<32.7){
      float e=smoothstep(168.32,171.86,northXY.y)*(1.-smoothstep(191.44,196.,northXY.y));
      float shade=e*(1.-smoothstep(11.15,13.14,P.x)*.4);
      indirect*=vec3(1.-.275*shade,1.-.216*shade,1.-.096*shade);
      if(P.z<8.254 && n.z>.87){
        vec2 tiles=abs(fract(northXY/.921)-.5);
        float seam=smoothstep(.496,.499,max(tiles.x,tiles.y));
        float d=value2(floor(northXY/.921)*7.782);
        c*=vec3(.391,.437,.477)*(.962+.112*d)*(1.-.464*seam);
        if(reflecting==1){
          vec3 rr=reflect(-V,n);
          vec3 env=probe(P,rr,3.28,vec3(.252,.236,.212));
          spec+=min(env,vec3(1.))*(.069+.363*pow(1.-nv,4.332));
        }
      }
      if(P.z>11.342&&P.z<11.683 && kind!=5 && mid!=0.)c*=vec3(.601,.638,.688);
      if(kind==5)c*=1.54;
   }
   if(mid==428. && P.z<8.56 && northXY.y<165.5){
     c=mix(c,vec3(.511,.186,.129),.464);
     c*=1.-.21*(1.-smoothstep(.422,.514,abs(fract(P.z*8.57)-.5)))*.067;
   }
 }
 if(mid==58. && P.x>17.9&&P.x<54.11&&abs(P.y+2.024)>6.81&&abs(P.y+2.024)<9.075&&P.z<2.231){
   float g=value2(P.xz*54.12+P.y*33.799);
   float k=value2(P.zy*144.682+P.x*104.73);
   float j=value2(P.xy*321.521+P.z*219.91);
   vec3 rock=vec3(.343,.325,.32)*(.515+.39*g+.227*k+.312*j);
   rock*=.769+.292*smoothstep(.192,.283,k);
   c=mix(c,rock,.889);
   spec*=.674;
 }
 if(abs(P.y+2.024)<6.417&&abs(P.x-49.54)<3.38&&P.z>1.057&&P.z<6.32&&(mid==67.||mid==68.)){
   c=mix(c,vec3(.253,.251,.237),.577);access=.47+.53*access;
 }
 if(abs(P.y+2.024)<2.023&&abs(P.x-47.986)<1.941&&P.z<4.1){
  if(mid==156.){c*=vec3(1.113,1.096,1.089);spec*=1.136;}
  if(mid==158.||mid==157.) c*=vec3(.602,.568,.578);
  if(kind==8) c*=vec3(1.072,1.137,1.118);
 }
 // Court skylights run along the ridge. Limit the reflected light to the inside of the arena.
 if(P.x> -99.21&&P.x< -52.1&&abs(P.y+2.65)<25.89&&P.z>.191&&P.z<23.4){
   vec2 court=P.xy-vec2(-73.16,-2.65);
   float bank=exp(-court.y*court.y*.00486)*exp(-court.x*court.x*.0023);
   float fade=smoothstep(-99.21,-98.38,P.x)*(1.-smoothstep(-53.07,-52.1,P.x));
   float fill=fade*(.78+.395*bank);
   access=mix(access,.346+.654*access,fade);
   indirect+=vec3(.283,.326,.408)*fill;
   if(P.z<.28&&n.z>.8){
     c*=vec3(1.04,1.186,1.32);
     spec+=vec3(.174,.188,.19)*(.23+.77*pow(1.-nv,2.))*fill;
   }
   if(P.z>16.3&&court.x> -14.34&&court.x<12.957&&abs(court.y)<5.954&&n.z< -.82){
     float strip=abs(mod(court.y+2.5235,5.047)-2.5235);
     spec+=vec3(.675,.771,.839)*(1.-smoothstep(.73,.887,strip));
   }
 }
 // Warm pendants in the first floor dining room. Table spacing and timber coffers are in the Blender mesh.
 if(P.x< -141. && P.x> -181. && P.y< -114. && P.y> -142. && P.z>.409 && P.z<4.28){
  vec2 uv19=diningXY(P.xy)+vec2(13.76,12.394);
  float area=smoothstep(-.06,.48,uv19.x)*(1.-smoothstep(35.79,36.4,uv19.x))*smoothstep(-.1,.27,uv19.y)*(1.-smoothstep(15.94,16.43,uv19.y));
  vec2 p19=mod(uv19-vec2(22.85,2.37)+vec2(1.613,1.57),vec2(3.226,3.14))-vec2(1.613,1.57);
  float lights=.83+.32*exp(-dot(p19,p19)*.62);
  float glow=lights*area;
  indirect+=vec3(.384,.286,.202)*glow*(.86+.14*abs(n.z));
  access=mix(access,.53+.47*access,area);
  if(P.z<.469 && n.z>.94){
   c*=vec3(1.034,1.019,1.);
   spec+=vec3(.15,.126,.09)*area*(.43+.57*pow(1.-nv,2.));
  }
  if(uv19.x>20.94&&P.z>3.51&&P.z<4.163&&kind!=5){
    c*=vec3(.769,.81,.832)*(.943+.077*value2(uv19*vec2(2.,47.)));
  }
  if(P.z<.478&&n.z>.93)c*=vec3(.881,.87,.844);
  if(kind==5)c*=vec3(1.128,.89,.733);
 }
 // South kitchen and upper dining rooms, inside the surveyed facade.
 if(P.x> -188. && P.x< -141. && P.y> -144. && P.y< -121. && P.z>.42 && P.z<13.41){
   vec2 room=diningXY(P.xy);
   if(P.z<4.12 && room.x< -13.6 && room.x> -21.8 && room.y> -12.3 && room.y<3.9){
     indirect+=vec3(.413,.439,.453);
     access=.48+.52*access;
   }
   float rightEdge=P.z<4.3?22.38:(room.y< -6.3 || P.z>9.3?17.34:22.38);
   if(P.z>4.98 && room.x> -8.12 && room.x<rightEdge && room.y> -13.96 && room.y<4.63){
     float skyFill=smoothstep(3.5,9.35,abs(room.y+4.675));
     indirect+=vec3(.37,.293,.212)+vec3(.098,.159,.205)*skyFill;
     access=.46+.54*access;
     if(kind==5)c*=vec3(1.12,.94,.782);
   }
   if(n.z>.94 && (abs(P.z-.448)<.007 || abs(P.z-5.009)<.007 || abs(P.z-9.67)<.007)
      && room.x>(P.z<1.?-13.7:-8.08) && room.x<rightEdge
      && room.y>(P.z<1.?-12.3:-13.9) && room.y<(P.z<1.?3.94:4.61)){
     vec2 grout=abs(fract(room/.85)-.5);
     c*=1.-.15*smoothstep(.49,.5,max(grout.x,grout.y));
     spec+=vec3(.079,.066,.052)*pow(1.-nv,2.);
   }
 }
 // Diffuse illumination in the reading area and softer reflection at low angles on stoneware.
 if(P.x>6.9 && P.x<31.91 && northXY.y>166. && northXY.y<181. && P.z>4.221 && P.z<7.961){
  vec2 cell=mod(northXY+vec2(.38,.246),vec2(3.315,2.12))-vec2(1.658,1.06);
  float fill=.83+.24*exp(-dot(cell,cell)*.709);
  indirect+=vec3(.163,.173,.174)*fill;
  access=.277+.723*access;
  if(P.z<4.27 && n.z>.79){
   vec2 edge=abs(fract(northXY/.89)-.5);
   c*=vec3(.44,.457,.445)*(.952+.09*value2(northXY*20.))*(1.-.143*smoothstep(.492,.499,max(edge.x,edge.y)));
   spec+=vec3(.11,.107,.102)*(.29+.71*pow(1.-nv,3.));
  }
  if(mid==26.)c*=vec3(.975,1.19,1.73);
 }
 // Recessed fittings and soft daylight in the teaching rooms.
 if(northXY.y>36.9&&northXY.y<47.35&&((P.x>50.2&&P.x<63.&&P.z>4.1&&P.z<8.18)||(P.x> -81.4&&P.x< -70.&&P.z<4.11))){
   float daylight=1.-smoothstep(37.,45.,northXY.y);
   indirect+=vec3(.283,.351,.375)*(.764+daylight*.48);
   access=.395+.605*access;
   if(mid==24.) c*=vec3(.214,.248,.25);
   if(kind==5)c*=vec3(.907,1.06,1.356);
 }
 // Cove strips in the trophy wall, with a vertical fall-off at each shelf.
 if(P.x> -51.48&&P.x< -49.47&&P.y> -12.82&&P.y<12.66&&P.z<3.78){
   float along=smoothstep(-12.82,-10.6,P.y)*(1.-smoothstep(10.7,12.66,P.y));
   float glow=(.64+.42*smoothstep(.12,.81,fract((P.z-.119)*1.33)))*along;
   indirect+=glow*vec3(.461,.318,.154);
   access=mix(access,.432+.568*access,glow);
 }
 // Brass faces on the raised bilingual inscription shaded by the street trees.
 if(P.x>81.34&&P.x<81.69&&P.y>16.48&&P.y<28.09&&P.z>1.653&&P.z<3.857 && abs(n.x)>.13){
   if(mid==110.||mid==109.||mid==21.||mid==22.||mid==14.){
    float polish=pow(max(dot(n,normalize(V+vec3(.882,.361,.329))),0.),11.);
    c=mix(c,vec3(.939,.675,.236),.737);
    spec+=vec3(.428,.294,.094)*(.4+.6*polish)*abs(n.x);
    access=.64+.36*access;
   }
 }
 if(P.x > -60. && P.x < -15. && northXY.y>113. && northXY.y<138. && P.z>3.73 && P.z<7.25){
  float radius=length(northXY-vec2(26.38,-15.5));
  if(radius>154.93 && radius<158.52){
    indirect+=vec3(.391,.282,.178);
    access=.411+.589*access;
  }
 }
 // Light reflected from the open plaza reaches the stair cheeks and
 // the first bays of the covered walk. Fade into the unlit passage.
 if (P.x > -34. && P.x < -23. && P.y > 82. && P.y < 98. && P.z < 3.93) {
    float entry=smoothstep(82.,88.3,P.y)*(1.-smoothstep(91.58,98.,P.y));
    entry*=smoothstep(-34.,-31.47,P.x)*(1.-smoothstep(-26.,-23.,P.x));
    entry*=1.-smoothstep(3.03,3.93,P.z);
    float east=smoothstep(-30.68,-26.47,P.x);
    float reflectance=entry*mix(.46,1.,east);
    indirect+=vec3(.373,.378,.417)*reflectance*(.87+.20*n.z);
    access=mix(access,.64+.36*access,reflectance);
    // Warm ceramic trim at the foot of the return stair. Reflectance on
    // the shaded tiled return is lower than on the polished floor.
    if (P.z < .23 && n.z>.73 && P.x < -30.27 && P.x > -30.89)
       indirect+=vec3(.43,.36,.31)*entry;
    if (mid==0. && P.y>91.48 && P.x> -27.52 && n.y<-.8)
       indirect*=vec3(.804,.755,.692);
 }
 // The west walk is open to a strip of planting on both sides.
 // Cool skylight reaches the horizontal tiles through the railings.
 if (P.x > -31.6 && P.x < -26.6 && P.y > 55. && P.y < 87. && P.z < 3.84) {
    float strip=smoothstep(55.,61.,P.y)*(1.-smoothstep(83.3,87.,P.y));
    float low=strip*(1.-smoothstep(.65,3.84,P.z));
    float flank=mix(.36,.54,clamp(n.z,0.,1.));
    if (n.z < .28 && (mid==0. || P.x < -30.54)) flank=.75;
    if (n.z > .7 && P.z > .53 && P.x > -27.46) flank=.25;
    indirect+=vec3(.19,.245,.295)*low*flank;
    access=mix(access,.55+.45*access,low*flank);
    if (mid==7.) c*=mix(vec3(1.),vec3(.65,.77,.92),strip);
    if (mid==0.) indirect+=vec3(.013,.044,.098)*strip;
    if (P.z<.22 && n.z>.73) indirect*=mix(vec3(1.),vec3(1.,.961,.923),strip);
    if (P.x < -30.54 && P.z < .78 && abs(n.z)<.23) indirect+=vec3(.26,.28,.28)*strip;
 }
 // Diffuse skylight over the pale granite, attenuated under the canopy.
 if (mid==54. && P.z>.79 && P.z<.84 && n.z>.8 && abs(P.x)<26.2 && P.y>53.9 && P.y<91.75)
    indirect+=vec3(.275,.272,.316)*(1.-smoothstep(84.,91.7,P.y));
 // The open ends of the two door recesses receive diffuse daylight.
 if (abs(P.x) > 10.4 && abs(P.x) < 15. && P.y > 87. && P.y < 94. && P.z < 4.) {
    float portico=(1.-smoothstep(1.1,2.28,abs(abs(P.x)-12.70)))*
      smoothstep(87.,90.3,P.y)*(1.-smoothstep(91.3,94.,P.y));
    indirect+=vec3(.201,.235,.257)*portico;
    access=mix(access,.51+.49*access,portico);
 }
 vec3 bounce=mix(vec3(1.18,.905,.734),vec3(1.),openness);
 // Daylight reflected off the pale granite stairs travels under the
 // open front of Dezheng Hall. Let this fill fall off into the corridor.
 if(abs(P.x)<8.2 && P.y>38.3 && P.y<54. && P.z<8.7 && kind!=3){
  float edge=1.-smoothstep(3.64,5.56,abs(P.x));
  float mouth=edge*smoothstep(38.3,41.15,P.y)*(1.-smoothstep(47.2,53.,P.y))*(1.-smoothstep(7.24,8.1,P.z));
  float soffit=smoothstep(.27,.8,-fN.z);
  float stoneFace=mid==4.?1.:0.;
  float fill=mouth*(.71+.29*abs(fN.z))*(1.-.75*vis*max(0.,nl));
  bounce=mix(bounce,vec3(1.022,1.,.97),fill);
  access=mix(access,.54+.46*access,fill);
  indirect+=vec3(.089,.108,.134)*fill+vec3(.047,.084,.112)*soffit*fill;
  if(mid==55.)indirect+=vec3(.231,.218,.243)*fill;
  if(mid==4.)indirect+=vec3(.045,.004,-.026)*fill;
  if(mid==1. && P.z>3.28)c=mix(c,vec3(.816,.831,.823),soffit*mouth);
  c*=mix(vec3(1.),vec3(1.08,1.12,1.127),mouth*stoneFace);
  // Gilded lettering catches the bright opening even when in shade.
  if(mid==21.){
   float frontFace=smoothstep(.14,.96,-fN.y);
   float glint=pow(max(.0,dot(refl,normalize(vec3(.19,-1.,-.16)))),8.);
   float metalBrush=.917+.116*value2(vec2(P.x*7.,P.z*59.));
   spec+=mouth*vec3(.428,.204,.012)*(.17+.59*frontFace+.61*glint)*metalBrush;
  }
  if(mid==14.)spec+=vec3(.024,.011,.008)*mouth;
  if(mid==4. && abs(P.x)>3.75 && P.y<40.6){
   float pier=smoothstep(3.75,4.11,abs(P.x))*(1.-smoothstep(5.1,5.5,abs(P.x)));
   direct*=mix(vec3(1.),vec3(.77,.80,.89),pier);
  }
 }
 // Thin bracts pass warm light through the flowered skywalk.
 if((mid==73. || mid==423. || mid==424.) && P.x> -31.7 && P.x< -26.1 &&
    P.y>22.45 && P.y<40.1 && P.z>4.56 && P.z<5.87){
  indirect+=vec3(.225,.125,.139)*(.59+.41*abs(nl));
  access=mix(access,.88,.44);
 }
 if(bitumen || concrete){
  // A dry, low-angle reflection from the opening in the tree canopy.
  float grazing=pow(1.-nv,3.7)*smoothstep(.55,.95,fN.z);
  float antiSun=pow(max(0.,dot(refl,sunDir)),11.);
  spec+=grazing*(.31+.69*openness)*(vec3(.023,.032,.041)+vec3(.132,.105,.076)*antiSun*mood);
 }
 direct*=mix(vec3(1.),vec3(1.384,1.038,.675),mood);
 indirect*=mix(vec3(1.),vec3(1.08,.981,.937),mood);
 vec3 colour=c*(indirect*access*bounce+direct)+spec*(kind==4?1.:mix(.59,1.,openness));
 if(mid==127.)colour+=vec3(.124,.134,.151);
 if(mid==13.)colour+=vec3(.058,.004,.003);
 if(kind==3)colour*=vec3(.993,.929,1.);
 if(kind==1 && mid>41.5 && mid<48.5)colour=colour*vec3(.94,1.013,1.067)+vec3(.001,.006,.011);
 if((mid==29.||mid==28.)&&n.z>.68) colour*=vec3(.788,.769,.75)*(.89+.189*value2(P.xy*.336));
 if(kind==5) colour+=2.16*c;
 if(kind==6) colour+=vec3(.931,1.01,1.063)*1.043;
 if(mid==111.){
  float angle=atan(northXY.y-149.09,P.x-47.45)*17.;
  vec2 a=vec2(angle,P.z*.92);
  float marks=value2(a+value2(a*.36)*.247)*.48+value2(a*vec2(4.4,.617))*.38+.14*value2(a*vec2(13.,2.));
  float patina=(1.-smoothstep(22.41,27.8,P.z));
  colour=(colour+vec3(.045))*mix(vec3(1.),vec3(.82,.766,.665),patina*patina*(.3+marks));
  colour*=.993-.19*smoothstep(.49,.827,marks)*patina;
 }
 if(facade && fN.z<-.83)colour*=vec3(.927,.956,.992);
 if(mid==10.)colour*=vec3(.931,.918,.921);
 if(mid==126.){
  vec2 st=vec2(P.x+P.y,P.z);
  float veins=value2(st*5.5)*.43+.571*value2(st*1.14);
  float v=.83+.461*veins+.174*value2(st*68.);
  colour=colour*v*vec3(1.15,1.129,1.078);
 }
 if(mid==128.)colour*=vec3(1.23,1.26,1.292);
 if(kind==0&&n.z<.8&&P.z<1.23&&P.z>.02)colour*=.823+.177*smoothstep(.042,.87,P.z);
 if(mid>=143.&&mid<=147.) colour*=vec3(.775,.793,.832);
 if(P.x>-.4&&P.x<3.523 && northXY.y>154.48&&northXY.y<157.55&&P.z>.915&&mid==13.)colour=colour*vec3(1.519,.637,.869)+vec3(.103,.002,.003);
 colour=glaze14(colour);
 col=vec4(min(colour,vec3(9.8)),1.);
 normal=vec4(fN*.5+.5,((mid>129.5&&mid<137.5)||kind==3?.24:(kind==6?.23:(kind==1?.63:1.))));
}
