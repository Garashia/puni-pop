// One lit material for every static surface. The vertex attribute `surf`
// selects a pattern, so terrain, paving, planks and roofs share a draw state.
import * as T from '../three.module.min.js';

let noiseTexture;
export function noiseMap(){
  if(noiseTexture)return noiseTexture;
  const N=256,data=new Uint8Array(N*N*4);
  const hash=(x,y,s)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2246822519)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
  const layer=(x,y,f,s)=>{
    const u=x*f/N,v=y*f/N,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,p=a*a*(3-2*a),q=b*b*(3-2*b);
    const g=(m,n)=>hash((i+m)%f,(j+n)%f,s);
    return (g(0,0)*(1-p)+g(1,0)*p)*(1-q)+(g(0,1)*(1-p)+g(1,1)*p)*q;
  };
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const k=(y*N+x)*4;
    data[k]=255*(layer(x,y,4,1)*.55+layer(x,y,9,2)*.3+layer(x,y,21,3)*.15);
    data[k+1]=255*(layer(x,y,11,4)*.6+layer(x,y,27,5)*.4);
    data[k+2]=255*layer(x,y,48,6);data[k+3]=255*layer(x,y,96,7);
  }
  noiseTexture=new T.DataTexture(data,N,N);
  noiseTexture.wrapS=noiseTexture.wrapT=T.RepeatWrapping;noiseTexture.magFilter=T.LinearFilter;
  noiseTexture.minFilter=T.LinearMipmapLinearFilter;noiseTexture.generateMipmaps=true;noiseTexture.anisotropy=4;noiseTexture.needsUpdate=true;
  return noiseTexture;
}

