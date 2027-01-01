import * as T from '/three/three.module.js';
import {person,animate} from './chars.js';
import {makeAnimal,animateAnimal} from './animals.js';
import {buildCity} from './city.js';
import {makeVolumetrics} from './vol.js';
import {makeViewModel} from './vm.js';
import {makeWorld} from './world.js';
import {loadProps,placeProps,SWAP} from './props.js';
import {buildPistol} from './vm.js';
let camKick=0,lastShot=0,relAt=0;
const $=id=>document.getElementById(id),COATS=[0xc8553d,0x2f6f73,0xd9a441,0x6b5b95,0x3d5a80,0x8a9a5b];
['Brick','Teal','Mustard','Plum','Navy','Sage'].forEach((n,i)=>$('coat').add(new Option(n+' coat',i)));
if(!localStorage.v22)localStorage.q=0;
const ren=new T.WebGLRenderer({antialias:localStorage.q!=='0'});ren.setPixelRatio(Math.min(devicePixelRatio,1.5));ren.setSize(innerWidth,innerHeight);ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFShadowMap;ren.toneMappingExposure=1.05;ren.toneMapping=T.ACESFilmicToneMapping;document.body.prepend(ren.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x8d7a9e);scene.fog=new T.Fog(0x8d7a9e,30,120);
const cam=new T.PerspectiveCamera(65,innerWidth/innerHeight,.1,200);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setSize(innerWidth,innerHeight)};
const hemi=new T.HemisphereLight(0xbfd0ff,0x6b4a3a,1.4);scene.add(hemi);
const sun=new T.DirectionalLight(0xffb46b,2.6);sun.position.set(-40,45,20);sun.castShadow=true;sun.shadow.radius=4;sun.shadow.bias=-.0003;sun.shadow.normalBias=.035;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,far:150});scene.add(sun);
const vol=makeVolumetrics(ren,scene,cam,sun,hemi),vm=makeViewModel(scene,cam),world=makeWorld(scene,cam);
// soft contact shadow under each character
const blobC=document.createElement('canvas');blobC.width=blobC.height=64;{const x=blobC.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}
const blobG=new T.PlaneGeometry(1.1,1.1).rotateX(-Math.PI/2),blobM=new T.MeshBasicMaterial({map:new T.CanvasTexture(blobC),transparent:true,depthWrite:false}),blobs=new T.InstancedMesh(blobG,blobM,160),bm=new T.Matrix4();blobs.frustumCulled=false;blobs.count=0;scene.add(blobs);
let boxes=[];
const ring=new T.Mesh(new T.CylinderGeometry(1,1,6,96,1,true),new T.MeshBasicMaterial({color:0xff5d73,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));ring.position.y=3;ring.visible=false;scene.add(ring);
function quality(q){ren.setPixelRatio(Math.min(devicePixelRatio,[.7,1,1.5][q]));ren.setSize(innerWidth,innerHeight);sun.castShadow=q>0;sun.shadow.mapSize.setScalar(q>1?2048:1024);sun.shadow.map?.dispose();sun.shadow.map=null;ren.shadowMap.autoUpdate=q>1;ren.shadowMap.needsUpdate=true;localStorage.q=q}
if(!localStorage.v22){localStorage.q=0;localStorage.v22=1}$('quality').value=localStorage.q;$('quality').onchange=e=>quality(+e.target.value);quality(+$('quality').value);
const people=new Map();let party,room,me,state,yaw=0,pitch=.25,first=false,gun=false,crouch=false,pose=0,keys={};
const note=s=>{$('note').textContent=s;clearTimeout(note.t);note.t=setTimeout(()=>$('note').textContent='',4000)};
const client=new Colyseus.Client(location.origin.replace(/^http/,'ws'));
$('form').onchange=()=>room?.send('pick',+$('form').value);
function clear(){$('stam').hidden=true;$('cross').hidden=true;ads=false;first=false;people.forEach(g=>{scene.remove(g);g.traverse(o=>{if(o.isSkinnedMesh){o.geometry.dispose();o.skeleton.dispose()}})});people.clear();state=me=null;gun=crouch=false;pose=0;ring.visible=false;$('hud').textContent=''}
let city,seed,ads=false,hud={},ac;
function sound(kind,x=cam.position.x,z=cam.position.z){ac??=new AudioContext();ac.resume();const dx=x-cam.position.x,dz=z-cam.position.z,d=Math.hypot(dx,dz),vol=1/(1+d*.12),
 len={shot:.22,click:.03,reload:.08,road:.07,walk:.06,grass:.09}[kind],buf=ac.createBuffer(1,ac.sampleRate*len,ac.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**4;
 if(kind==='shot')return muted||gunshot(x,z,d,d>.5?(-dx*Math.cos(yaw)+dz*Math.sin(yaw))/d:0);
 const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),pan=ac.createStereoPanner();src.buffer=buf;f.frequency.value={shot:2200,road:900,walk:1700,grass:450}[kind]||5000;g.gain.value=muted?0:vol*(kind==='shot'?.8:.3);
 pan.pan.value=d>.5?(-dx*Math.cos(yaw)+dz*Math.sin(yaw))/d:0;src.connect(f).connect(g).connect(pan).connect(ac.destination);src.start()}
let muted=false,amb,ground;
// layered gunshot: crack, body and thump; duller with distance, with more early echo between buildings
function gunshot(x,z,d,side){const now=ac.currentTime,out=ac.createStereoPanner();out.pan.value=Math.max(-1,Math.min(1,side));out.connect(ac.destination);
 const near=(ground?.boxes||[]).filter(([bx,bz,w,h])=>Math.abs(x-bx)<w/2+5&&Math.abs(z-bz)<h/2+5).length,level=1/(1+d*.09),cut=12000/(1+d*.15);
 const noise=(at,len,type,hz,v)=>{const b=ac.createBuffer(1,ac.sampleRate*len,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**3;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type=type;f.frequency.value=Math.min(hz,cut);g.gain.value=v*level;s.connect(f).connect(g).connect(out);s.start(now+d/340+at)};
 noise(0,.05,'highpass',1800,.7);noise(0,.22,'lowpass',2600,.9);noise(.03,.5,'lowpass',700,.35);for(let i=1;i<=Math.min(near,3);i++)noise(i*.045,.16,'bandpass',1200,.4/i);
 const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,now);o.frequency.exponentialRampToValueAtTime(40,now+.14);g.gain.setValueAtTime(.7*level,now);g.gain.exponentialRampToValueAtTime(.001,now+.16);o.connect(g).connect(out);o.start(now);o.stop(now+.17)}
// pooled sparks and smoke
const bitG=new T.SphereGeometry(1,6,4),bits=Array.from({length:40},()=>{const m=new T.Mesh(bitG,new T.MeshBasicMaterial({transparent:true,depthWrite:false}));m.visible=false;m.v=new T.Vector3();scene.add(m);return m});let bit=0;
function puff(at,color,n,size,speed,life,fall){for(let i=0;i<n;i++){const m=bits[bit=(bit+1)%40];m.position.copy(at);m.v.set(Math.random()-.5,Math.random()-.3,Math.random()-.5).multiplyScalar(speed);m.material.color.set(color);m.scale.setScalar(size);Object.assign(m,{life,max:life,fall,visible:true})}}
function ambience(){if(amb)return;ac??=new AudioContext();ac.resume();amb=ac.createGain();amb.gain.value=muted?0:1;amb.connect(ac.destination);
 const buf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=buf.getChannelData(0);let v=0;for(let i=0;i<d.length;i++)d[i]=v=(v+.05*(Math.random()*2-1))/1.02;
 for(const[type,hz,vol,rate]of[['lowpass',260,.22,.07],['bandpass',520,.06,3.1]]){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),l=ac.createOscillator(),depth=ac.createGain();s.buffer=buf;s.loop=true;f.type=type;f.frequency.value=hz;g.gain.value=vol;l.frequency.value=rate;depth.gain.value=vol*.4;l.connect(depth).connect(g.gain);s.connect(f).connect(g).connect(amb);s.start(0,Math.random()*3);l.start()}}
