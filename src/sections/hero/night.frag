// 天空原型的延續層。接在 sky.frag 的函式與 uniform 之後，取代其 main。
// 座標以 CSS 像素計、y 向下；地平線（地球邊緣）只在頁尾附近進入畫面。
uniform vec2 band;    // 銀河帶的強度、傾角
uniform vec4 veils[8]; // 畫面上各區塊的文字範圍：left, right, top, bottom
uniform int veilCount;
uniform vec4 lunar;   // 月亮淡入、月亮亮度、文字範圍內允許的最高相對亮度、頁尾曙光的加強

const vec3 page=vec3(.0549,.0667,.0863);  // --color-canvas

// 點落在矩形內為 1，矩形外依 feather 的寬度漸弱到 0。
float within(vec4 r,vec2 p,vec2 feather){
  return smoothstep(r.x-feather.x,r.x,p.x)*(1.-smoothstep(r.y,r.y+feather.x,p.x))
        *smoothstep(r.z-feather.y,r.z,p.y)*(1.-smoothstep(r.w,r.w+feather.y,p.y));
}

float luminance(vec3 c){
  vec3 l=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
  return dot(l,vec3(.2126,.7152,.0722));
}

void main(){
  vec2 p=vec2(uv.x*size.x,(1.-uv.y)*size.y);
  float w=size.x;
  float radius=ground.x;
  vec2 radial=p-vec2(.5*w,ground.y);
  float h=length(radial)-radius;
  float pixel=fwidth(p.x);
  float day=smoothstep(-10.,26.,sol.z);
  float dusk=exp(-abs(sol.z)*.078);
  float light=dusk*solarGlow.y*mix(.45,1.,smoothstep(-1.,3.,sol.z))*(1.+1.5*lunar.w);
  float delta=abs(p.x-sol.x);
  float alignment=exp(-sq(delta/(w*.14+63.)));
  float nearLight=light*alignment;
  // text：文字範圍本身（亮度上限用）；calm：向外柔和延伸的範圍（銀河在這裡收斂）。
  float text=0.,calm=0.;
  for(int i=0;i<8;i++){
    if(i>=veilCount)break;
    text=max(text,within(veils[i],p,vec2(28.,20.)));
    calm=max(calm,within(veils[i],p,vec2(120.,36.)));
  }

  vec3 sky=page;
  vec3 haze=vec3(0.);
  if(h>=-1.2){
    // 只取銀河帶：以低解析度的 mip 找出帶狀區域，帶外的零星恆星不顯示。
    // 層次來自三個尺度：帶狀包絡（mip 5）、星雲本體與暗塵帶（mip 2）、個別恆星（原解析度）。
    // 本體相對包絡偏暗之處是暗塵帶，壓低；包絡最亮的核心轉暖並加亮，邊緣偏冷。
    vec2 dir=rotation(band.y)*(p-vec2(.5*w,.46*size.y));
    vec2 coords=vec2(.5+spin,.5)+dir/vec2(2280.,1140.);
    vec3 field=texture(stars,coords).rgb;
    float envelope=dot(textureLod(stars,coords,5.).rgb,vec3(.3333));
    vec3 cloud=textureLod(stars,coords,2.).rgb;
    float mask=smoothstep(.006,.03,envelope);
    float core=smoothstep(.018,.075,envelope);
    float lane=smoothstep(.55,1.3,dot(cloud,vec3(.3333))/max(envelope,.004));
    vec3 tint=mix(vec3(.72,.82,1.1),vec3(1.12,.97,.8),core);
    vec3 points=mix(field,vec3(max(field.r,max(field.g,field.b))),.45)*vec3(1.19,1.21,1.27);
    vec3 milky=points*(1.2+1.3*core)*(.45+.55*lane)+cloud*tint*(.9+1.7*core)*lane;
    // 壓縮高光：核心保有亮度但不過曝成一團白霧，個別恆星仍是清楚的亮點。
    milky=milky/(1.+1.6*milky);
    sky+=milky*mask*band.x*(1.-.66*calm)*(1.-day*.76);
    sky+=vec3(.014,.034,.068)*exp(-h*.009)*(.63+day*1.04);
    haze=vec3(.058,.137,.254)*exp(-h*.047)*(.73+day*1.32)
        +vec3(.356,.128,.046)*nearLight*exp(-h*.019);
    sky+=haze;
  }
  if(h<1.2){
    vec3 planet=earth(radial,max(0.,-h),day,sol.x<w*.5?-1.:1.,nearLight,dusk);
    sky=mix(planet,sky,smoothstep(-.7,.7,h));
  }
  float air=exp(-abs(h)/3.5);
  float edge=exp(-abs(h)/.84);
  vec3 rim=mix(vec3(.20,.41,.74),vec3(.65,.84,.99),day);
  sky+=vec3(.99,.535,.222)*light*.76*(exp(-delta/(w*.18))*exp(-abs(h)*.115)+.32*alignment*exp(-abs(h)*.038));
  if(solarGlow.y>.5)sky+=vec3(.96,.65,.38)*nearLight*.42*exp(-abs(h)*.081)*exp(-delta/49.);
  if(luna.w>0.&&h>-.7){
    vec3 lit=moonDisk(sky,p,luna.w,h,pixel,haze);
    sky+=(lit-sky)*lunar.x*lunar.y*smoothstep(-.7,.7,h);
  }
  sky+=rim*(.37*air+.48*edge)*(1.-nearLight*.82);
  sky+=vec3((hash(floor(gl_FragCoord.xy))-.5)/252.);

  // 文字所在的範圍限制最高亮度，內文對比維持 WCAG AA。月亮的整體亮度已在 CPU 端降低，這裡是最後一道保護。
  float cap=mix(1.,lunar.z,text);
  sky=max(sky,vec3(0.));
  if(luminance(sky)>cap){
    float lo=0.,hi=1.;
    for(int i=0;i<12;i++){
      float m=.5*(lo+hi);
      if(luminance(sky*m)>cap)hi=m;else lo=m;
    }
    sky*=lo;
  }
  color=vec4(sky,1.);
}
