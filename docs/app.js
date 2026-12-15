'use strict'
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q))
const icons={
 layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',
 dice:'<rect x="3" y="3" width="18" height="18" rx="4" transform="rotate(-14 12 12)"/><g stroke-width="3"><path d="M7 9h.01M12 12h.01M17 15h.01"/></g>',
 save:'<path d="M4 3h12l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5q0-2 1-2ZM8 3v6h8V3M7 21v-8h10v8"/>',
 play:'<path fill="currentColor" d="M6 4q0-2 2-1l13 8q2 1 0 2L8 21q-2 1-2-1Z"/>',
 stop:'<rect x="5" y="5" width="14" height="14" rx="2" stroke="currentColor" fill="currentColor"/>',
 help:'<circle cx="12" cy="12" r="9.6"/><path d="M9.1 8.8c.2-3.3 6-3.6 6-.2 0 2.45-3.1 2.6-3.1 5M12 17h.01" stroke-width="2"/>',
 power:'<path d="M12 2v9M6.4 5.6a9 9 0 1 0 11.2 0"/>',
 tune:'<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
 wave:'<path stroke-width="2" d="M2 10v4m4-8v12M10 2v20m4-14v8m4-11v14m4-9v4"/>',
 arp:'<path d="M2 18h5m1-6h5m1-6h5M19 12h3" stroke-width="2.6"/>',
 midi:'<circle cx="12" cy="12" r="9.5"/><path stroke-width="2.5" d="M6.5 12h.01M8 8h.01M12 6.5h.01M16 8h.01M17.5 12h.01"/><path d="M12 21v-3"/>',
 volume:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/>',
 muted:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m-6 0 6-6"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
 strike:'<path d="m14 2-11 12h8l-1 8 11-13h-8z"/>',
 body:'<path d="M4 16a9 9 0 1 1 16 0M7 15a5.7 5.7 0 1 1 10 0M10 14a2.5 2.5 0 1 1 4 0M12 18v4"/>',
 motion:'<path d="M2 13c6 0 5-11 10-11s3 11 10 11M2 21c5 0 5-8 10-8s5 8 10 8"/>',
 filter:'<path d="M2 6h8q4 0 6 6t6 6M2 17h5"/>',
 drive:'<path d="M2 18h5q2 0 3-5l1-4q1-4 4-4h7"/>',
 dynamics:'<path d="M4 19 13 10 21 7M4 4v16h17"/>',
 delay:'<path d="M3 4v16m5-13v10m5-8v6m5-5v4m4-3v2"/>',
 room:'<path d="M2 7 12 2l10 5v10l-10 5-10-5ZM2 7l10 5 10-5m-10 5v10"/>',
 reverb:'<path d="M2 6v12M6 3v18m4-16v14m4-12v10m4-8v6m4-5v4"/>',
 upload:'<path d="M5 15v5h14v-5M12 15V3M6 9l6-6 6 6"/>',
 download:'<path d="M5 16v4h14v-4M12 15V3M6 9l6 6 6-6"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'
}
function icon(id){return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`}
$$('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);if(el.ariaLabel)el.title=el.ariaLabel})
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const setRange=el=>el.style.setProperty('--pc',(100*el.value/el.max)+'%')
const colors=['var(--aqua)','var(--violet)','var(--amber)']
const sources=['glass','metal','pluck']
const onKeys=['gOn','mOn','pOn']
const params={
 hardness:['Hardness','Contact stiffness and upper partials'],position:['Position','Where the exciter touches the body'],noise:['Noise','Finger friction, impact and rattle'],
 shape:['Shape','From harmonic modes to irregular partials and stiff strings'],damping:['Damping','How quickly bright partials die away'],
 decay:['Decay','Time for ringing modes to fade',.2,12,'s','log'],release:['Release','Extra damping after key-up',.05,8,'s','log'],drift:['Drift','Small changes in tuning and contact on every strike'],width:['Width','Separation of the stereo pickups'],
 cutoff:['Cutoff','Filter cutoff or center frequency',30,20000,'Hz','log'],res:['Resonance','Emphasis around the cutoff'],
 drive:['Drive','Distortion amount. Zero bypasses the shaper'],comp:['Comp','Stereo broadband compression'],ott:['OTT','Three-band upward and downward compression'],
 delay:['Mix','Ping-pong delay return'],time:['Time','Echo spacing',.02,1.5,'ms','log'],feedback:['Feedback','Regeneration between echoes',0,.92],
 reverb:['Mix','Modulated reverb return'],size:['Size','Reverb tail length'],tone:['Tone','Brightness of reflected sound'],space:['Mix','Blend in the convolved impulse response'],
 bpm:['Tempo','Arpeggiator tempo',45,220,'bpm'],gate:['Gate','Duration of each step',.05,1],swing:['Swing','Delay every second step',0,.56],variation:['Humanize','Random velocity variation'],span:['Octaves','Pitch range',1,4,'oct']
}
for(let i=0;i<3;i++){
 const k=sources[i][0],label=sources[i]
 params[k+'Tune']=['Tune','Transpose the '+label+' in semitones on the next strike',-12,12,'st']
 params[k+'Fine']=['Fine','Detune the '+label+' in cents on the next strike',-50,50,'ct']
 params[k+'Tail']=['Decay','Multiply the global decay for the '+label,.08,2.5,'ratio','log']
}
const options={filter:{lowpass:'Low-pass',highpass:'High-pass',bandpass:'Band-pass',notch:'Notch'},distortion:{tube:'Tube',fold:'Fold',crush:'Crush'},room:{Studio:'Studio',Chapel:'Chapel',Cavern:'Cavern'},mode:{Up:'Up',Down:'Down',Bounce:'Bounce',Random:'Random',Played:'Played order'},rate:{'1/4':'1/4','1/8':'1/8','1/8T':'1/8 triplet','1/16':'1/16','1/32':'1/32'}}
let bank=[...presets],idx=0,patch={...presets[0].p},solo=-1,modified=false,tab='model',shiftOct=0
let ctx,node,init,engineReady=false,master=.82,muted=false,demo=false,latched=false,midiPedal=false,foot=false,roomName='',userIR=null
let arpStep=-1,recording=false,chunks=[],startTime=0,recordTimer,noticeTimer,bootQueue=[],buffers=0
const keyMap=new Map(), fingers=new Map(), keysDown=new Map(), computer=new Map()
const storageName='vitreous-presets-v1'
const selfContained=!!$('#engine-source')
const modal=$('#modal'),pane=$('#dialogBody')
function toast(msg,delay=2400){clearTimeout(noticeTimer);$('#notice').textContent=msg;$('#notice').classList.add('show');noticeTimer=setTimeout(()=>$('#notice').classList.remove('show'),delay)}
function dialog(title,html){$('.modal-head h2').textContent=title;pane.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
$('#close').onclick=()=>modal.close()
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}})
function soundPatch(){
 const p={...patch}
 sources.forEach((k,i)=>{if(!p[onKeys[i]]||(solo!==-1&&solo!==i))p[k]=0})
 return p
}
function send(d){if(engineReady)node.port.postMessage(d);else if(init&&['on','off','pedal','demo','panic'].includes(d.type))bootQueue.push(d)}
function config(mark=true){
 if(mark){modified=true;titlePatch()}
 send({type:'patch',p:soundPatch()})
 if(engineReady&&roomName!==patch.room)selectRoom()
}
function selectRoom(){
 const room=patch.room
 const raw=room==='Custom'&&userIR?userIR:createRoom(ctx.sampleRate,room)
 const data=Space.prepare(ctx.sampleRate,raw)
 node.port.postMessage({type:'ir',data},[data.bins.buffer])
 roomName=room
}
async function wake(){
 if(!init){
   init=(async()=>{
     ctx=new AudioContext({latencyHint:'interactive',sampleRate:48000})
     const resume=ctx.resume()
     const url=selfContained?URL.createObjectURL(new Blob([$('#engine-source').textContent],{type:'application/javascript'})):new URL('engine.js',document.baseURI)
     try{await ctx.audioWorklet.addModule(url)}finally{if(selfContained)URL.revokeObjectURL(url)}
     node=new AudioWorkletNode(ctx,'vitreous',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{p:soundPatch()}})
     node.port.onmessage=({data:d})=>receive(d)
     node.onprocessorerror=()=>{toast('Audio stopped. Reload to restart the engine.',7000);console.warn('Audio worklet stopped')}
     selectRoom();node.port.postMessage({type:'volume',val:muted?0:master})
     node.connect(ctx.destination);await resume
     engineReady=true
     config(false)
     send({type:'pedal',val:latched||foot||midiPedal})
     for(const d of bootQueue)send(d)
     bootQueue.length=0
   })().catch(err=>{console.error(err);toast('Audio failed to start. Open in a current Chrome or Edge browser.',7000);if(ctx)ctx.close().catch(()=>{});engineReady=false;demo=false;demoUI();bootQueue=[];init=null;return false})
 }else if(ctx?.state!=='running')ctx?.resume()
 return init
}
function syncKeys(){
 for(const el of keyMap.values())el.classList.remove('lit')
 for(const n of keysDown.values())keyMap.get(n)?.classList.add('lit')
}
let intensity=0,meterL=0,meterR=0
function receive(d){
 if(d instanceof Float32Array){chunks.push(d);buffers+=d.length;if(buffers>=ctx.sampleRate*2*300&&recording)endRecord();return}
 switch(d.type){
 case 'key':
  if(d.n===null)keysDown.delete(d.id)
  else{keysDown.set(d.id,d.n);intensity=1;wakeViz()}
  syncKeys();break
 case 'step':arpStep=d.index;showStep();break
 case 'reset':keysDown.clear();syncKeys();arpStep=-1;showStep();break
 case 'meter':meterL=Math.max(meterL,d.a);meterR=Math.max(meterR,d.b);if(meterL+meterR>.0001)wakeViz();break
 case 'finish':finishRecord();break
 }
}
function start(id,n,v){
 wake()
 send({type:'on',id,n,v:clamp(v,.02,1)})
}
function stop(id){send({type:'off',id})}
function pedal(){const v=latched||foot||midiPedal;$('#sustain').setAttribute('aria-pressed',v);send({type:'pedal',val:v})}
function panic(){
 computer.clear();fingers.clear();keysDown.clear();syncKeys()
 demo=latched=foot=midiPedal=false;patch.bend=0;config(false);pedal();demoUI();send({type:'panic'})
}
function demoUI(){$('#demo').innerHTML=icon(demo?'stop':'play')+'<span>'+(demo?'Stop demo':'Play demo')+'</span>';$('#demo').setAttribute('aria-pressed',demo)}
function toggleDemo(){wake();demo=!demo;demoUI();send({type:'demo',val:demo})}
$('#demo').onclick=toggleDemo
$('#sustain').onclick=()=>{latched=!latched;pedal()}
function volume(){
 const el=$('#volume');el.value=muted?0:Math.round(master*100);setRange(el)
 $('#mute').innerHTML=icon(muted||!master?'muted':'volume')
 $('#mute').ariaLabel=muted||!master?'Unmute output':'Mute output'
 el.title=master===0||muted?'Muted':(20*Math.log10(master)).toFixed(1)+' dB'
 send({type:'volume',val:muted?0:master})
}
$('#mute').onclick=()=>{if(!master){master=.82;muted=false}else muted=!muted;volume()}
$('#volume').oninput=e=>{muted=false;master=e.target.value/100;volume()}
volume()
const pads=[]
function drawMaterials(){
 sources.forEach((k,i)=>{
   const el=document.createElement('div'),label=['Glass','Metal','Pluck'][i]
   el.className='material'
   el.style.cssText=`--c:${colors[i]};--offset:${i*50}%`
   el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="row"><button title="Toggle ${label}" class="mtitle">${icon('power')}${label}</button><button class="solo" title="Solo ${label}" aria-label="Solo ${label}">S</button></div>
   <button class="art" title="Strike the blend · ${['A3','E4','B4'][i]}" aria-label="Play ${['A3','E4','B4'][i]}"><span class="sculpt"></span></button>
   <div class="mix"><input type="range" aria-label="${label} level" min="0" max="100"><output></output></div>`
   $('#materials').append(el)
   const slider=el.querySelector('input'),art=el.querySelector('.art'),canvas=el.querySelector('canvas')
   el.querySelector('.mtitle').onclick=()=>{patch[onKeys[i]]=!patch[onKeys[i]];if(solo===i&&!patch[onKeys[i]])solo=-1;syncMaterials();config()}
   el.querySelector('.solo').onclick=()=>{solo=solo===i?-1:i;if(solo===i)patch[onKeys[i]]=true;syncMaterials();config(false)}
   slider.oninput=()=>{patch[k]=slider.value/100;patch[onKeys[i]]=true;syncMaterials();wakeViz();config()}
   slider.ondblclick=()=>{patch[k]=bank[idx].p[k];syncMaterials();config()}
   art.onclick=()=>{const id='tap'+(seq++);start(id,[57,64,71][i]+shiftOct*12,.83);setTimeout(()=>stop(id),470)}
   pads.push({el,art,canvas,slider,i,k,ctx:canvas.getContext('2d')})
 })
 syncMaterials()
}
function syncMaterials(){
 pads.forEach(({el,slider,k,i})=>{
  const on=patch[onKeys[i]]
  el.querySelector('.mtitle').setAttribute('aria-pressed',on)
  el.querySelector('.solo').setAttribute('aria-pressed',solo===i)
  el.classList.toggle('off',!on||solo!==-1&&solo!==i)
  slider.value=Math.round(patch[k]*100);setRange(slider)
  el.querySelector('output').textContent=slider.value+'%'
 })
}
let seq=0,vizID=0,lastPaint=0
const leds=$$('.meter b')
function ripples({canvas,ctx:g,i,k,el},pulse,t){
 const w=canvas.width,h=canvas.height
 if(!w||!h)return
 const c=['115,239,217','191,156,255','255,162,85'][i]
 const amt=patch[k],wave=pulse*amt
 el.style.setProperty('--pulse',wave.toFixed(3))
 g.clearRect(0,0,w,h)
 const grad=g.createLinearGradient(0,0,w,0)
 const a=.09+.045*amt+wave*.13
 for(const [pos,opacity] of [[0,.53],[.14,1],[.45,.25],[.57,.25],[.88,.95],[1,.48]])grad.addColorStop(pos,'rgba('+c+','+(a*opacity)+')')
 g.strokeStyle=grad;g.lineWidth=.67*w/390
 const phase=i*1.89+Math.sin(t*.003)*1.8
 for(let j=-10;j<=10;j++){
   g.beginPath()
   const z=j/10
   for(let u=0;u<1.02;u+=.0125){
     const x=u*w
     const v=.512+(.052+.01*i)*Math.sin(u*9.1+(phase*.12*wave)+i+z*1.18)+.055*z*Math.cos(4*u+i)+.068*z*Math.sin(6*u+1.24+z)+wave*.043*Math.sin(u*20-phase*4+z)
     g.lineTo(x,h*v)
   }
   g.stroke()
 }
}
function resizePads(){
 for(const pad of pads){
  const ratio=Math.min(2,devicePixelRatio)
  pad.canvas.width=Math.floor(pad.el.clientWidth*ratio);pad.canvas.height=Math.floor(pad.el.clientHeight*ratio)
  ripples(pad,0,0)
 }
}
function wakeViz(){if(!vizID)vizID=requestAnimationFrame(viz)}
function viz(t){
 vizID=0
 if(t-lastPaint<28){wakeViz();return}
 const dt=Math.min(90,t-lastPaint);lastPaint=t
 const m=Math.max(meterL,meterR)
 leds.forEach((led,i)=>{led.style.clipPath='inset(0 '+(100-100*clamp(1+Math.log10(Math.max(.001,i?meterR:meterL))*.41))+'% 0 0)'})
 for(const pad of pads)ripples(pad,Math.min(1,intensity+m*.8),t)
 intensity*=Math.exp(-dt/175);meterL*=Math.exp(-dt/145);meterR*=Math.exp(-dt/145)
 if(intensity>.004||m>.0009)wakeViz()
}
drawMaterials()
new ResizeObserver(resizePads).observe($('#materials'))