addEventListener('pointerdown',ambience);
const surface=(x,z)=>{if(!ground)return'walk';if(ground.roads.x.some(([a,b])=>x>a&&x<b)||ground.roads.z.some(([a,b])=>z>a&&z<b))return'road';return ground.blocks.some(([a,b,c,d,k])=>k==='park'&&x>a&&x<c&&z>b&&z<d)?'grass':'walk'};
const SKY={day:[0x9fbbd8,0xfff0d8,2.8,1.2,160],overcast:[0x8f98a6,0xdfe4ee,1.1,1.8,120],evening:[0x8d7a9e,0xffb46b,2.6,1.25,120],night:[0x141b33,0x8fa8ff,.7,.7,95],fog:[0xaab0b4,0xe8e8e8,1,1.6,60]};
function load(n){if(n===seed)return;seed=n;const map=genMap(n);ground=map;if(city){scene.remove(city);city.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.normalMap?.dispose();o.material?.roughnessMap?.dispose();o.material?.dispose()})}
 city=buildCity(scene,{...map,props:map.props.filter(p=>!SWAP.has(p[0]))});placeProps(scene,map);boxes=map.solid.filter(b=>b[4]>1.6);const[sky,c,i,h,far]=SKY[map.tod];scene.background.set(sky);scene.fog.color.set(sky);scene.fog.far=far;sun.color.set(c);sun.intensity=i;hemi.intensity=h;vol.setMap(map,sky,c);world.load(city,map,+$('quality').value,i);note(map.name+', '+map.tod)}
