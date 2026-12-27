import * as THREE from 'three';

const canvas = document.querySelector('#view');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171f23);
scene.fog = new THREE.Fog(0x171f23, 27, 64);
const camera = new THREE.PerspectiveCamera(120, innerWidth/innerHeight, .08, 100);
camera.position.set(0, 1.68, 12);
scene.add(camera);

const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const colliders = [], targets = [], keys = {};
let started=false, locked=false, crouched=false, lean=0, ads=false;
let ammo=30, reserve=180, score=0, shots=0, hits=0, reloading=false;
let lastShot=0, elapsed=0, recoil=0, bob=0, muzzleTimer=0;
const el=id=>document.getElementById(id);
const mat=(color,roughness=.7,metalness=.1,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const materials={
 floor:mat(0x394147,.92), wall:mat(0x3c4748,.88), dark:mat(0x202a2d,.72,.35),
 steel:mat(0x465356,.34,.8), lime:mat(0xd4f36a,.42,.25,{emissive:0x273112}),
 black:mat(0x14191c,.56,.52), wood:mat(0x755b42,.84), rubber:mat(0x24292b,.9),
 white:mat(0xe4e8d9,.62,.08), red:mat(0xdb6954,.5,.15)
};

scene.add(new THREE.HemisphereLight(0xc8d7d4,0x29302a,2.25));
const keyLight=new THREE.DirectionalLight(0xffe6bf,2.8);
keyLight.position.set(-5,12,8); keyLight.castShadow=true;
keyLight.shadow.mapSize.set(1024,1024);
keyLight.shadow.camera.left=-24; keyLight.shadow.camera.right=24;
keyLight.shadow.camera.top=20; keyLight.shadow.camera.bottom=-20;
scene.add(keyLight);

function box(parent,x,y,z,w,h,d,material,shadow=true){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material); m.position.set(x,y,z);
 m.castShadow=shadow; m.receiveShadow=true; parent.add(m); return m;
}
function cyl(parent,x,y,z,r1,r2,len,material,axis='y',segments=12){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,segments),material); m.position.set(x,y,z);
 if(axis==='x')m.rotation.z=Math.PI/2; if(axis==='z')m.rotation.x=Math.PI/2;
 m.castShadow=true; parent.add(m); return m;
}
function addCollider(x,z,w,d){colliders.push({x,z,w,d});}

// Room shell
box(scene,0,-.18,0,48,.35,34,materials.floor);
const tile=mat(0x536064,.86,.06);
for(let x=-22;x<=22;x+=4)for(let z=-16;z<=16;z+=4){
 box(scene,x,.004,z,3.94,.014,3.94,tile,false);
 box(scene,x,.014,z,3.89,.008,3.89,materials.floor,false);
}
box(scene,0,5.2,-17,48,10,.5,materials.wall);
box(scene,-24,5.2,0,.5,10,34,materials.wall);
box(scene,24,5.2,0,.5,10,34,materials.wall);
box(scene,0,10.25,0,48,.35,34,materials.dark);
for(let x=-21;x<=21;x+=3){
 box(scene,x,5.15,-16.68,.09,9.7,.1,materials.steel,false);
 box(scene,x,9.95,0,.12,.17,33,materials.steel,false);
}
for(let z=-14;z<=14;z+=7){
 box(scene,0,10.03,z,43,.08,.08,materials.steel,false);
 box(scene,0,9.72,z,15,.12,.5,materials.lime,false);
 const l=new THREE.PointLight(0xd9f5bb,24,18,2); l.position.set(0,9.1,z); scene.add(l);
}

// Modular cover
function createCover(x,z,w,h,d,type='steel'){
 const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
 const body=type==='timber'?materials.wood:type==='soft'?materials.rubber:materials.dark;
 box(g,0,h/2,0,w,h,d,body); box(g,0,h+.025,0,w+.08,.06,d+.08,type==='timber'?materials.steel:materials.lime,false);
 if(type!=='soft')for(let i=-1;i<=1;i++)box(g,i*w*.28,h*.5,d*.5+.012,.045,h*.85,.025,materials.steel,false);
 addCollider(x,z,w+.35,d+.35);
}
createCover(-8,3,5,1.3,.55,'steel'); createCover(-7,-3.1,3.6,1.05,.48,'timber');
createCover(-1.5,4.2,4.2,1.45,.62,'soft'); createCover(5.5,3.2,4.4,1.15,.5,'timber');
createCover(8,-1.7,4.5,1.55,.65,'steel'); createCover(1,-5.7,4.5,1.25,.58,'steel');
createCover(-14,-4,2.8,1.25,.6,'timber'); createCover(14,5,3.1,1.35,.65,'soft');