function paramValue(k,v){
 const u=params[k][4]
 switch(u){
  case 'st':case 'ct':return (v>0?'+':'')+Math.round(v)+' '+u
  case 'ratio':return v.toFixed(2)+'×'
  case 'Hz':return v>=1000?(v/1000).toFixed(1)+' kHz':Math.round(v)+' Hz'
  case 'ms':return Math.round(v*1000)+' ms'
  case 's':return v.toFixed(2)+' s'
  case 'bpm':return Math.round(v)+' BPM'
  case 'oct':return Math.round(v)+' oct'
  default:return Math.round(v*100)+'%'
 }
}
function dial(k){
 const [label,tip,min=0,max=1,unit,scale]=params[k]
 const el=document.createElement('div')
 el.className='knob';el.tabIndex=0;el.dataset.knob=k;el.role='slider';el.title=tip
 el.setAttribute('aria-label',label);el.setAttribute('aria-orientation','vertical')
 el.setAttribute('aria-valuemin',min);el.setAttribute('aria-valuemax',max)
 el.innerHTML=`<div class="dial"><svg viewBox="0 0 80 80" fill="none" stroke-linecap="round" stroke-width="3.4">
 <path stroke="#42454c" d="M14.3 65.7a36.35 36.35 0 1 1 51.4 0"/>
 <path class="arc" pathLength="100" stroke="var(--c)" d="M14.3 65.7a36.35 36.35 0 1 1 51.4 0"/></svg>
 <div class="cap"><div class="index"></div></div></div><span class="dialName">${label}</span><output></output>`
 let a,origin,px,py,last,which
 const read=()=>scale==='log'?Math.log(patch[k]/min)/Math.log(max/min):(patch[k]-min)/(max-min)
 const paint=()=>{
   const val=patch[k],t=clamp(read())
   el.style.setProperty('--angle',(t*270-135)+'deg')
   el.querySelector('.arc').style.strokeDasharray=(100*t)+' 101'
   const display=paramValue(k,val)
   el.querySelector('output').textContent=display
   el.setAttribute('aria-valuenow',val)
   el.setAttribute('aria-valuetext',display)
 }
 const set=t=>{
   t=clamp(t)
   const v=scale==='log'?min*(max/min)**t:min+t*(max-min)
   patch[k]=unit==='bpm'||unit==='oct'||unit==='st'||unit==='ct'||unit==='Hz'?Math.round(v):+v.toFixed(4)
   paint();config()
 }
 el.onpointerdown=e=>{
   if(e.button!==0)return
   e.preventDefault();el.setPointerCapture(which=e.pointerId)
   el.classList.add('drag');px=e.clientX;py=e.clientY;origin=read()
   if(e.pointerType==='touch'&&performance.now()-last<300){patch[k]=bank[idx].p[k];paint();config();origin=read()}
   last=performance.now()
 }
 el.onpointermove=e=>{
   if(e.pointerId!==which||!el.hasPointerCapture(which))return
   a=(py-e.clientY+.36*(e.clientX-px))/(e.shiftKey?950:145)
   set(origin+a)
 }
 el.onlostpointercapture=()=>{el.classList.remove('drag');which=null}
 el.ondblclick=()=>{patch[k]=bank[idx].p[k];paint();config()}
 el.onkeydown=e=>{
   if(['ArrowLeft','ArrowDown','ArrowUp','ArrowRight','Home','End'].includes(e.key)){
     e.preventDefault();e.stopPropagation()
     set(e.key==='Home'?0:e.key==='End'?1:read()+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*(['oct','bpm','st','ct'].includes(unit)?1/(max-min):e.shiftKey?.001:.01))
   }
 }
 el.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();set(read()-Math.sign(e.deltaY)*(['st','ct','oct'].includes(unit)?1/(max-min):e.shiftKey?.002:.02))}}
 paint();return el
}
function selectParam(k,label){
 const el=document.createElement('div');el.className='select'
 el.innerHTML=`<select aria-label="${label}">${Object.entries(options[k]).map(([v,text])=>`<option value="${v}">${escapeHTML(text)}</option>`).join('')}</select>${icon('down')}`
 const menu=el.firstChild;menu.value=patch[k]
 menu.onchange=()=>{patch[k]=menu.value;config();menu.blur()}
 return el
}
function moduleUI(title,ico,c,knobs,extra){
 const group=document.createElement('section')
 group.className='module';group.style.setProperty('--c',colors[c])
 group.innerHTML=`<div class="row"><h3><i>${icon(ico)}</i>${title}</h3></div><div class="dials"></div>`
 if(typeof extra==='string')group.firstChild.append(selectParam(extra,title+' type'))
 if(extra instanceof HTMLElement)group.firstChild.append(extra)
 for(const k of knobs)group.lastChild.append(dial(k))
 $('#editor').append(group)
 return group
}
function redraw(){
 const editor=$('#editor')
 editor.replaceChildren();editor.className=tab
 $$('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab))
 $('.arpLamp').classList.toggle('active',patch.arp)
 if(tab==='model'){
   moduleUI('Exciter','strike',0,['hardness','position','noise'])
   moduleUI('Resonator','body',1,['shape','decay','damping'])
   moduleUI('Character','motion',2,['release','drift','width'])
 }else if(tab==='layers'){
   moduleUI('Glass','body',0,['gTune','gFine','gTail'])
   moduleUI('Metal','body',1,['mTune','mFine','mTail'])
   moduleUI('Pluck','body',2,['pTune','pFine','pTail'])
 }else if(tab==='effects'){
   moduleUI('Filter','filter',0,['cutoff','res'],'filter')
   moduleUI('Distortion','drive',1,['drive'],'distortion')
   moduleUI('Dynamics','dynamics',2,['comp','ott'])
   moduleUI('Delay','delay',0,['delay','time','feedback'])
   moduleUI('Reverb','reverb',1,['reverb','size','tone'])
   const group=moduleUI('Convolution','room',2,['space'],'room')
   const load=document.createElement('button');load.className='standard';load.innerHTML=icon('upload')+'Load IR';load.onclick=()=>$('#impulse').click()
   group.lastChild.prepend(load)
 }else{
   const enable=document.createElement('button')
   enable.className='standard switch';enable.setAttribute('aria-pressed',patch.arp)
   enable.innerHTML=icon('power')+(patch.arp?'On':'Off')
   enable.onclick=()=>{patch.arp=!patch.arp;config();redraw()}
   moduleUI('Arpeggiator','arp',0,['bpm','gate','swing'],enable)
   const mid=moduleUI('Pattern','tune',1,['span','variation'],'mode')
   const g=moduleUI('Steps','wave',2,[],'rate')
   const row=g.lastChild;row.className='pattern'
   patch.pattern.forEach((v,i)=>{
     const b=document.createElement('button');b.className='step';b.textContent=i+1;b.dataset.value=v;b.ariaLabel='Step '+(i+1)+' · '+['rest','play','accent'][v]
     b.onclick=()=>{patch.pattern=[...patch.pattern];let m=patch.pattern[i]=(patch.pattern[i]+1)%3;b.dataset.value=m;b.ariaLabel='Step '+(i+1)+' · '+['rest','play','accent'][m];config()}
     row.append(b)
   })
   g.insertAdjacentHTML('beforeend','<div class="stepKey"><span>Rest</span><span>Play</span><span>Accent</span></div>')
   showStep()
 }
}
function showStep(){if(tab==='arp')$$('.step').forEach((s,i)=>s.classList.toggle('current',i===arpStep))}
$$('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;redraw()})
$('#impulse').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{
   await wake();if(!engineReady)return
   const file=await ctx.decodeAudioData(await f.arrayBuffer())
   const count=Math.min(file.length,ctx.sampleRate*10)
   const raw=[file.getChannelData(0).slice(0,count),file.getChannelData(Math.min(file.numberOfChannels-1,1)).slice(0,count)]
   
   if(!raw.some(ch=>ch.some(x=>Math.abs(x)>.0000001)))throw new Error('Silent file')
   userIR=raw;options.room.Custom='User IR';roomName='';patch.room='Custom'
   config();redraw();toast('Using '+f.name+(file.duration>10?' · first 10 s':''))
 }catch{toast('Choose a decodable impulse response, such as a WAV file.')}
}
const pitchClasses=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const chars=['Z','S','X','D','C','V','G','B','H','N','J','M','Q','2','W','3','E','R','5','T','6','Y','7','U','I','9','O','0','P','[','=',']']
const codeList=chars.map(a=>({'[':'BracketLeft',']':'BracketRight','=':'Equal'})[a]||(/\d/.test(a)?'Digit':'Key')+a)
const narrow=matchMedia('(max-width:720px)')
function keyboard(){
 keyMap.clear()
 const piano=$('#piano');piano.replaceChildren()
 let white=0,whiteCount=narrow.matches?15:22,offset=0
 const begin=48+shiftOct*12+offset
 for(let j=0;j<(narrow.matches?25:37);j++){
   const n=begin+j,pc=(n+120)%12,label=pitchClasses[pc]+(Math.floor(n/12)-1)
   const key=document.createElement('button'),dark=[1,3,6,8,10].includes(pc)
   key.dataset.n=n;key.className='key '+(dark?'black':'white')
   key.ariaLabel=label;key.tabIndex=-1
   if(dark){key.style.left=(white/whiteCount*100)+'%';key.style.width=59/whiteCount+'%'}
   else white++
   key.textContent=chars[j+offset]||''
   if(pc===0)key.insertAdjacentHTML('beforeend','<small>'+label+'</small>')
   key.onclick=e=>{if(e.detail===0){const id='access'+seq++;start(id,n,.75);setTimeout(()=>stop(id),360)}}
   keyMap.set(n,key);piano.append(key)
 }
 $('#octave').textContent=(shiftOct>0?'+':'')+shiftOct
 $('#lower').disabled=shiftOct<=-2;$('#raise').disabled=shiftOct>=2;syncKeys()
}
function shift(d){shiftOct=clamp(shiftOct+d,-2,2);keyboard()}
$('#lower').onclick=()=>shift(-1);$('#raise').onclick=()=>shift(1)
narrow.addEventListener('change',keyboard)
function touch(e){
 const prev=fingers.get(e.pointerId)
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.key')
 const n=target?+target.dataset.n:-1
 if(prev?.n===n)return
 if(prev?.id)stop(prev.id)
 if(target){
  const id='p'+seq++,b=target.getBoundingClientRect()
  const velo=e.pointerType==='pen'&&e.pressure?e.pressure:.52+.44*clamp((e.clientY-b.top)/b.height)
  start(id,n,velo);fingers.set(e.pointerId,{id,n})
 }else fingers.set(e.pointerId,{n:-1})
}
const piano=$('#piano')
piano.onpointerdown=e=>{if(e.button===0){e.preventDefault();piano.setPointerCapture(e.pointerId);touch(e)}}
piano.onpointermove=e=>{if(fingers.has(e.pointerId))touch(e)}
piano.onpointercancel=piano.onlostpointercapture=piano.onpointerup=e=>{let f=fingers.get(e.pointerId);if(f?.id)stop(f.id);fingers.delete(e.pointerId)}
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey||modal.open||e.target.matches('select,input:not([type=range])'))return
 if(e.code==='Escape'){panic();return}
 if(e.code==='Space'&&e.target.matches('button:focus-visible'))return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){foot=true;pedal()}return}
 if(['ArrowDown','ArrowUp'].includes(e.code)&&!e.target.matches('input[type=range]')){e.preventDefault();if(!e.repeat)shift(e.code==='ArrowUp'?1:-1);return}
 const i=codeList.indexOf(e.code);if(i<0)return
 e.preventDefault();if(e.repeat||computer.has(e.code))return
 const id='k'+seq++;computer.set(e.code,id);start(id,48+shiftOct*12+i,e.shiftKey?1:.78)
})
window.addEventListener('keyup',e=>{
 if(e.code==='Space'&&foot){foot=false;pedal()}
 const id=computer.get(e.code);if(id){stop(id);computer.delete(e.code)}
})
window.addEventListener('blur',()=>{
 for(const id of computer.values())stop(id)
 for(const f of fingers.values())if(f.id)stop(f.id)
 computer.clear();fingers.clear();foot=false;pedal()
})
keyboard();redraw()