const vertexHead=`#include <common>
attribute vec3 surf;attribute vec2 pat;uniform float uTime;
varying vec3 vSurf;varying vec2 vPat;varying vec3 vWorld;varying vec3 vFlat;varying float vPlant;`;
const vertexColor=`vColor=vec3(1.);
#ifdef USE_COLOR
vColor*=color;
#endif
#ifdef USE_INSTANCING_COLOR
vColor*=mix(vec3(1.),instanceColor.xyz,surf.y);
#endif`;
const vertexSway=`#include <begin_vertex>
vSurf=surf;vPat=pat;vFlat=normal;vPlant=0.;
#ifdef USE_INSTANCING
vPlant=1.;
vec3 root=instanceMatrix[3].xyz;
transformed.xz+=surf.z*vec2(sin(uTime*1.7+root.x*.35+root.z*.2),cos(uTime*1.3+root.z*.4))*(1.+.4*sin(uTime*.6+root.x*.05));
vWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`;
const fragmentHead=`#include <common>
uniform sampler2D uNoise;uniform vec3 uPath,uRim,uCliffA,uCliffB;uniform float uTime,uNight,uSoft;
varying vec3 vSurf;varying vec2 vPat;varying vec3 vWorld;varying vec3 vFlat;varying float vPlant;
float gGlow;
vec4 grain(float s){
  vec3 w=pow(abs(vFlat),vec3(4.));w/=w.x+w.y+w.z;
  return texture2D(uNoise,vWorld.zy*s)*w.x+texture2D(uNoise,vWorld.xz*s)*w.y+texture2D(uNoise,vWorld.xy*s)*w.z;
}
float edge(float a,float b,float x){float f=fwidth(x);return smoothstep(a-f,b+f,x);}
vec3 land(vec3 c){
  vec4 a=grain(.011),b=grain(.055);
  vec3 g=c*mix(mix(.86,.97,uSoft),mix(1.1,1.04,uSoft),smoothstep(.34,.66,a.r));
  vec2 q=floor(vWorld.xz/5.);float far=clamp(1.-fwidth(vWorld.x+vWorld.z)*.6,0.,1.);
  g*=1.+(mod(q.x+q.y,2.)-.5)*mix(.05,.022,uSoft)*far;
  g*=mix(mix(.94,.985,uSoft),1.05,smoothstep(.42,.6,b.g));
  g=mix(g,g*1.2,smoothstep(.7,.78,b.b)*.55*far);
  float w=vSurf.y+(b.g-.5)*.2+(b.b-.5)*.06;
  float road=edge(.485,.515,w),rim=edge(.37,.4,w)*(1.-road);
  vec3 p=uPath*mix(.92,1.05,b.r)*(1.-.09*edge(.63,.68,b.b));
  p*=mix(.9,1.,smoothstep(.5,.62,w));
  g=mix(mix(g,uRim,rim*.6),p,road);
  float st=vSurf.z+(a.g-.5)*.3+(b.g-.5)*.22;
  float cliff=edge(.49,.52,st),lip=edge(.36,.39,st)*(1.-cliff);
  float band=.5+.5*sin(vPat.y*1.35+a.r*7.+b.r*1.4);
  vec3 r=mix(uCliffA,uCliffB,edge(.44,.56,band))*mix(.88,1.1,b.g);
  r*=1.-.16*edge(.9,.94,.5+.5*sin(vPat.y*2.7+a.r*14.));
  return mix(mix(g,uRim*.94,lip*.75),r,cliff);
}
vec3 paint(vec3 c){
  gGlow=0.;float k=vSurf.x;
  if(k<.5)return c;
  if(k<1.5)return land(c);
  if(k<2.5){
    vec2 u=vPat/vec2(1.15,.68);float row=floor(u.y);u.x+=.5*mod(row,2.);
    vec2 f=fract(u),d=min(f,1.-f)*vec2(1.15,.68);float fw=max(fwidth(vPat.x),fwidth(vPat.y));
    float e=mix(smoothstep(.015,.045+fw,min(d.x,d.y)),.93,clamp(fw*4.-.2,0.,1.));
    float n=texture2D(uNoise,(floor(u)+.5)*.137).b;
    return c*mix(.76,1.,e)*mix(.93,1.06,n);
  }
  if(k<3.5){
    float x=abs(vPat.x),h=vSurf.y,n=grain(.05).g;
    vec3 r=c*mix(.95,1.04,n);
    r=mix(r,vec3(1.,.96,.82),edge(h-.95,h-.93,x)*(1.-edge(h-.6,h-.58,x)));
    float dash=(1.-edge(.12,.14,x))*step(fract(vPat.y/6.),.5);
    return mix(r,vec3(1.,.93,.6),dash*.92);
  }
  if(k<4.5){
    float s=texture2D(uNoise,vec2(vPat.x*.09+vPat.y*.028,vPat.y*.012)).g,q=texture2D(uNoise,vPat*.12).b;
    return c*mix(.93,1.08,edge(.47,.53,s))+vec3(.16)*smoothstep(.76,.85,q);
  }
  if(k<5.5){
    float y=vPat.y/.62,f=fract(y),fw=fwidth(y);float n=texture2D(uNoise,vec2(floor(y)*.17,vPat.x*.03)).g;
    return c*mix(.74,1.,mix(smoothstep(.02,.07+fw,min(f,1.-f)),.94,clamp(fw*2.-.3,0.,1.)))*mix(.9,1.09,n);
  }
  if(k<6.5){vec2 q=floor(vPat/1.7);return mod(q.x+q.y,2.)<.5?c:mix(c,vec3(1.),.34);}
  if(k<7.5){
    float r=vPat.x/.74,col=vPat.y/.86+.5*mod(floor(r),2.),fw=fwidth(r);
    float e=fract(r-.24*abs(sin(3.14159*col)));
    return c*mix(mix(.74,1.09,smoothstep(0.,.42,e)),.95,clamp(fw*2.-.3,0.,1.));
  }
  if(k<8.5){gGlow=1.;return c;}
  vec4 a=grain(.02),b=grain(.07);float band=.5+.5*sin(vPat.y*.85+a.r*8.);
  return c*mix(.78,1.08,edge(.4,.6,band))*mix(.86,1.12,b.g);
}`;

export function paintMaterial(look={}){
  const col=c=>new T.Color(c);
  const uniforms={uNoise:{value:noiseMap()},uTime:{value:0},uNight:{value:look.night?1:0},uSoft:{value:look.snow||0},uPath:{value:col(look.path||'#f7d596')},uRim:{value:col(look.rim||'#4aa83f')},
    uCliffA:{value:col(look.cliffA||'#efae72')},uCliffB:{value:col(look.cliffB||'#cf7f52')}};
  const m=new T.MeshLambertMaterial({vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>',vertexHead).replace('#include <color_vertex>',vertexColor).replace('#include <begin_vertex>',vertexSway);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',fragmentHead)
      .replace('#include <color_fragment>',`#include <color_fragment>
      // Plants dissolve in front of the lens, so leaves never hide the player.
      if(vPlant>.5){
        vec2 q=mod(floor(gl_FragCoord.xy),4.);float o=mod(q.x*5.+q.y*7.+floor(q.x*.5)*3.+floor(q.y*.5)*6.,16.)/16.;
        if(smoothstep(2.2,5.4,length(vViewPosition))<=o+.02)discard;
      }
      diffuseColor.rgb=paint(diffuseColor.rgb);`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*gGlow*mix(.34,.72,uNight);');
  };
  m.customProgramCacheKey=()=>'puni-paint-3';
  m.userData.uniforms=uniforms;
  return m;
}