// Bay framing and lane markers
for(const x of [-16,-8,0,8,16]){
 box(scene,x,.12,-11,5.4,.24,2.5,materials.dark);
 box(scene,x,.26,-11,5.1,.035,2.2,materials.steel,false);
 for(const s of [-1,1]){box(scene,x+s*2.7,1.5,-11,.14,3,2,materials.steel);box(scene,x+s*2.7,3.1,-11,.25,.12,2.1,materials.lime,false);}
 box(scene,x,3.2,-10.78,1.15,.48,.12,materials.black);
 box(scene,x,3.2,-10.7,.92,.025,.02,materials.lime,false);
}
box(scene,0,.12,-16.68,45,.22,.07,materials.lime,false);
for(let x=-20;x<=20;x+=10){box(scene,x,1.65,-16.35,1.7,1.25,.3,materials.dark);box(scene,x,1.65,-16.16,1.5,.04,.035,materials.red,false);}
for(const x of [-20,20]){box(scene,x,2.3,12,.5,4.6,.65,materials.dark);box(scene,x,4.65,12,.55,.09,.75,materials.lime,false);}
for(const x of [-16,-8,0,8,16])box(scene,x,.013,8,.035,.01,7,materials.lime,false);

// Pop-up targets
function createTarget(x,y,z,scale=1){
 const g=new THREE.Group(); g.position.set(x,y,z); g.scale.setScalar(scale); g.userData={target:true,down:false};
 box(g,0,.7,0,1.1,1.4,.12,mat(0xc8d0c5,.66),true);
 const head=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.45,20),materials.white); head.position.y=1.65; head.castShadow=true; g.add(head);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.22,.035,8,24),materials.red); ring.position.set(0,.72,.071); g.add(ring);
 const ring2=new THREE.Mesh(new THREE.TorusGeometry(.12,.025,8,24),materials.red); ring2.position.set(0,.72,.073); g.add(ring2);
 scene.add(g); targets.push(g); return g;
}
createTarget(-14,.02,-13.8,.95); createTarget(-7,.02,-14.8,1); createTarget(0,.02,-15.4,1.12);
createTarget(8,.02,-14.6,1); createTarget(15,.02,-13.9,.92);

// Marshal mannequin
const marshal=new THREE.Group(); marshal.position.set(12,0,-10); scene.add(marshal);
box(marshal,0,1.45,0,.75,1.8,.45,materials.dark); cyl(marshal,0,2.55,0,.28,.34,.55,materials.white); 
box(marshal,.5,.95,0,.24,1.7,.24,materials.black); box(marshal,-.5,.95,0,.24,1.7,.24,materials.black);

// M4A1-style view model
const weapon=new THREE.Group(); camera.add(weapon);
weapon.position.set(.36,-.38,-.58); weapon.rotation.set(-.03,-.04,0);
box(weapon,0,.03,.05,.14,.12,.55,materials.black);
box(weapon,0,.10,-.12,.13,.06,.16,materials.dark);
box(weapon,0,.11,.34,.11,.09,.36,materials.dark);
cyl(weapon,0,.035,-.38,.025,.025,.52,materials.black,'z',16);
cyl(weapon,0,.035,-.66,.038,.038,.22,materials.black,'z',16);
box(weapon,0,-.10,-.05,.11,.23,.12,materials.black);
box(weapon,0,.16,.05,.10,.06,.38,materials.steel);
box(weapon,.075,.16,.02,.025,.08,.10,materials.lime,false);
const muzzle=new THREE.PointLight(0xffc36b,0,2); muzzle.position.set(0,.035,-.77); weapon.add(muzzle);

function updateAmmo(){
 el('ammo').textContent=String(ammo).padStart(2,'0');
 el('ammo-meter').style.width=(ammo/30*100)+'%';
 el('ammo-state').textContent=reloading?'RELOAD':ammo?'READY':'EMPTY';
}
function setOverlayPause(){el('pause-tag').classList.toggle('visible', started && !locked);}

el('start-button').addEventListener('click',()=>{
 started=true; el('overlay').classList.add('hidden'); canvas.requestPointerLock?.();
});
canvas.addEventListener('click',()=>{if(started&&!locked)canvas.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;setOverlayPause();});

document.addEventListener('mousemove',e=>{
 if(!locked)return;
 camera.rotation.order='YXZ'; camera.rotation.y-=e.movementX*.0022;
 camera.rotation.x-=e.movementY*.0020; camera.rotation.x=Math.max(-1.35,Math.min(1.35,camera.rotation.x));
});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload();});
document.addEventListener('keyup',e=>{keys[e.code]=false;});