loadProps().then(()=>{if(seed!==undefined){const n=seed;seed=undefined;load(n)}});
const fpGun=buildPistol().gun;fpGun.visible=false;scene.add(fpGun);
function bind(r){room=r;$('home').hidden=true;$('lob').hidden=false;
 r.onMessage('map',load);r.onMessage('pong',t=>{ping=Date.now()-t;net('Connected',ping)});
 r.onMessage('lobby',l=>{if(l.phase==='lobby')r.send('pick',+$('form').value);party=l.code;const pub=party==='PUBLIC',need=Math.max(0,l.min-l.list.length);$('invite').hidden=pub;$('start').hidden=pub||!l.host;$('start').disabled=need>0;
  if(l.phase!=='lobby')return;clear();$('menu').hidden=false;
  $('info').innerText=(pub?'Quick match':'Party password: '+party)+'\nPlayers: '+l.list.join(', ')+'\n'+(need?'Waiting for '+need+' more player':pub?'Starting soon':l.host?'Press Start match when everyone is here':'Waiting for the host to start')});
 r.onMessage('you',id=>{me=id;$('menu').hidden=true;note('Click the screen to look around. You look like everyone else.')});
 r.onMessage('s',s=>{state=s;hud=s;
  // remote motion is timed by the server's clock, so network jitter does not become animation jitter
  const ts=s.ts*1000,o=performance.now()-ts;off=off===undefined||ts<lastTs||o<off?o:off+(o-off)*.02;lastTs=ts;
  {const mine=s.a.find(v=>v[0]===me);if(mine){if(lastM===6&&mine[4]!==6&&(keys.ShiftLeft||keys.ShiftRight))crouch=false;lastM=mine[4]}}$('stam').hidden=s.dead;$('stam').value=s.st;ring.visible=s.radius<75;ring.scale.set(s.radius,1,s.radius);
  $('hud').textContent=`Time ${s.t/60|0}:${String(s.t%60).padStart(2,'0')}\nCivilians shot ${s.npc} of 3\nSuspicion ${s.sus}%\n${s.dead?'Eliminated':s.out?'Outside the cordon, get back!':'Alive'}`;
  const seen=new Set(s.a.map(v=>v[0]));people.forEach((q,id)=>{if(!seen.has(id)){scene.remove(q);q.userData.camoMat?.dispose();q.traverse(o=>{if(o.isSkinnedMesh){o.geometry.dispose();o.skeleton.dispose()}});people.delete(id)}});abilityHud(s.ab,people.get(me)?.userData.kind||0,s.dead);
  for(const [id,x,z,rot,m,c,g,coat,dead,y,kind,aim,look,camo] of s.a){let p=people.get(id),at0=null;if(p&&(p.userData.kind||0)!==kind){at0=p.position.clone();scene.remove(p);p.traverse(o=>{if(o.isSkinnedMesh){o.geometry.dispose();o.skeleton.dispose()}});p=null}if(!p){p=kind?makeAnimal(kind):person(COATS[coat],id);scene.add(p);p.position.copy(at0||{x,y:0,z});people.set(id,p)}Object.assign(p.userData,{x,z,rot,m,c,g,dead,y,camo},id===me?{}:{ads:aim,pitch:look});const q=p.userData;let buf=q.buf??=[];if(buf.length&&ts<buf.at(-1)[0])buf=q.buf=[];buf.push([ts,x,z]);if(buf.length>12)buf.shift()}});
 r.onMessage('note',note);r.onMessage('hit',()=>{const m=$('mark');m.style.opacity=1;setTimeout(()=>m.style.opacity=0,180)});r.onMessage('reload',m=>{const q=people.get(m.id);if(!q)return;q.userData.reload=1.8;const{x,z}=q.position;for(const t of[200,1150,1450])setTimeout(()=>{if(q.userData.g)sound(t>1400?'walk':'reload',q.position.x,q.position.z)},t)});
 r.onMessage('form',k=>note('You are now: '+FORMS[k]));r.onMessage('shot',s=>{const q=people.get(s.id);if(q)q.userData.recoil=1;if(s.id===me)vm.fire(first);sound('shot',s.x,s.z);if(s.id===me)camKick=.028;
  const from=new T.Vector3(s.x,s.y,s.z),to=new T.Vector3(s.tx,s.y,s.tz);if(q){q.updateMatrixWorld(true);if(s.id!==me||!first)q.userData.flash?.getWorldPosition(from);else from.copy(cam.position).addScaledVector(cam.getWorldDirection(new T.Vector3()),.5).y-=.08}
  puff(from,0xbbbbbb,3,.025,.4,.45,-.5);if(s.hit==='w')puff(to,0xffc060,7,.025,4,.25,9),puff(to,0x9a948c,4,.07,1,.5,.5);if(s.hit==='p')puff(to,0x8c1f28,8,.04,2,.35,6);
  const l=new T.Line(new T.BufferGeometry().setFromPoints([from,to]),new T.LineBasicMaterial({color:0xfff0b0}));scene.add(l);setTimeout(()=>{scene.remove(l);l.geometry.dispose();l.material.dispose()},60)});
 r.onMessage('end',e=>{document.exitPointerLock();$('menu').hidden=false;$('info').innerText=(e.winner?e.winner+' wins':'No one survived')+'\n\n'+e.stats.map(p=>`${p.name}: ${p.kills} players, ${p.npc} civilians, ${p.time}s survived`).join('\n')+'\n\nBack to the lobby shortly.'});
 r.onLeave(async code=>{if(code===1000||code===4000)return;note('Reconnecting…');net('Reconnecting…');for(let i=0;i<8;i++){await new Promise(f=>setTimeout(f,2000));try{bind(await client.reconnect(r.reconnectionToken));return net('Connected')}catch(e){}}net('Disconnected');note('Connection lost. Reloading…');setTimeout(()=>location.reload(),3000)})}
