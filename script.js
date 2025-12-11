/* script.js
   Simulação de botão físico — press & hold (1.5s) para confirmação,
   feedback (som + vibração), e rastreio simulado por tipo.
*/

/* Elements */
const physPolice = document.getElementById('physPolice');
const physFire = document.getElementById('physFire');
const physSamu = document.getElementById('physSamu');
const netLed = document.getElementById('netLed');
const netText = document.getElementById('netText');
const sysStatus = document.getElementById('sysStatus');
const logsEl = document.getElementById('logs');
const trackingList = document.getElementById('trackingList');
const btnReset = document.getElementById('btnReset');
const btnSimNet = document.getElementById('btnSimNet');

let logBuffer = [];
function pushLog(msg){
  const t = new Date().toLocaleString();
  logBuffer.unshift(`${t} — ${msg}`);
  if(logBuffer.length>12) logBuffer.pop();
  logsEl.textContent = logBuffer.join('\n');
}

/* Network simulation */
let simulatedOnline = true;
function updateNetworkUI(){
  if(simulatedOnline){
    netLed.classList.remove('led-off'); netLed.classList.add('led-on');
    netText.textContent = 'Online';
  } else {
    netLed.classList.remove('led-on'); netLed.classList.add('led-off');
    netText.textContent = 'Offline';
  }
}
btnSimNet.addEventListener('click', ()=>{
  simulatedOnline = !simulatedOnline;
  updateNetworkUI();
  pushLog(`Rede simulada: ${simulatedOnline ? 'Online' : 'Offline'}`);
});
updateNetworkUI();

/* Basic system init */
sysStatus.textContent = 'Pronto';
pushLog('Painel inicializado — aguardando ação física');

/* Tracking state (active operations) */
let operations = {}; // key -> op object

function addOperation(type){
  // if same type already running, ignore or refresh
  if(operations[type]) {
    pushLog(`${labelOf(type)}: operação já em andamento — renovando ETA`);
    operations[type].eta = 5;
    renderTracking();
    return;
  }
  const id = `${type}-${Date.now()}`;
  const op = {
    id, type,
    label: labelOf(type),
    startedAt: Date.now(),
    eta: 6 + Math.floor(Math.random()*5), // minutes
    status: 'A caminho',
    speed:  randBetween(30,80),
    distanceKm: (randBetween(1,8) + Math.random()).toFixed(1)
  };
  operations[type] = op;
  pushLog(`${op.label}: chamada registrada — deslocando (ETA ${op.eta} min)`);
  sysStatus.textContent = `${op.label} acionado`;
  renderTracking();
  // start simulated updates for this operation
  op._timer = setInterval(() => simulateOpTick(op), 2000 + randBetween(0,1200));
}

function simulateOpTick(op){
  // reduce distance & ETA
  if(op.eta > 0){
    // random events
    if(Math.random() < 0.08){
      const events = [
        'Rota recalculada — bloqueio parcial detectado',
        'Trânsito intenso — redução temporária de velocidade',
        'Solicitação de reforço enviada',
        op.type === 'fire' ? 'Hidratante preparado — equipe pronta' : 'Paciente estabilizado no trajeto'
      ];
      const ev = events[Math.floor(Math.random()*events.length)];
      pushLog(`${op.label}: ${ev}`);
    }
    // decrement ETA and distance
    op.eta = Math.max(0, op.eta - (1 + Math.floor(Math.random()*1)));
    const dec = (0.3 + Math.random()*0.6);
    op.distanceKm = Math.max(0, (parseFloat(op.distanceKm) - dec)).toFixed(1);
    op.speed = Math.max(10, op.speed + randBetween(-12,8));
  } else {
    op.status = 'No local — assistência iniciada';
    pushLog(`${op.label}: chegou ao local — iniciando atendimento`);
    clearInterval(op._timer);
    // auto-resolve after short time
    setTimeout(()=>{ finishOperation(op.type); }, 4000 + randBetween(0,3000));
  }
  renderTracking();
}

function finishOperation(type){
  const op = operations[type];
  if(!op) return;
  pushLog(`${op.label}: operação finalizada`);
  clearInterval(op._timer);
  delete operations[type];
  renderTracking();
  sysStatus.textContent = 'Pronto';
}

/* Render tracking list */
function renderTracking(){
  trackingList.innerHTML = '';
  const keys = Object.keys(operations);
  if(keys.length===0){
    const li = document.createElement('li'); li.className='empty'; li.textContent='Nenhuma operação em andamento';
    trackingList.appendChild(li); return;
  }
  keys.forEach(k=>{
    const op = operations[k];
    const li = document.createElement('li');
    const left = document.createElement('div'); left.innerHTML = `<strong>${op.label}</strong><div class="meta">${op.status} — ${op.distanceKm} km</div>`;
    const right = document.createElement('div'); right.innerHTML = `<div style="font-weight:700">${op.eta} min</div><div class="meta">Vel ${op.speed} km/h</div>`;
    li.appendChild(left); li.appendChild(right);
    trackingList.appendChild(li);
  });
}

/* Helpers */
function labelOf(type){
  return type === 'pol' ? 'POLÍCIA' : type === 'fire' ? 'BOMBEIROS' : 'SAMU';
}
function randBetween(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }

/* Physical button behavior: press & hold implementation */
const HOLD_MS = 1500; // require 1.5s hold to confirm
function setupPhysicalButton(btn, typeKey){
  let holdTimer = null;
  let startedAt = 0;
  let isHolding = false;

  function startHold(e){
    e.preventDefault();
    if(isHolding) return;
    isHolding = true;
    btn.classList.add('holding');
    startedAt = Date.now();
    // animate ring: stroke-dashoffset from 280 -> 0
    const circle = btn.querySelector('circle');
    circle.style.transition = `stroke-dashoffset ${HOLD_MS}ms linear`;
    circle.style.strokeDashoffset = '0';
    // start timer
    holdTimer = setTimeout(()=>{ confirmPress(); }, HOLD_MS);
    // tiny click sound & vibration start
    playClick();
    triggerVibration([20]);
  }

  function cancelHold(){
    if(!isHolding) return;
    isHolding = false;
    btn.classList.remove('holding');
    clearTimeout(holdTimer);
    holdTimer = null;
    // reset ring
    const circle = btn.querySelector('circle');
    circle.style.transition = `stroke-dashoffset 120ms linear`;
    circle.style.strokeDashoffset = '280';
  }

  function confirmPress(){
    cancelHold(); // reset visuals
    // provide feedback
    playConfirmTone();
    triggerVibration([40,20,30]);
    // register operation
    addOperation(typeKey);
  }

  /* Pointer events for mouse/touch */
  btn.addEventListener('pointerdown', startHold);
  btn.addEventListener('pointerup', cancelHold);
  btn.addEventListener('pointercancel', cancelHold);
  btn.addEventListener('pointerleave', cancelHold);

  /* Keyboard accessibility: Space or Enter as press, also data-key mapping handled globally */
  btn.addEventListener('keydown', (ev)=>{
    if(ev.key === ' ' || ev.key === 'Enter'){
      ev.preventDefault();
      startHold(ev);
    }
  });
  btn.addEventListener('keyup', (ev)=>{
    if(ev.key === ' ' || ev.key === 'Enter'){
      cancelHold();
    }
  });
}

/* Attach buttons */
setupPhysicalButton(physPolice, 'pol');
setupPhysicalButton(physFire, 'fire');
setupPhysicalButton(physSamu, 'sam');

/* Keyboard shortcuts to simulate physical press (P / B / M) */
window.addEventListener('keydown', (ev)=>{
  const key = ev.key.toUpperCase();
  if(key === 'P'){ simulateKeyPress(physPolice); }
  if(key === 'B'){ simulateKeyPress(physFire); }
  if(key === 'M'){ simulateKeyPress(physSamu); }
});
function simulateKeyPress(btn){
  // flash a quick hold to simulate hardware press
  btn.classList.add('holding');
  const circle = btn.querySelector('circle');
  circle.style.transition = `stroke-dashoffset ${HOLD_MS}ms linear`;
  circle.style.strokeDashoffset = '0';
  setTimeout(()=>{
    // confirm
    btn.classList.remove('holding');
    circle.style.transition = `stroke-dashoffset 120ms linear`;
    circle.style.strokeDashoffset = '280';
    // call the same confirm
    const map = { physPolice: 'pol', physFire: 'fire', physSamu: 'sam' };
    const id = btn.id;
    const type = id === 'physPolice' ? 'pol' : id === 'physFire' ? 'fire' : 'sam';
    addOperation(type);
    playConfirmTone();
  }, HOLD_MS);
}

/* Sounds & vibration */
function playClick(){
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 800;
    g.gain.value = 0.02;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.03);
    setTimeout(()=>ctx.close(), 50);
  }catch(e){/* ignore */ }
}
function playConfirmTone(){
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 520;
    g.gain.value = 0.04;
    o.connect(g); g.connect(ctx.destination);
    o.start();
    o.frequency.linearRampToValueAtTime(420, ctx.currentTime + 0.2);
    setTimeout(()=>{ o.stop(); ctx.close(); }, 260);
  }catch(e){}
}
function triggerVibration(pattern){
  try{ if(navigator.vibrate) navigator.vibrate(pattern); }catch(e){}
}

/* Reset logs */
btnReset.addEventListener('click', ()=>{
  logBuffer = [];
  logsEl.textContent = '—';
  pushLog('Logs resetados manualmente');
});

/* Graceful unload: clear intervals for operations */
window.addEventListener('beforeunload', ()=>{
  Object.values(operations).forEach(op => { if(op._timer) clearInterval(op._timer); });
});

/* Optional: Hardware integration hooks (example stubs)
   If the real device has a backend or GPIO, you can call:
     sendHardwareEvent('button_pressed', { type: 'fire', timestamp: ... })
   Implement sendHardwareEvent to POST to server or to interface with firmware.
*/
function sendHardwareEvent(eventName, payload){
  // placeholder - replace with fetch/XHR to backend that receives hardware events
  // fetch('/api/hardware', { method:'POST', body: JSON.stringify({event:eventName,payload}), headers:{'Content-Type':'application/json'} });
  console.log('Hardware event', eventName, payload);
}


