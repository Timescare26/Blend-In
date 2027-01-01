import * as T from '/three/three.module.js';
import {buildPistol} from './vm.js';
import {attachRig,animateRig} from './rigs.js';
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),cache={};
const S=(x,y,z,c,px,py,pz,rx=0)=>[new T.SphereGeometry(1,12,9).scale(x,y,z),c,px,py,pz,rx],C=(a,b,h,c,px,py,pz,rx=0)=>[new T.CylinderGeometry(a,b,h,8),c,px,py,pz,rx];
function merge(parts){const pos=[],nor=[],col=[];for(const[g,c,x,y,z,rx]of parts){const n=g.rotateX(rx).translate(x,y,z).toNonIndexed(),k=new T.Color(c);pos.push(...n.attributes.position.array);nor.push(...n.attributes.normal.array);for(let i=n.attributes.position.count;i--;)col.push(k.r,k.g,k.b);g.dispose();n.dispose()}
 const m=new T.BufferGeometry();for(const[a,v]of[['position',pos],['normal',nor],['color',col]])m.setAttribute(a,new T.Float32BufferAttribute(v,3));return m}
const eyes=(x,y,z,r=.018)=>[-1,1].map(s=>S(r,r,r,0x0c0a08,s*x,y,z));
// body parts, leg [radius,length,x,y,z,colour]
const DEF={
1:{body:[S(.11,.11,.17,0x7d8796,0,.2,0),S(.07,.08,.08,0x4f6a72,0,.29,.1),S(.062,.062,.065,0x667080,0,.36,.13),C(0,.022,.07,0xd9a13b,0,.35,.22,1.5708),C(.02,.09,.16,0x4a515d,0,.2,-.2,-1.5708),...eyes(.045,.375,.17,.012)],leg:[.011,.11,.045,.11,0,0xd06a62],wing:0x5b6472},
2:{body:[S(.19,.2,.38,0xb07c46,0,.52,0),S(.17,.19,.17,0xe6d3b0,0,.5,.2),S(.14,.14,.15,0xb07c46,0,.78,.38),S(.075,.065,.12,0xe6d3b0,0,.74,.52),S(.03,.025,.025,0x14100c,0,.76,.63),...eyes(.065,.82,.5)],leg:[.055,.4,.12,.4,.23,0xb07c46]},
3:{body:[S(.11,.12,.26,0x4c4a50,0,.31,0),S(.1,.095,.095,0x4c4a50,0,.47,.25),S(.015,.012,.012,0xe58f9a,0,.46,.345),...eyes(.04,.49,.335,.017)],leg:[.032,.23,.065,.23,.16,0xd8d4cc]},
5:{body:[S(.28,.31,.56,0x8b8078,0,1.02,0),S(.19,.2,.3,0xc9bfb2,0,.88,.05),C(.11,.17,.52,0x8b8078,0,1.35,.52,.75),S(.15,.16,.26,0x8b8078,0,1.55,.77,.35),S(.11,.1,.13,0xd8cfc2,0,1.46,.98),C(.015,.06,.34,0x6d625b,-.09,1.85,.66,-.15),C(.015,.06,.34,0x6d625b,.09,1.85,.66,-.15),S(.05,.2,.4,0x3b302a,0,1.45,.4,-.8),C(.015,.035,.5,0x3b302a,0,.86,-.6,.35),...eyes(.125,1.6,.86,.025)],leg:[.085,.8,.18,.8,.36,0x7c716a]}};
const leg=([r,h,,,,c])=>merge([C(r,r*.7,h,c,0,-h/2,0),S(r*.95,r*.6,r*1.2,0x2a221d,0,-h+r*.4,r*.3)]);
export function makeAnimal(kind){const g=build(kind);attachRig(g,kind,()=>{const u=g.userData;for(const c of[...g.children])if(c!==u.gun)g.remove(c);u.limbs.length=u.wings.length=u.segs.length=0;delete u.tail;delete u.ears});return g}
function build(kind){const g=new T.Group(),limbs=[],wings=[],segs=[];g.userData={kind,limbs,wings,segs,speed:0,t:Math.random()*9};
 const{gun}=buildPistol();gun.rotation.y=Math.PI;gun.position.set(0,[0,.36,.78,.48,.16,1.4][kind],.08);gun.visible=false;g.add(gun);g.userData.gun=gun;
 const add=(geo,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m};
 if(kind===4){const a=cache.seg??=merge([S(.07,.055,.1,0x5f7d34,0,0,0),S(.04,.02,.07,0xd0c06a,0,-.038,0)]),head=cache.head??=merge([S(.085,.05,.12,0x4d6a2a,0,0,0),C(.004,.004,.1,0xc02630,0,-.01,.15,1.5708),...eyes(.05,.025,.07,.015)]);
  for(let i=0;i<11;i++){const s=add(i?a:head,0,.065,.35-i*.12);if(i)s.scale.setScalar(1-i*.065);segs.push(s)}return g}
 const d=DEF[kind],c=cache[kind]??={body:merge(d.body.map(p=>[p[0].clone(),...p.slice(1)])),leg:leg(d.leg),wing:d.wing&&merge([S(.018,.065,.14,d.wing,0,0,-.03)])};
 const[,,lx,ly,lz]=d.leg;for(const z of kind===1?[0]:[lz,-lz])for(const x of[-lx,lx])limbs.push(add(c.leg,x,ly,z));
 const part=(geo,c,x,y,z,list)=>{geo.translate(0,list==='ears'?.04:.15,0);const m=add(geo,x,y,z);m.material=new T.MeshStandardMaterial({color:c,roughness:.85});(g.userData[list]??=[]).push(m);return m};
 if(kind===2||kind===3){const dog=kind===2;for(const s of[-1,1])part(dog?new T.SphereGeometry(1,8,6).scale(.04,.11,.06):new T.ConeGeometry(.045,.1,6),dog?0x6b4526:0x4c4a50,s*(dog?.13:.055),dog?.76:.53,dog?.35:.24,'ears');
  part(new T.CylinderGeometry(.015,dog?.045:.03,dog?.3:.4,7),dog?0xb07c46:0x35333a,0,dog?.6:.35,dog?-.36:-.24,'tail').rotation.x=dog?-.8:-.35}
 if(c.wing)for(const s of[-1,1])wings.push(add(c.wing,s*.11,.23,0));return g}
