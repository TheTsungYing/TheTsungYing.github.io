#version 300 es
 precision highp float;
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 normal;
 layout(location=2) in float id;
 uniform vec3 right,up,eye;
 uniform vec2 scale;
 out vec3 obj,worldN,nrm;
 flat out float tag;
 void main(){
  obj=pos*.001;
  worldN=normal/30000.;
  nrm=vec3(dot(worldN,right),dot(worldN,up),dot(worldN,eye));
  tag=id;
  gl_Position=vec4(vec2(dot(obj,right),dot(obj,up))*scale,-dot(obj,eye)*.022,1.);
 }
