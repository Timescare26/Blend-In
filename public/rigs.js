// Rigged GLB animals (pigeon, cat, snake). The shape-built body stays until the file loads, or if it fails.
import * as T from 'three';
import {GLTFLoader} from '/jsm/loaders/GLTFLoader.js';
import {clone} from '/jsm/utils/SkeletonUtils.js';
// axis/size: fit the model's height or length to this many metres
const RIG={1:{file:'pigeon',axis:'y',size:.44},3:{file:'cat',axis:'z',size:.8},4:{file:'snake',axis:'z',size:1.4}},files={};
const load=k=>files[k]??=new GLTFLoader().loadAsync(`/models/${RIG[k].file}.glb`);
export function attachRig(g,kind,drop){if(!RIG[kind])return;load(kind).then(file=>{
 const model=clone(file.scene),mats=[];model.updateMatrixWorld(true);
 const size=new T.Box3().setFromObject(model).getSize(new T.Vector3());model.scale.multiplyScalar(RIG[kind].size/size[RIG[kind].axis]);
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.frustumCulled=false;o.material=o.material.clone();mats.push([o.material,o.material.color.clone(),o.material.transparent])});
 const mixer=new T.AnimationMixer(model),act={};for(const c of file.animations)act[c.name]=mixer.clipAction(c);
 for(const n of['Strike','Peck'])if(act[n]){act[n].setLoop(T.LoopOnce,1);act[n].clampWhenFinished=true}
 drop();g.add(model);act.Idle.play();mixer.update(Math.random()*2);
 g.userData.rig={mixer,act,mats,cur:'Idle',once:0,peckIn:2+Math.random()*4,shot:0};
}).catch(e=>{delete files[kind];console.warn('animal model failed',kind,e)})}
function play(r,name,fade=.18){if(r.cur===name||!r.act[name])return;const next=r.act[name].reset().setEffectiveWeight(1).play();r.act[r.cur].crossFadeTo(next,fade,false);r.cur=name}
const pace=(v,ref)=>T.MathUtils.clamp(v/ref,.6,2.5);
export function animateRig(g,dt){const u=g.userData,r=u.rig,sp=u.speed||0,kind=u.kind;
 for(const[m,base,wasClear]of r.mats){const f=u.fade||0,clear=wasClear||f>.01;if(m.transparent!==clear){m.transparent=clear;m.needsUpdate=true}m.opacity=1-f*.65;m.color.copy(base).lerp(new T.Color(u.tint??0x77806a),f)}
 if(u.dead)return;
 const fired=(u.recoil||0)>r.shot+.3;r.shot=u.recoil||0;r.once=Math.max(0,r.once-dt);
 if(kind===4&&fired){r.cur!=='Strike'?play(r,'Strike',.05):r.act.Strike.reset().play();r.once=r.act.Strike.getClip().duration}
 let name='Idle',rate=1;
 if(kind===1){if(u.y>.15)name='Fly';else if(sp>.2){name='Walk';rate=pace(sp,.7)}
  else{r.peckIn-=dt;if(r.peckIn<=0){r.once=r.act.Peck.getClip().duration;r.peckIn=r.once+2+Math.random()*5}if(r.once>0)name='Peck'}
  if(name!=='Idle'&&name!=='Peck')r.once=0}
 else if(kind===3){if(sp>(r.cur==='Run'?2.2:2.6)){name='Run';rate=pace(sp,3.5)}else if(sp>.2){name='Walk';rate=pace(sp,1.1)}}
 else{if(r.once>0)name='Strike';else if(sp>.15){name='Slither';rate=pace(sp,.9)}}
 play(r,name);r.act[name].timeScale=rate;r.mixer.update(dt)}
