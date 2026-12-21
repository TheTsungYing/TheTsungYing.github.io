#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform vec4 ground;  // radius, vertical center, bleed, motion time
uniform vec4 sol;     // projected x, y, geometric elevation, disk radius in pixels
uniform vec4 luna;
uniform vec4 rot;     // longitude, latitude, pole, light fraction
uniform vec3 sunlight;
uniform float spin, cloudDrift;
uniform vec2 solarGlow; // scale, in field
uniform float terminatorSoftness; // widens the lunar terminator; the hero leaves it at 0
uniform vec4 globeAngles; // observer longitude, latitude, subsolar longitude, latitude (radians)
uniform sampler2D albedo, terrain, clouds, nightmap, worldmap, stars, sunmap;
uniform sampler2D starfield; // real stars, planets and constellation lines: see stars.ts
uniform float starGain;
uniform sampler2D milkyway; // the Milky Way at its real position on the sky: see galaxy.ts
uniform float milkyGain;    // extra brightness of the Milky Way once the sky is dark: see render.ts
uniform int stage;          // 0 whole sky; 1 the still sky into a buffer for the composite pass: see render.ts
uniform vec3 arrive;        // 0 to 1 while deferred layers fade in: surface map, clouds, Milky Way. 1 leaves them untouched: see render.ts
const float pi=3.14159265359;
const vec3 ink=vec3(.0392,.0471,.0588);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
mat2 rotation(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){
  vec3 t=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}

// Meteors: see render.ts.
vec3 trail(vec2 p,float t,float w){
  float n=floor(t/7.);
  float i=t-n*7.-1.-4.*hash(vec2(n,3.));
  if(n<1.||hash(vec2(n,5.))<.48||i<=0.||i>.8)return vec3(0.);
  float q=i/.8;
  float side=hash(vec2(n,11.))<.5?1.:-1.;
  float scale=mix(.57,1.,smoothstep(350.,980.,w));
  vec2 head=vec2(w*(.08+.14*hash(vec2(n,7.))),30.+hash(vec2(n,9.))*65.);
  if(side<0.)head.x=w-head.x;
  vec2 dir=normalize(vec2(-side,.46+.34*hash(vec2(n,45.))));
  vec2 delta=(p-head)-dir*scale*(q*230.-20.);
  float x=dot(delta,dir),y=abs(dot(delta,vec2(dir.y,-dir.x)));
  float f=smoothstep(0.,.18,q)*(1.-smoothstep(.55,1.,q));
  float tail=exp(-abs(x)/scale*.028)*(1.-smoothstep(-.8,1.8,x))*smoothstep(-110.*scale,-36.*scale,x);
  return vec3(.83,.91,1.)*f*((.95*exp(-sq(y/.67))+.14*exp(-sq(y/2.9)))*tail+exp(-dot(delta,delta)*.29)*1.4);
}

// The disk is clipped by the curved Earth below. Only its scattered light
// fades at contact, so the halo does not flash on before the limb emerges.
float exposed(vec2 center,float radius){
  float height=length(center-vec2(.5*size.x,ground.y))-ground.x;
  return smoothstep(-radius,radius,height);
}

