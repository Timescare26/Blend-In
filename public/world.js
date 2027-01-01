import * as T from '/three/three.module.js';
// living-world layer: wind, vegetation, particles, wildlife, weather and ambience. Visual only, so it never changes gameplay.
const U={uT:{value:0},uWet:{value:0},uNight:{value:0},uPush:{value:Array.from({length:8},()=>new T.Vector3(999,0,999))}};
const HEAD='uniform float uT,uWet,uNight;uniform vec3 uPush[8];varying vec3 vW;\n',NOISE=`float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}\n`;
// gusty wind: phase depends on position, so no two plants move alike
const WIND=`float gust=.6+.4*sin(uT*.37+wp.x*.06+wp.z*.04),ph=wp.x*1.7+wp.z*2.3+wp.y*.9;`;
function patch(m,key,vert,frag){m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
 s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 {mat4 M=modelMatrix;
 #ifdef USE_INSTANCING
 M=M*instanceMatrix;
 #endif
 vec3 wp=(M*vec4(transformed,1.)).xyz;${WIND}${vert||''}vW=(M*vec4(transformed,1.)).xyz;}`);
 if(frag)s.fragmentShader=HEAD+NOISE+frag(s.fragmentShader)};m.customProgramCacheKey=()=>key;m.needsUpdate=true}
const LEAFW=`transformed.xz+=gust*(.07*sin(uT*1.4+ph*.3)+.025*sin(uT*6.+ph*7.+position.x*31.+position.z*17.));transformed.y+=gust*.018*sin(uT*7.+ph*5.+position.x*23.);`;
const GRASSW=`float k=clamp(position.y*3.,0.,1.);transformed.x+=k*gust*(.09*sin(uT*2.+ph)+.04);transformed.z+=k*gust*.06*sin(uT*1.6+ph*1.3);
 for(int i=0;i<8;i++){vec2 d=wp.xz-uPush[i].xz;float f=max(0.,1.-length(d)/.9);transformed.xz+=normalize(d+1e-4)*f*k*.35;transformed.y*=1.-f*k*.5;}`;
const ground=f=>f.replace('#include <color_fragment>',`#include <color_fragment>
 float cloud=smoothstep(.45,.75,vn(vW.xz*.025+vec2(uT*.035,uT*.012))),pud=uWet*smoothstep(.56,.68,vn(vW.xz*.23)+.18*vn(vW.xz*1.3));
 diffuseColor.rgb*=(.86+.24*vn(vW.xz*.6)+.08*vn(vW.xz*4.))*(1.-.22*cloud*(1.-uNight))*(1.-.3*uWet-.2*pud);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor*(1.-.45*uWet),.03,pud);')
 .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n normal=normalize(mix(normal,normalize(vNormal),pud));');
