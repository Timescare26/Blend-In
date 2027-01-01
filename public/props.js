import * as T from '/three/three.module.js';
import {FBXLoader} from '/jsm/loaders/FBXLoader.js';
import {GLTFLoader} from '/jsm/loaders/GLTFLoader.js';
// model credits are listed in CREDITS.txt
export const SWAP=new Set();
const lib={cars:[],plants:[],junk:[],medieval:[]};let group;
const meshes=o=>{const a=[];o.traverse(m=>m.isMesh&&a.push(m));return a};
// bake world transforms, sit on the ground, centre, and scale to a known size
function template(list,size,axis){const parts=list.map(m=>({geo:m.geometry.clone().applyMatrix4(m.matrixWorld),mat:m.material}));if(!parts.length)return;
 const box=()=>parts.reduce((b,p)=>(p.geo.computeBoundingBox(),b.union(p.geo.boundingBox)),new T.Box3());let s=box().getSize(new T.Vector3());
 if(axis==='len'&&s.x>s.z){parts.forEach(p=>p.geo.rotateY(Math.PI/2));s=box().getSize(new T.Vector3())}
 const b=box(),c=b.getCenter(new T.Vector3()),k=size/(axis==='len'?s.z:axis==='h'?s.y:Math.max(s.x,s.y,s.z));parts.forEach(p=>p.geo.translate(-c.x,-b.min.y,-c.z).scale(k,k,k));return parts}
export async function loadProps(){const files=await(await fetch('/models/tex.json')).json(),find=n=>files.find(f=>f.toLowerCase()===n.toLowerCase());
 const mgr=new T.LoadingManager();mgr.setURLModifier(u=>{if(!/\.(png|jpe?g|tga)$/i.test(u))return u;const n=decodeURIComponent(u).split(/[\\/]/).pop(),f=find(n)||files.find(f=>f.startsWith(n.split(/Blue|Green|Red|White|Grey/)[0]));return'/models/tex/'+(f||n)});
 const fbx=new FBXLoader(mgr),tl=new T.TextureLoader(),add=(k,t)=>t&&lib[k].push(t),run=async(name,f)=>{try{await f()}catch(e){console.warn('model pack failed',name,e)}};
 await Promise.all([
  run('cars',async()=>{const r=await fbx.loadAsync('/models/cars.fbx');r.updateMatrixWorld(true);const all=meshes(r),wheels=all.filter(m=>/wheel/i.test(m.name));
   for(const body of all.filter(m=>/body/i.test(m.name))){const b=new T.Box3().setFromObject(body);add('cars',template([body,...wheels.filter(w=>{const c=new T.Box3().setFromObject(w).getCenter(new T.Vector3());c.y=b.min.y;return b.containsPoint(c)})],3.9,'len'))}if(lib.cars.length)SWAP.add('car')}),
  run('plants',async()=>{const r=await fbx.loadAsync('/models/plants.fbx');r.updateMatrixWorld(true);for(const m of meshes(r).filter(m=>/MZRa/.test(m.name))){for(const x of[m.material].flat())Object.assign(x,{alphaTest:.4,transparent:false,side:T.DoubleSide});add('plants',template([m],/Palm|Banana/.test(m.name)?2.4:1.2,'h'))}if(lib.plants.length)SWAP.add('bush')}),
  run('junk',async()=>{const r=await fbx.loadAsync('/models/junk.fbx');r.updateMatrixWorld(true);for(const o of r.children.filter(o=>/box|bag|tire|cinder|cans|newspaper/i.test(o.name))){const l=meshes(o);for(const x of l.flatMap(m=>m.material)){const f=files.find(f=>f.toLowerCase().startsWith(x.name.toLowerCase().replace(/mat$/,''))&&/albedo/.test(f));if(f){x.map=tl.load('/models/tex/'+f);x.map.colorSpace=T.SRGBColorSpace;x.color.set(0xffffff)}}add('junk',template(l,.8))}}),
  run('medieval',async()=>{const r=(await new GLTFLoader().loadAsync('/models/medieval.glb')).scene;r.updateMatrixWorld(true);let n=r;while(n.children.length===1)n=n.children[0];for(const o of n.children)add('medieval',template(meshes(o),.9))})])}
export function placeProps(scene,map){group?.children.forEach(m=>m.dispose());group?.removeFromParent();group=new T.Group();scene.add(group);
 const bins=new Map(),put=(t,x,z,r)=>{if(!t)return;if(!bins.has(t))bins.set(t,[]);bins.get(t).push(new T.Matrix4().makeRotationY(r).setPosition(x,0,z))};
 // placement depends only on the map, so every player sees the same street
 map.props.forEach(([type,x,z,rot],i)=>{const pick=l=>l[(i*7+3)%l.length];
  if(type==='car')put(pick(lib.cars),x,z,rot*Math.PI/2);else if(type==='bush')put(pick(lib.plants),x,z,i*2.4);
  else if(type==='dumpster')for(let n=0;n<3;n++)put(lib.junk[(i+n)%lib.junk.length],x+(n-1)*.8,z+1,i+n);
  else if(type==='kiosk')for(let n=0;n<2;n++)put(lib.medieval[(i+n)%lib.medieval.length],x+(n?1.2:-1.2),z+.6,i)});
 for(const[parts,list]of bins)for(const p of parts){const m=new T.InstancedMesh(p.geo,p.mat,list.length);list.forEach((x,i)=>m.setMatrixAt(i,x));m.castShadow=m.receiveShadow=true;group.add(m)}}