const invited=new URLSearchParams(location.search).get('party');
if(invited){$('code').value=invited;setTimeout(()=>enter('join'))}
$('invite').onclick=async()=>{let base=location.origin;if(['localhost','127.0.0.1'].includes(location.hostname))try{base=(await(await fetch('/lan')).json()).url||base}catch(e){}const u=base+'/?party='+party;const lan=/\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u);try{await navigator.clipboard.writeText(u);note(lan?'Link copied. It only works on your Wi-Fi: host the game online for friends elsewhere.':'Invite link copied')}catch(e){note(u)}};
const net=(s,ms)=>$('net').textContent=ms===undefined?s:`${s} · ${ms} ms (${ms<100?'good':ms<220?'fair':'poor'})`;
setInterval(()=>{if(room?.connection.isOpen)room.send('ping',Date.now())},2000);
fetch('/health').then(r=>net(r.ok?'Server online':'Server unavailable')).catch(()=>net('Server unavailable'));
const WHY={missing:'No party has that password on this server. Check you both opened the same web address.',full:'That party is full.',started:'That match already started. Try again when it ends.'};
let busy=false;
async function enter(kind){if(busy||!$('lob').hidden)return;if(kind==='join'&&!$('code').value.trim())return note('Enter the party password first.');const code=kind==='pub'?'PUBLIC':kind==='priv'?Math.random().toString(36).slice(2,7).toUpperCase():$('code').value.trim().toUpperCase();
 const o={code,name:$('name').value,coat:+$('coat').value};
 busy=true;net('Connecting…');const slow=setTimeout(()=>net('Still connecting. A sleeping server can take a minute…'),6000);
 try{bind(await(kind==='pub'?client.joinOrCreate('game',o):kind==='priv'?client.create('game',o):client.join('game',o)));net('Connected')}catch(e){let s;try{s=(await(await fetch('/room/'+encodeURIComponent(code))).json()).state}catch(x){}
  net(s?'Not connected':'Server unavailable');note(s?WHY[s]||'Could not join. Please try again.':'Cannot reach the server.')}finally{busy=false;clearTimeout(slow)}}
