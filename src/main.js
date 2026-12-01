import './style.css';
import * as THREE from 'three';
import { createIcons, Compass, Map, Flag, CarFront, VolumeX, Volume2, Settings2, Sun, Moon, ArrowUpRight, ArrowRight, Maximize2, Fuel, Mouse, Globe2, X, Navigation, Check, Trophy, Route, Coffee, RotateCcw, Keyboard, ShieldCheck } from 'lucide';
import { World, REGIONS, VEHICLES } from './world.js';

const icons={Compass,Map,Flag,CarFront,VolumeX,Volume2,Settings2,Sun,Moon,ArrowUpRight,ArrowRight,Maximize2,Fuel,Mouse,Globe2,X,Navigation,Check,Trophy,Route,Coffee,RotateCcw,Keyboard,ShieldCheck};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function refreshIcons(){createIcons({icons,attrs:{'stroke-width':1.6}});}
const storage={get(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}},set(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* Private browsing can disable storage; gameplay remains available. */}}};
const saved=storage.get('india-open-roads',{});
let world;
try { world=new World($('#game-canvas')); } catch(error){$('#loading').innerHTML='<span class="loading-logo">INDIA<span>OPEN ROADS</span></span><p>Your browser could not start 3D graphics.</p><p>Enable hardware acceleration or try an updated Chrome, Firefox, or Safari.</p>';console.error(error);throw error;}
const state={started:false,paused:false,modal:null,inCar:true,speed:0,heading:0,keys:new Set(),orbit:0,elevation:7,camera:0,region:REGIONS[0],vehicle:saved.vehicle&&VEHICLES.some(v=>v.id===saved.vehicle)?saved.vehicle:'safari',distance:0,completed:saved.completed||[],mission:null,sound:false,quality:saved.quality||'high',time:saved.time||'golden',traffic:true,sensitivity:saved.sensitivity||1,travelCooldown:0};
if(state.vehicle!=='safari')world.setVehicle(state.vehicle);
world.setTime(state.time);world.setQuality(state.quality);
function save(){storage.set('india-open-roads',{vehicle:state.vehicle,completed:state.completed,quality:state.quality,time:state.time,sensitivity:state.sensitivity});}
const MISSIONS=[
 {id:'pink-city',title:'The Pink City Run',icon:'route',region:'jaipur',label:'CITY DISCOVERY',description:'A welcome to Jaipur. Take the boulevard north and find the Palace of Winds.',target:{x:5,z:-34},reward:500,difficulty:'EASY',objective:'Follow the boulevard to Hawa Mahal.'},
 {id:'chai',title:'A Chai-Sized Detour',icon:'coffee',region:'delhi',label:'NEIGHBORHOOD STORY',description:'The best conversations happen over chai. Walk to the corner stall in New Delhi.',target:{x:14,z:90},reward:350,difficulty:'ON FOOT',objective:'Exit your vehicle and walk to the chai stall.',onFoot:true},
 {id:'coast',title:'Chasing the Coast',icon:'sun',region:'goa',label:'SCENIC DRIVE',description:'No deadlines. Just warm light and an open road. Find your way to Goa’s coast.',target:{x:-198,z:4},reward:750,difficulty:'EXPLORER',objective:'Head west and find the coastal promenade.'},
];
let toastTimer;
function toast(text,duration=3600){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').classList.remove('hidden');toastTimer=setTimeout(()=>$('#toast').classList.add('hidden'),duration);}
function cityArtwork(region){
 const colors=region.id==='goa'?['#7f9b89','#c4b584','#e1c490']:region.id==='ladakh'?['#859082','#a5a58e','#d4ceb2']:['#8e9d87',region.color,region.accent];
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="140" viewBox="0 0 300 140"><rect width="300" height="140" fill="${colors[0]}"/><circle cx="225" cy="32" r="19" fill="${colors[2]}" opacity=".6"/><path d="M0 95L45 37 85 86 125 46 186 100 230 58 300 100V140H0" fill="${colors[1]}" opacity=".8"/><path d="M0 100h25V64h32v36h9V79h25v21h18V49h41v51h16V70h26v30h12V54h36v46h25V74h30v66H0" fill="${colors[1]}"/><path d="M26 64q15-22 30 0M113 49q16-24 33 0M208 54q14-23 28 0" fill="${colors[2]}"/><path d="M120 140l35-39 29 39" fill="#b5aa85"/><path d="M263 103V38m0 3q-26-18-33 4 19-10 33-4 16-24 30-5-18-9-30 5-5-28-16-21 11 2 16 21" stroke="#3e5742" stroke-width="3" fill="#476047"/></svg>`;
 return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
function renderDestinations(){
 $('#destination-list').innerHTML=REGIONS.slice(0,5).map(r=>`<button class="destination-card ${state.region.id===r.id?'active':''}" data-travel="${r.id}" style="--scene:${cityArtwork(r).replaceAll('"',"'")}" aria-label="Travel to ${r.name}"><span class="city-dot"></span><strong>${r.name}</strong><span>${r.id===state.region.id?'YOU ARE HERE':r.state.toUpperCase()}</span></button>`).join('');
}
function updateLocation(){
 const r=state.region;$('#region-label').textContent=`${r.state.toUpperCase()}, INDIA`;$('#temperature').textContent=`${r.temp}° C`;$('.scene-side>span').textContent=r.coord;$('#location-title').innerHTML=`${r.name}<span>${r.native}</span>`;$('#location-subtitle').innerHTML=`<span></span> ${r.tagline} · ${r.state}`;renderDestinations();
 $('#clock').textContent=state.time==='night'?'21:18':state.time==='noon'?'12:30':'17:42';
}
function start(){if(state.started)return;state.started=true;$('#intro').style.opacity='0';$('#intro').style.transform='translateY(10px)';setTimeout(()=>$('#intro').classList.add('hidden'),600);if(matchMedia('(pointer:coarse)').matches)$('#touch-controls').classList.add('visible');toast('Welcome to the open road. WASD to drive · F to explore on foot.');}
function travel(id,notify=true){
 const region=REGIONS.find(r=>r.id===id);if(!region)return;state.region=region;world.loadRegion(region);state.speed=0;state.heading=0;state.orbit=0;state.elevation=7;state.travelCooldown=3;if(!state.inCar){state.inCar=true;world.player.visible=false;world.car.visible=true;}
 updateLocation();updateVehicleHUD();closeModal();if(notify)toast(`Welcome to ${region.name}. ${region.tagline}.`);if(state.mission&&state.mission.region!==region.id){state.mission=null;world.marker.visible=false;$('#mission-tracker').classList.add('hidden');}positionCamera(true);
}
function updateVehicleHUD(){const data=VEHICLES.find(v=>v.id===state.vehicle);$('#vehicle-label').textContent=state.inCar?data.name.toUpperCase():'ON FOOT';$('#action-copy').textContent=state.inCar?'Exit vehicle':world.player.position.distanceTo(world.car.position)<6?'Enter vehicle':'Walk back to your vehicle';$('.speed-hud').style.opacity=state.inCar?'1':'.65';}
function enterExit(){
 if(!state.started)start();
 if(state.inCar){if(Math.abs(state.speed)>3){toast('Slow down before stepping out.');return;}const offsets=[[-2.5,0],[2.5,0],[0,3.3]];let position;for(const [x,z]of offsets){const nx=world.car.position.x+x*Math.cos(state.heading)+z*Math.sin(state.heading),nz=world.car.position.z-x*Math.sin(state.heading)+z*Math.cos(state.heading);if(!world.collides(nx,nz,.35)){position=new THREE.Vector3(nx,0,nz);break;}}if(!position){toast('There is no room to exit here. Find an open spot.');return;}state.inCar=false;state.speed=0;world.player.position.copy(position);world.player.visible=true;world.player.rotation.y=state.heading;toast('A different perspective. Walk with WASD · Shift to run.');
 }else{if(world.player.position.distanceTo(world.car.position)>6){toast('Get closer to your vehicle to enter.');return;}state.inCar=true;world.player.visible=false;state.heading=world.car.rotation.y;toast('Back behind the wheel. The road is yours.');}updateVehicleHUD();
}
function openModal(view){
 if(view==='explore'){closeModal();return;}state.modal=view;state.keys.clear();$('#modal-backdrop').classList.remove('hidden');$('#touch-controls').classList.remove('visible');
 $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 if(view==='map')renderMap();else if(view==='missions')renderMissions();else if(view==='garage')renderGarage();else if(view==='settings')renderSettings();else renderControls();
 refreshIcons();$('#modal-close').focus();
}
function closeModal(){state.modal=null;$('#modal-backdrop').classList.add('hidden');$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='explore'));if(state.started&&matchMedia('(pointer:coarse)').matches)$('#touch-controls').classList.add('visible');}
function title(eyebrow,heading,description){return `<div class="eyebrow">${eyebrow}</div><h2 id="modal-title">${heading}</h2><p class="modal-intro">${description}</p>`;}
function renderMap(){
 const pos=r=>({x:47+(r.lon-68)*11,y:46+(36-r.lat)*10.8});
 $('#modal-content').innerHTML=title('SEVEN REGIONS. A THOUSAND WAYS TO GO.','A world to get lost in.','Pick a place. Follow your curiosity. Fast travel is always free.')+`<div class="map-layout"><svg class="india-map" viewBox="0 0 360 400" aria-label="Stylized India destination map" role="img"><defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M 25 0 L 0 0 0 25" fill="none" class="map-grid"/></pattern></defs><rect width="360" height="400" fill="url(#grid)"/><path class="country" d="M119 30l23 10 14-8 19 14 15 7-7 18 17 14 17 18 24 13 16-7 17 11 30-12 20 8-11 15-18 4-4 21-14 8-9-18-21 3-14 20-18 6-7 19-19 21-14 31-17 24-10 35-14 39-13 26-10-13-10-35-15-33-13-35-9-27-15-23-11-21-20-5-13-18 10-15 20 2 12-13 1-22 15-19-1-16 12-17-8-17z"/><path d="M159 66L148 126 102 211 112 250 154 282M148 126L166 162 230 173" fill="none" stroke="#b4bd8d" stroke-width="1" stroke-dasharray="3 5" opacity=".5"/><text x="28" y="273" class="map-water" transform="rotate(-65 28 273)">ARABIAN SEA</text><text x="237" y="257" class="map-water" transform="rotate(45 237 257)">BAY OF BENGAL</text>${REGIONS.map(r=>{const p=pos(r);return `<g class="map-city" data-travel="${r.id}" tabindex="0" role="button" aria-label="Travel to ${r.name}"><circle cx="${p.x}" cy="${p.y}" r="${r.id===state.region.id?4:2.7}"/><text x="${p.x+9}" y="${p.y+3}">${r.name.toUpperCase()}</text></g>`;}).join('')}<text x="22" y="26" style="font-size:8px;letter-spacing:2px">INDIA / EXPLORER MAP</text><text x="22" y="380" style="font-size:7px;fill:#82947b">STYLIZED · NOT TO SCALE · NOT A POLITICAL MAP</text></svg><div class="region-list">${REGIONS.map((r,i)=>`<button class="region-row ${r.id===state.region.id?'current':''}" data-travel="${r.id}"><span class="region-number">0${i+1}</span><div><strong>${r.name}</strong><small>${r.tagline}</small></div>${r.id===state.region.id?'<span class="eyebrow" style="font-size:6px">YOU’RE HERE</span>':'<i data-lucide="arrow-up-right"></i>'}</button>`).join('')}</div></div><p class="map-caption">Seven procedurally generated neighborhoods across a compressed India travel network. Each destination has its own architecture, atmosphere, and landscape. The map is illustrative, not a street-accurate or political map.</p>`;
}
function renderMissions(){
 $('#modal-content').innerHTML=title('DON’T JUST PASS THROUGH. BE PART OF THE STORY.','Small detours. Great stories.','A few reasons to take the long way home. Your completed journeys are saved on this device.')+`<div class="mission-grid">${MISSIONS.map(m=>{const complete=state.completed.includes(m.id);return `<article class="mission-card"><div class="mission-icon"><i data-lucide="${complete?'check':m.icon}"></i></div><div class="eyebrow" style="font-size:6px">${m.label}</div><h3>${m.title}</h3><p>${m.description}</p><div class="mission-meta"><span>${complete?'COMPLETED':m.difficulty}</span><span>+ ${m.reward} XP</span></div><button class="primary-btn" data-mission="${m.id}">${complete?'PLAY AGAIN':'START JOURNEY'} <i data-lucide="arrow-up-right"></i></button></article>`;}).join('')}</div><p class="map-caption">${state.completed.length} / 3 journeys complete · ${MISSIONS.filter(m=>state.completed.includes(m.id)).reduce((n,m)=>n+m.reward,0).toLocaleString()} XP earned</p>`;
}
function carIllustration(v){return `<svg class="garage-illustration" viewBox="0 0 260 120" aria-label="${v.name}"><ellipse cx="132" cy="102" rx="103" ry="10" fill="#101b12"/><path d="M38 59h35l19-29h70l28 29h31v29H35z" fill="#${v.color.toString(16)}"/><path d="M96 36h25v23H81zM128 36h30l21 23h-51z" fill="#405853"/><path d="M37 72h183M126 62v23" fill="none" stroke="#756f53" stroke-width="2"/><rect x="35" y="70" width="11" height="9" rx="2" fill="#e9d5a1"/><rect x="211" y="68" width="10" height="10" rx="1" fill="#a86844"/><circle cx="76" cy="89" r="19" fill="#131e16"/><circle cx="76" cy="89" r="10" fill="#7b8570"/><circle cx="182" cy="89" r="19" fill="#131e16"/><circle cx="182" cy="89" r="10" fill="#7b8570"/><rect x="139" y="66" width="10" height="3" rx="1" fill="#8c8f75"/>${v.id==='safari'?'<path d="M90 27h75v-5H90z" fill="#54604d"/>':v.id==='rickshaw'?'<path d="M72 27h112v-8H72z" fill="#d3ae52"/>':''}</svg>`;}
function renderGarage(){
 $('#modal-content').innerHTML=title('YOUR JOURNEY. YOUR RIDE.','Made for the open road.','Three local legends. Pick your keys and make some memories.')+`<div class="garage-grid">${VEHICLES.map(v=>`<article class="garage-card ${v.id===state.vehicle?'selected':''}">${carIllustration(v)}<div class="eyebrow" style="font-size:7px">${v.label}</div><h3>${v.name}</h3><p>${v.type}</p><div class="stat">TOP SPEED <span>${v.speed} KM/H</span></div><div class="stat">HANDLING <span>${v.grip}</span></div><button class="primary-btn" data-vehicle="${v.id}">${v.id===state.vehicle?'CURRENT RIDE':'TAKE THIS RIDE'} <i data-lucide="${v.id===state.vehicle?'check':'arrow-up-right'}"></i></button></article>`).join('')}</div><p class="map-caption">All vehicles are available. No purchases, no unlock requirements. Vehicle models are original, fictional interpretations.</p>`;
}
function renderSettings(){
 $('#modal-content').innerHTML=title('MAKE YOURSELF AT HOME.','Your world. Your way.','Fine-tune the atmosphere and performance. Settings are saved automatically.')+`<div class="setting-row"><label for="quality">Graphics quality<small>Lower settings improve performance on smaller devices.</small></label><select id="quality"><option value="low">Performance</option><option value="medium">Balanced</option><option value="high">High detail</option></select></div><div class="setting-row"><label for="time">Time of day<small>A different light. A different kind of India.</small></label><select id="time"><option value="golden">Golden hour</option><option value="noon">Midday</option><option value="night">Moonlight</option></select></div><div class="setting-row"><label for="traffic">Local traffic<small>Bring a little everyday life to the streets.</small></label><input id="traffic" type="checkbox" ${state.traffic?'checked':''}/></div><div class="setting-row"><label for="audio">Engine sound<small>Procedural engine audio. Off by default.</small></label><input id="audio" type="checkbox" ${state.sound?'checked':''}/></div><div class="setting-row"><label for="sensitivity">Look sensitivity<small>Mouse / touch camera movement.</small></label><input id="sensitivity" type="range" min="0.3" max="2" step="0.1" value="${state.sensitivity}"/></div><button class="text-btn" id="reset-position" style="font-size:9px;margin-top:25px"><i data-lucide="rotate-ccw"></i> RETURN TO NEIGHBORHOOD SPAWN</button><p class="map-caption">INDIA: Open Roads · Alpha 0.1 · Single-player · Progress is stored locally, not on a server.</p>`;
 $('#quality').value=state.quality;$('#time').value=state.time;
}
function renderControls(){
 const controls=[['Drive / walk','W A S D'],['Brake / reverse','S'],['Handbrake','Space'],['Enter / exit vehicle','F'],['Run on foot','Shift'],['Look around','Drag mouse'],['Change camera','C'],['World map','M'],['Missions','J'],['Pause / resume','Esc'],['Reset position','R'],['Controls','?']];
 $('#modal-content').innerHTML=title('A LITTLE DIRECTION. A LOT OF FREEDOM.','The road rules.','Click “Let’s drive” or press a movement key to begin. Drag the scene to look around.')+`<div class="controls-grid">${controls.map(([action,key])=>`<div class="control-row"><span>${action}</span><span class="key">${key}</span></div>`).join('')}</div><p class="map-caption">On touch devices, use the on-screen directional pad and F button after starting. The world pauses while a menu is open. Travel between regions through the world map or along the north–south open road.</p>`;
}
function beginMission(id){const m=MISSIONS.find(m=>m.id===id);if(!m)return;start();if(state.region.id!==m.region)travel(m.region,false);closeModal();state.mission=m;world.marker.position.set(state.region.x+m.target.x,.25,state.region.z+m.target.z);world.marker.visible=true;$('#tracked-title').textContent=m.title;$('#tracked-description').textContent=m.objective;$('#mission-tracker').classList.remove('hidden');toast('Journey started. Follow the golden waypoint.');}
function completeMission(){const m=state.mission;if(!m)return;if(!state.completed.includes(m.id))state.completed.push(m.id);save();state.mission=null;world.marker.visible=false;$('#mission-tracker').classList.add('hidden');toast(`JOURNEY COMPLETE · ${m.title} · +${m.reward} XP`,6500);}
let audioContext,engineOsc,engineGain;
function setSound(enabled){
 try{if(enabled&&!audioContext){audioContext=new AudioContext();engineOsc=audioContext.createOscillator();engineOsc.type='sawtooth';const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=260;engineGain=audioContext.createGain();engineGain.gain.value=0;engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(audioContext.destination);engineOsc.start();}if(enabled)audioContext.resume().catch(()=>toast('Your browser has blocked audio. Try the sound button again.'));state.sound=enabled;$('#sound-btn').innerHTML=`<i data-lucide="${enabled?'volume-2':'volume-x'}"></i>`;$('#sound-btn').setAttribute('aria-label',enabled?'Mute sound':'Enable sound');refreshIcons();}catch{toast('Audio is not supported in this browser.');state.sound=false;}
}
$('#start-btn').addEventListener('click',start);$('#modal-close').addEventListener('click',closeModal);$('#help-btn').addEventListener('click',()=>openModal('controls'));$('#sound-btn').addEventListener('click',()=>setSound(!state.sound));$('#modal-backdrop').addEventListener('click',e=>{if(e.target===$('#modal-backdrop'))closeModal();});
$('#cancel-mission').addEventListener('click',()=>{state.mission=null;world.marker.visible=false;$('#mission-tracker').classList.add('hidden');toast('Journey abandoned. The open road is still yours.');});
document.addEventListener('click',e=>{
 const view=e.target.closest('[data-view]');if(view)openModal(view.dataset.view);
 const dest=e.target.closest('[data-travel]');if(dest)travel(dest.dataset.travel);
 const mission=e.target.closest('[data-mission]');if(mission)beginMission(mission.dataset.mission);
 const vehicle=e.target.closest('[data-vehicle]');if(vehicle){state.vehicle=vehicle.dataset.vehicle;state.speed=0;world.setVehicle(state.vehicle);if(!state.inCar){state.inCar=true;world.player.visible=false;world.car.position.copy(world.player.position);}save();updateVehicleHUD();renderGarage();refreshIcons();toast(`The ${VEHICLES.find(v=>v.id===state.vehicle).name} is ready for you.`);}
 if(e.target.closest('#reset-position')){travel(state.region.id,false);toast('A fresh start. Back on the boulevard.');}
});
document.addEventListener('change',e=>{
 if(e.target.id==='quality'){state.quality=e.target.value;world.setQuality(state.quality);save();}
 if(e.target.id==='time'){state.time=e.target.value;world.setTime(state.time);updateLocation();save();}
 if(e.target.id==='traffic'){state.traffic=e.target.checked;world.trafficEnabled=state.traffic;}
 if(e.target.id==='audio')setSound(e.target.checked);
 if(e.target.id==='sensitivity'){state.sensitivity=Number(e.target.value);save();}
});
function togglePause(){state.paused=!state.paused;state.keys.clear();$('#pause-badge').classList.toggle('hidden',!state.paused);}
const drivingKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift'];
window.addEventListener('keydown',e=>{
 const key=e.key.toLowerCase();if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 if(state.modal){if(key==='escape'){e.preventDefault();closeModal();}else if(key==='tab'){const focusable=[...$('#modal').querySelectorAll('button, select, input, [tabindex="0"]')].filter(x=>!x.disabled);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}return;}
 if(drivingKeys.includes(key)){e.preventDefault();if(!state.started)start();state.keys.add(key);}
 if(e.repeat)return;
 if(key==='f'){e.preventDefault();enterExit();}if(key==='m')openModal('map');if(key==='j')openModal('missions');if(key==='?'||key==='h')openModal('controls');if(key==='c'){state.camera=(state.camera+1)%3;state.orbit=0;toast(['Chase camera','Wide-angle camera','Hood camera'][state.camera],1500);}if(key==='escape')togglePause();if(key==='r'){travel(state.region.id,false);toast('Back on the boulevard.');}
});
window.addEventListener('keyup',e=>state.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{state.keys.clear();if(state.started&&!state.modal&&!state.paused)togglePause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)state.keys.clear();});
$('#modal-content').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.map-city')){e.preventDefault();travel(e.target.dataset.travel);}});
let dragging=false,lastX=0,lastY=0,dragDistance=0;
$('#game-canvas').addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;dragDistance=0;e.target.setPointerCapture(e.pointerId);});
$('#game-canvas').addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;dragDistance+=Math.abs(dx)+Math.abs(dy);state.orbit-=dx*.005*state.sensitivity;state.elevation=THREE.MathUtils.clamp(state.elevation+dy*.045*state.sensitivity,2,22);lastX=e.clientX;lastY=e.clientY;});
$('#game-canvas').addEventListener('pointerup',()=>{dragging=false;});$('#game-canvas').addEventListener('pointercancel',()=>dragging=false);
$$('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(b.dataset.key==='f')enterExit();else state.keys.add(b.dataset.key);});const release=()=>state.keys.delete(b.dataset.key);b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);});
new ResizeObserver(()=>world.resize()).observe($('#world'));

const targetCamera=new THREE.Vector3(),targetLook=new THREE.Vector3(),lookPoint=new THREE.Vector3(-1,3,25);
function positionCamera(immediate=false,dt=.016){
 const p=state.inCar?world.car.position:world.player.position;const angle=state.heading+state.orbit;
 if(!state.started){targetCamera.set(p.x-1.5,9.5,p.z+26);targetLook.set(p.x+4,3.2,p.z-42);}
 else if(state.camera===2&&state.inCar){targetCamera.set(p.x-Math.sin(state.heading)*1.3,2.45,p.z-Math.cos(state.heading)*1.3);targetLook.set(p.x-Math.sin(angle)*30,2,p.z-Math.cos(angle)*30);}
 else{const distance=state.inCar?(state.camera===1?24:13):(state.camera===1?13:6);targetCamera.set(p.x+Math.sin(angle)*distance,state.inCar?state.elevation:state.elevation*.65,p.z+Math.cos(angle)*distance);targetLook.set(p.x-Math.sin(state.heading)*7,state.inCar?2.5:1.3,p.z-Math.cos(state.heading)*7);}
 // Prevent the chase camera from sitting inside a building at sharp street corners.
 if(state.started&&state.camera!==2&&world.collides(targetCamera.x,targetCamera.z,.2)){targetCamera.lerp(p,.45);targetCamera.y=Math.max(targetCamera.y,11);}
 if(immediate){world.camera.position.copy(targetCamera);lookPoint.copy(targetLook);}else{const blend=1-Math.exp(-dt*5.5);world.camera.position.lerp(targetCamera,blend);lookPoint.lerp(targetLook,blend);}world.camera.lookAt(lookPoint);
}
const minimap=$('#minimap'),mctx=minimap.getContext('2d');
function drawMinimap(){
 const c=mctx,w=200;const p=state.inCar?world.car.position:world.player.position;c.clearRect(0,0,w,w);c.fillStyle='#263d2c';c.fillRect(0,0,w,w);c.save();c.translate(100,100);c.rotate(-state.heading);const scale=1.3,dx=state.region.x-p.x,dz=state.region.z-p.z;
 c.fillStyle='#46523b';for(let x=-2;x<2;x++)for(let z=-2;z<2;z++)c.fillRect((x*72+16+dx)*scale,(z*72+16+dz)*scale,40*scale,40*scale);
 c.strokeStyle='#829172';c.lineWidth=9;for(let r of [-144,-72,0,72,144]){c.beginPath();c.moveTo((r+dx)*scale,(-200+dz)*scale);c.lineTo((r+dx)*scale,(200+dz)*scale);c.stroke();c.beginPath();c.moveTo((-200+dx)*scale,(r+dz)*scale);c.lineTo((200+dx)*scale,(r+dz)*scale);c.stroke();}
 c.strokeStyle='#c6c69b';c.lineWidth=1;for(let r of [-144,-72,0,72,144]){c.beginPath();c.moveTo((r+dx)*scale,(-200+dz)*scale);c.lineTo((r+dx)*scale,(200+dz)*scale);c.stroke();}
 if(state.mission){const mx=(world.marker.position.x-p.x)*scale,mz=(world.marker.position.z-p.z)*scale;c.strokeStyle='#edb66e';c.lineWidth=2;c.setLineDash([4,5]);c.beginPath();c.moveTo(0,0);c.lineTo(mx,mz);c.stroke();c.setLineDash([]);c.fillStyle='#edb66e';c.beginPath();c.arc(mx,mz,5,0,Math.PI*2);c.fill();}
 c.restore();c.fillStyle='#edbd7d';c.shadowColor='#eac07f';c.shadowBlur=8;c.beginPath();c.moveTo(100,89);c.lineTo(106,106);c.lineTo(100,103);c.lineTo(94,106);c.closePath();c.fill();c.shadowBlur=0;c.strokeStyle='#b9c29c30';c.lineWidth=1;c.beginPath();c.arc(100,100,85,0,Math.PI*2);c.stroke();
}
const clock=new THREE.Clock();let elapsed=0,lastHud=0,lastMini=0;
function animate(){
 requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.045);elapsed+=dt;const active=state.started&&!state.paused&&!state.modal&&!document.hidden;const k=state.keys;
 if(active){
  const forward=k.has('w')||k.has('arrowup'),back=k.has('s')||k.has('arrowdown'),left=k.has('a')||k.has('arrowleft'),right=k.has('d')||k.has('arrowright');const p=state.inCar?world.car.position:world.player.position;let nx=p.x,nz=p.z;
  if(state.inCar){
   const v=VEHICLES.find(v=>v.id===state.vehicle);if(forward)state.speed+=v.acceleration*dt;else if(back)state.speed-=(state.speed>0?22:7)*dt;else state.speed*=Math.exp(-dt*.65);if(k.has(' '))state.speed*=Math.exp(-dt*5);state.speed=THREE.MathUtils.clamp(state.speed,-9,v.maxSpeed);if(Math.abs(state.speed)<.04)state.speed=0;
   if(left||right)state.heading+=(Number(left)-Number(right))*v.handling*dt*THREE.MathUtils.clamp(Math.abs(state.speed)/7,0,1)*Math.sign(state.speed);nx-=Math.sin(state.heading)*state.speed*dt;nz-=Math.cos(state.heading)*state.speed*dt;world.car.rotation.y=state.heading;world.car.userData.wheels.forEach(w=>w.rotation.x-=state.speed*dt*2);
  }else{
   let ix=Number(right)-Number(left),iz=Number(back)-Number(forward);const length=Math.hypot(ix,iz);const running=k.has('shift'),speed=running?6:3;if(length){ix/=length;iz/=length;const angle=state.heading+state.orbit;const vx=ix*Math.cos(angle)+iz*Math.sin(angle),vz=-ix*Math.sin(angle)+iz*Math.cos(angle);nx+=vx*speed*dt;nz+=vz*speed*dt;world.player.rotation.y=Math.atan2(-vx,-vz);const ud=world.player.userData;ud.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(elapsed*(running?11:7)+i*Math.PI)*.5);ud.arms.forEach((arm,i)=>arm.rotation.x=Math.sin(elapsed*(running?11:7)+i*Math.PI)*-.45);}else{world.player.userData.legs.forEach(leg=>leg.rotation.x=0);world.player.userData.arms.forEach(arm=>arm.rotation.x=0);}state.speed=length?speed:0;
  }
  const radius=state.inCar?1.35:.3;
  // Resolve each axis separately so walking naturally slides along facades.
  if(!world.collides(nx,nz,radius)) {state.distance+=Math.hypot(nx-p.x,nz-p.z);p.x=nx;p.z=nz;}
  else if(!state.inCar){if(!world.collides(nx,p.z,radius))p.x=nx;if(!world.collides(p.x,nz,radius))p.z=nz;}
  else{state.speed*=-.18;if(elapsed-lastHud>.3)toast('Easy there. Press R if you need a fresh start.',2000);}
  // Cars are physical obstacles, not ghosts. Pedestrians stop nearby but cannot be injured.
  if(state.inCar&&state.traffic){for(const car of world.traffic){if(car.mesh.visible&&car.mesh.position.distanceTo(world.car.position)<3.1){p.x-=(-Math.sin(state.heading))*state.speed*dt;p.z-=(-Math.cos(state.heading))*state.speed*dt;state.speed*=-.2;}}}
  if(state.mission){const distance=p.distanceTo(world.marker.position);$('#mission-distance').textContent=distance>=1000?`${(distance/1000).toFixed(1)} km`:`${Math.round(distance)} m`;if(distance<8&&(!state.mission.onFoot||!state.inCar))completeMission();}
  // North / south links use the India travel graph, keeping districts small enough for browsers.
  state.travelCooldown=Math.max(0,state.travelCooldown-dt);
  if(Math.abs(p.z-state.region.z)>320&&Math.abs(p.x-state.region.x)<17&&state.travelCooldown===0){const order=['ladakh','delhi','jaipur','varanasi','mumbai','goa','bengaluru'];const index=order.indexOf(state.region.id);const next=order[index+(p.z>state.region.z?1:-1)];if(next){travel(next);toast(`The long road brings you to ${state.region.name}.`);}else{p.z=state.region.z+Math.sign(p.z-state.region.z)*310;state.speed=0;toast('The road ends here. Pick your next destination on the map.');}}
  if(Math.abs(p.x-state.region.x)>1500||Math.abs(p.z-state.region.z)>2000){travel(state.region.id,false);toast('Returning to the neighborhood. There’s more to see on the roads.');}
  world.animate(dt,elapsed,p);
 }
 if(!state.started&&!state.modal)world.animate(dt,elapsed,world.car.position);
 if(!state.paused)positionCamera(false,dt);
 if(engineGain){engineGain.gain.setTargetAtTime(state.sound&&active&&state.inCar?.025:0,audioContext.currentTime,.15);engineOsc.frequency.setTargetAtTime(32+Math.abs(state.speed)*3.5,audioContext.currentTime,.1);}
 if(elapsed-lastHud>.1){lastHud=elapsed;const speed=state.inCar?Math.round(Math.abs(state.speed)*3.6):Math.round(state.speed*3.6);$('#speed').textContent=String(speed).padStart(2,'0');$('#gear').textContent=state.inCar?(state.speed<-.1?'R':Math.abs(state.speed)<.1?'N':Math.min(5,1+Math.floor(speed/27))):'W';$('#speed-bar').style.width=`${Math.max(2,Math.min(100,speed/1.28))}%`;$('#fuel').textContent=Math.max(30,98-Math.floor(state.distance/3000));if(!state.inCar)updateVehicleHUD();}
 if(elapsed-lastMini>.07){lastMini=elapsed;drawMinimap();}
 world.render();
}
updateLocation();updateVehicleHUD();refreshIcons();positionCamera(true);animate();
// Expose a minimal read-only snapshot for automated smoke checks and debugging.
window.__INDIA__={get state(){return {started:state.started,region:state.region.id,vehicle:state.vehicle,inCar:state.inCar,speed:state.speed,paused:state.paused,modal:state.modal,completed:[...state.completed],mission:state.mission?.id??null,position:(state.inCar?world.car.position:world.player.position).toArray(),drawCalls:world.renderer.info.render.calls};}};
requestAnimationFrame(()=>{setTimeout(()=>{$('#loading').style.opacity=0;setTimeout(()=>$('#loading').classList.add('hidden'),700);},450);});
if (import.meta.env.DEV) window.__worldDebug = world;
