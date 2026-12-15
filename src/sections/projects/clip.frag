#version 300 es
 precision highp float;
 in vec3 obj,worldN,nrm;
 flat in float tag;
 uniform float selection;
 out vec4 frag;
 float clamp1(float x){return clamp(x,0.,1.);}
 void main(){
  vec3 n=normalize(nrm);
  vec3 soft=normalize(vec3(-.44,.78,.55));
  vec3 key=normalize(vec3(-.18,.9,.36));
  float warm=float(abs(selection-tag)<.2&&selection>.5);
  vec3 albedo=mix(vec3(.302,.497,.735),vec3(.985,.654,.32),warm);
  float light=clamp1(dot(n,soft)*.50+.5);
  float falloff=.91+obj.x*.0037+obj.z*.018;
  float contour=.26+.7*light+.28*light*light;
  float shine=pow(clamp1(dot(n,normalize(key+vec3(0,0,1)))),32.);
  float side=pow(clamp1(dot(n,normalize(vec3(.82,.33,.39)))),18.);
  float rim=pow(1.-clamp1(n.z),3.);
  float occlusion=1.;
  if(tag>.5)occlusion=.56+.44*smoothstep(4.,11.,abs(obj.y))+.06*obj.z;
  if(tag>1.5)occlusion=.67+.38*smoothstep(1.5,4.5,obj.z);
  vec3 diffuse=albedo*falloff*contour;
  vec3 refl=vec3(.88,.945,1.)*(.44*shine+.36*side+.4*rim);
  refl+=vec3(.035,.052,.085)*max(0.,n.x);
  vec3 color=(diffuse+refl)*occlusion;
  color=mix(color,vec3(1.,.688,.334),warm*.58);
  frag=vec4(color,1.);
 }
