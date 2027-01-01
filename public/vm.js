import * as T from '/three/three.module.js';
// the one pistol model, used in first person and in other players' hands. Barrel points to -z.
let parts;
function pistolParts(){if(parts)return parts;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#b4b4b4';x.fillRect(0,0,128,128);
 for(let i=0;i<500;i++){x.strokeStyle=`rgba(${i%3?'60,60,60':'255,255,255'},.25)`;const u=Math.random()*128,v=Math.random()*128;x.beginPath();x.moveTo(u,v);x.lineTo(u+Math.random()*9,v+Math.random()*2);x.stroke()}
 const wear=new T.CanvasTexture(c),std=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness,roughnessMap:wear});
 return parts={steel:std(0x4a4e57,.4,.95),frame:std(0x1d1e22,.75,.35),dot:new T.MeshBasicMaterial({color:0x9dffb0})}}
export function buildPistol(){const{steel,frame,dot}=pistolParts(),gun=new T.Group(),slide=new T.Group(),mag=new T.Group();gun.add(slide,mag);
 const add=(p,g,m,x,y,z,rx=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.x=rx;p.add(o);return o},bx=(a,b,c)=>new T.BoxGeometry(a,b,c),cyl=(r,l)=>new T.CylinderGeometry(r,r,l,12);
 // bevelled side profile (z,y), extruded across the width
 const prof=(p,m,pts,w)=>{const s=new T.Shape(pts.map(([z,y])=>new T.Vector2(-z,y))),g=new T.ExtrudeGeometry(s,{depth:w-.004,bevelThickness:.002,bevelSize:.002,bevelSegments:2});g.translate(0,0,-(w-.004)/2);g.rotateY(Math.PI/2);add(p,g,m,0,0,0)};
 prof(slide,steel,[[-.112,.006],[.074,.006],[.074,.038],[.064,.043],[-.104,.043],[-.112,.034]],.032);
 prof(gun,frame,[[-.108,-.012],[-.108,.006],[.078,.006],[.084,-.006],[.062,-.016],[.086,-.104],[.04,-.11],[.022,-.026],[-.04,-.022],[-.05,-.012]],.029);
 for(let i=0;i<6;i++)for(const s of[-1,1])add(slide,bx(.002,.028,.003),frame,s*.0162,.025,.03+i*.007);
 add(slide,bx(.002,.016,.044),frame,.0158,.032,-.022);add(slide,bx(.012,.002,.044),frame,.007,.0432,-.022);
 add(slide,bx(.005,.008,.007),frame,0,.047,-.103);add(slide,new T.SphereGeometry(.0017,8,6),dot,0,.048,-.099);
 for(const s of[-1,1]){add(slide,bx(.006,.008,.009),frame,s*.008,.047,.064);add(slide,new T.SphereGeometry(.0015,8,6),dot,s*.008,.048,.069)}
 add(slide,cyl(.0085,.012),steel,0,.022,-.114,1.5708);add(slide,cyl(.005,.002),frame,0,.022,-.121,1.5708);add(gun,cyl(.004,.01),steel,0,-.001,-.11,1.5708);
 add(gun,new T.TorusGeometry(.021,.0032,8,20,Math.PI*1.25),frame,0,-.024,.004).rotation.set(0,1.5708,3.3);add(gun,bx(.005,.022,.005),steel,0,-.021,.01,.3);
 for(const s of[-1,1]){for(let i=0;i<6;i++)add(gun,bx(.001,.003,.03),steel,s*.0148,-.038-i*.011,.046+i*.003,-.25);add(gun,bx(.003,.006,.016),steel,s*.0155,-.006,.018)}
 add(mag,bx(.022,.092,.03),steel,0,-.064,.052,-.27);add(mag,bx(.031,.009,.046),frame,0,-.112,.065,-.06);
 return{gun,slide,mag}}
