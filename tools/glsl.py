"""同一套 Blender 材质移植到 WebGL 2。预计算半球遮挡，日照用双层深度图。"""

from pathlib import Path

src = Path(__file__).resolve().parents[1] / "tour/gl"


def text(s):
    return (src / s).read_text("utf-8-sig")


def es(s):
    return s.replace(
        "#version 330",
        """#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DArray;
precision highp sampler2DShadow;""",
    )


def sky(s):
    return s.replace(
        "return textureLod(skyTex,st,lod).rgb;",
        "vec3 raw=textureLod(skyTex,st,lod).rgb;raw*=raw;return raw/max(vec3(.034),1.-raw);",
    )


def patch(s, p, q, r):
    return s[: s.index(p)] + r + "\n" + s[s.index(q, s.index(p)) :]


def getgl():
    vert = es(text("scene.vert"))
    for idx, decl in enumerate(
        [
            "vec3 pos",
            "vec3 nrm",
            "vec2 tex",
            "float indexM",
            "vec3 offsetP",
            "vec3 spin",
        ]
    ):
        vert = vert.replace(
            "in " + decl + ";", "layout(location=" + str(idx) + ") in " + decl + ";"
        )
    caster = es(text("shadow.frag"))
    # The sky visibility field stores the incoming energy after testing 44 rays per cell.
    light = patch(
        es(sky(text("light.frag"))),
        "uniform sampler2DArray aoAtlas;",
        "float hash3",
        """
uniform highp sampler3D ambientGrid;
uniform int reflecting;
uniform sampler2DArray probes;
uniform vec3 probeOrigin,probeB;
uniform vec3 probeInfo;
uniform int economy;
float skyLight(vec3 p,vec3 n){
 vec3 xyz=(p+n*.71-vec3(-335.,-307.,-.1475))/vec3(484.,594.,34.125);
 float r=textureLod(ambientGrid,xyz,0.).r;
 float edge=min(min(xyz.x,1.-xyz.x),min(xyz.y,1.-xyz.y));
 float w=smoothstep(-.001,.028,edge)*(1.-smoothstep(.948,1.04,xyz.z));
 return mix(.9,clamp(.05+.982*r,.076,1.),w);
}
vec3 reflected(vec3 dir,float lod,vec3 sky,float start){
 vec3 d=abs(dir);vec2 face=vec2(0.);float i=0.;
 if(d.x>=max(d.y,d.z)){
   face=vec2(-dir.z*sign(dir.x),-dir.y)/d.x;i=dir.x>0.?0.:1.;
 }else if(d.y>=max(d.x,d.z)){
   face=vec2(dir.x,dir.z*sign(dir.y))/d.y;i=dir.y>0.?2.:3.;
 }else{
   face=vec2(dir.x*sign(dir.z),-dir.y)/d.z;i=dir.z>0.?4.:5.;
 }
 vec4 c=textureLod(probes,vec3(face*.5+.5,start+i),max(.08,lod-1.04));
 vec3 v=c.rgb*c.rgb;
 return mix(sky,v/max(vec3(.1),1.-v),clamp(c.a,0.,1.));
}
vec3 probeOne(vec3 org,vec3 refl,float lod,vec3 sky,vec3 fromPoint,float idx){
 float wall=clamp(36.+.36*distance(org,fromPoint),20.,58.);
 if(refl.z<-.014)wall=min(wall,max(5.,org.z/-refl.z));
 return reflected(org+wall*refl-fromPoint,lod,sky,idx*6.);
}
vec3 probe(vec3 org,vec3 refl,float lod,vec3 sky){
 return mix(probeOne(org,refl,lod,sky,probeOrigin,probeInfo.x),probeOne(org,refl,lod,sky,probeB,probeInfo.y),probeInfo.z);
}
vec3 tone(vec3 color){
 color=max(vec3(0.),color);return sqrt(color/(1.+color));
}
""",
    )
    light = light.replace(
        "return textureLod(reflectionTex,uvp,0.);",
        "vec4 rgbA=textureLod(reflectionTex,uvp,0.);vec3 col2=rgbA.rgb*rgbA.rgb;return vec4(col2/max(vec3(.036),1.-col2),rgbA.a);",
    )
    light = light.replace(
        "float total=0.;", "if(economy==1)return texture(tex,v);\n float total=0.;"
    )
    light = (
        light.replace("col=vec4(caustic,1.);", "col=vec4(tone(caustic),1.);")
        .replace("col=vec4(fine,1.);", "col=vec4(tone(fine),1.);")
        .replace(
            "col=vec4(min(colour,vec3(9.8)),1.);",
            "col=vec4(tone(min(colour,vec3(9.8))),1.);",
        )
    )
    light = light.replace(
        "float openness=skyLight(P,kind==3?vec3(0,0,1):n);",
        "float openness=skyLight(P,kind==3?vec3(0,0,1):n);if(kind==3)openness=.227+.778*openness;",
    )
    light = light.replace("smoothstep(.46,.497,d)", "smoothstep(.435,.497,d)").replace(
        "if(d<.46)", "if(d<.435)"
    )
    # Lower foliage coverage is stabilised over distant mip levels.
    light = light.replace(
        "if(kind==3&&tx.g<.356)discard;",
        "if(kind==3&&tx.g<mix(.354,.304,smoothstep(43.,128.,distanceTo)))discard;",
    )
    # Nudge thin water strokes in the fragment stage in the same way as the offline film.
    grade = es(sky(text("grade.frag")))
    grade = patch(
        grade,
        "vec3 pointAt",
        "vec3 film",
        """
uniform vec3 front,rightVec,upVec;
uniform int economy;
vec3 ray(vec2 q){
 return front+rightVec*(q.x*2.-1.)+upVec*(q.y*2.-1.);
}
float viewDistance(float depth){
 return planes.x/((1.-depth)+depth*(planes.x/planes.y));
}
vec3 pointAt(vec2 q,float d){return viewDistance(d)*ray(q);}
float visibility(vec3 pt,vec3 n,float depth){
 float r=clamp(focusPix*3.08/depth,6.,108.);
 vec2 dir=vec2(.967,.254);
 float occl=0.;
 if(economy==1)return 1.;
 for(int j=0;j<10;j++){
  float t=(float(j)+.5)/10.;
  float size=1.09+t*t*r;
  vec2 q=uv+round(dir*size)*pixel;
  float dep=textureLod(depthTex,q,0.).r;
  vec3 v=pointAt(q,dep)-pt;
  float v2=dot(v,v)+.000022;
  float w=max(.0,(dot(v,n)-.006)*inversesqrt(v2)-.065);
  occl+=w/(1.+v2*.258);
  dir=mat2(-.7373688,.6754903,-.6754903,-.7373688)*dir;
 }
 return max(.331,exp(-3.38*occl/10.));
}
""",
    )
    grade = grade.replace("pt-eye", "pt").replace(
        "color=texture(baseTex,uv).rgb;",
        "color=texture(baseTex,uv).rgb;color*=color;color/=max(vec3(.036),1.-color);",
    )
    grade = grade.replace(
        "float dep=planes.x*planes.y/(planes.y-dem*(planes.y-planes.x));",
        "float dep=viewDistance(dem);",
    )
    grade = grade.replace(
        "master=vec4(color,1.);",
        """color+=vec3(.038,.054,.065)*smoothstep(.49,.88,lum)*(1.-smoothstep(.79,1.,lum));
 color+=vec3(.053,.008,-.036)*mood*smoothstep(.19,.67,lum);
 master=vec4(color,1.);""",
    )
    # Contrast-driven edge filter for the thin white window bars and stair nosings.
    aa = es("""#version 330
in vec2 uv;
out vec4 finalColor;
uniform vec2 pixel;
uniform sampler2D pic;
float luma(vec3 c){return dot(c,vec3(.27,.59,.14));}
vec3 at(vec2 p){return textureLod(pic,p,0.).rgb;}
void main(){
 vec3 c=at(uv);
 vec3 n=at(uv+vec2(0.,pixel.y)),s=at(uv-vec2(0.,pixel.y));
 vec3 e=at(uv+vec2(pixel.x,0.)),w=at(uv-vec2(pixel.x,0.));
 float ln=luma(n),ls=luma(s),le=luma(e),lw=luma(w),lc=luma(c);
 float mx=max(max(ln,ls),max(le,lw)),mn=min(min(ln,ls),min(le,lw));
 float contrast=max(mx,lc)-min(mn,lc);
 if(contrast>max(.049,.137*mx)){
  vec2 dir=vec2(ls-ln,le-lw);
  vec2 off=.591*pixel*dir/max(max(abs(dir.x),abs(dir.y)),.046);
  vec3 pair=.5*(at(uv+off)+at(uv-off));
  vec3 mean=(n+s+e+w)*.25;
  c=mix(c,pair,.639);
  c=mix(c,mean,min(.36,abs(lc-luma(mean))*.55));
 }else c+=.071*(c-(n+e+s+w)*.25);
 finalColor=vec4(c,1.);
}
""")
    return dict(
        scene=vert,
        light=light,
        shadow=caster,
        full=es(text("screen.vert")),
        grade=grade,
        aa=aa,
    )