export function animateAnimal(g,dt){const u=g.userData,kind=u.kind,sp=Math.min(u.speed||0,7);u.t+=dt*(1.5+sp*2.6);
 const sw=Math.sin(u.t*(u.kind===5?.8:1.3))*Math.min(.75,sp*.3),fly=u.y>.15,k=Math.min(1,dt*12),was=u.sy||0;u.sy=was+((u.y||0)-was)*k;const climb=u.sy-was>.005;u.gun.visible=!!u.g&&!u.dead;u.recoil=Math.max(0,(u.recoil||0)-dt*6);u.gun.position.z=.08-u.recoil*.05;
 if(u.camo||u.fade>.01){u.fade=(u.fade||0)+((u.camo?1:0)-(u.fade||0))*Math.min(1,dt*3);if(!u.camoMat){u.camoMat=mat.clone();u.camoMat.transparent=true;u.segs.forEach(s=>s.material=u.camoMat)}u.camoMat.opacity=1-u.fade*(.65+Math.sin(u.t*2)*.05);u.camoMat.color.set(0xffffff).lerp(new T.Color(u.tint??0x77806a),u.fade)}
 else if(u.camoMat){u.segs.forEach(s=>s.material=mat);u.camoMat.dispose();u.camoMat=null}
 const gait=sp>2.4?[0,1,1,0]:[0,1,1.5,.5];u.limbs.forEach((l,i)=>l.rotation.x=fly?1:kind===1?sw*(i?-1:1):Math.sin(u.t*(kind===5?.8:1.3)+gait[i]*Math.PI)*Math.min(.75,sp*.3));
 u.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(fly?1.2+(climb?Math.sin(u.t*7)*.9:.25+Math.sin(u.t*2)*.06):0));
 u.segs.forEach((s,i)=>{s.position.x=Math.sin(u.t*.9-i*.7)*.09*Math.min(1,.25+sp)*(i?1:.4)});
 g.position.y=u.sy+(sp>.2&&u.kind!==4?Math.abs(Math.sin(u.t))*.025:0);
 g.rotation.z=u.dead?1.5:0;u.now=(u.now||0)+dt;
 u.tail?.forEach(m=>m.rotation.z=Math.sin(u.now*(kind===2?9:2))*(kind===2?.5:.3));u.ears?.forEach((m,i)=>m.rotation.z=Math.max(0,Math.sin(u.now*1.7+i*2)-.9)*3*(i?-1:1));
 if(u.rig){animateRig(g,dt);g.position.y=u.sy;g.rotation.x=0;return}
 const rest=u.m===3&&sp<.2&&!u.dead;u.sit=(u.sit||0)+((rest?1:0)-(u.sit||0))*Math.min(1,dt*5);
 if(kind===4)u.segs.forEach((s,i)=>{const q=i*.65,r=.08+i*.014;s.position.x+=(Math.sin(q)*r-s.position.x)*u.sit;s.position.z=(.35-i*.12)*(1-u.sit)+Math.cos(q)*r*u.sit;s.rotation.y=(q+1.57)*u.sit;s.position.y=.065+(i?0:.14*u.sit)});
 else if(kind===2||kind===3){u.limbs.forEach((l,i)=>{if(i>1)l.rotation.x+=-1.3*u.sit});g.position.y-=u.sit*(kind===2?.1:.05)}g.rotation.x=-(u.sit||0)*(kind===2||kind===3?.35:0)+(u.kind===1&&!sp&&!fly?Math.max(0,Math.sin(u.t*2.5))*.5:0)}
