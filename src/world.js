import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const REGIONS = [
  { id: 'jaipur', name: 'Jaipur', native: 'जयपुर', state: 'Rajasthan', tagline: 'The Pink City', color: '#bd8069', accent: '#e4a37a', lat: 26.92, lon: 75.82, temp: 32, coord: '26°55′ N · 75°49′ E', x: 0, z: 0 },
  { id: 'mumbai', name: 'Mumbai', native: 'मुंबई', state: 'Maharashtra', tagline: 'The city that never stops', color: '#b7a78a', accent: '#e4ca98', lat: 19.08, lon: 72.88, temp: 29, coord: '19°04′ N · 72°52′ E', x: -1000, z: 2000 },
  { id: 'delhi', name: 'New Delhi', native: 'नई दिल्ली', state: 'Delhi', tagline: 'Old soul. New energy.', color: '#b48e75', accent: '#deb893', lat: 28.61, lon: 77.21, temp: 28, coord: '28°36′ N · 77°12′ E', x: 800, z: -1000 },
  { id: 'goa', name: 'Goa', native: 'गोवा', state: 'Goa', tagline: 'A slower kind of adventure', color: '#d4be8d', accent: '#f0dfba', lat: 15.49, lon: 73.83, temp: 30, coord: '15°29′ N · 73°49′ E', x: -600, z: 3200 },
  { id: 'ladakh', name: 'Ladakh', native: 'लद्दाख', state: 'Ladakh', tagline: 'Above the ordinary', color: '#a8a391', accent: '#ded9c5', lat: 34.15, lon: 77.58, temp: 8, coord: '34°09′ N · 77°34′ E', x: 900, z: -2700 },
  { id: 'varanasi', name: 'Varanasi', native: 'वाराणसी', state: 'Uttar Pradesh', tagline: 'Timeless by the Ganges', color: '#b5906d', accent: '#e9bf7d', lat: 25.32, lon: 82.97, temp: 29, coord: '25°19′ N · 82°58′ E', x: 2350, z: 500 },
  { id: 'bengaluru', name: 'Bengaluru', native: 'ಬೆಂಗಳೂರು', state: 'Karnataka', tagline: 'The garden city', color: '#9aaf96', accent: '#d2dbc0', lat: 12.97, lon: 77.59, temp: 24, coord: '12°58′ N · 77°35′ E', x: 850, z: 4100 },
];
export const VEHICLES = [
  { id:'safari', name:'Safari 4×4', type:'A little rugged. All adventure.', color:0xe8c37a, maxSpeed:34, acceleration:11, handling:1.9, label:'ALL-TERRAIN', speed:128, grip:'92%' },
  { id:'ambassador', name:'Ambassador', type:'An icon of the Indian open road.', color:0xf0e9d0, maxSpeed:27, acceleration:8, handling:1.7, label:'THE CLASSIC', speed:102, grip:'84%' },
  { id:'rickshaw', name:'Auto Rickshaw', type:'Three wheels. Endless possibilities.', color:0xe7b743, maxSpeed:18, acceleration:9, handling:2.5, label:'LOCAL LEGEND', speed:68, grip:'96%' },
];
const UP = new THREE.Vector3(0,1,0);
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15,1 | seed); t = t + Math.imul(t ^ t >>> 7,61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mats = {};
function material(color, options={}) { const key=String(color)+JSON.stringify(options); return mats[key] ||= new THREE.MeshStandardMaterial({color,roughness:.87,...options}); }
function box(parent,w,h,d,x,y,z,mat,shadow=true){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),typeof mat==='object'?mat:material(mat));m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m; }
function cylinder(parent,r1,r2,h,x,y,z,mat,sides=10){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,sides),typeof mat==='object'?mat:material(mat));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(parent,r,x,y,z,mat,scale){const m=new THREE.Mesh(new THREE.SphereGeometry(r,8,6),typeof mat==='object'?mat:material(mat));m.position.set(x,y,z);if(scale)m.scale.set(...scale);m.castShadow=true;parent.add(m);return m;}
function sign(parent,text,w,h,x,y,z,color='#e4c78e',bg='#425143',rotation=0){
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.strokeStyle=color;ctx.lineWidth=4;ctx.strokeRect(8,8,496,112);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${text.length>16?31:40}px Arial`;ctx.fillText(text,256,65,470);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,roughness:1}));m.position.set(x,y,z);m.rotation.y=rotation;parent.add(m);return m;
}
function batch(group){
 group.updateMatrixWorld(true);const batches=new Map(),remove=[];
 group.traverse(o=>{if(o.isMesh&&o.geometry&&!o.material.map){const key=o.material.uuid;let b=batches.get(key);if(!b){b={material:o.material,geometries:[]};batches.set(key,b);}const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);b.geometries.push(g);remove.push(o);}});
 remove.forEach(o=>{o.removeFromParent();o.geometry.dispose();});
 for(const b of batches.values()){const geometry=mergeGeometries(b.geometries,false);b.geometries.forEach(g=>g.dispose());if(!geometry)continue;const mesh=new THREE.Mesh(geometry,b.material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
}
export function createCar(type='safari',overrideColor){
 const data=VEHICLES.find(v=>v.id===type)||VEHICLES[0],g=new THREE.Group(),body=material(overrideColor??data.color,{roughness:.42,metalness:.3}),glass=material(0x20393a,{roughness:.19,metalness:.45}),rubber=material(0x202523),chrome=material(0xafa994,{metalness:.75,roughness:.3});const wheels=[];
 if(type==='rickshaw'){
  box(g,1.55,.45,2.7,0,.7,0,0x3b6543);box(g,1.6,.9,1.5,0,1.3,.5,0x326342);box(g,1.65,.15,2.1,0,2.12,.2,0xe6b74b);box(g,1.45,.75,.06,0,1.6,-.82,glass);box(g,1.6,.7,.55,0,1.05,-1.05,body);[-.73,.73].forEach(x=>box(g,.08,.95,.1,x,1.6,-.8,chrome));
  [[0,-1.1],[-.85,.8],[.85,.8]].forEach(([x,z])=>{let wheel=cylinder(g,.31,.31,.18,x,.4,z,rubber,12);wheel.rotation.z=Math.PI/2;wheels.push(wheel);});
 }else{
  box(g,2.1,.65,4.15,0,.93,0,body);box(g,2.05,.35,1.3,0,1.3,-1.4,body);box(g,1.93,1.03,2.22,0,1.73,.22,body);box(g,1.98,.16,2.42,0,2.28,.18,body);
  box(g,1.72,.75,.03,0,1.78,-.91,glass);box(g,1.7,.7,.035,0,1.78,1.36,glass);
  [-1,1].forEach(side=>{[-.39,.7].forEach(z=>box(g,.025,.72,.87,side*.98,1.8,z,glass));box(g,.03,.83,.08,side,1.79,.17,body);box(g,.09,.08,.23,side*1.08,1.28,.49,chrome);box(g,.12,.25,.35,side*1.14,1.65,-.8,body);[-1.3,1.3].forEach(z=>{const w=cylinder(g,.47,.47,.32,side*1.04,.55,z,rubber,16);w.rotation.z=Math.PI/2;wheels.push(w);const rim=cylinder(g,.24,.24,.34,side*1.05,.55,z,chrome,10);rim.rotation.z=Math.PI/2;});});
  box(g,2.16,.23,.21,0,.64,-2.14,chrome);box(g,2.16,.22,.22,0,.65,2.13,chrome);box(g,.85,.38,.03,0,1.02,-2.1,rubber);
  for(let i=-3;i<=3;i++)box(g,.055,.32,.035,i*.105,1.02,-2.13,chrome);
  [-.76,.76].forEach(x=>{box(g,.4,.28,.04,x,1.06,-2.115,material(0xffedbb,{emissive:0xffd886,emissiveIntensity:.5}));box(g,.27,.33,.05,x,1.03,2.1,0x8f3e2c);});
  box(g,.65,.14,.025,0,.76,2.26,0xe1dec1);
  if(type==='safari'){box(g,1.6,.1,1.9,0,2.45,.2,rubber);[-.78,.78].forEach(x=>box(g,.08,.14,2.3,x,2.47,.2,chrome));const spare=cylinder(g,.45,.45,.27,0,1.24,2.25,rubber,14);spare.rotation.x=Math.PI/2;}
  else{g.scale.set(1,.88,1.08);box(g,.5,.17,.38,0,2.46,-.1,0xc19c51);}
 }
 batch(g,new Set(wheels));g.userData.wheels=wheels;return g;
}
function createHuman(random,index){
 const g=new THREE.Group(),skins=[0x9b6847,0x875b3c,0xb78156,0xc58f65],shirts=[0xe5cd9e,0xaf7653,0x526d75,0xbebbae,0x8d4c49,0xdb9959,0x708366,0xd9b677],skin=skins[index%4],shirt=shirts[index%8],pants=[0x343e37,0x5b5c51,0x424c58][index%3];
 cylinder(g,.19,.15,.55,0,1.16,0,shirt,7);sphere(g,.17,0,1.61,0,skin,[.85,1.1,.9]);sphere(g,.17,0,1.69,.025,0x282a22,[.88,.6,.9]);
 const legs=[],arms=[];[-1,1].forEach(s=>{const leg=new THREE.Group();leg.position.set(s*.105,.9,0);cylinder(leg,.075,.065,.72,0,-.35,0,pants,6);box(leg,.14,.1,.28,0,-.75,-.045,0x383b30);g.add(leg);legs.push(leg);const arm=new THREE.Group();arm.position.set(s*.24,1.39,0);cylinder(arm,.062,.05,.48,0,-.21,0,shirt,6);sphere(arm,.06,0,-.49,0,skin);g.add(arm);arms.push(arm);});
 if(index%5===0){const drape=box(g,.42,.65,.34,0,.9,.03,shirts[(index+3)%8]);drape.rotation.z=.1;}
 g.userData={legs,arms,phase:random()*6.28};return g;
}
function palm(group,x,z,height,random){
 const trunk=material(0x746f45);cylinder(group,.18,.37,height,x,height/2,z,trunk,7);
 const crown=new THREE.Group();crown.position.set(x,height,z);group.add(crown);
 for(let i=0;i<8;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.65,5.3,4,1),material([0x465c37,0x5c703c,0x687c45][i%3]));leaf.geometry.translate(0,2.4,0);leaf.rotation.set(.9+random()*.5,i*Math.PI/4,.4);leaf.castShadow=true;crown.add(leaf);}
 sphere(group,.65,x,height-.15,z,0x52613a,[1,.65,1]);
}
function broadTree(group,x,z,h,random){cylinder(group,.2,.34,h*.65,x,h*.32,z,0x6a6245,7);for(let j=0;j<4;j++)sphere(group,h*(.29+random()*.08),x+(random()-.5)*h*.55,h*.66+random()*h*.25,z+(random()-.5)*h*.4,[0x5c6e3e,0x657e46,0x72844e][j%3],[1,.85,1]);}
function building(parent,x,z,w,d,h,region,random,colliders){
 const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
 const base=new THREE.Color(region.color);base.offsetHSL((random()-.5)*.05,(random()-.5)*.08,(random()-.5)*.15);const facade=material(base.getHex()),trim=material(region.accent),dark=material(0x40514a),ledge=material(0xc8b493);
 box(g,w,h,d,0,h/2,0,facade);box(g,w+.5,.35,d+.45,0,h-.25,0,trim);box(g,w+.2,.28,d+.2,0,3.6,0,trim);box(g,w+.25,.4,d+.3,0,.4,0,ledge);
 box(g,w+.25,.65,.3,0,h+.22,-d/2,trim);box(g,w+.25,.65,.3,0,h+.22,d/2,trim);
 const floors=Math.floor((h-1)/3.2),cols=Math.max(2,Math.floor(w/3.1));
 for(let floor=1;floor<=floors;floor++)for(let c=0;c<cols;c++){
  const xx=-w/2+(c+.5)*w/cols,yy=floor*3.05+1;
  box(g,1.23,1.9,.2,xx,yy,d/2+.1,trim);box(g,.88,1.55,.23,xx,yy-.04,d/2+.22,dark);box(g,.09,1.6,.04,xx,yy-.03,d/2+.36,trim);
  if(region.id==='jaipur'||region.id==='delhi'||region.id==='varanasi'){const arch=new THREE.Mesh(new THREE.SphereGeometry(.62,8,5,0,Math.PI*2,0,Math.PI/2),trim);arch.position.set(xx,yy+.94,d/2+.1);arch.scale.z=.28;g.add(arch);}
  if(c%2===0&&floor===2){box(g,1.8,.13,.8,xx,yy-1,d/2+.45,ledge);box(g,1.8,.45,.1,xx,yy-.72,d/2+.8,trim);}
 }
 for(let side of [-1,1])for(let floor=1;floor<=floors;floor++)for(let c=0;c<Math.floor(d/3.5);c++)box(g,.08,1.5,.9,side*(w/2+.05),floor*3.05+1,-d/2+2+c*3.3,dark);
 // Ground-floor shutters and shaded shop fronts.
 for(let c=0;c<cols;c++){const xx=-w/2+(c+.5)*w/cols;box(g,w/cols-.55,2.6,.14,xx,1.8,d/2+.06,c%3===0?0x5c6a55:0x556464);for(let s=0;s<6;s++)box(g,w/cols-.65,.035,.06,xx,.8+s*.37,d/2+.15,0x819080);}
 if(random()>.25){const awning=box(g,w-.4,.12,2.4,0,3.55,d/2+.95,[0x6c7c5c,0xc29661,0xc2b79b,0x8d5b43][Math.floor(random()*4)]);awning.rotation.x=.15;[-w/2+.5,w/2-.5].forEach(xx=>cylinder(g,.035,.035,3,xx,1.7,d/2+2,0x716b52,5));}
 if(random()>.7)cylinder(g,1,1,1.8,w*.2,h+1,-d*.15,0x566359,10);
 if(random()>.6){box(g,2,.7,1.5,-w*.25,h+.4,0,0xc4bda0);box(g,.1,3,.1,-w*.25,h+2,0,0x7b806b);}
 colliders.push({x,z,w:w+.7,d:d+.7});return g;
}
function palace(group,region,colliders){
 const g=new THREE.Group();g.position.set(34,0,-45);g.rotation.y=-.11;group.add(g);const pink=material(0xcc8d70),trim=material(0xe7bf8d),window=material(0x645d43);
 box(g,32,23,10,0,11.5,0,pink);box(g,34,1,12,0,.6,0,trim);
 for(let f=0;f<5;f++){
  const width=32-f*2.9,y=4.5+f*4.1;box(g,width+.8,.28,10.7,0,y-1.5,.2,trim);
  for(let j=0;j<9-f;j++){const x=(j-(8-f)/2)*3.3;box(g,2.15,3.25,.95,x,y,5.4,pink);box(g,1,1.5,.08,x,y+.15,5.91,window);const arch=new THREE.Mesh(new THREE.SphereGeometry(.62,10,6,0,Math.PI*2,0,Math.PI/2),trim);arch.scale.z=.22;arch.position.set(x,y+.9,5.93);g.add(arch);box(g,2.6,.23,1.5,x,y-1.4,5.6,trim);cylinder(g,0,1.25,1.15,x,y+2.1,5.4,trim,8);}
 }
 for(let x of [-15,15]){cylinder(g,1.75,1.9,25,x,12.5,4.6,pink,10);cylinder(g,0,2.3,2.7,x,26,4.6,trim,10);sphere(g,.3,x,27.5,4.6,trim);}
 sign(g,'HAWA MAHAL · THE PALACE OF WINDS',20,1.3,0,3.1,6.1,'#f3d2a1','#775a43');colliders.push({x:34+region.x,z:-45+region.z,w:38,d:14});
}
export class World {
 constructor(canvas){
  this.canvas=canvas;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xb4c5bc);this.scene.fog=new THREE.FogExp2(0xc6c7ae,.0025);
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.17;this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.camera=new THREE.PerspectiveCamera(48,1,.1,1400);this.camera.position.set(-18,12,91);this.camera.lookAt(8,4,16);
  this.ambient=new THREE.HemisphereLight(0xe2e8d9,0x777858,2.5);this.scene.add(this.ambient);this.sun=new THREE.DirectionalLight(0xffdfa2,3.1);this.sun.position.set(-85,115,-55);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.camera.left=-140;this.sun.shadow.camera.right=140;this.sun.shadow.camera.top=140;this.sun.shadow.camera.bottom=-140;this.sun.shadow.camera.far=400;this.sun.shadow.bias=-.0007;this.sun.shadow.normalBias=.06;this.scene.add(this.sun);this.scene.add(this.sun.target);
  this.static=new THREE.Group();this.scene.add(this.static);this.colliders=[];this.pedestrians=[];this.traffic=[];this.region=REGIONS[0];this.quality='high';this.time='golden';this.trafficEnabled=true;
  this.car=createCar();this.scene.add(this.car);this.car.position.set(-4,0,61);this.car.rotation.y=0;this.player=createHuman(rng(10),2);this.player.visible=false;this.scene.add(this.player);this.vehicle='safari';
  this.marker=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.1,8,40),new THREE.MeshBasicMaterial({color:0xffd28a}));ring.rotation.x=-Math.PI/2;this.marker.add(ring);const beam=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,70,8),new THREE.MeshBasicMaterial({color:0xffce85,transparent:true,opacity:.5}));beam.position.y=35;this.marker.add(beam);const diamond=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffcc80}));diamond.position.y=6;this.marker.add(diamond);this.marker.visible=false;this.scene.add(this.marker);
  this.loadRegion(REGIONS[0]);this.resize();
 }
 disposeGroup(group){group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material.map){o.material.map.dispose();o.material.dispose();}}});group.clear();}
 loadRegion(region){
  this.region=region;this.disposeGroup(this.static);this.pedestrians.forEach(p=>{this.scene.remove(p.mesh);this.disposeGroup(p.mesh);});this.traffic.forEach(p=>{this.scene.remove(p.mesh);this.disposeGroup(p.mesh);});this.pedestrians=[];this.traffic=[];this.colliders=[];
  const random=rng(138+REGIONS.indexOf(region)*723),g=this.static,ox=region.x,oz=region.z;
  // Keep district geometry in world space so collision and navigation agree.
  const district=new THREE.Group();district.position.set(ox,0,oz);g.add(district);
  const desert=region.id==='ladakh';const groundMat=material(desert?0x9b9a7f:region.id==='goa'?0xa8ac78:0x9c9c70);
  box(district,14000,.5,14000,0,-.4,0,groundMat,false);
  // A cross-connected, driveable local street grid.
  const roads=[-144,-72,0,72,144],asphalt=material(0x6f756b),walk=material(0xb8b19a),line=material(0xdad3a9);
  for(let r of roads){
   box(district,19,.08,520,r,.015,0,asphalt,false);box(district,520,.085,19,0,.017,r,asphalt,false);
   for(let side of [-1,1]){box(district,3,.26,370,r+side*11,.12,0,walk);box(district,370,.27,3,0,.12,r+side*11,walk);for(let c=-180;c<185;c+=3){if(roads.some(v=>Math.abs(c-v)<12))continue;box(district,.22,.32,1.4,r+side*9.65,.18,c,Math.round(c/3)%2===0?0xddd9bd:0x777e63);}}
   for(let t=-250;t<250;t+=10){if(!roads.some(v=>Math.abs(t-v)<12)){box(district,.12,.012,4,r,.066,t,line,false);box(district,4,.012,.12,t,.071,r,line,false);}}
  }
  // Zebra crossings on the central boulevard.
  for(let cross of [-72,0,72])for(let j=0;j<7;j++){box(district,1.3,.016,3,-7+j*2.1,.085,cross+13,0xcecdb4,false);box(district,1.3,.016,3,-7+j*2.1,.085,cross-13,0xcecdb4,false);}
  const shopNames=region.id==='jaipur'?['PINK CITY TEXTILES','CHAI & CONVERSATION','RAJASTHAN HANDICRAFTS','THE SPICE HOUSE','GULAB SWEETS']:['THE CORNER CHAI','LOCAL STORIES','INDIAN COFFEE HOUSE','FRESH & LOCAL','THE TRAVELLER'];let shopIndex=0;
  for(let bx=-2;bx<2;bx++)for(let bz=-2;bz<2;bz++){
   const cx=bx*72+36,cz=bz*72+36;
   // A pocket garden makes the boulevard breathe.
   if(bx===-1&&bz===0){box(district,42,.2,41,cx,.16,cz,0x869665);for(let i=0;i<7;i++)broadTree(district,cx+(random()-.5)*33,cz+(random()-.5)*31,6+random()*4,random);box(district,32,.12,2.2,cx,.3,cz,0xc5b995);cylinder(district,3.5,4,.6,cx,.5,cz,0xc1b594,24);cylinder(district,3.2,3.2,.04,cx,.83,cz,0x748f85,24);continue;}
   for(let sub=0;sub<4;sub++){
    const x=cx+(sub%2?13:-13),z=cz+(sub>1?14:-14),w=19+random()*4,d=20+random()*5;
    if(region.id==='jaipur'&&Math.abs(x-34)<25&&Math.abs(z+45)<25)continue;
    const h=desert?6+random()*7:region.id==='mumbai'?13+random()*27:8+random()*11;
    const b=building(district,x,z,w,d,h,region,random,this.colliders);
    if(sub<2){sign(b,shopNames[shopIndex++%shopNames.length],w-2,1.05,0,3.1,d/2+2.2,'#eee0b8',['#59634b','#6d5340','#876a4a'][sub%3]);}
    if(region.id==='goa'&&random()>.4){const roof=new THREE.Mesh(new THREE.ConeGeometry(w*.77,4,4),material(0xa65e3f));roof.rotation.y=Math.PI/4;roof.position.set(0,h+2,0);roof.scale.z=d/w;b.add(roof);}
   }
  }
  // Correct collision coordinates after district positioning.
  this.colliders.forEach(c=>{c.x+=ox;c.z+=oz;});
  if(region.id==='jaipur')palace(district,region,this.colliders);
  // Long avenues out of the district lead into a compressed country landscape.
  for(let side of [-1,1]){box(district,19,.08,6000,0,.03,side*3100,asphalt,false);for(let t=250;t<6100;t+=20)box(district,.13,.01,6,0,.08,t*side,line,false);}
  for(let z=-170;z<=170;z+=26)for(let x of [-14,14]){
   if(roads.some(r=>Math.abs(z-r)<15))continue;
   if(region.id==='goa'||region.id==='mumbai'||region.id==='jaipur')palm(district,x,z,8+random()*4,random);else broadTree(district,x,z,6+random()*5,random);
   const poleZ=z+8;cylinder(district,.07,.12,7,x*1.04,3.5,poleZ,0x515e50,7);const lamp=box(district,1.2,.12,.4,x*.99,7,poleZ,0x444f44);box(district,.65,.05,.28,x*.99,6.92,poleZ,material(0xf4df9a,{emissive:0xf4cf7a,emissiveIntensity:.7}));
  }
  for(let i=0;i<60;i++){const x=(random()-.5)*800,z=(random()-.5)*800;if(Math.abs(x)<175&&Math.abs(z)<175||Math.abs(x)<20)continue;if(!desert)broadTree(district,x,z,5+random()*9,random);}
  for(let i=0;i<15;i++){
   const x=(random()-.5)*1500,z=-400-random()*650,h=(desert?160:45)+random()*(desert?240:95);const hill=new THREE.Mesh(new THREE.ConeGeometry(120+random()*220,h,7),material(desert?0xa7a18d:0x818e6a));hill.position.set(x,h/2-10,z);hill.rotation.y=random()*6;district.add(hill);
   if(desert){const peak=new THREE.Mesh(new THREE.ConeGeometry(40,h*.25,7),material(0xe4e1cb));peak.position.set(x,h*.88-10,z);district.add(peak);}
  }
  if(region.id==='goa'||region.id==='mumbai'||region.id==='varanasi'){
   box(district,700,.1,2500,region.id==='varanasi'?580:-580,-.1,300,material(0x72978c,{roughness:.35,metalness:.3}),false);box(district,65,.15,2400,region.id==='varanasi'?225:-225,0,300,0xc6bb8d,false);
  }
  // Stalls, crates, benches, banners, and small street details.
  for(let z of [-108,-32,34,110]){
   for(let x of [-16.5,16.5]){
    box(district,.55,1.2,.6,x,.75,z,0x49604a);box(district,.64,.12,.67,x,1.4,z,0x748060);
    box(district,2.9,.12,.6,x+Math.sign(x)*2,.65,z+4,0x766e4d);[-1,1].forEach(s=>box(district,.1,.6,.5,x+Math.sign(x)*2+s, .3,z+4,0x53614e));
   }
  }
  for(let z of [-35,90]){
   box(district,3,.12,1.5,17,1.1,z,0x8c7045);box(district,3.8,.12,2.7,17,3,z,0xc9a265);[-1,1].forEach(s=>cylinder(district,.05,.05,3,17+s*1.5,1.5,z+.6,0x6e6a4a,6));
   for(let i=0;i<12;i++)sphere(district,.18,16+random()*2,1.35,z+(random()-.5),i%2?0xc3873f:0x819547);
  }
  // Overhead festive pennants.
  for(let z of [-17,-90])for(let i=0;i<18;i++){
   const flag=new THREE.Mesh(new THREE.ConeGeometry(.5,1.2,3),material([0xd4b06e,0xb96d4e,0x819166,0xddd4ab][i%4]));flag.position.set(-14+i*1.65,8+Math.sin(i/17*Math.PI)*-1.4,z);flag.rotation.z=Math.PI;district.add(flag);
  }
  batch(g);
  for(let i=0;i<26;i++){
   const mesh=createHuman(random,i);const lane=i%2?-12.6:12.6;mesh.position.set(ox+lane,0,oz+(random()-.5)*300);mesh.rotation.y=i%2?0:Math.PI;this.scene.add(mesh);this.pedestrians.push({mesh,lane:ox+lane,speed:.5+random()*.55,direction:i%2?-1:1});
  }
  for(let i=0;i<9;i++){
   const mesh=createCar(i%3===0?'rickshaw':i%2?'ambassador':'safari',[0xd6c9a5,0x657e73,0xb9b4a3,0x9e7554][i%4]);const direction=i%2?1:-1;const initialZ=-160+i*38;mesh.position.set(ox+(direction===1?4.4:-4.4),0,oz+(Math.abs(initialZ-61)<24?-20:initialZ));mesh.rotation.y=direction===1?Math.PI:0;this.scene.add(mesh);this.traffic.push({mesh,direction,speed:3+random()*4});
  }
  this.car.position.set(ox-4,0,oz+61);this.car.rotation.y=0;this.player.position.copy(this.car.position);this.updateLight();
 }
 setVehicle(id){const old=this.car,position=old.position.clone(),angle=old.rotation.y;this.scene.remove(old);this.disposeGroup(old);this.car=createCar(id);this.car.position.copy(position);this.car.rotation.y=angle;this.scene.add(this.car);this.vehicle=id;}
 updateLight(){const p=this.car.position;this.sun.position.set(p.x-85,115,p.z-55);this.sun.target.position.set(p.x,0,p.z);this.sun.target.updateMatrixWorld();}
 setTime(value){this.time=value;if(value==='night'){this.scene.background.set(0x1d303b);this.scene.fog.color.set(0x293f42);this.ambient.intensity=.8;this.sun.intensity=.6;this.sun.color.set(0xa7c2d7);this.renderer.toneMappingExposure=1.15;}else{this.scene.background.set(value==='noon'?0xacc9d3:0xb4c5bc);this.scene.fog.color.set(value==='noon'?0xc7d3c7:0xc6c7ae);this.ambient.intensity=2.5;this.sun.intensity=value==='noon'?3.7:3.1;this.sun.color.set(value==='noon'?0xfff1d0:0xffdfa2);}}
 setQuality(value){this.quality=value;this.renderer.setPixelRatio(value==='low'?1:Math.min(devicePixelRatio,value==='medium'?1.3:1.7));this.renderer.shadowMap.enabled=value!=='low';this.scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});this.resize();}
 resize(){const r=this.canvas.getBoundingClientRect();this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
 collides(x,z,radius=1.2){return this.colliders.some(c=>Math.abs(x-c.x)<c.w/2+radius&&Math.abs(z-c.z)<c.d/2+radius);}
 animate(dt,t,playerPos){
  for(const p of this.pedestrians){p.mesh.position.z+=p.speed*dt*p.direction;if(Math.abs(p.mesh.position.z-this.region.z)>172)p.mesh.position.z=this.region.z-172*p.direction;const ud=p.mesh.userData;ud.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(t*4+ud.phase+i*Math.PI)*.35);ud.arms.forEach((a,i)=>a.rotation.x=Math.sin(t*4+ud.phase+i*Math.PI)*-.25);}
  for(const a of this.traffic){a.mesh.visible=this.trafficEnabled;if(!this.trafficEnabled)continue;const dist=a.mesh.position.distanceTo(playerPos);if(dist>7)a.mesh.position.z+=a.direction*a.speed*dt;if(Math.abs(a.mesh.position.z-this.region.z)>210)a.mesh.position.z=this.region.z-210*a.direction;a.mesh.userData.wheels.forEach(w=>w.rotation.x+=dt*a.speed*2);}
  if(this.marker.visible){this.marker.children[2].rotation.y=t;this.marker.children[2].position.y=6+Math.sin(t*2)*.4;}
  this.updateLight();
 }
 render(){this.renderer.render(this.scene,this.camera);}
}