vec3 moonDisk(vec3 bg,vec2 p,float radius,float h,float pixel,vec3 haze){
  vec2 v=(p-luna.xy)/radius;
  float d=length(v);
  vec3 tint=mix(vec3(1.,.69,.44),vec3(1.,.982,.945),smoothstep(0.,16.,luna.z));
  float intensity=rot.w*(.5+.5*rot.w)*exposed(luna.xy,radius);
  bg+=tint*intensity*(.065*exp(-d*.68)+.09*exp(-abs(d-1.)*3.6));
  float edgeDistance=(d-1.)*radius;
  if(edgeDistance>.76*pixel+.92)return bg;
  float low=exp(-max(h,0.)*.042);
  float feather=.76*pixel+.92*low;
  vec3 normal=vec3(v.x,-v.y,sqrt(max(0.,1.-dot(v,v))));
  vec3 n=normal;
  n.xy=rotation(rot.z)*n.xy;
  n.zy=rotation(rot.y)*n.zy;
  vec2 map=vec2(.5+(atan(n.x,n.z)+rot.x)/(2.*pi),.5-asin(clamp(n.y,-1.,1.))/pi);
  // Match the mip level to the projected lunar texture, including foreshortening at the limb.
  float footprint=pixel/(2.*pi*radius);
  float bias=.56*smoothstep(.67,1.,d)+.32*low-.87;
  float lod=log2(float(textureSize(albedo,0).x)*footprint)+bias;
  vec3 stone=textureLod(albedo,map,lod).rgb;
  float gray=dot(stone,vec3(.3,.58,.12));
  float relief=log2(float(textureSize(terrain,0).x)*footprint)+bias;
  vec2 dt=vec2(footprint*.65,0.);
  float dx=textureLod(terrain,map+dt,relief).r-textureLod(terrain,map-dt,relief).r;
  float dy=textureLod(terrain,map+dt.yx,relief).r-textureLod(terrain,map-dt.yx,relief).r;
  vec2 gradient=rotation(-rot.z)*vec2(-dx,dy);
  float mu=dot(normal,sunlight)+dot(gradient,sunlight.xy)*.52;
  float diff=max(0.,mu);
  float ls=diff/(diff+normal.z+.025);
  float lambert=.27*diff+.73*ls*1.86;
  float direct=smoothstep(-.017-terminatorSoftness,.064+terminatorSoftness,mu)*pow(max(0.,lambert),.53);
  vec3 rock=mix(vec3(gray),stone,.28);
  vec3 r=max(vec3(.06),pow(rock,vec3(1.53))*1.39);
  vec3 earthshine=(.039+.145*(1.-rot.w))*vec3(.84,.92,1.1)*r;
  vec3 face=earthshine+vec3(.009,.012,.018)+r*tint*direct;
  face=face-min(vec3(.29),max(vec3(0.),face-.83)*.69);

  // Haze in front of the Moon softens the silhouette without letting stars through.
  face*=1.-.43*low*low;
  face+=haze*(.32+.68*low)*(1.-min(face,vec3(1.)));
  return mix(bg,face,1.-smoothstep(-feather,feather,edgeDistance));
}

vec3 sunDisk(vec3 bg,vec2 p,float radius,float warmth){
  vec2 v=(p-sol.xy)/radius;
  float d=length(v);
  float theta=atan(v.y,v.x);
  vec3 heat=mix(vec3(1.,.882,.69),vec3(1.,.518,.182),warmth);
  float rays=.42*pow(abs(sin(theta*5.+.35)),32.)+.17*pow(abs(sin(theta*14.-.4)),14.)+.11*pow(abs(cos(theta*37.)),13.);
  float halo=.18*exp(-d*.205)+.32*exp(-abs(d-1.)*.98)+.16*exp(-abs(d-1.)*4.35);

  bg+=heat*(halo+.123*rays*exp(-d*.34))*exposed(sol.xy,radius);
  if(d<1.06){
    float z=sqrt(max(0.,1.-d*d));
    vec2 pos=vec2(.5+atan(v.x,z)/(2.*pi)+cloudDrift,.5+asin(clamp(v.y,-1.,1.))/pi);
    vec3 flame=textureLod(sunmap,pos,0.).rgb;
    float spot=dot(flame,vec3(.31,.59,.1))-.63;
    vec3 hot=mix(vec3(1.,.805,.455),vec3(1.,.545,.135),warmth);
    vec3 face=mix(hot,vec3(1.06,1.,.874),sat(.185+.77*pow(z,.76)+spot*.75));
    face=mix(face,vec3(1.055,1.,.87),.62);
    bg=mix(bg,face,1.-smoothstep(1.-.75/radius,1.+.75/radius,d));
  }
  return bg;
}