for(const k of['pub','priv','join'])$(k).onclick=()=>enter(k);
$('start').onclick=()=>room.send('start');
$('leave').onclick=async()=>{await room.leave();room=null;net('Disconnected');clear();$('lob').hidden=true;$('home').hidden=false};
ren.domElement.onmousedown=e=>{if(e.button===2)ads=true;if(e.button===0&&document.pointerLockElement)shoot()};
// turn the crosshair ray into a heading from our body, so bullets go where the crosshair is
function aimYaw(){const p=people.get(me),o=cam.position,v=cam.getWorldDirection(new T.Vector3()),l=Math.hypot(v.x,v.z),dx=v.x/l,dz=v.z/l,own=(p.position.x-o.x)*dx+(p.position.z-o.z)*dz;let t=own+25;
 people.forEach((q,id)=>{if(id===me||q.userData.dead)return;const a=(q.position.x-o.x)*dx+(q.position.z-o.z)*dz,off=Math.abs((q.position.x-o.x)*dz-(q.position.z-o.z)*dx),h=o.y+v.y/l*a;if(a>own+.3&&a<t&&off<.45&&h-q.position.y>-.1&&h-q.position.y<2.1)t=a});
 if(v.y<0)t=Math.min(t,o.y/(-v.y/l));const x=o.x+dx*t-p.position.x,z=o.z+dz*t-p.position.z;return{yaw:Math.atan2(x,z),ty:Math.max(0,o.y+v.y/l*t),dist:Math.hypot(x,z)}}
function shoot(){if(!gun||!room||!people.get(me)||hud.dead)return;if(!hud.ammo){sound('click');if(hud.spare)room.send('reload');return}lastShot=performance.now();room.send('input',inputNow());room.send('fire',{...aimYaw(),delay:(ping+100)/1000})}addEventListener('mouseup',e=>{if(e.button===2)ads=false});ren.domElement.oncontextmenu=e=>e.preventDefault();
ren.domElement.onclick=()=>{if(!document.pointerLockElement)ren.domElement.requestPointerLock()};
onmousemove=e=>{if(document.pointerLockElement){const st=ads&&hud.ab?.on&&people.get(me)?.userData.kind===1?.6:1;yaw-=e.movementX*.0025*st;pitch=Math.max(-.2,Math.min(.9,pitch+e.movementY*.002))}};
onkeydown=e=>{if(me==null||!room||e.repeat||e.target.tagName==='INPUT')return;const k=e.code;keys[k]=true;if(k.startsWith('Shift')&&lastM!==6)crouch=false;if(k==='KeyM'){muted=!muted;if(amb)amb.gain.value=muted?0:1}if(k==='Digit1'){gun=!gun;sound('click')}if(k==='KeyQ')room.send(people.get(me)?.userData.kind?'ability':'dash');if(k==='Space'){e.preventDefault();crouch=false;room.send('jump')}if(k==='KeyR'&&gun)room.send('reload');if(k==='KeyC')crouch=!crouch;if(k==='KeyV')first=!first;if(k==='KeyE')pose=pose===3?0:3;if(k==='KeyF')pose=pose===4?0:4;if(k==='KeyG')pose=pose===5?0:5};
onkeyup=e=>keys[e.code]=false;onblur=()=>{keys={};ads=false};
function inputNow(){const f=!!keys.KeyW-!!keys.KeyS,s=!!keys.KeyD-!!keys.KeyA;if(f||s)pose=0;
 return{x:Math.sin(yaw)*f-Math.cos(yaw)*s,z:Math.cos(yaw)*f+Math.sin(yaw)*s,run:!!(keys.ShiftLeft||keys.ShiftRight),yaw,pitch,c:crouch,g:gun,up:!!keys.Space,down:!!(keys.KeyC||keys.ControlLeft),ads:ads&&gun,pose}}