const wall=f=>f.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 q=vec2(vW.x+vW.z,vW.y);diffuseColor.rgb*=(.84+.28*vn(q*.45))*(1.-.18*smoothstep(.55,.8,vn(q*vec2(3.,.25))))*mix(.72,1.,smoothstep(0.,2.2,vW.y))*(1.-.12*uWet);`);
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
function leafClump(n){const p=[],nm=[],v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
 for(let i=0;i<n;i++){const c=new T.Vector3().randomDirection().multiplyScalar(rnd(.25,.62));q.setFromEuler(e.set(rnd(-1,1),rnd(0,6.3),rnd(-1,1)));const up=new T.Vector3(0,1,0).applyQuaternion(q),out=c.clone().normalize().add(up).normalize();
  for(const[x,z]of[[-.095,0],[0,.16],[.095,0],[-.095,0],[.095,0],[0,-.16]]){v.set(x,0,z).applyQuaternion(q).add(c);p.push(v.x,v.y,v.z);nm.push(out.x,out.y,out.z)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(nm,3));return g}
const FOLIAGE=[0x3f7a58,0x558a4c,0x6d8f45,0x3f6a48,0x51804c],AUTUMN=[0x8a9a3a,0xb58a2c,0x9c5a2a,0x6d8f45,0xc2a24a];
export function makeWorld(scene,cam){
 let root,map,parts=[],time=0,rain=0,wet=0,base=1,night=false,fogBase=120,trees=[],parks=[],sinceChirp=0,rainGain,rainCtx;
 const o=new T.Object3D(),col=new T.Color(),wind=t=>new T.Vector2(.9+.5*Math.sin(t*.37),.3+.3*Math.sin(t*.21));
 function inst(geo,mat,n){const m=new T.InstancedMesh(geo,mat,n);m.frustumCulled=false;for(let i=0;i<n;i++){m.setColorAt(i,col.set(0xffffff));o.position.set(0,-9,0);o.updateMatrix();m.setMatrixAt(i,o.matrix)}root.add(m);return m}
 function put(m,i,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx){o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(i,o.matrix)}
 const std=(color,extra)=>new T.MeshStandardMaterial({color,roughness:.85,side:T.DoubleSide,...extra});
 function points(n,color,size){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));const m=new T.Points(g,new T.PointsMaterial({color,size,transparent:true,opacity:.5,depthWrite:false}));m.frustumCulled=false;root.add(m);return m}
 function load(group,m,q,sun){if(root){scene.remove(root);root.traverse(x=>{x.geometry?.dispose();x.material?.dispose()})}
  map=m;root=new T.Group();scene.add(root);parts=[];night=m.tod==='night';base=sun;U.uNight.value=night?1:0;fogBase=scene.fog.far;
  const clump=leafClump([26,44,70][q]);
  group.traverse(x=>{if(!x.isMesh)return;const mat=x.material,hex=mat.color?.getHex();
   if(x.isInstancedMesh){if(x.geometry.type==='IcosahedronGeometry'&&FOLIAGE.includes(hex)){x.geometry=clump;mat.side=T.DoubleSide;patch(mat,'leaf',LEAFW);
      x.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});patch(x.customDepthMaterial,'leafd',LEAFW);
      for(let i=0;i<x.count;i++)x.setColorAt(i,col.setScalar(rnd(.75,1.25)))}
     else if(hex===0xffd28a)patch(mat,'lamp','',f=>f.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float id=h21(floor(vW.xz*.5));if(id>.88)totalEmissiveRadiance*=1.-uNight*step(.6,vn(vec2(uT*11.,id*40.)))*step(.55,vn(vec2(uT*.4,id*9.)))*.8;'))}
   else if(x.castShadow)patch(mat,'wall','',wall);else if(x.receiveShadow)patch(mat,'ground','',ground)});
  trees=m.props.filter(p=>p[0]==='tree');parks=m.blocks.filter(b=>b[4]==='park');
  // grass tufts and flowers
  const blade=new T.BufferGeometry();const bv=[];for(let i=0;i<5;i++){const a=i*1.26,x=Math.cos(a)*.08,z=Math.sin(a)*.08,h=.22+(i%3)*.08;bv.push(x-.018,0,z,x+.018,0,z,x*1.8,h,z*1.8)}blade.setAttribute('position',new T.Float32BufferAttribute(bv,3));blade.computeVertexNormals();
  const ng=parks.length?[500,1800,3500][q]:0,gm=std(0xffffff),grass=inst(blade,gm,ng),fm=std(0xffffff,{emissive:0x111111}),flowers=inst(new T.IcosahedronGeometry(.045,0).translate(0,.3,0),fm,ng>>3);
  patch(gm,'grass',GRASSW);patch(fm,'flower',GRASSW);
  for(const[mesh,n,cols]of[[grass,ng,[0x6f9048,0x587c3c,0x8a9c50]],[flowers,ng>>3,[0xe8d05a,0xd86a7a,0xe8e4da,0x8a70c0]]])for(let i=0;i<n;i++){const[x0,z0,x1,z1]=parks[i%parks.length];put(mesh,i,rnd(x0+.4,x1-.4),.04,rnd(z0+.4,z1-.4),0,rnd(0,6),0,rnd(.7,1.4));mesh.setColorAt(i,col.set(pick(cols)))}
  // leaves: a drift of fallen ones at kerbs and wall bases, plus ones in the air
  const leaf=new T.CircleGeometry(.07,5).scale(1,.6,1),still=inst(leaf,std(0xffffff),[300,900,1500][q]);
  for(let i=0;i<still.count;i++){let x,z;if(i%3&&trees.length){const t=pick(trees),a=rnd(0,6.3),r=rnd(.3,2.6);x=t[1]+Math.cos(a)*r;z=t[2]+Math.sin(a)*r}else{const[x0,z0,x1,z1]=pick(map.blocks),edge=Math.random()<.5;x=edge?pick([x0,x1])+rnd(-.35,.35):rnd(x0,x1);z=edge?rnd(z0,z1):pick([z0,z1])+rnd(-.35,.35)}
   put(still,i,x,.048+Math.random()*.012,z,-1.57+rnd(-.2,.2),0,rnd(0,6),rnd(.6,1.2));still.setColorAt(i,col.set(pick(AUTUMN)))}
  const air=inst(leaf,std(0xffffff),trees.length?[40,120,220][q]:0),scrap=inst(new T.PlaneGeometry(.22,.17),std(0xd8d4c8),[4,10,16][q]);
  const drop=(l,start)=>{const t=pick(trees);Object.assign(l,{x:t[1]+rnd(-1.4,1.4),y:start?rnd(0,4):rnd(2.6,4.2),z:t[2]+rnd(-1.4,1.4),s:rnd(0,9),rest:0,vx:0,vz:0})};
  const fall=Array.from({length:air.count},(_,i)=>{const l={};drop(l,true);air.setColorAt(i,col.set(pick(AUTUMN)));return l});
  const papers=Array.from({length:scrap.count},()=>({x:rnd(-45,45),z:rnd(-45,45),y:.06,s:rnd(0,9),vx:0,vz:0,rest:0}));
  // dust and pollen in the air, insects round lamps and shrubs
  const motes=points([100,350,600][q],0xfff0cc,.025),md=motes.geometry.attributes.position;for(let i=0;i<md.count;i++)md.setXYZ(i,rnd(-12,12),rnd(0,6),rnd(-12,12));
  const homes=m.props.filter(p=>night?p[0]==='lamp':p[0]==='bush').slice(0,24),bugs=points(homes.length*5,night?0xffe6a0:0x222211,.035);
  // birds: a flock overhead and a few perched on roofs
  const wing=new T.BufferGeometry();wing.setAttribute('position',new T.Float32BufferAttribute([0,0,.12,-.45,0,-.05,0,0,-.08,0,0,.12,0,0,-.08,.45,0,-.05],3));wing.computeVertexNormals();
  const flock=inst(wing,std(0x2a2c33),night?0:16),sit=inst(new T.SphereGeometry(.09,8,6),std(0x555a66),night?0:Math.min(14,map.boxes.length));
  const roofs=map.boxes.slice(0,sit.count).map(([x,z,w,d,h])=>[x+rnd(-w/3,w/3),h+.55,z+d/2]);
  // sagging cables with pennants across some streets
  const flags=std(0xffffff),pen=inst(new T.PlaneGeometry(.3,.42).translate(0,-.21,0),flags,120),wires=[];patch(flags,'flag','transformed.z+=gust*.14*(-position.y)*2.*sin(uT*4.+ph*2.);');
  let n=0;for(const[a,b]of map.roads.x.slice(0,2))for(const z of[-6,16]){for(let i=0;i<=24;i++){const u=i/24,x=a-.6+(b-a+1.2)*u,y=4.7-Math.sin(u*Math.PI)*.45;wires.push(new T.Vector3(x,y,z));if(i&&i<24)wires.push(new T.Vector3(x,y,z));if(i%2&&n<120){put(pen,n,x,y,z);pen.setColorAt(n++,col.set(pick([0xc8553d,0x2f6f73,0xd9a441,0xe6dccb])))}}}
  root.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(wires),new T.LineBasicMaterial({color:0x22232a})));
  // drifting clouds
  const sky=new T.Mesh(new T.SphereGeometry(180,32,16),new T.ShaderMaterial({uniforms:{uT:U.uT,cover:{value:0},tint:{value:new T.Color(scene.fog.color).lerp(col.set(night?0x39415e:0xffffff),.6)}},side:T.BackSide,transparent:true,depthWrite:false,fog:false,
   vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:NOISE+'uniform float uT,cover;uniform vec3 tint;varying vec3 d;void main(){vec3 n=normalize(d);vec2 p=n.xz/(n.y+.18)*1.6+uT*.012;float f=.55*vn(p)+.3*vn(p*2.3)+.15*vn(p*5.1);gl_FragColor=vec4(tint*(1.-.35*cover),smoothstep(.52-.3*cover,.85,f)*smoothstep(.02,.25,n.y)*.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));root.add(sky);
  // rain streaks and splash rings
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(new Float32Array([400,900,1500][q]*6),3));const drops=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xaebbd0,transparent:true,opacity:.35,depthWrite:false}));drops.frustumCulled=false;root.add(drops);
  const dv=Array.from({length:rg.attributes.position.count/2},()=>[rnd(-14,14),rnd(0,12),rnd(-14,14)]),ring=inst(new T.RingGeometry(.8,1,10).rotateX(-1.5708),new T.MeshBasicMaterial({color:0xcfd8e8,transparent:true,opacity:.35,depthWrite:false}),[40,90,140][q]),rings=Array.from({length:ring.count},()=>({t:Math.random(),x:0,z:0}));
  const move=(l,dt,w,people)=>{for(const p of people){const dx=l.x-p.x,dz=l.z-p.z,d=Math.hypot(dx,dz);if(l.y<.4&&d<.8&&p.v>.5){l.vx+=dx/(d+.1)*p.v*.5;l.vz+=dz/(d+.1)*p.v*.5;l.rest=0;l.y+=.15}}
    l.x+=l.vx*dt;l.z+=l.vz*dt;const f=Math.exp(-2*dt);l.vx*=f;l.vz*=f};
  parts=[(dt,t,people)=>{const w=wind(t),c=cam.position;
   fall.forEach((l,i)=>{move(l,dt,w,people);if(l.y>.06){l.y-=dt*(.45+.2*Math.sin(t*3+l.s));l.x+=(w.x*.5+Math.sin(t*2+l.s)*.4)*dt;l.z+=(w.y*.5+Math.cos(t*1.7+l.s)*.4)*dt}else{l.y=.06;l.rest+=dt;if(l.rest>7+l.s)drop(l)}
    const a=l.y>.07?t*2+l.s:0;put(air,i,l.x,l.y,l.z,-1.57+Math.sin(a)*1.1,a*.6,l.s)});
   papers.forEach((l,i)=>{move(l,dt,w,people);const g=Math.max(0,Math.sin(t*.4+l.s*3)-.7)*5;l.x+=w.x*g*dt;l.z+=w.y*g*dt;l.y+=((.06+g*.12*Math.abs(Math.sin(t*5+l.s)))-l.y)*Math.min(1,dt*6);if(Math.abs(l.x)>52||Math.abs(l.z)>52){l.x=-w.x*rnd(10,45);l.z=rnd(-45,45)}const a=g?t*5+l.s:0;put(scrap,i,l.x,l.y,l.z,-1.57+Math.sin(a)*g*.5,a*.4,l.s)});
   for(let i=0;i<md.count;i++){let x=md.getX(i)+(w.x*.12+Math.sin(t*.7+i)*.05)*dt,y=md.getY(i)+Math.sin(t*.5+i*3)*.08*dt,z=md.getZ(i)+w.y*.12*dt;if(x-c.x>12)x-=24;if(x-c.x<-12)x+=24;if(z-c.z>12)z-=24;if(z-c.z<-12)z+=24;md.setXYZ(i,x,y,z)}md.needsUpdate=true;motes.material.opacity=(night?.15:.5)*(1-rain);
   const b=bugs.geometry.attributes.position;for(let i=0;i<b.count;i++){const[,x,z]=homes[i/5|0],s=i*2.1,y=night?4.15:1.1;b.setXYZ(i,x+Math.sin(t*2.3+s)*.45+Math.sin(t*7+s)*.08,y+Math.sin(t*3.1+s*2)*.25,z+Math.cos(t*1.9+s)*.45)}b.needsUpdate=true;bugs.visible=rain<.2;
   for(let i=0;i<flock.count;i++){const a=t*(.09+(i%3)*.004)+i*.17,r=38+(i%5)*3;put(flock,i,Math.cos(a)*r+(i%4)*2,24+(i%6)+Math.sin(t+i),Math.sin(a)*r,0,-a,0,1,1,1+Math.sin(t*8+i)*.1)}
   roofs.forEach(([x,y,z],i)=>put(sit,i,x,y+Math.max(0,Math.sin(t*3+i*7)-.96)*2,z,0,0,0,1,1.1,1.4));
   sky.position.copy(c);sky.material.uniforms.cover.value=rain;drops.visible=rain>.01;ring.visible=drops.visible;drops.material.opacity=rain*.4;
   if(drops.visible){const p=rg.attributes.position;dv.forEach((d,i)=>{d[1]-=dt*13;if(d[1]<0){d[1]+=12;d[0]=rnd(-14,14);d[2]=rnd(-14,14)}const x=c.x+d[0],z=c.z+d[2];p.setXYZ(i*2,x,d[1],z);p.setXYZ(i*2+1,x+w.x*.06,d[1]+.45,z+w.y*.06)});p.needsUpdate=true;
    rings.forEach((r,i)=>{r.t+=dt*3;if(r.t>1){r.t=0;r.x=c.x+rnd(-11,11);r.z=c.z+rnd(-11,11)}put(ring,i,r.x,.06,r.z,0,0,0,.02+r.t*.12)});ring.instanceMatrix.needsUpdate=true}
   for(const x of[air,scrap,flock,sit])x.instanceMatrix.needsUpdate=true}];
 }
 // positional one-shot: pitch sweeps for birds and voices
 function tone(ac,x,z,f0,f1,at,len,vol,type){const c=cam.position,d=Math.hypot(x-c.x,z-c.z),e=cam.matrixWorld.elements,g=ac.createGain(),p=ac.createStereoPanner(),os=ac.createOscillator(),s=ac.currentTime+at;
  p.pan.value=d>.5?Math.max(-1,Math.min(1,((x-c.x)*e[0]+(z-c.z)*e[2])/d)):0;os.type=type||'sine';os.frequency.setValueAtTime(f0,s);os.frequency.exponentialRampToValueAtTime(f1,s+len);g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(vol/(1+d*.15),s+len*.25);g.gain.exponentialRampToValueAtTime(.0001,s+len);os.connect(g).connect(p).connect(ac.destination);os.start(s);os.stop(s+len)}
 function sounds(ac,dt,talkers){if(!rainCtx){rainCtx=ac;const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(Math.random()<.002?3:.5);const s=ac.createBufferSource(),f=ac.createBiquadFilter();rainGain=ac.createGain();rainGain.gain.value=0;s.buffer=b;s.loop=true;f.type='highpass';f.frequency.value=900;s.connect(f).connect(rainGain).connect(ac.destination);s.start()}
  rainGain.gain.value=rain*.12;if((sinceChirp-=dt)>0)return;sinceChirp=rnd(.5,2.2);
  const t=trees.length&&pick(trees);if(t&&!night&&rain<.2){const f=rnd(2400,4200);for(let i=0;i<pick([2,3,5]);i++)tone(ac,t[1],t[2],f,f*rnd(.7,1.4),i*.11,.08,.09)}
  else if(t&&night)for(let i=0;i<6;i++)tone(ac,t[1],t[2],4300,4300,i*.06,.03,.03);
  for(const p of talkers.slice(0,2))for(let i=0;i<5;i++)tone(ac,p.x,p.z,rnd(110,230),rnd(110,230),i*.14,.11,.05,'triangle');
  if(Math.random()<.04){const a=rnd(0,6.3);for(let i=0;i<2;i++)tone(ac,Math.cos(a)*70,Math.sin(a)*70,390,385,i*.4,.3,.25,'sawtooth')}}
 return{load,update(dt,elapsed,people,ac,muted,sun){if(!root)return;time+=dt;U.uT.value=time;
  // weather follows the match clock and map seed, so every player sees the same rain
  const wettable=map.tod==='overcast'||map.tod==='evening'||map.seed%4===0,ph=(elapsed+map.seed%90)%240;
  rain=wettable?T.MathUtils.smoothstep(ph,60,80)*(1-T.MathUtils.smoothstep(ph,140,165)):0;wet+=(Math.max(rain,ph>140&&wettable?1-(ph-140)/90:0)-wet)*Math.min(1,dt*.3);U.uWet.value=Math.max(0,wet);
  sun.intensity=base*(1-.4*rain)*(1+.04*Math.sin(time*.13));scene.fog.far=fogBase*(1-.18*rain);
  people.slice().sort((a,b)=>(a.x-cam.position.x)**2+(a.z-cam.position.z)**2-(b.x-cam.position.x)**2-(b.z-cam.position.z)**2).slice(0,8).forEach((p,i)=>U.uPush.value[i].set(p.x,0,p.z));
  for(const f of parts)f(dt,time,people);if(ac&&!muted)sounds(ac,dt,people.filter(p=>p.talk&&Math.hypot(p.x-cam.position.x,p.z-cam.position.z)<12));else if(rainGain)rainGain.gain.value=0}}}
