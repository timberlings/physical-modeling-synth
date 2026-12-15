// Eight bars. Velocities and the tiny breaks between chord tones matter as much as the pitches.
function score(){
 const parts=[
  [41,48,57,60,64,67,72,76],[40,47,55,59,62,67,71,74],
  [33,45,52,60,64,71,72,76],[36,43,55,59,62,67,71,79],
  [38,45,53,60,64,69,72,76],[40,47,56,59,62,65,71,74],
  [33,45,52,59,60,64,71,76],[43,50,55,59,62,69,71,74]]
 const out=[]
 parts.forEach((a,b)=>{
   const t=b*16
   const put=(beat,k,len,v)=>out.push([t+beat,a[k],len,v])
   put(0,0,13,.76)
   put(.11,2,10,.58)
   put(.22,4,7,.78)
   put(2.07,3,5,.52)
   put(3.95,5,5,.68)
   put(5.99,1,6,.51)
   put(7.03,4,3,.45)
   if(b%2===0){put(8,6,6,.76);put(10.1,5,4,.55);put(11.94,7,3,.65);put(14,6,3,.5)}
   else {put(8.05,2,6,.57);put(8.18,5,7,.71);put(11,4,4,.56);put(12.03,3,4,.47);if(b!==7)put(14.07,1,2,.45)}
 })
 return out.sort((a,b)=>a[0]-b[0])
}
class Instrument {
 constructor(sr,p,notify,seed=321){
   this.sr=sr;this.notify=notify;this.voices=new VoiceBank(sr,seed);this.fx=new FxRack(sr);this.space=new Space(sr)
   this.p=p;this.clock=0;this.gain=.82*(p.trim||1);this.volume=.82;this.demo=false;this.held=new Map();this.stops=new Map()
   this.score=score();this.seq=0;this.noteSerial=0;this.demoIDs=new Set();this.pedal=false;this.lifted=new Set()
   this.rand=seed;this.metL=0;this.metR=0;this.tick=0
 }
 random(){this.rand=(Math.imul(1664525,this.rand)+1013904223)>>>0;return this.rand/4294967296}
 strike(id,n,v,life=0) {
   this.voices.on(id,n,v,this.p)
   if(life)this.stops.set(id,this.clock+life*this.sr)
   this.notify({type:'key',id,n})
 }
 stop(id){this.voices.off(id);this.stops.delete(id);this.notify({type:'key',id,n:null})}
 on(id,n,v){
   if(this.held.has(id))this.off(id,true)
   this.held.set(id,{n,v})
   if(!this.p.arp)this.strike(id,n,v)
   else if(this.held.size===1)this.resetArp()
 }
 off(id,force=false){
   if(!this.held.has(id))return
   if(this.pedal&&!force){this.lifted.add(id);return}
   this.lifted.delete(id);this.held.delete(id)
   if(!this.p.arp)this.stop(id)
   else if(this.held.size===0)this.notify({type:'step',index:-1})
 }
 resetArp(){this.seq=0;this.nextStep=this.clock;this.pitchStep=0}
 resetDemo(){
   for(const id of this.demoIDs)this.off(id,true)
   this.demoIDs.clear();this.demoStart=this.clock;this.scorePos=0;this.demoTails=[]
 }
 change(p){
   const old=this.p;this.p=p
   if(p.arp!==old.arp){
     for(const [id,{n,v}] of this.held){if(p.arp)this.stop(id);else this.strike(id,n,v)}
     this.resetArp();this.notify({type:'step',index:-1})
   }
 }
 message(d){
   switch(d.type){
    case 'on': this.on(d.id,d.n,d.v);break
    case 'off':this.off(d.id);break
    case 'patch':this.change(d.p);break
    case 'volume':this.volume=d.val;break
    case 'ir':this.space.load(d.data);break
    case 'pedal':this.pedal=d.val;if(!d.val)for(const id of this.lifted)this.off(id,true); break
    case 'demo':this.demo=d.val;this.resetDemo();break
    case 'panic':
      this.demo=false;this.held.clear();this.stops.clear();this.demoIDs.clear();this.pedal=false;this.lifted.clear()
      this.voices.clear();this.fx.clear();this.space.clear();this.notify({type:'reset'});break
   }
 }
 events(){
   const p=this.p,now=this.clock
   if(this.demo){
     const unit=this.sr*15/106
     let beat=(now-this.demoStart)/unit
     if(beat>=128){this.demoStart+=128*unit;this.scorePos=0;beat-=128}
     while(this.scorePos<this.score.length && this.score[this.scorePos][0]<=beat){
       const [at,n,dur,v]=this.score[this.scorePos++],id='d'+this.noteSerial++
       this.on(id,n,v);this.demoIDs.add(id);this.demoTails.push([id,this.demoStart+(at+dur)*unit])
     }
     for(let i=this.demoTails.length-1;i>=0;i--){
       let [id,end]=this.demoTails[i]
       if(now>=end){this.off(id,true);this.demoIDs.delete(id);this.demoTails.splice(i,1)}
     }
   }
   for(const [id,end] of this.stops)if(now>=end)this.stop(id)
   if(p.arp && this.held.size && now>=this.nextStep){
     const step=this.seq%16,level=p.pattern[step]
     const speed={'1/4':1,'1/8':.5,'1/8T':1/3,'1/16':.25,'1/32':.125}[p.rate]
     const duration=(60/p.bpm)*speed*(1+p.swing*(this.seq%2?-1:1))
     if(level){
       let pool=[]
       for(let i=0;i<p.span;i++)for(const a of this.held.values())if(a.n+i*12<=116)pool.push({n:a.n+i*12,v:a.v})
       if(p.mode!=='Played')pool.sort((a,b)=>a.n-b.n)
       if(p.mode==='Down')pool.reverse()
       if(p.mode==='Bounce')pool.push(...pool.slice(1,-1).reverse())
       if(pool.length){
         const note=pool[p.mode==='Random'?Math.floor(this.random()*pool.length):this.pitchStep%pool.length]
         const v=Math.min(1,Math.max(.025,note.v*(level===2?1.05:.79)+(this.random()-.5)*p.variation*.65))
         this.strike('a'+this.noteSerial++,note.n,v,p.gate*duration);this.pitchStep++
       }
     }
     this.notify({type:'step',index:step});this.seq++;this.nextStep+=duration*this.sr
   }
 }
 render(l,r){
   this.events()
   this.voices.render(l,r,this.p);this.fx.render(l,r,this.p);this.space.render(l,r,this.p)
   let peakL=0,peakR=0
   for(let i=0;i<l.length;i++){
     this.gain+=(this.volume*(this.p.trim||1)-this.gain)*.0019
     let a=l[i]*this.gain,b=r[i]*this.gain
     if(!Number.isFinite(a+b)){a=b=0}
     const m=Math.max(Math.abs(a),Math.abs(b))
     if(m>.78){const s=(.78+.195*Math.tanh((m-.78)/.195))/m;a*=s;b*=s}
     l[i]=a;r[i]=b;peakL=Math.max(peakL,Math.abs(a));peakR=Math.max(peakR,Math.abs(b))
   }
   this.metL=Math.max(peakL,this.metL);this.metR=Math.max(peakR,this.metR)
   if((++this.tick%12)===0){this.notify({type:'meter',a:this.metL,b:this.metR});this.metL=this.metR=0}
   this.clock+=l.length
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 class Vitreous extends AudioWorkletProcessor{
  constructor(o){
   super();this.active=false;this.at=0
   this.engine=new Instrument(sampleRate,o.processorOptions.p,d=>this.port.postMessage(d), (Math.random()*4294967295)>>>0)
   this.port.onmessage=({data:d})=>{
    if(d.type==='record'){
      if(d.val){this.at=0;this.active=true;this.take=new Float32Array(8192)}
      else if(this.active){this.active=false;if(this.at)this.port.postMessage(this.take.slice(0,this.at));this.port.postMessage({type:'finish'})}
    }else this.engine.message(d)
   }
  }
  process(_,outputs){
    const [l,r]=outputs[0]
    this.engine.render(l,r)
    if(this.active){
      for(let i=0;i<l.length;i++){this.take[this.at++]=l[i];this.take[this.at++]=r[i]}
      if(this.at===this.take.length){this.port.postMessage(this.take,[this.take.buffer]);this.take=new Float32Array(8192);this.at=0}
    }
    return true
  }
 }
 registerProcessor('vitreous',Vitreous)
}