function sendInput(){if(me==null||!state||!room)return;room.send('input',inputNow())}
setInterval(sendInput,50);addEventListener('keydown',e=>{if(!e.repeat)sendInput()});addEventListener('keyup',sendInput);
const dustG=new T.SphereGeometry(.09,6,4),dustM=new T.MeshBasicMaterial({color:0xb8aa98,transparent:true,opacity:.22,depthWrite:false}),dust=Array.from({length:48},()=>{const d=new T.Mesh(dustG,dustM.clone());d.visible=false;scene.add(d);return d});let next=0;
let off,lastTs=0,lastM=0,dip=0,pvx=0,pvz=0,ping=80,scale=1,frames=0,since=0;
const DUST={road:0x77757a,walk:0xb8aa98,grass:0x6f8a4a};
function burst(x,z,n,spread){for(let i=0;i<n;i++){const d=dust[next=(next+1)%dust.length],a=Math.random()*6.28;d.position.set(x+Math.cos(a)*.15,.1,z+Math.sin(a)*.15);d.material.color.set(DUST[surface(x,z)]);Object.assign(d.userData,{life:.5,vx:Math.cos(a)*spread*Math.random(),vz:Math.sin(a)*spread*Math.random(),size:surface(x,z)==='road'?.7:1});d.visible=true}}
const solidAt=(x,z,y=0)=>Math.abs(x)>55||Math.abs(z)>55||ground.solid.some(b=>b[4]>y+.05&&Math.abs(x-b[0])<b[2]/2+.4&&Math.abs(z-b[1])<b[3]/2+.4);
// move our own character at once, then ease toward where the server says it is
function predict(p,u,dt){const f=!!keys.KeyW-!!keys.KeyS,s=!!keys.KeyD-!!keys.KeyA;let ix=Math.sin(yaw)*f-Math.cos(yaw)*s,iz=Math.cos(yaw)*f+Math.sin(yaw)*s;const il=Math.hypot(ix,iz);if(il>.1){ix/=il;iz/=il}
 if(u.m>=6){pvx=hud.vx||0;pvz=hud.vz||0}else{const run=(keys.ShiftLeft||keys.ShiftRight)&&!crouch&&!hud.tired&&!(ads&&gun),top=p.userData.kind===1&&u.y>0?7:p.userData.kind?[[0,0],[1,4],[2.2,7],[1.8,6.5],[.9,3],[1.6,5.5]][p.userData.kind][+!!(keys.ShiftLeft||keys.ShiftRight)]*(p.userData.kind===3&&hud.ab?.on?1.5:1):crouch?1.2:ads&&gun?1.5:run?6.2:2.1,a=Math.min(1,dt*(il>.1?9:11));pvx+=(ix*top-pvx)*a;pvz+=(iz*top-pvz)*a}
 const q=p.position;if(!solidAt(q.x+pvx*dt,q.z,u.y))q.x+=pvx*dt;if(!solidAt(q.x,q.z+pvz*dt,u.y))q.z+=pvz*dt;
 const lag=Math.min(.25,ping/1000+.04),ex=u.x+pvx*lag-q.x,ez=u.z+pvz*lag-q.z,c=Math.hypot(ex,ez)>3?1:Math.min(1,dt*5);q.x+=ex*c;q.z+=ez*c;
 if(gun)u.rot=yaw;else if(il>.1)u.rot=Math.atan2(ix,iz)}
