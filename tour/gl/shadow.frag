#version 330
uniform sampler2DArray maps;
in vec2 uv;
in vec3 P;
uniform vec4 shootZone;
flat in vec4 T;
flat in vec4 M;
flat in float mid;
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
 if(T.w==7.||mid==505.)discard;
 if(M.w== -1. && distance(P,shootZone.xyz)<shootZone.w)discard;
 if(M.w== -2. && distance(P,shootZone.xyz)>shootZone.w+.2)discard;
 if(T.w==3.0 && M.x>=0. && texture(maps,vec3(uv,M.x),-.62).g<leafCutoff(uv))discard;
}
