#version 330
uniform mat4 MVP;
uniform sampler2D tableTex;
uniform float clockT;
in vec3 pos;
in vec3 nrm;
in vec2 tex;
in float indexM;
in vec3 offsetP;
in vec3 spin;
#ifdef GL_ES
in vec4 shootAxis;
uniform int individual;
#endif
out vec2 uv;
out vec3 P;
out vec3 N;
flat out vec4 T;
flat out vec4 M;
flat out float mid;
void main(){
    int k=int(indexM+.1);
    T=texelFetch(tableTex,ivec2(k,0),0);
    M=texelFetch(tableTex,ivec2(k,1),0);
    mid=texelFetch(tableTex,ivec2(k,2),0).r;
    uv=tex;
#ifdef GL_ES
    if(individual==1){
        // Preserve the growing direction and the lateral spread of this shoot.
        vec3 axis=normalize(shootAxis.xyz);
        vec3 depth=normalize(cross(axis,spin));
        vec3 width=cross(depth,axis);
        float w=length(spin),h=length(shootAxis.xyz);
        vec3 size=max(vec3(.0001),vec3(w,.507*(w+h),h));
        mat3 basis=mat3(width,depth,axis);
        P=offsetP+basis*(pos*size);
        N=normalize(basis*(nrm/size));
        M.x=-1.;
        M.w=-2.;
        T.rgb*=shootAxis.w;
        if(clockT>0.){
            float gust=sin(dot(P,vec3(.9,.76,.32))+clockT*1.37);
            P+=vec3(.94,.31,.22)*(.025*pos.z*gust*min(size.z,1.));
            if(T.w==3.)P+=N*(.0051*uv.y*sin(P.y*7.3+P.x*3.1+clockT*2.76));
        }
        gl_Position=MVP*vec4(P,1.);
        return;
    }
#endif
    if(mid>=74. && mid<=94. && uv.x>=4. && uv.x<=17. && uv.y>=0. && uv.y<=1.){
        uv.x=mod(uv.x,4.);
        M.w=-1.;
    }
    mat2 A=mat2(spin.xy,vec2(-spin.y,spin.x));
    P=vec3(A*pos.xy,pos.z*spin.z)+offsetP;
    N=normalize(vec3(A*nrm.xy/max(.0001,dot(spin.xy,spin.xy)),nrm.z/spin.z));
    // Leaf tips move a few centimetres. The main stems and planter boxes remain still.
    if (T.w==3.0 && clockT>0.){
        float waving=.014*sin(1.8*clockT+P.x*1.24+P.z*.36)+.017*sin(1.1*clockT+P.y*.63+P.z*.49);
        P+=vec3(.93,.38,.25)*waving*uv.y*min(1.,spin.z*.2);
    }
    if(T.w==7.0 && clockT>0.){
        // Tiled water UVs still need bounded vertex motion.
        float t=clamp(tex.x,0.,1.);
        float noise=sin(13.94*clockT+tex.y*8.74-t*6.07);
        float fall=sin(30.57*clockT-17.86*t+tex.y*15.49);
        P.z+=t*(1.-t)*(.067*noise+.016*fall);
        P.xy+=vec2(fall,noise)*t*.013;
    }
    gl_Position=MVP*vec4(P,1.);
}