vec3 earth(vec2 radial,float depth,float day,float side,float nearLight,float twilight){
  vec2 v=vec2(radial.x,-radial.y)/ground.x;
  float z=sqrt(max(0.,1.-dot(v,v)));
  // Camera tracks the observer on a rotating Earth. The illustrated horizon is independent of sky altitudes.
  float lat0=globeAngles.y;
  float longitude=globeAngles.x+atan(-v.x,v.y*cos(lat0)-z*sin(lat0));
  float latitude=asin(clamp(v.y*sin(lat0)+z*cos(lat0),-1.,1.));
  float sunCos=sin(latitude)*sin(globeAngles.w)+cos(latitude)*cos(globeAngles.w)*cos(longitude-globeAngles.z);
  float night=1.-smoothstep(-.144,.012,sunCos);
  vec2 u=vec2(.5+longitude/(2.*pi),.5-latitude/pi);
  vec3 al=texture(worldmap,u).rgb;
  if(arrive.x<1.)al=mix(vec3(.118,.231,.463),al,arrive.x);
  vec3 cities=texture(nightmap,u).rgb;
  vec2 cloudUV=u+vec2(.112-cloudDrift,.045);
  float cloudsA=texture(clouds,cloudUV).r;
  float detail=texture(clouds,u*vec2(3.6,3.6)+vec2(-cloudDrift*3.6,.03)).r;
  float cloudShadow=texture(clouds,cloudUV+vec2(.0018*side,.003)).r;
  float cover=sat(.86*cloudsA+detail*.42+.095*(detail-.5));
  if(arrive.y<1.)cover*=arrive.y;
  float shade=sat(.3+.85*(cloudsA-cloudShadow));
  float sunlit=smoothstep(-.036,.063,sunCos);
  float light=sunlit*(.34+.66*sqrt(sat(sunCos)));
  float water=1.-smoothstep(.015,.097,al.g+al.r-al.b);
  float lights=max(0.,cities.r-.096)+max(0.,cities.g-.15)*.42;
  float localglow=textureLod(nightmap,u,2.).r;
  vec3 city=vec3(1.,.655,.276)*(1.18*lights+.36*max(0.,localglow-.09))*(1.-.5*cover)*night;
  city+=night*vec3(.45,.57,.7)*max(0.,(cities.g-.03)*1.12-cities.r*.78)*.55;
  vec3 land=vec3(.009,.017,.038)+al*vec3(.078,.115,.172);
  vec3 terrainDay=vec3(.024,.074,.124)+vec3(.34,.39,.53)*mix(al,vec3(dot(al,vec3(.25,.46,.29))),.51);
  vec3 planet=mix(land,terrainDay,light);
  planet=mix(planet,planet*vec3(.8,.9,1.05),water);
  planet+=city*1.38;
  vec3 cloudCol=mix(vec3(.10,.152,.228),vec3(.665,.712,.739),light)+shade*vec3(.1,.124,.144);

  float dim=1.-smoothstep(-.18,.21,sunCos);
  cloudCol+=nearLight*twilight*(vec3(.534,.303,.137))*(1.-dim);
  cloudCol*=1.-.52*dim;
  planet=mix(planet,cloudCol,min(1.,cover*1.14));
  float glint=nearLight*nearLight*exp(-z*7.4)*(water*.5+.46);
  planet+=mix(vec3(.39,.52,.67),vec3(1.,.643,.28),twilight)*glint;
  float edge=exp(-depth*.057);
  vec3 air=mix(vec3(.061,.17,.32),vec3(.20,.442,.705),day);

  planet+=air*(edge*.77+.125*exp(-depth*.021));
  planet+=vec3(.96,.393,.126)*edge*nearLight*.62;
  return planet;
}

// Coverage of the Sun and Moon disks, as in sunDisk and moonDisk: the share of the sky behind them that is hidden.
float sunCover(vec2 p,float radius){
  float d=length(p-sol.xy)/radius;
  return d<1.06?1.-smoothstep(1.-.75/radius,1.+.75/radius,d):0.;
}
float moonCover(vec2 p,float radius,float h,float pixel){
  float low=exp(-max(h,0.)*.042);
  float feather=.76*pixel+.92*low;
  return 1.-smoothstep(-feather,feather,(length(p-luna.xy)/radius-1.)*radius);
}
float textFade(vec2 p,float w){
  return mix(1.,.35,(1.-smoothstep(.17,.43,abs(p.x/w-.5)))*(1.-smoothstep(-45.,70.,p.y)));
}
// Everything in the sky that changes between frames: twinkling stars and meteors. The rest of the sky only
// changes with the time of day, so it is drawn once into a buffer (stage 1) and the moving part added on top
// by a small composite pass (render.ts).
vec3 moving(vec2 p,float w){
  vec3 light=trail(p,ground.w,w)*.6*(1.-smoothstep(-12.,-8.,sol.z));
  if(starGain>0.){
    vec3 starlight=texelFetch(starfield,ivec2(gl_FragCoord.xy),0).rgb*starGain;
    // The glare around the Sun and the Moon washes out the stars behind it.
    if(sol.w>0.)starlight*=smoothstep(1.,5.,length(p-sol.xy)/sol.w);
    if(luna.w>0.)starlight*=mix(1.,smoothstep(1.,3.2,length(p-luna.xy)/luna.w),.35+.65*rot.w);
    light+=starlight*.95*(1.-smoothstep(-10.,26.,sol.z)*.76)*textFade(p,w);
  }
  return light;
}