const FORMS=['Human','Pigeon (Space to fly)','Dog','Cat','Snake','Donkey'];
addEventListener('keydown',e=>{if(me==null||!room||e.repeat||e.target.tagName==='INPUT'||(e.code!=='KeyZ'&&e.code!=='KeyX'))return;const now=people.get(me)?.userData.kind||0;room.send('morph',e.code==='KeyX'?0:(now+1)%6);crouch=false});
const clock=new T.Clock();let time=0,eye=1.72,blend=1;
ren.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.1),k=1-Math.exp(-12*dt);time+=dt;frames++;since+=dt;if(since>1){const fps=frames/since,old=scale;if(fps<45)scale=Math.max(.5,scale-.15);else if(fps>57)scale=Math.min(1,scale+.1);
 if(scale!==old){ren.setPixelRatio(Math.min(devicePixelRatio,[.7,1,1.5][+$('quality').value])*scale);ren.setSize(innerWidth,innerHeight)}frames=0;since=0}
 people.forEach((p,id)=>{const u=p.userData,ox=p.position.x,oz=p.position.z;const b=u.buf;
  if(id===me&&!u.dead)predict(p,u,dt);else if(!b||id===me){p.position.x+=(u.x-ox)*k;p.position.z+=(u.z-oz)*k}else{const at=performance.now()-off-100;let i=b.length-1;while(i>0&&b[i-1][0]>at)i--;
   const B1=b[i],A=b[i-1]||B1,f=Math.max(0,Math.min(1,(at-A[0])/(B1[0]-A[0]||1)));p.position.x=A[1]+(B1[1]-A[1])*f;p.position.z=A[2]+(B1[2]-A[2])*f}
  u.speed+=(Math.hypot(p.position.x-ox,p.position.z-oz)/Math.max(dt,.001)-u.speed)*k;
  if(!u.dead)p.rotation.y+=Math.atan2(Math.sin(u.rot-p.rotation.y),Math.cos(u.rot-p.rotation.y))*k;
  const{x,z}=p.position;if(Math.hypot(x-ox,z-oz)>.002)u.heading=Math.atan2(x-ox,z-oz);u.fp=id===me&&first;u.tint=u.camo?{road:0x55555c,grass:0x5f7d34,walk:0x9a8c7c}[surface(x,z)]:u.tint;const far=Math.hypot(x-cam.position.x,z-cam.position.z);
  p.rotation.order='YXZ';u.lag=(u.lag||0)+dt;p.visible=true;if(far>35&&(frames+id)%3)return;const step=u.lag;u.lag=0;(u.kind?animateAnimal:animate)(p,step);
  if(u.kind){u.stride=(u.stride||0)+Math.hypot(x-ox,z-oz);u.stepped=u.stride>.7;if(u.stepped)u.stride=0}
  if(u.stepped&&!u.dead&&far<14){if(!u.c)sound(surface(x,z),x,z);if(u.speed>4.5)burst(x,z,1,.25)}
  if(u.last===7&&u.m!==7&&far<25){burst(x,z,6,1.6);sound(surface(x,z),x,z);if(id===me)dip=1}u.last=u.m});
 const p=people.get(me);
 people.forEach(q=>{const u=q.userData;if(u.m!==u.was){const{x,z}=q.position;if(Math.hypot(x-cam.position.x,z-cam.position.z)<16){if(u.m===6||u.m===8)sound('grass',x,z);if(u.was===7)sound('road',x,z)}u.was=u.m}
  if((u.m===6||u.m===8)&&!u.dead)burst(q.position.x,q.position.z,1,.6)});
 for(const d of dust)if(d.visible){const l=d.userData.life-=dt;d.scale.setScalar((1+(.5-l)*3)*d.userData.size);d.position.y+=dt*.3;d.position.x+=d.userData.vx*dt;d.position.z+=d.userData.vz*dt;d.material.opacity=Math.max(0,l)*.6;d.visible=l>0}
 if(p){const fx=Math.sin(yaw),fz=Math.cos(yaw),x=p.position.x,z=p.position.z,u=p.userData;
  eye+=((u.kind?[0,.85,1.15,.95,.7,1.9][u.kind]:u.m===6?1:crouch?1.3:1.72)-eye)*k;blend+=((first?0:1)-blend)*(1-Math.exp(-9*dt));
  const aim=ads&&gun&&!u.dead;cam.fov+=((aim?45:u.m===8?78:u.m===6||u.m>8?78:u.m===2?74:65)-cam.fov)*k;cam.updateProjectionMatrix();$('cross').hidden=!(gun&&!u.dead&&$('menu').hidden);$('cross').style.opacity=aim?1:.5;
  let d=0;while(d<(aim?2.4:4.6)){const n=d+.2,px=x-fx*n,pz=z-fz*n;if(boxes.some(b=>b[4]>(u.sy||0)+1&&Math.abs(px-b[0])<b[2]/2+.3&&Math.abs(pz-b[1])<b[3]/2+.3))break;d=n}
  const side=(aim?.55:0)*blend+(aim?.1:0)*(1-blend),back=d*blend,bob=(-Math.cos((u.phase||0)*12.566)*Math.min(u.speed,5)*.006+Math.sin(time*1.6)*.004)*(1-blend)-dip*.14*(1-blend*.5);dip*=Math.exp(-8*dt);
  const h=u.kind?u.sy||0:u.h||0;cam.position.set(x-fx*back+fx*.16*(1-blend)-fz*side,h+eye+bob+(.6+pitch*3)*blend,z-fz*back+fz*.16*(1-blend)+fx*side);cam.lookAt(x+fx*6-fz*side,h+eye-pitch*(6-4*blend),z+fz*6+fx*side);
  if(u.bones)for(const i of[4,5,11])u.bones[i].scale.setScalar(blend<.3?.001:1)}
 else{cam.position.set(Math.sin(time*.05)*38,20,Math.cos(time*.05)*38);cam.lookAt(0,0,0)}
 {let n=0;people.forEach(q=>{if(n<160&&!q.userData.dead&&!q.userData.camo&&!(q.userData.y>.5))blobs.setMatrixAt(n++,bm.makeTranslation(q.position.x,.075,q.position.z))});blobs.count=n;blobs.instanceMatrix.needsUpdate=true}
 camKick*=Math.exp(-11*dt);if(p)cam.rotateX(camKick);
 for(const m of bits)if(m.visible){m.life-=dt;m.v.y-=m.fall*dt;m.position.addScaledVector(m.v,dt);m.material.opacity=m.life/m.max*.8;m.visible=m.life>0}
 {const u=p?.userData,armed=!!u&&gun&&!u.dead&&$('menu').hidden;$('wpn').hidden=!armed;
  if(armed){const now=performance.now();if(!hud.rel)relAt=0;else relAt||=now;$('ammo').textContent=hud.ammo;$('spare').textContent='/ '+hud.spare;
   $('wst').textContent=hud.rel?'Reloading':!hud.ammo?(hud.spare?'Press R to reload':'No ammo'):hud.cd>0?'Steadying':ads?'Aiming':'Ready';$('bar').style.width=(relAt?Math.min(1,(now-relAt)/1800):Math.min(1,(hud.cd||0)/1.5))*100+'%';
   $('cross').style.setProperty('--g',(ads?2:7)+(u.speed||0)*(ads?.6:2)+Math.max(0,1-(now-lastShot)/300)*14+'px')}}
 let block=0;if(p&&first&&gun){for(let n=.3;n<=.8;n+=.1)if(solidAt(p.position.x+Math.sin(yaw)*(n-.4),p.position.z+Math.cos(yaw)*(n-.4))){block=1-(n-.3)/.6;break}}
 {const u=p?.userData,show=!!u&&first&&!u.dead&&$('menu').hidden;
  vm.update(dt,{block,show,gun,ads:ads&&gun,speed:u?.speed||0,yaw,pitch,air:u?.m===7,reload:u?.reload||0,empty:hud.ammo===0,color:u&&COATS[+$('coat').value]});
  $('vig').style.opacity=u&&(u.m===6||u.m>8||u.speed>5)?1:ads&&gun?.6:.25}
 {const u=p?.userData,own=!!u?.kind&&first&&!u.dead;if(p&&u.kind)p.visible=!own;fpGun.visible=own&&gun&&$('menu').hidden;
  if(fpGun.visible){const kick=u.recoil||0;fpGun.position.set(ads?0:.12,ads?-.07:-.12,-.32+kick*.05).applyQuaternion(cam.quaternion).add(cam.position);fpGun.quaternion.copy(cam.quaternion)}}
 if(p&&(p.userData.m===9||p.userData.m===10))cam.rotateZ(p.userData.m===9?-.09:.09);
 world.update(dt,state?480-state.t:time,[...people].filter(([,q])=>!q.userData.dead).map(([,q])=>({x:q.position.x,z:q.position.z,v:q.userData.speed,talk:q.userData.m===5})),ac,muted,sun);
 if(frames&1)ren.shadowMap.needsUpdate=true;
 vol.render(+$('quality').value)});