function titlePatch(){$('#patchName').textContent=bank[idx].name+(modified?' *':'')}
function setPatch(n){
 idx=(n+bank.length)%bank.length
 patch={...bank[idx].p,bend:0};modified=false;solo=-1
 titlePatch();syncMaterials();redraw();config(false)
}
function validPatch(record){
 if(!record||typeof record.name!=='string'||!record.p||typeof record.p!=='object')throw Error()
 let p={...initPatch,trim:1}
 for(const k of Object.keys(p)){
   const val=record.p[k]
   if(val===undefined)continue
   if(k==='pattern'){
    if(!Array.isArray(val)||val.length!==16||!val.every(x=>[0,1,2].includes(x)))throw Error()
    p.pattern=val
   }else if(typeof p[k]==='number'){
    if(!Number.isFinite(val))throw Error()
    p[k]=k==='trim'?clamp(val,.6,1.6):clamp(val,params[k]?.[2]??0,params[k]?.[3]??1)
    if(k==='span')p[k]=Math.round(p[k])
   }else if(typeof p[k]==='boolean')p[k]=val===true
   else if(k==='room'&&val==='Custom')p.room='Chapel'
   else if(typeof val==='string'&&Object.hasOwn(options[k],val))p[k]=val
   else throw Error()
 }
 return {name:record.name.trim().slice(0,40)||'New sound',type:'User',p}
}
function persist(){
 try{localStorage.setItem(storageName,JSON.stringify(bank.slice(presets.length)));return true}
 catch{return false}
}
try{
 const list=JSON.parse(localStorage.getItem(storageName)||'[]')
 for(const v of list)bank.push(validPatch(v))
}catch{}
function addUser(item){
 bank.push(validPatch(item));setPatch(bank.length-1);modal.close()
 toast(persist()?'Saved '+bank[idx].name:'Kept for this session. Export JSON to keep a copy.',4300)
}
function fileOut(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000)
}
function browser(){
 dialog('Presets',`<div class="presets">${bank.map(({name,type},i)=>`<div class="presetRow ${i===idx?'current':''}"><button class="patch" data-index="${i}"><span>${escapeHTML(name)}</span><small>${type}</small></button>${type==='User'?`<button class="remove" data-remove="${i}" aria-label="Delete preset">${icon('trash')}</button>`:''}</div>`).join('')}</div><div class="buttons"><button id="import" class="standard">${icon('upload')}Import JSON</button><button id="make" class="standard primary">Save current</button></div>`)
 $$('.patch').forEach(b=>b.onclick=()=>{setPatch(+b.dataset.index);modal.close()})
 $$('.remove').forEach(b=>b.onclick=()=>{
   const i=+b.dataset.remove
   dialog('Delete preset?',`<p>Remove “${escapeHTML(bank[i].name)}” from this browser?</p><div class="buttons"><button id="back" class="standard">Cancel</button><button class="standard danger" id="delete">Delete</button></div>`)
   $('#back').onclick=browser
   $('#delete').onclick=()=>{bank.splice(i,1);if(idx===i)setPatch(0);else if(idx>i)idx--;persist();browser()}
 })
 $('#import').onclick=()=>$('#patchFile').click();$('#make').onclick=savePatch
}
function savePatch(){
 const custom=patch.room==='Custom'
 dialog('Save preset',`<form><label for="newName">Name</label><input maxlength="40" id="newName" type="text" required autocomplete="off" value="${escapeHTML(bank[idx].name)}"><p>Presets are saved in this browser. Export JSON to move a sound between devices.${custom?' Your uploaded IR stays in this session. Saved presets use Chapel until you reload your IR.':''}</p><div class="buttons"><button id="export" type="button" class="standard">${icon('download')}Export JSON</button><button class="standard primary">Save copy</button></div></form>`)
 const input=$('#newName');input.select()
 const item=()=>({name:input.value.trim()||'My sound',p:{...patch,bend:0,room:custom?'Chapel':patch.room}})
 $('#export').onclick=()=>fileOut(new Blob([JSON.stringify(item(),null,2)],{type:'application/json'}),item().name+'.json')
 $('form').onsubmit=e=>{e.preventDefault();if(input.value.trim()){const value=item();if(custom){bank.push(validPatch(value));idx=bank.length-1;modified=false;titlePatch();modal.close();toast(persist()?'Saved without the custom IR.':'Saved for this session only.')}else addUser(value)}}
}
$('#patchFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{if(f.size>32000)throw Error();addUser(JSON.parse(await f.text()))}catch{modal.close();toast('Choose a Vitreous JSON preset.')}
}
$('#prev').onclick=()=>setPatch(idx-1);$('#next').onclick=()=>setPatch(idx+1);$('#choose').onclick=browser;$('#save').onclick=savePatch
$('#dice').onclick=()=>{
 const r=(a,b)=>a+Math.random()*(b-a)
 for(const [k,lo,hi] of [['glass',.11,1],['metal',.03,.86],['pluck',.2,1],['hardness',.13,.95],['position',.07,.9],['noise',.04,.7],['decay',.66,6.2],['damping',.16,.81],['shape',.03,.93],['release',.24,3.5],['width',.4,.99],['drift',.05,.68],['drive',0,.24],['delay',.02,.34],['reverb',.1,.4],['space',.12,.48],['ott',.12,.34]])patch[k]=+r(lo,hi).toFixed(2)
 patch.gOn=patch.mOn=patch.pOn=true;patch.trim=1;solo=-1
 syncMaterials();redraw();config()
}
function encodeWAV(){
 const b=new ArrayBuffer(44+buffers*3),d=new DataView(b),sr=ctx.sampleRate
 const ascii=(i,s)=>{for(const ch of s)d.setUint8(i++,ch.charCodeAt(0))}
 ascii(0,'RIFF');d.setUint32(4,36+buffers*3,true);ascii(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true)
 d.setUint32(24,sr,true);d.setUint32(28,sr*6,true);d.setUint16(32,6,true);d.setUint16(34,24,true)
 ascii(36,'data');d.setUint32(40,buffers*3,true)
 let pos=44,i=0
 for(const data of chunks)for(let j=0;j<data.length;j++,i++){
   const gain=clamp(Math.min(i,buffers-1-i)/(sr*.009))
   const s=Math.round(clamp(data[j],-1,1)*8388607*gain)
   d.setUint8(pos++,s);d.setUint8(pos++,s>>8);d.setUint8(pos++,s>>16)
 }
 return new Blob([b],{type:'audio/wav'})
}
function endRecord(){
 recording=false;clearInterval(recordTimer);send({type:'record',val:false});$('#record').disabled=true
}
function finishRecord(){
 $('#record').classList.remove('recording');$('#record span').textContent='Record';$('#record').disabled=false
 $('#record').ariaLabel='Record a stereo WAV'
 if(!buffers){toast('Nothing captured.');return}
 const dur=(buffers/ctx.sampleRate/2).toFixed(1)
 const wave=encodeWAV();chunks=[];buffers=0
 const name='Vitreous-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.wav'
 dialog('Take recorded',`<p>${dur} seconds · 48 kHz · 24-bit stereo WAV</p><audio controls></audio><div class="buttons"><button class="standard" id="done">Close</button><button class="standard primary" id="download">${icon('download')}Save WAV</button></div>`)
 const url=URL.createObjectURL(wave);$('audio').src=url
 modal.addEventListener('close',()=>{$('audio')?.pause();URL.revokeObjectURL(url)},{once:true})
 $('#download').onclick=()=>fileOut(wave,name);$('#done').onclick=()=>modal.close()
 if(demo)toggleDemo()
}
$('#record').onclick=async()=>{
 if(recording){endRecord();return}
 $('#record').disabled=true
 await wake()
 $('#record').disabled=false
 if(!engineReady)return
 recording=true;chunks=[];buffers=0;send({type:'record',val:true});startTime=ctx.currentTime
 $('#record').classList.add('recording');$('#record').ariaLabel='Finish recording'
 function displayTime(){const s=Math.max(0,Math.floor(ctx.currentTime-startTime));$('#record span').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 displayTime();recordTimer=setInterval(displayTime,180)
}
let midiAccess=null,midiOn=false
const midiHeld=new Map()
function midiMessage(e){
 const [status,n,v]=e.data,cmd=status&240,ch=status&15,key=e.target.id+'_'+ch+'_'+n
 if(cmd===144&&v>0){
   if(midiHeld.has(key))stop(midiHeld.get(key))
   const id='m'+seq++;midiHeld.set(key,id);start(id,n,v/127)
 }else if(cmd===128||cmd===144&&v===0){
   if(midiHeld.has(key)){stop(midiHeld.get(key));midiHeld.delete(key)}
 }else if(cmd===224){patch.bend=((v<<7)+n-8192)/4096;config(false)}
 else if(cmd===176){
   if(n===64){midiPedal=v>=64;pedal()}
   if(n===1){patch.cutoff=120*Math.pow(20000/120,v/127);config();if(tab==='effects')redraw()}
   if(n===120||n===123)panic()
 }
}
function attachMIDIs(){
 let n=0
 for(const o of midiAccess.inputs.values()){o.onmidimessage=midiOn?midiMessage:null;n++}
 $('#midi').classList.toggle('active',midiOn);$('#midi').setAttribute('aria-pressed',midiOn)
 toast(midiOn?(n?'Listening to '+n+' MIDI input'+(n===1?'':'s'):'MIDI enabled. Connect a controller.'):'MIDI off')
}
$('#midi').onclick=async()=>{
 if(!navigator.requestMIDIAccess){toast('MIDI needs Web MIDI support. Try Chrome or Edge.');return}
 try{
  wake()
  if(!midiAccess){midiAccess=await navigator.requestMIDIAccess({sysex:false});midiAccess.onstatechange=e=>{if(midiOn&&e.port.type==='input'){if(e.port.state==='disconnected')releaseMidi();attachMIDIs()}}}
  midiOn=!midiOn;if(!midiOn)releaseMidi()
  attachMIDIs()
 }catch{toast('MIDI unavailable. Check browser permissions or try the offline file.',4500)}
}
function releaseMidi(){for(const id of midiHeld.values())stop(id);midiHeld.clear();midiPedal=false;pedal();patch.bend=0;config(false)}
$('#help').onclick=()=>{
 dialog('Playing Vitreous',`<div class="guide">
 <p>Choose <strong>Play demo</strong> to hear a looping phrase through the current patch. Every sound is generated as you play.</p>
 <h3>Keyboard</h3><p>Play the lower octave from <kbd>Z</kbd> and the upper from <kbd>Q</kbd>. Hold <kbd>Shift</kbd> to strike harder. Use <kbd>↑</kbd> <kbd>↓</kbd> for octaves, <kbd>Space</kbd> for sustain, and <kbd>Esc</kbd> to silence everything.</p>
 <p>On the piano, touch closer to the bottom for a stronger strike. Tap the sculptures to audition three pitches. <strong>S</strong> solos one material.</p>
 <h3>Sound design</h3><p>Drag knobs vertically. Hold Shift for fine changes and double-click to restore the preset value. In Layers, Tune shifts each part by semitones and Fine by cents. Each Decay multiplies the Model decay. Tuning, exciter controls, Shape and Drift take effect on the next strike. Shape moves the partials away from a harmonic series.</p>
 <p>Effects run through the filter, drive, three-band OTT, compressor, stereo delay, modulated reverb and convolution. The three built-in rooms use synthesized reflections. Load IR accepts up to 10 seconds of your own audio.</p>
 <h3>Performance</h3><p>Switch on Arp and hold a chord. Click a step to cycle through rest, play and accent. MIDI accepts velocity, pitch bend (±2 semitones), sustain and mod wheel for cutoff.</p>
 <p>Record up to five minutes per take. Stop recording to preview and save a stereo WAV. Let the tail ring out before stopping.</p>
 </div><div class="buttons"><button id="silence" class="standard">All notes off</button>${selfContained?'':'<a class="standard primary" download="Vitreous.html" href="Vitreous.html">'+icon('download')+'Offline synth</a>'}</div>`)
 $('#silence').onclick=()=>{panic();modal.close()}
}
titlePatch()