void main(){

  vec2 p=vec2(uv.x*size.x,(1.-uv.y)*size.y-ground.z);
  float w=size.x;
  float radius=ground.x;
  vec2 radial=p-vec2(.5*w,ground.y);
  float h=length(radial)-radius;
  float pixel=fwidth(p.x);
  float width=smoothstep(310.,900.,w);
  float small=solarGlow.x;
  float day=smoothstep(-10.,26.,sol.z);
  float dusk=exp(-abs(sol.z)*.078);
  float glare=smoothstep(-1.,3.,sol.z);
  float light=dusk*solarGlow.y*mix(.45,1.,glare);
  float side=sol.x<w*.5?-1.:1.;
  float delta=abs(p.x-sol.x);
  float alignment=exp(-sq(delta/(w*.14+63.)));
  float nearLight=light*alignment;
  vec3 sky=vec3(.008,.012,.022);
  vec3 haze=vec3(0.);
  // Stars and meteors are added at the end, scaled by keep: every step below that covers the sky scales keep too.
  float keep=h>=-1.2?1.:0.;
  if(h>=-1.2){
    vec3 field=texelFetch(milkyway,ivec2(gl_FragCoord.xy),0).rgb;
    if(arrive.z<1.)field*=arrive.z;
    // The extra gain fades in with darkness, so daylight and twilight keep their old, faint band.
    field*=mix(1.,milkyGain,1.-smoothstep(-14.,-4.,sol.z));
    // Moonlight washes out the band: up to 55% fainter under a full Moon high in the sky.
    field*=1.-.55*rot.w*rot.w*smoothstep(-2.,25.,luna.z);
    float mag=max(field.r,max(field.g,field.b));
    vec3 dust=mix(field,vec3(mag),.45)*vec3(1.19,1.21,1.27);
    sky+=dust*.48*(1.-day*.76)*textFade(p,w);
    sky+=vec3(.014,.034,.068)*exp(-h*.009)*(.63+day*1.04);
    haze=vec3(.058,.137,.254)*exp(-h*.047)*(.73+day*1.32)
        +vec3(.356,.128,.046)*nearLight*exp(-h*.019);
    sky+=haze;

  }
  if(h<1.2){
    vec3 planet=earth(radial,max(0.,-h),day,side,nearLight,dusk);
    float open=smoothstep(-.7,.7,h);
    sky=mix(planet,sky,open);
    keep*=open;
  }
  float air=exp(-abs(h)/3.5);
  float edge=exp(-abs(h)/.84);
  vec3 rim=mix(vec3(.20,.41,.74),vec3(.65,.84,.99),day);

  sky+=(vec3(.99,.535,.222))*light*.76*(exp(-delta/(w*.18))*exp(-abs(h)*.115)+.32*alignment*exp(-abs(h)*.038));
  if(solarGlow.y>.5){
    if(sol.w>0.){
      float r=length(p-sol.xy);
      float streak=exp(-abs(p.y-sol.y)*.73)*exp(-delta/(w*.095));
      sky+=vec3(.99,.585,.247)*(.42*exp(-r/(small*49.))+.138*streak)*glare*exposed(sol.xy,sol.w);
    }
    sky+=vec3(.96,.65,.38)*nearLight*.42*exp(-abs(h)*.081)*exp(-delta/49.);
  }
  // Earth occludes both bodies at the same geometric horizon.
  if(h>-.7){
    float horizon=smoothstep(-.7,.7,h);
    if(sol.w>0.){
      sky=mix(sky,sunDisk(sky,p,sol.w,dusk),horizon);
      keep*=1.-horizon*sunCover(p,sol.w);
    }
    if(luna.w>0.){
      sky=mix(sky,moonDisk(sky,p,luna.w,h,pixel,haze),horizon);
      keep*=1.-horizon*moonCover(p,luna.w,h,pixel);
    }
  }
  // The illuminated atmospheric rim is in front of the entire sky.
  sky+=rim*(.37*air+.48*edge)*(1.-nearLight*.82);
  float below=1.-smoothstep(28.,155.+27.*width,-h);
  float edgeFade=smoothstep(118.,312.,p.y+ground.z);
  float bottom=1.-smoothstep(ground.y-radius+126.,ground.y-radius+249.,p.y);

  float edgeMask=1.-smoothstep(.54,.96,abs(p.x/w-.5)*2.);
  float readability=1.-.84*edgeMask*smoothstep(ground.y-radius+67.,ground.y-radius+147.,p.y);
  float shown=min(below,bottom)*edgeFade*readability;
  sky=mix(ink,sky,shown);
  keep*=shown;
  sky+=vec3((hash(floor(gl_FragCoord.xy))-.5)/252.);
  color=stage==1?vec4(sky,keep):vec4(sky+keep*moving(p,w),1.);
}