document.addEventListener('mousedown',e=>{
 if(e.button===2){ads=true;el('crosshair').classList.add('ads');}
 if(e.button===0&&locked)fire();
});
document.addEventListener('mouseup',e=>{if(e.button===2){ads=false;el('crosshair').classList.remove('ads');}});
document.addEventListener('contextmenu',e=>e.preventDefault());

function reload(){
 if(reloading||ammo===30||reserve===0)return;
 reloading=true; updateAmmo();
 setTimeout(()=>{const needed=30-ammo, taken=Math.min(needed,reserve);ammo+=taken;reserve-=taken;reloading=false;updateAmmo();},1250);
}

function fire(){
 if(reloading||ammo<=0)return;
 const now=performance.now(); if(now-lastShot<95)return; lastShot=now;
 ammo--; shots++; recoil=Math.min(.09,recoil+.045); muzzleTimer=.055; updateAmmo();
 muzzle.intensity=18;
 raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*.012,(Math.random()-.5)*.012),camera);
 const activeTargets=[]; targets.forEach(t=>{if(!t.userData.down)t.traverse(o=>{if(o.isMesh)activeTargets.push(o);});});
 const intersections=raycaster.intersectObjects(activeTargets,false);
 if(intersections.length){
  const hit=intersections[0].object;
  let target=hit.parent; while(target&&target.parent!==scene)target=target.parent;
  if(target?.userData?.target&&!target.userData.down){
   target.userData.down=true; hits++; score+=100;
   target.rotation.z=-1.35; target.position.y=.18;
   el('toast').classList.remove('show'); void el('toast').offsetWidth; el('toast').classList.add('show');
   el('hit-marker').classList.remove('show'); void el('hit-marker').offsetWidth; el('hit-marker').classList.add('show');
   el('score').textContent=String(score).padStart(3,'0');
   setTimeout(()=>{target.rotation.z=0;target.position.y=.02;target.userData.down=false;},2200);
  }
 }
 el('accuracy').textContent=shots?Math.round(hits/shots*100):'—';
}

function hitBlocked(nx,nz){
 for(const c of colliders)if(Math.abs(nx-c.x)<c.w/2&&Math.abs(nz-c.z)<c.d/2)return true;
 return false;
}

function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.05); elapsed+=dt;
 if(started){
  const speed=(crouched?2.2:ads?3.1:4.5)*dt;
  let forward=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  let side=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  crouched=keys.KeyC;
  let targetLean=keys.KeyQ?-1:keys.KeyE?1:0; lean+=(targetLean-lean)*Math.min(1,dt*8);
  const yaw=camera.rotation.y;
  const fx=-Math.sin(yaw)*forward+Math.cos(yaw)*side;
  const fz=-Math.cos(yaw)*forward-Math.sin(yaw)*side;
  const nx=camera.position.x+fx*speed, nz=camera.position.z+fz*speed;
  if(nx>-22.8&&nx<22.8&&!hitBlocked(nx,camera.position.z))camera.position.x=nx;
  if(nz>-15.8&&nz<15.8&&!hitBlocked(camera.position.x,nz))camera.position.z=nz;
  if((forward||side)&&locked)bob+=dt*(crouched?5:8); 
 }
 const base=crouched?.99:1.68;
 camera.position.y+=(base+Math.sin(bob)*.018-camera.position.y)*Math.min(1,dt*10);
 const desiredFov=ads?72:120; camera.fov+=(desiredFov-camera.fov)*Math.min(1,dt*12); camera.updateProjectionMatrix();
 el('fov-readout').textContent=Math.round(camera.fov)+'°';
 weapon.position.x+=(.36+lean*.12+ (ads?-.22:0)-weapon.position.x)*Math.min(1,dt*10);
 weapon.position.y+=(-.38+(ads?.09:0)+(crouched?-.08:0)-weapon.position.y)*Math.min(1,dt*10);
 weapon.position.z+=(-.58+(ads?.19:0)-weapon.position.z)*Math.min(1,dt*10);
 weapon.rotation.z=lean*.12;
 weapon.rotation.x=(-.03-recoil)+(ads?.02:0);
 recoil*=.86;
 muzzleTimer-=dt; if(muzzleTimer<=0)muzzle.intensity=0;
 el('stance').textContent=crouched?'CROUCHING':ads?'ADS':'STANDING';
 el('lean-readout').textContent=lean<-.2?'LEAN LEFT':lean>.2?'LEAN RIGHT':'';
 const mins=Math.floor(elapsed/60), secs=Math.floor(elapsed%60); el('elapsed').textContent=String(mins).padStart(2,'0')+':'+String(secs).padStart(2,'0');
 renderer.render(scene,camera);
}

updateAmmo();
setTimeout(()=>el('loading').classList.add('hidden'),500);
animate();

window.addEventListener('resize',()=>{
 camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight);
});
