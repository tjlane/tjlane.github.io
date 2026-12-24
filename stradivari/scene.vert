#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float mat;
layout(location=4) in float ao;
uniform mat4 mvp;
out vec3 P,N;
flat out float M,AO;
void main(){
 P=position;N=normal;M=mat;AO=ao;
 gl_Position=mvp*vec4(position,1.);
}
