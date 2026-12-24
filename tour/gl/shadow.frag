#version 330
uniform sampler2DArray maps;
in vec2 uv;
flat in vec4 T;
flat in vec4 M;
flat in float mid;
void main(){
 if(T.w==7.||mid==505.)discard;
 if(T.w==3.0 && texture(maps,vec3(uv,M.x)).g<.362)discard;
}