// first-person hands and pistol, animated in camera space
export function makeViewModel(scene,cam){
 scene.add(cam);const root=new T.Group();root.visible=false;cam.add(root);
 const std=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness}),
  steel=std(0x2b2e34,.28,.9),frame=std(0x17181b,.55,.4),skin=std(0xc98f6c,.65),sleeve=std(0xc8553d,.9),brass=std(0xc59a45,.3,.9);
 const add=(p,g,m,x,y,z,rx=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.x=rx;p.add(o);return o},bx=(a,b,c)=>new T.BoxGeometry(a,b,c),cap=(r,l)=>new T.CapsuleGeometry(r,l,4,10);
 const{gun,slide,mag}=buildPistol(),right=new T.Group(),left=new T.Group();root.add(gun,left);gun.add(right);
 const hand=(p,s)=>{add(p,bx(.04,.07,.06),skin,s*.022,-.055,.06,-.25);for(let f=0;f<3;f++)add(p,cap(.0095,.045),skin,-s*.002,-.042-f*.022,.022+f*.005).rotation.z=1.5708;
  add(p,cap(.01,.045),skin,s*.027,-.018,.035,1.35);add(p,cap(.03,.04),skin,s*.03,-.085,.105,1.1);add(p,cap(.042,.24),sleeve,s*.075,-.15,.24,1.15).rotation.z=-s*.28};
 hand(right,1);hand(left,-1);
 const flash=new T.Group();gun.add(flash);const fm=new T.MeshBasicMaterial({color:0xffc56a,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 for(let i=0;i<3;i++)add(flash,new T.PlaneGeometry(.035,.16),fm,0,.022,-.16).rotation.set(1.5708,i*1.047,0);
 const light=new T.PointLight(0xffb060,0,9,2);light.position.set(.15,-.1,-.6);cam.add(light);
 const shells=Array.from({length:8},()=>{const s=add(scene,new T.CylinderGeometry(.006,.006,.022,8),brass,0,-9,0);s.v=new T.Vector3();s.life=0;return s});
 let held=0,draw=0,kick=0,ads=0,sprint=0,phase=0,lastYaw=0,lastPitch=0,swayX=0,swayY=0,next=0,dip=0,wasAir=false;
 return{fire(show){kick=1;if(!show)return;const s=shells[next=(next+1)%8];gun.getWorldPosition(s.position);s.v.set(1.6,1.8,.2).applyQuaternion(cam.quaternion);s.life=1.2},
  update(dt,o){const k=r=>1-Math.exp(-r*dt);
   draw+=((o.show&&o.gun?1:0)-draw)*k(9);held+=(o.block-held)*k(12);ads+=((o.ads?1:0)-ads)*k(14);sprint+=((o.speed>4.5&&!o.ads&&!o.reload?1:0)-sprint)*k(8);kick*=Math.exp(-14*dt);
   swayX+=(Math.max(-.06,Math.min(.06,(o.yaw-lastYaw)*.6))-swayX)*k(10);swayY+=(Math.max(-.05,Math.min(.05,(o.pitch-lastPitch)*.6))-swayY)*k(10);lastYaw=o.yaw;lastPitch=o.pitch;
   if(wasAir&&!o.air)dip=1;wasAir=o.air;dip*=Math.exp(-7*dt);phase+=dt*(1.6+o.speed*2.2);
   const calm=1-ads*.85,bob=Math.min(o.speed,6)*.0028*calm,e=draw*draw*(3-2*draw);
   const t=o.reload?1-o.reload/1.8:0,tilt=o.reload?Math.min(1,Math.sin(Math.PI*t)*2.2):0,out=t>.18&&t<.65?Math.sin((t-.18)/.47*Math.PI):0,rack=t>.75&&t<.92?Math.sin((t-.75)/.17*Math.PI):0;
   root.visible=draw>.02;
   gun.position.set(.15*(1-ads)+Math.sin(phase)*bob+swayX-sprint*.05,-.11*(1-ads)-.05*ads-Math.abs(Math.cos(phase))*bob-(1-e)*.35-dip*.05+Math.sin(phase*.35)*.003*calm-swayY-sprint*.05+tilt*.02,-.36+ads*.03+kick*.07+held*.17);
   gun.rotation.set(-(1-e)*1.3+kick*.28*(1-ads*.5)-swayY*1.5-sprint*.35+tilt*.4+held*.9,swayX*1.5+sprint*.7+.04*(1-ads),(1-e)*.8+sprint*.3+tilt*.8);
   slide.position.z=Math.max(kick>.15?kick*.045:0,rack*.045,o.empty&&!o.reload?.04:0);
   mag.position.y=-out*.3;
   left.position.copy(gun.position);left.rotation.copy(gun.rotation);left.position.x-=sprint*.15+out*.04;left.position.y-=sprint*.15+out*.25;
   flash.visible=o.show&&kick>.5;flash.rotation.z=next;flash.scale.setScalar(.7+kick*.6);light.intensity=flash.visible?kick*7:0;
   if(o.color)sleeve.color.set(o.color);
   for(const s of shells){if(s.life<=0)continue;s.life-=dt;s.v.y-=9*dt;s.position.addScaledVector(s.v,dt);s.rotation.x+=dt*14;s.rotation.z+=dt*9;if(s.position.y<.02){s.position.y=.02;s.v.multiplyScalar(.35);s.v.y=Math.abs(s.v.y)}if(s.life<=0)s.position.y=-9}}}}