// animal icons and ability HUD
const ICON={1:['#4aa8ff','Aerial Precision','M3 15c5 1 7-1 8-4L6 3c6 1 9 5 9 7 1-3 5-3 6 0l2 1-3 1c-1 6-7 9-15 7z'],2:['#d98b45','Tracking Instinct','M5 3L2 12l4 2 1 5 5 3 5-3 1-5 4-2-3-9-4 3H9z'],3:['#ff8a1f','Feline Burst','M4 2l5 5h6l5-5v12c-2 10-14 10-16 0z'],4:['#4fc46a','Camouflage','M17 2a4 4 0 010 8H8a2 2 0 000 4h8a4 4 0 010 8H3v-4h13H8a6 6 0 010-12h9z']};
const icon=(k,n=34)=>ICON[k]?`<svg width=${n} height=${n} viewBox="0 0 24 24" fill="${ICON[k][0]}"><path d="${ICON[k][2]}"/></svg>`:'';
const box=document.createElement('div');box.style.cssText='position:fixed;left:16px;bottom:16px;display:none;gap:12px;align-items:center;padding:10px 16px;background:#121830e6;border-radius:12px;pointer-events:none';document.body.append(box);
function abilityHud(a,k,dead){box.style.display=a&&ICON[k]&&!dead?'flex':'none';if(!a||!ICON[k])return;const off=k===2&&(a.final||!a.uses),text=a.on?`Active ${Math.ceil(a.on)}s`:off?(a.final?'Disabled: final zone':'No uses left'):a.cd?`Cooldown ${Math.ceil(a.cd)}s`:'Ready';
 box.style.opacity=off||(!a.on&&a.cd)?.6:1;box.innerHTML=`${icon(k)}<div><b>${ICON[k][1]}</b> [Q]<br>${text}${k===2?` · ${a.uses} uses`:''}</div>`}
const pickIcon=document.createElement('span');$('form').after(pickIcon);$('form').addEventListener('change',()=>pickIcon.innerHTML=icon(+$('form').value));
const arrow=document.createElement('div');arrow.textContent='▲';arrow.style.cssText='position:fixed;left:50%;top:18%;font-size:40px;color:#ffb46b;display:none;pointer-events:none';document.body.append(arrow);
setInterval(()=>{if(room&&room!==arrow.room){arrow.room=room;room.onMessage('track',dir=>{arrow.style.display='block';const end=Date.now()+5000,f=()=>{arrow.style.transform=`translateX(-50%) rotate(${yaw-dir}rad)`;if(Date.now()<end)requestAnimationFrame(f);else arrow.style.display='none'};f()})}},200);
