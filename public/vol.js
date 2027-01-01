import * as T from '/three/three.module.js';
// soft shadows, image-based lighting, screen-space GI, ray-marched volumetrics
// soft, contact-hardening sun shadows (PCSS): must be patched in before any material compiles
if(localStorage.q==='2')T.ShaderChunk.shadowmap_pars_fragment=T.ShaderChunk.shadowmap_pars_fragment
.replace('float getShadow(',`float softShadow(sampler2D m,vec2 size,vec3 c){
 float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,z=c.z-.0004,sum=0.,n=0.;
 for(int i=0;i<8;i++){float a=float(i)*2.399963+a0,d=unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/8.)*.006));if(d<z){sum+=d;n+=1.;}}
 float r=n>0.?clamp((z-sum/n)*.05,1.2/size.x,.008):1.5/size.x,lit=0.;
 for(int i=0;i<16;i++){float a=float(i)*2.399963+a0;lit+=step(z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/16.)*r)));}
 return lit/16.;}
float getShadow(`)
.replace('if ( frustumTest ) {','if ( frustumTest ) { return softShadow(shadowMap,shadowMapSize,shadowCoord.xyz);');
const DENS={day:.005,overcast:.003,evening:.011,night:.007,fog:.022};
export function makeVolumetrics(ren,scene,cam,sun,hemi){
 const pm=new T.PMREMGenerator(ren),size=new T.Vector2(),lamps=Array.from({length:8},()=>new T.Vector3(0,-999,0));let env,list=[],frame=0;const gi=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}),cube=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType}),probe=new T.CubeCamera(.5,400,cube);
 const color=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1)}),fog=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const march=new T.ShaderMaterial({defines:{STEPS:16},vertexShader:vs,depthTest:false,uniforms:{tDepth:{value:color.depthTexture},tShadow:{value:null},shadowM:{value:new T.Matrix4()},inv:{value:new T.Matrix4()},eye:{value:new T.Vector3()},dir:{value:new T.Vector3()},time:{value:0},tint:{value:new T.Color()},dens:{value:.008},lamps:{value:lamps},glow:{value:0}},
 fragmentShader:`#include <packing>
uniform sampler2D tDepth;
uniform sampler2D tShadow;
uniform mat4 shadowM;
uniform mat4 inv;
uniform vec3 eye;
uniform vec3 dir;
uniform vec3 tint;
uniform vec3 lamps[8];
uniform float dens;
uniform float glow;
uniform float time;
varying vec2 v;
void main(){
 vec4 w=inv*vec4(vec3(v,texture2D(tDepth,v).x)*2.0-1.0,1.0);
 vec3 d=w.xyz/w.w-eye;
 float len=min(length(d),60.0);
 vec3 rd=normalize(d);
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float dl=len/float(STEPS);
 float sum=0.0;
 for(int i=0;i<STEPS;i++){
  vec3 p=eye+rd*dl*(float(i)+jit);
  vec4 s=shadowM*vec4(p,1.0);
  s.xyz/=s.w;
  float lit=1.0;
  if(all(greaterThan(s.xyz,vec3(0.0)))&&all(lessThan(s.xyz,vec3(1.0))))lit=step(s.z-0.003,unpackRGBAToDepth(texture2D(tShadow,s.xy)));
  float haze=1.0+0.45*sin(p.x*0.21+time*0.3)*sin(p.z*0.17-time*0.22)*sin(p.y*0.5+time*0.15);
  sum+=lit*haze*exp(-max(p.y,0.0)*0.08)*dl;
 }
 float phase=0.375/pow(1.25-dot(rd,dir),1.5);
 vec3 col=tint*sum*dens*phase;
 for(int i=0;i<8;i++){
  vec3 q=lamps[i]-eye;
  float h=dot(q,rd);
  float r=max(length(q-rd*h),0.25);
  col+=vec3(1.0,0.72,0.4)*glow*(atan((len-h)/r)+atan(h/r))/r;
 }
 gl_FragColor=vec4(col,1.0);
}`});
 // screen-space global illumination: one bounce of colour from nearby surfaces, plus ambient occlusion
 const bounce=new T.ShaderMaterial({defines:{N:8},vertexShader:vs,depthTest:false,uniforms:{a:{value:color.texture},depth:{value:color.depthTexture},pinv:{value:new T.Matrix4()},focal:{value:1},aspect:{value:1}},fragmentShader:`uniform sampler2D a,depth;uniform mat4 pinv;uniform float focal,aspect;varying vec2 v;
vec3 pos(vec2 u){vec4 p=pinv*vec4(vec3(u,texture2D(depth,u).x)*2.-1.,1.);return p.xyz/p.w;}
void main(){
 vec3 p=pos(v),n=normalize(cross(dFdx(p),dFdy(p))),sum=vec3(0.);
 if(texture2D(depth,v).x>.99999||-p.z>45.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 float rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,sr=min(.9*focal/-p.z,.15),occ=0.;
 for(int i=0;i<N;i++){float t=float(i)*2.399963+rot;
  vec2 u=v+vec2(cos(t)/aspect,sin(t))*sqrt((float(i)+.5)/float(N))*sr;
  if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;
  vec3 q=pos(u)-p;float l=length(q)+1e-4,w=max(dot(n,q/l)-.12,0.)*max(1.-l*l/12.,0.);
  occ+=w;sum+=min(texture2D(a,u).rgb,vec3(3.))*w;}
 float fade=1.-smoothstep(30.,45.,-p.z);
 gl_FragColor=vec4(sum/float(N)*2.2*fade,1.-min(occ/float(N)*1.7,.6)*fade);
}`});
 const out=new T.ShaderMaterial({vertexShader:vs,depthTest:false,uniforms:{a:{value:color.texture},b:{value:fog.texture},g:{value:gi.texture},px:{value:new T.Vector2()},depth:{value:color.depthTexture},sunUv:{value:new T.Vector2()},rays:{value:0},rayTint:{value:new T.Color()}},fragmentShader:`uniform sampler2D a,b,g,depth;uniform vec2 px;uniform vec2 sunUv;uniform float rays;uniform vec3 rayTint;varying vec2 v;void main(){
 vec2 p=v,st=(sunUv-v)/48.;float sum=0.,w=1.;
 if(rays>0.)for(int i=0;i<48;i++){p+=st;if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.)sum+=step(.99999,texture2D(depth,p).x)*w*exp(-length((p-sunUv)*vec2(1.6,1.))*5.);w*=.97;}
 vec4 ind=vec4(0.);vec3 air=vec3(0.);float tw=0.,z=texture2D(depth,v).x;
 for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 u=v+(vec2(x,y)+.5)*px;float k=1./(1.+abs(texture2D(depth,u).x-z)/max(1.-z,1e-5)*40.);ind+=texture2D(g,u)*k;air+=texture2D(b,u).rgb;tw+=k;}
 ind/=tw;vec3 c=texture2D(a,v).rgb,albedo=c/(max(c.r,max(c.g,c.b))+.2);
 gl_FragColor=vec4(c*ind.a+ind.rgb*albedo+air/16.+rayTint*sum*rays*.09,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),out),qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;qs.add(quad);
 return{setMap(map,sky,sunColor){
  sun.position.set(-40,map.tod==='day'?45:26,20);
  if(localStorage.q==='0'){scene.environment=null;return}
  const s=new T.Scene(),g=new T.SphereGeometry(50,32,16),col=[],top=new T.Color(sky).multiplyScalar(.7),hor=new T.Color(sky).lerp(new T.Color(sunColor),.5),low=new T.Color(0x3a2e2a),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i)/50,c=y>0?hor.clone().lerp(top,Math.sqrt(y)):hor.clone().lerp(low,Math.min(1,-y*5));col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));const dome=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide}));
  const disc=new T.Mesh(new T.SphereGeometry(4,16,8),new T.MeshBasicMaterial({color:new T.Color(sunColor).multiplyScalar(map.tod==='night'?3:12)}));disc.position.copy(sun.position).setLength(45);s.add(dome,disc);
  env?.dispose();env=pm.fromScene(s,.02);scene.environment=env.texture;hemi.intensity*=.4;
  // second pass: re-light the probe from the built city, so ambient light carries its colours
  dome.scale.setScalar(3.6);dome.material.fog=false;scene.add(dome);const mid=r=>r?(r[0]+r[1])/2:0;
  probe.position.set(mid(map.roads.x[0]),5,mid(map.roads.z[0]));probe.update(ren,scene);scene.remove(dome);
  const first=env;env=pm.fromCubemap(cube.texture);scene.environment=env.texture;first.dispose();ren.setRenderTarget(null);for(const m of[dome,disc]){m.geometry.dispose();m.material.dispose()}
  list=map.props.filter(q=>q[0]==='lamp').map(q=>new T.Vector3(q[1],4.15,q[2]));frame=0;
  march.uniforms.dens.value=DENS[map.tod];march.uniforms.glow.value={night:.02,evening:.011,fog:.014}[map.tod]||.002},
 render(q){
  if(q<2||!sun.shadow.map){ren.render(scene,cam);return}
  const steps=q>1?32:16;if(march.defines.STEPS!==steps){march.defines.STEPS=steps;march.needsUpdate=true}
  ren.getDrawingBufferSize(size);if(color.width!==size.x||color.height!==size.y){color.setSize(size.x,size.y);fog.setSize(size.x>>1,size.y>>1);gi.setSize(size.x>>1,size.y>>1)}
  const n=q>1?16:8;if(bounce.defines.N!==n){bounce.defines.N=n;bounce.needsUpdate=true}
  ren.setRenderTarget(color);ren.render(scene,cam);
  if(frame++%15===0){list.sort((a,b)=>a.distanceToSquared(cam.position)-b.distanceToSquared(cam.position));lamps.forEach((l,i)=>l.copy(list[i]||l))}
  const u=march.uniforms;u.tShadow.value=sun.shadow.map.texture;u.shadowM.value.copy(sun.shadow.matrix);u.inv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);u.eye.value.copy(cam.position);u.time.value=performance.now()/1000;const bu=bounce.uniforms;bu.pinv.value.copy(cam.projectionMatrixInverse);bu.focal.value=cam.projectionMatrix.elements[5]*.5;bu.aspect.value=cam.aspect;out.uniforms.px.value.set(2/size.x,2/size.y);u.dir.value.copy(sun.position).normalize();u.tint.value.copy(sun.color).multiplyScalar(sun.intensity*.35);
  const sp=u.dir.value.clone().multiplyScalar(100).add(cam.position).project(cam),facing=u.dir.value.dot(cam.getWorldDirection(new T.Vector3())),o=out.uniforms;
  o.sunUv.value.set(sp.x*.5+.5,sp.y*.5+.5);o.rays.value=Math.max(0,facing)*Math.min(1,sun.intensity/2);o.rayTint.value.copy(sun.color);
  quad.material=march;ren.setRenderTarget(fog);ren.render(qs,qc);quad.material=bounce;ren.setRenderTarget(gi);ren.render(qs,qc);quad.material=out;ren.setRenderTarget(null);ren.render(qs,qc)}}}
