// The oscillators are the poles of damped mechanical modes, initialized by
// a finite contact. The third source is a dispersive, closed string waveguide.
const vbTAU = 2 * Math.PI;
const vbLog60 = Math.log(1000);
const vbGlass = [
  // harmonic scaffold, shell ratio, strike energy, T60 factor, azimuthal order
  [1,1,1,1,2], [1,1,.35,.91,2], [2,2.005,.20,.63,3],
  [3,2.692,.37,.82,3], [3,2.698,.18,.68,3], [4,4.985,.235,.59,4],
  [5,5.041,.095,.43,4], [6,6.752,.07,.33,5], [8,8.117,.238,.51,5],
  [9,9.488,.055,.28,6], [12,11.937,.172,.34,6],
  [15,16.417,.095,.33,7], [21,21.705,.075,.28,8], [27,27.583,.046,.23,9]
];
// Broad eigenmodes of the wooden soundboard. Frequency, Q, gain, stereo radiation.
const vbBody = [[191,5.6,.24,.42],[356,4.2,.18,-.37],[1540,2.8,.37,.24]];
const vbMetal = [
  // Anchored tongue + transverse bar modes and the first torsional modes.
  [1,1,1,.84,1], [1,1,.22,.70,1], [2,2.013,.47,.61,2],
  [3,2.756,.67,.80,2], [4,3.863,.23,.48,3], [5,5.404,.60,.67,3],
  [5,5.443,.18,.57,3], [6,6.267,.38,.54,4], [7,7.378,.26,.36,4],
  [9,8.933,.46,.61,4], [10,10.826,.27,.32,5], [12,12.427,.21,.28,5],
  [13,13.349,.37,.46,5], [17,17.548,.19,.29,6], [19,18.639,.28,.34,6],
  [25,24.811,.21,.24,7], [32,31.896,.15,.17,8], [40,39.854,.12,.14,9]
];
class VBStrike {
  constructor(sr) {
    this.sr=sr;
    let length=1;
    while(length<sr/4) length*=2;
    this.line=new Float32Array(length);
    this.mask=length-1;
    this.pick=new Float32Array(length);
    this.modes=new Float64Array(8*48);
    this.bodyState=new Float64Array(8*vbBody.length);
    this.alive=false;
  }
  rand(){
    let x=this.seed;
    x^=x<<13; x^=x>>>17; x^=x<<5;
    this.seed=x;
    return x/2147483648;
  }
  start(id,midi,vel,p,seed) {
    const sr=this.sr;
    this.seed=seed||1;
    this.id=id;
    this.alive=true; this.energy=1; this.lastL=0; this.lastR=0;
    this.keyup=false; this.steal=false;
    this.age=0;
    const drift=p.drift, sh=p.shape;
    this.h=Math.max(0,Math.min(1,p.hardness + .23*(vel-.73) + this.rand()*.15*drift));
    this.pos=.031+.454*Math.max(0,Math.min(1,p.position+.11*drift*this.rand()));
    this.hiss=p.noise*(.98+.24*drift*this.rand());
    this.freq=440*Math.pow(2,(midi-69)/12 + this.rand()*drift*.003);
    this.kick=(.0013+.0032*this.h)*vel*vel*(1+drift*this.rand()*.5);
    this.bend=p.bend;
    this.pan=Math.max(-.36,Math.min(.36,(midi-62)*.008 + this.rand()*(.055+.19*drift)));
    this.damping=p.damping;
    // Keep wood and contact modes at their physical frequencies as each
    // resonator is transposed separately. Tuning is latched at note-on.
    const tune=(coarse,fine)=>Math.min(sr*.38,Math.max(7,this.freq*Math.pow(2,(coarse+fine/100)/12)));
    this.glassHz=tune(p.gTune,p.gFine);
    this.metalHz=tune(p.mTune,p.mFine);
    this.pluckHz=tune(p.pTune,p.pFine);
    this.gTail=p.gTail; this.mTail=p.mTail; this.pTail=p.pTail;
    this.linePeak=0;
    this.decay=p.decay;
    this.level=.122*Math.pow(vel,1.18)*(1+.068*drift*this.rand())*
      Math.min(1.10,Math.pow(340/this.freq,.11));
    this.rel=1;
    this.attack=1;
    this.attMul=Math.exp(-1/(sr*(.00021+.0014*(1-this.h)**2)));
    this.strike=1;
    this.strikeMul=Math.exp(-1/(sr*(.0015+.0048*(1-this.h))));
    this.friction=1;
    this.frictionMul=Math.exp(-1/(sr*(.012+.026*this.hiss)*(.88+.18*this.rand())));
    this.rattle=0;
    this.rattleAt=Math.floor((.0025+.0045*(1-this.h)+.0015*this.rand())*sr);
    this.nslow=0; this.nfast=0; this.nmotion=0;
    this.slow=1-Math.exp(-vbTAU*(250+450*this.h)/sr);
    this.fast=1-Math.exp(-vbTAU*(2200+8800*this.h)/sr);
    this.moving=1-Math.exp(-vbTAU*129/sr);
    this.m=0;
    this.modal(vbGlass,false,sh,drift);
    this.glEnd=this.m;
    this.modal(vbMetal,true,sh,drift);
    this.metEnd=this.m;
    // Fingerboard and body modes do not transpose with the speaking length.
    const rescale=1+.018*drift*this.rand();
    this.mode(114*rescale,.175,.18,.45,0);
    this.mode(193*rescale,.138,.14,-.42,.37);
    this.mode(356*rescale,.067,.092,.38,.58);
    this.mode(628*rescale,.044,.070,-.52,1.3);
    this.mode(1225*rescale,.032,.043,.54,1.2);
    this.mode(2860*rescale,.043+.124*this.h,.031,-.39,1.7);
    for(let j=0;j<vbBody.length;j++){
      const m=vbBody[j], a=this.bodyState, i=8*j;
      const w=vbTAU*m[0]*rescale/sr, r=Math.exp(-.5*w/m[1]);
      a[i]=a[i+1]=0; a[i+2]=r*Math.cos(w); a[i+3]=r*Math.sin(w);
      a[i+4]=2*(1-r)*m[2]; a[i+5]=m[3];
    }
    this.stringInit(sh,p);
  }
  mode(f,amp,t,side,phase) {
    const a=this.modes, i=this.m;
    a[i]=f; a[i+1]=t; a[i+2]=side;
    a[i+3]=amp*Math.cos(phase); a[i+4]=amp*Math.sin(phase);
    this.m=i+8;
  }
  modal(table,metal,sh,drift) {
    const f=metal?this.metalHz:this.glassHz, h=this.h, pos=this.pos, a=this.modes;
    const base=this.m, sr=this.sr;
    let sum=0;
    const split=(metal ? .0028:.00121)*(1+.35*this.rand()*drift)*(.70+.64*sh);
    const cutoff=(metal?2430:1830)*Math.pow(6.9,h)+.4*f;
    const sign=metal?-1:1;
    for(let i=0;i<table.length;i++){
      const mode=table[i];
      let mult=mode[0]+(mode[1]-mode[0])*sh;
      if(i===1) mult+=split;
      if(i>1) mult*=1+(.0012+.002*sh)*drift*this.rand();
      const hz=f*mult;
      const band=Math.min(1,(.412*sr-hz)/(.084*sr));
      if(band<=0)continue;
      const contact=i<2?1:(.27+.73*Math.abs(Math.sin(Math.PI*(mode[4]*pos+(metal ? .071:.19)))));
      const bright=i<2?1:(.51+.8*h)*Math.pow(1+(hz/cutoff)**2,-.78);
      let amp=mode[2]*contact*bright*band*(1+.09*drift*this.rand());
      let side=i===0?-.13:(i===1 ? .74:(.36+.17*Math.cos(i)+.28*drift*this.rand()**2)*((i&1)?1:-1));
      if(!metal && i>=3 && i<=4) amp*=.7+.3*sh;
      const pair=metal?i===6:i===4;
      const phase=(metal?-.50:.39)+(i>1?(pair?i-.73:i)*2.39:0)+(.14+(i>1 ? .89:0))*drift*this.rand();
      this.mode(hz,amp,mode[3]*(1+.045*drift*this.rand()),side*sign,phase);
      a[this.m-3]=Math.pow(mult,.86)-1;
      sum+=amp*amp*(i===1?3.8:1);
    }
    const norm=(metal?1.66:1.5)/Math.sqrt(sum||1);
    for(let j=base;j<this.m;j+=8){
      a[j+3]*=norm; a[j+4]*=norm;
    }
    // Very short, partly unpitched modes where the striker touches the shell.
    // These are the bright "tick" before the persistent rim/bar resonances.
    const tip=(.14+.85*h*h)*(.74+.49*this.hiss), scale=Math.min(1.64,Math.pow(f/308,.24));
    for(let i=0;i<3;i++){
      const hz=scale*(metal?1920+2322*i:2770+1710*i)*(1+.025*drift*this.rand());
      if(hz>sr*.397)continue;
      this.mode(hz,tip*(metal ? .256:.181)/(1+.42*i),(.069+.039*pos)/(1+.57*i),.61*(i===1?-1:1),i*1.37);
      a[this.m-3]=-1;
    }
  }
  stringInit(shape,p) {
    const f=this.pluckHz*Math.pow(2,p.bend/12);
    const len=this.sr/f;
    const n=Math.min(this.mask,Math.max(4,Math.round(len)));
    const pos=this.pos, h=this.h, noise=this.pick, line=this.line;
    this.apA=-(.055+.62*shape)*Math.min(1,len/21);
    this.disp=len>10;
    this.apInput=0; this.apHistory=0; this.lp=0;
    this.dc=0; this.dcAlpha=1-Math.exp(-vbTAU*15/this.sr);
    this.head=0; this.delay=0;
    // A pluck displaces two string segments. The bridge also sees the
    // velocity step from release, and displaced, comb-filtered pick roughness.
    for(let i=0;i<n;i++)noise[i]=this.rand();
    const offset=Math.max(1,Math.round(pos*n)), sharp=.20+1.5*h*h;
    const sm=1-Math.exp(-vbTAU*(2020+13300*h*h)/this.sr);
    let state=0,avg=0, sum=0;
    for(let i=-n;i<n;i++){
      const k=i<0?i+n:i;
      const x=(k+.5)/n;
      const tri=x<pos?2*x/pos-1:1-2*(x-pos)/(1-pos);
      const v=(x<pos?1:0)-pos;
      const scrape=noise[k]-noise[(k+offset)%n];
      state+=sm*(tri+sharp*v+scrape*(.034+.185*this.hiss)*(.5+.74*h)-state);
      if(i>=0){
        line[i]=state; avg+=state; sum+=state*state;
      }
    }
    avg/=n;
    const inv=1.1/Math.sqrt(Math.max(.018,sum/n-avg*avg));
    for(let i=0;i<n;i++)line[i]=(line[i]-avg)*inv;
    // Pre-roll an extra turn so downward bends at the attack see a full loop.
    for(let i=1;i<2*n+6;i++)line[(-i)&this.mask]=line[n-1-(i-1)%n];
  }
  resonators(buffers,n,pitch) {
    const a=this.modes;
    const sr=this.sr, damp=.013+.46*this.damping*this.damping;
    const t60=this.decay*Math.min(1.38,Math.pow(350/this.freq,.17));
    for(let i=0;i<this.m;i+=8) {
      let u=a[i+3],v=a[i+4];
      const body=i>=this.metEnd;
      if(u*u+v*v<1e-10)continue;
      const freq=a[i]*(body?1:pitch);
      const loss=(body||a[i+5]<0)?1/a[i+1]:(1+damp*a[i+5])/(a[i+1]*t60*(i<this.glEnd?this.gTail:this.mTail));
      const theta=vbTAU*freq/sr;
      const r=Math.exp(-vbLog60*loss/sr);
      const c=Math.cos(theta)*r, s=Math.sin(theta)*r;
      const side=a[i+2];
      const index=i<this.glEnd?0:(body?4:2);
      const mid=buffers[index], sd=buffers[index+1];
      for(let k=0;k<n;k++){
        mid[k]+=v;
        sd[k]+=side*v;
        const next=c*u-s*v;
        v=c*v+s*u;
        u=next;
      }
      a[i+3]=u; a[i+4]=v;
    }
  }
  guide(buf,side,n,pitch) {
    const f=Math.min(this.sr*.42,this.pluckHz*pitch), w=vbTAU*f/this.sr;
    const loss=vbLog60/(f*Math.max(.075,this.decay*this.pTail*.78)), gamma=.009+.61*this.damping*this.damping;
    // Solve |H(f0)| for the one-pole bridge reflection, then compensate
    // the phase delay of both that filter and the stiff-string all-pass.
    const q=Math.expm1(2*gamma*loss)/(2*(1-Math.cos(w)));
    const b=2*q/(1+2*q+Math.sqrt(1+4*q));
    const gain=Math.exp(-loss*(1-gamma));
    const a=this.apA, use=this.disp;
    const lpDelay=Math.atan2(b*Math.sin(w),1-b*Math.cos(w))/w;
    const apDelay=use?2*Math.atan((1-a)/(1+a)*Math.tan(w/2))/w:0;
    const delay=Math.max(2,Math.min(this.mask-4,this.sr/f-lpDelay-apDelay));
    let d=this.delay||delay;
    const delta=(delay-d)/n; let maxLp=0;
    let head=this.head, px=this.apInput, py=this.apHistory, lp=this.lp,dc=this.dc;
    const mask=this.mask, x=this.line;
    for(let i=0;i<n;i++){
      d+=delta;
      const j=Math.ceil(d), base=head-j, k=j-d;
      // 3rd-order Lagrange interpolation for a moving fractional delay.
      const km=1-k, kp=1+k, kn=2-k;
      let y=(-k*km*kn*x[(base-1)&mask]+3*kp*km*kn*x[base&mask]+
        3*kp*k*kn*x[(base+1)&mask]-kp*k*km*x[(base+2)&mask])/6;
      if(use){
        const z=px+a*(y-py);
        px=y; py=z; y=z;
      }
      lp+=(1-b)*(y-lp);
      maxLp=Math.max(maxLp,Math.abs(lp));x[head]=gain*lp;
      head=(head+1)&mask;
      dc+=this.dcAlpha*(lp-dc);
      buf[i]+=lp-dc;
      // A second pickup on the same string. Interpolate through bends.
      const tap=.815*d, q=Math.floor(tap), k2=tap-q;
      side[i]+=.255*(x[(head-1-q)&mask]*(1-k2)+x[(head-2-q)&mask]*k2-lp);
    }
    this.linePeak=Math.max(maxLp,this.linePeak*Math.exp(-n/(.034*this.sr)));
    this.delay=delay; this.head=head; this.apInput=px; this.apHistory=py; this.lp=lp; this.dc=dc;
  }
  soundboard(mid,sd,n) {
    // The bridge drives the body throughout the note, even after the
    // short, directly struck body response has faded.
    const a=this.bodyState;
    for(let j=0;j<a.length;j+=8){
      let u=a[j],v=a[j+1];
      const c=a[j+2], s=a[j+3], drive=a[j+4], rad=a[j+5];
      for(let i=0;i<n;i++){
        const next=c*u-s*v+drive*mid[i];
        v=c*v+s*u; u=next;
        mid[i]+=u; sd[i]+=rad*u;
      }
      a[j]=u; a[j+1]=v;
    }
  }
  add(l,r,offset,n,p,buf,mix) {
    const dt=n/this.sr;
    const smooth=1-Math.exp(-dt/.012);
    this.bend+=(p.bend-this.bend)*(1-Math.exp(-dt/.006));
    this.decay+=(p.decay-this.decay)*smooth;
    this.damping+=(p.damping-this.damping)*smooth;
    this.gTail+=(p.gTail-this.gTail)*smooth;
    this.mTail+=(p.mTail-this.mTail)*smooth;
    this.pTail+=(p.pTail-this.pTail)*smooth;
    const pitch=Math.pow(2,this.bend/12)*(1+this.kick);
    this.kick*=Math.exp(-dt/.020);
    for(let j=0;j<6;j++)buf[j].fill(0,0,n);
    this.resonators(buf,n,pitch);
    this.guide(buf[4],buf[5],n,pitch);
    this.soundboard(buf[4],buf[5],n);
    const relMul=this.steal?Math.exp(-vbLog60/(.014*this.sr)):
       (this.keyup?Math.exp(-vbLog60/(Math.max(.05,p.release)*this.sr)):1);
    let rel=this.rel, att=this.attack, strike=this.strike, fr=this.friction, rat=this.rattle;
    let slow=this.nslow, fast=this.nfast, moving=this.nmotion, seed=this.seed;
    const g=buf[0],gs=buf[1],m=buf[2],ms=buf[3],w=buf[4],ws=buf[5];
    const noise=this.hiss, hard=this.h, age=this.age;
    let outL=0, outR=0;
    for(let i=0;i<n;i++){
      const gl=mix[0][i], mt=mix[1][i], pl=mix[2][i], wid=mix[3][i];
      const level=this.level*rel*(1-att);
      let mid=g[i]*gl+m[i]*mt+w[i]*pl;
      let side=gs[i]*gl+ms[i]*mt+ws[i]*pl;
      if(fr>.00015){
        seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
        const white=seed/2147483648;
        fast+=this.fast*(white-fast);
        slow+=this.slow*(white-slow);
        moving+=this.moving*(white-moving);
        if(i+age===this.rattleAt)rat=1;
        const contact=strike+rat*(.11+.15*hard);
        const rasp=fr*(.23+Math.min(1,Math.abs(moving)*6));
        const impact=(fast-slow)*contact*(.20+1.75*noise)*(.46+.86*hard);
        const scratch=(fast-.7*slow)*rasp*noise*(.73+.9*noise);
        mid+=impact*(.53*gl+.82*mt+.64*pl)+scratch*(.37*gl+.56*mt+pl);
        side+=(impact*.08-scratch*.12)*(.54*gl+.72*mt+pl);
        strike*=this.strikeMul; rat*=this.strikeMul; fr*=this.frictionMul;
      }
      side=wid*(side+mid*this.pan);
      outL=level*(mid-side); outR=level*(mid+side);
      l[i+offset]+=outL; r[i+offset]+=outR;
      rel*=relMul; att*=this.attMul;
    }
    this.lastL=outL; this.lastR=outR;
    this.seed=seed; this.rel=rel; this.attack=att; this.strike=strike;
    this.friction=fr; this.rattle=rat; this.age+=n;
    this.nslow=slow; this.nfast=fast; this.nmotion=moving;
    if(rel<.00018 || this.age>this.sr*50)this.alive=false;
    if(this.alive && this.age>this.sr*.18){
      const a=this.modes;
      const m=this.glEnd;
      this.energy=Math.max(this.linePeak,Math.sqrt(a[3]*a[3]+a[4]*a[4]+a[m+3]*a[m+3]+a[m+4]*a[m+4]));
      if(this.energy<.000035 && Math.abs(this.lp)<.00002 && this.friction<.0008)this.alive=false;
    }else this.energy=1;
  }
}
class VoiceBank {
  constructor(sr,seed=123) {
    this.sr=sr; this.seed=seed|0;
    this.pool=Array.from({length:22},()=>new VBStrike(sr));
    this.buf=Array.from({length:6},()=>new Float32Array(128));
    this.mix=Array.from({length:4},()=>new Float32Array(128));
    this.current=new Float64Array(4);
    this.resL=0; this.resR=0; this.fade=Math.exp(-1/(.00086*sr));
    this.fresh=true;
  }
  on(id,midi,velocity01,p) {
    if(velocity01<=0){this.off(id);return}
    let spare=null, cost=1e9, active=0, victim=null, fallback=null, quietest=1e9;
    for(const v of this.pool){
      if(!v.alive){if(!spare)spare=v;continue}
      if(v.id===id)v.steal=true;
      if(v.steal){
        if(v.rel<quietest){quietest=v.rel; fallback=v}
        continue;
      }
      active++;
      const z=v.level*v.rel*(v.energy||1)*(v.keyup ? .45:1)/(1+v.age/this.sr);
      if(z<cost){cost=z;victim=v}
    }
    if(active>=16)victim.steal=true;
    this.seed=(Math.imul(this.seed,1664525)+1013904223)|0;
    const next=spare||fallback||victim;
    // If a chord consumes all six spare fade-out slots in the same block,
    // preserve continuity even when a retiring voice must be reused at once.
    if(next.alive){this.resL+=next.lastL;this.resR+=next.lastR}
    next.start(id,Math.min(127,Math.max(0,midi)),Math.min(1,velocity01),p,this.seed);
  }
  off(id) {
    for(const v of this.pool)if(v.alive && v.id===id)v.keyup=true;
  }
  clear(){
    for(const v of this.pool)v.alive=false;
    this.resL=0;this.resR=0;
    this.fresh=true;
  }
  render(l,r,p) {
    l.fill(0); r.fill(0);
    if(Math.abs(this.resL)+Math.abs(this.resR)>1e-9){
      for(let k=0;k<l.length;k++){
        l[k]=this.resL; r[k]=this.resR;
        this.resL*=this.fade; this.resR*=this.fade;
      }
    }
    const sum=p.glass+p.metal+p.pluck;
    const power=p.glass*p.glass+p.metal*p.metal+p.pluck*p.pluck;
    const norm=Math.pow(Math.max(1,.47*power+.53*sum*sum),-.445);
    for(let i=0;i<l.length;i+=128){
      const n=Math.min(128,l.length-i);
      const t=1-Math.exp(-n/(.006*this.sr));
      for(let j=0;j<4;j++){
        const target=j===3?p.width:(j===0?p.glass:(j===1?p.metal:p.pluck))*norm;
        let value=this.fresh?target:this.current[j];
        const step=(target-value)*t/n;
        for(let k=0;k<n;k++)this.mix[j][k]=(value+=step);
        this.current[j]=value;
      }
      this.fresh=false;
      for(let v=0;v<this.pool.length;v++){
        const a=this.pool[v];
        if(a.alive)a.add(l,r,i,n,p,this.buf,this.mix);
      }
    }
  }
}

/* Stereo effects engine. Inputs are nominally -22 dBFS per voice.
 * All persistent buffers are allocated once, including both delay read heads.
 */
class VxEcho {
  constructor(sr) {
    this.sr=sr;
    const n=1<<Math.ceil(Math.log2(1.51*sr));
    this.mask=n-1;
    this.l=new Float32Array(n); this.r=new Float32Array(n);
    this.lp=1-Math.exp(-2*Math.PI*6100/sr);
    this.hp=1-Math.exp(-2*Math.PI*105/sr);
    this.rate=1-Math.exp(-80/sr);
    this.fade=1/Math.round(.058*sr);
    this.clear();
  }
  clear() {
    this.l.fill(0); this.r.fill(0);
    this.i=this.phase=this.fadePos=this.t=this.next=0;
    this.ll=this.lr=this.hl=this.hr=this.mix=this.fb=0;
  }
  process(L,R,p) {
    const amt=p.delay, goal=this.sr*p.time, fb=p.feedback;
    const count=L.length, mask=this.mask, l=this.l, r=this.r;
    if(amt===0 && this.mix<1e-6 && !this.t) return;
    let t=this.t || goal, b=this.next, f=this.fadePos, i=this.i;
    if(!b && Math.abs(goal-t)>.2) { b=goal; f=0; }
    let ll=this.ll,lr=this.lr,hl=this.hl,hr=this.hr,mix=this.mix,reg=this.fb;
    let a=this.phase, z=a+count/this.sr;
    // Sub-millisecond motion keeps the echoes from building a static comb.
    let ml=Math.sin(a*2.72), mr=Math.sin(a*1.88+2.1);
    const dl=(Math.sin(z*2.72)-ml)/count, dr=(Math.sin(z*1.88+2.1)-mr)/count;
    const depth=this.sr*.00049;
    for(let s=0;s<count;s++) {
      reg+=this.rate*(fb-reg); mix+=this.rate*(amt-mix);
      const x=L[s], y=R[s], il=i+ml*depth, ir=i+mr*depth;
      ml+=dl; mr+=dr;
      let pl=il-t, pr=ir-t, u=Math.floor(pl),v=Math.floor(pr);
      let l0=l[u&mask], r0=r[v&mask];
      let e1=l0+(pl-u)*(l[(u+1)&mask]-l0);
      let e2=r0+(pr-v)*(r[(v+1)&mask]-r0);
      if(b) {
        pl=il-b; pr=ir-b; u=Math.floor(pl); v=Math.floor(pr);
        l0=l[u&mask]; r0=r[v&mask];
        const w=f*f*(3-2*f);
        e1+=w*(l0+(pl-u)*(l[(u+1)&mask]-l0)-e1);
        e2+=w*(r0+(pr-v)*(r[(v+1)&mask]-r0)-e2);
        f+=this.fade;
        if(f>=1) { t=b; b=0; f=0; }
      }
      ll+=this.lp*(e1-ll); lr+=this.lp*(e2-lr);
      hl+=this.hp*(ll-hl); hr+=this.hp*(lr-hr);
      e1=ll-hl; e2=lr-hr;
      const wl=.75*x+.25*y+reg*e2, wr=.33*y-.11*x+reg*e1;
      l[i]=wl/Math.sqrt(1+.18*wl*wl);
      r[i]=wr/Math.sqrt(1+.18*wr*wr);
      i=(i+1)&mask;
      L[s]=x+.87*mix*e1; R[s]=y+.87*mix*e2;
    }
    this.ll=ll; this.lr=lr; this.hl=hl; this.hr=hr;
    this.mix=mix; this.fb=reg; this.phase=z;
    this.fadePos=f; this.next=b; this.t=t; this.i=i;
  }
}

class VxTank {
  constructor(sr) {
    this.sr=sr;
    const n=1<<Math.ceil(Math.log2(.092*sr));
    this.n=n; this.mask=n-1;
    this.buf=new Float32Array(8*n);
    this.ap=new Float32Array(8*n);
    this.apd=Int32Array.from([.00341,.00417,.00529,.00607,.00931,.01007,.01373,.01547],v=>Math.round(v*sr));
    this.times=[.02053,.02831,.03371,.04253,.05147,.05983,.07237,.08729];
    this.speed=[1.529,1.019,.773,1.247,.919,1.687,.557,1.353];
    this.g=new Float64Array(8); this.dg=new Float64Array(8);
    this.rd=new Float64Array(8); this.dd=new Float64Array(8);
    this.v=new Float64Array(8); this.lp=new Float64Array(8); this.hp=new Float64Array(8);
    this.high=1-Math.exp(-2*Math.PI*155/sr);
    this.low=1-Math.exp(-2*Math.PI*4050/sr);
    this.rate=1-Math.exp(-65/sr);
    this.slew=1-Math.exp(-18/sr);
    this.clear();
  }
  clear() {
    this.buf.fill(0); this.ap.fill(0); this.lp.fill(0); this.hp.fill(0);
    this.g.fill(0); this.i=this.t=this.mix=this.level=this.tone=this.hpl=this.hpr=0;
  }
  process(L,R,p) {
    if(p.reverb===0 && this.t===0) return;
    const a=this.t, z=a+L.length/this.sr;
    const rt=.43+12.6*p.size*p.size;
    const amt=p.reverb, tone=p.tone, damp=this.low, hip=this.high;
    const buf=this.buf,n=this.n,mask=this.mask,ap=this.ap,ad=this.apd;
    const v=this.v,lp=this.lp,hp=this.hp,g=this.g,dg=this.dg,rd=this.rd,dd=this.dd;
    const step=1-Math.exp(-L.length*14/this.sr);
    const depth=this.sr*.00132;
    // The modulator phase is integrated in seconds, independent of render quantum.
    for(let j=0;j<8;j++) {
      const rate=this.speed[j], tau=this.times[j], goal=Math.exp(-6.907755*tau/rt);
      if(!a) g[j]=goal;
      dg[j]=step*(goal-g[j])/L.length;
      const offset=Math.sin(a*rate+j*2.37);
      rd[j]=this.sr*tau+depth*offset;
      dd[j]=depth*(Math.sin(z*rate+j*2.37)-offset)/L.length;
    }
    let mix=this.mix, bright=this.tone, level=this.level, i=this.i;
    let hl=this.hpl,hr=this.hpr;
    const energy=4.38*Math.sqrt(1-Math.exp(-.7/rt));
    for(let s=0;s<L.length;s++) {
      mix+=this.rate*(amt-mix); bright+=this.slew*(tone-bright); level+=this.slew*(energy-level);
      let x=L[s], y=R[s];
      hl+=hip*(x-hl); hr+=hip*(y-hr);
      x-=.86*hl; y-=.86*hr;
      // Four serial allpasses per ear soften the onset and raise echo density.
      for(let j=0; j<8; j+=2) {
        const k=j*n, c=j<4?.657:-.59;
        const q=ap[k+((i-ad[j])&mask)]-c*x;
        const w=ap[k+n+((i-ad[j+1])&mask)]-c*y;
        ap[k+i]=x+c*q; ap[k+n+i]=y+c*w;
        x=q; y=w;
      }
      const hf=.96-.926*bright;
      for(let j=0;j<8;j++) {
        const u=i-rd[j], b=Math.floor(u), k=j*n;
        const x0=buf[k+(b&mask)], z0=x0+(u-b)*(buf[k+((b+1)&mask)]-x0);
        rd[j]+=dd[j]; g[j]+=dg[j];
        lp[j]+=damp*(z0-lp[j]); hp[j]+=hip*(z0-hp[j]);
        v[j]=g[j]*(z0+hf*(lp[j]-z0)-.052*hp[j]);
      }
      // Unitary Hadamard scattering; orthogonal stereo injection & taps.
      const a0=v[0]+v[1], a1=v[0]-v[1], a2=v[2]+v[3], a3=v[2]-v[3];
      const a4=v[4]+v[5], a5=v[4]-v[5], a6=v[6]+v[7], a7=v[6]-v[7];
      const c0=a0+a2,c1=a1+a3,c2=a0-a2,c3=a1-a3;
      const c4=a4+a6,c5=a5+a7,c6=a4-a6,c7=a5-a7;
      const norm=.3535533905932738;
      x*=.5; y*=.5;
      buf[i]=(c0+c4)*norm+x;
      buf[n+i]=(c1+c5)*norm+y;
      buf[2*n+i]=(c2+c6)*norm-y;
      buf[3*n+i]=(c3+c7)*norm+x;
      buf[4*n+i]=(c0-c4)*norm-x;
      buf[5*n+i]=(c1-c5)*norm+y;
      buf[6*n+i]=(c2-c6)*norm+x;
      buf[7*n+i]=(c3-c7)*norm+y;
      const dry=1-.265*mix*mix;
      L[s]=dry*L[s]+mix*((c0-c4)*norm*level+.373*x);
      R[s]=dry*R[s]+mix*((c3+c7)*norm*level+.373*y);
      i=(i+1)&mask;
    }
    this.i=i; this.mix=mix; this.t=z; this.tone=bright; this.level=level;
    this.hpl=hl; this.hpr=hr;
  }
}

class VxDynamics {
  constructor(sr) {
    this.sr=sr;
    this.xover=new Float64Array(4);
    // Complementary TPT crossover pairs reconstruct exactly at unity gain.
    const a=Math.tan(Math.PI*151/sr), b=Math.tan(Math.PI*3220/sr);
    this.low=a/(1+a);
    this.high=b/(1+b);
    this.att=Float64Array.from([.009,.0042,.0013,.006],t=>1-Math.exp(-1/(sr*t)));
    this.rel=Float64Array.from([.165,.092,.062,.141],t=>1-Math.exp(-1/(sr*t)));
    this.env=new Float64Array(4); this.gain=new Float64Array(4); this.aim=new Float64Array(4);
    this.rate=1-Math.exp(-510/sr);
    this.control=1-Math.exp(-85/sr);
    this.clear();
  }
  clear() {
    this.xover.fill(0); this.env.fill(0); this.gain.fill(1); this.aim.fill(1);
    this.comp=this.ott=this.tick=0;
  }
  bandGain(env,lo,hi,amount,tilt) {
    // Bounded upward gain, dead zone, 7:1 downward compression.
    const gain=env<lo ? Math.min(2.47,.59*Math.log2(lo/(env+1e-15))) :
               env>hi ? -.855*Math.log2(env/hi) : 0;
    return Math.pow(2,amount*(gain+tilt));
  }
  process(L,R,p) {
    const g=this.gain,r=this.rate,h=this.aim,e=this.env,at=this.att,re=this.rel,c=this.xover;
    const A=this.low, B=this.high;
    let amt=this.ott, comp=this.comp, t=this.tick;
    for(let s=0;s<L.length;s++) {
      amt+=this.control*(p.ott-amt); comp+=this.control*(p.comp-comp);
      const x=L[s],y=R[s];
      const u1=A*(x-c[0]),u2=A*(y-c[1]);
      const l1=c[0]+u1,l2=c[1]+u2;
      c[0]+=2*u1; c[1]+=2*u2;
      const vL=B*(x-l1-c[2]),vR=B*(y-l2-c[3]);
      const m1=c[2]+vL,m2=c[3]+vR;
      c[2]+=2*vL; c[3]+=2*vR;
      const hi1=x-l1-m1,hi2=y-l2-m2;
      const v0=Math.max(Math.abs(l1),Math.abs(l2)),v1=Math.max(Math.abs(m1),Math.abs(m2)),v2=Math.max(Math.abs(hi1),Math.abs(hi2));
      e[0]+=(v0>e[0]?at[0]:re[0])*(v0-e[0]);
      e[1]+=(v1>e[1]?at[1]:re[1])*(v1-e[1]);
      e[2]+=(v2>e[2]?at[2]:re[2])*(v2-e[2]);
      if(!(t&7)) {
        h[0]=this.bandGain(e[0],.069,.122,amt,.105);
        h[1]=this.bandGain(e[1],.103,.171,amt,-.025);
        h[2]=this.bandGain(e[2],.042,.072,amt,.26);
      }
      g[0]+=r*(h[0]-g[0]); g[1]+=r*(h[1]-g[1]); g[2]+=r*(h[2]-g[2]);
      const left=l1*g[0]+m1*g[1]+hi1*g[2], right=l2*g[0]+m2*g[1]+hi2*g[2];
      const peak=Math.max(Math.abs(left),Math.abs(right));
      e[3]+=(peak>e[3]?at[3]:re[3])*(peak-e[3]);
      if(!(t++&7)) {
        const d=Math.log2((e[3]+1e-15)/.34)+2.69*comp;
        const over=d<-.5 ? 0 : d>.5 ? d : .5*(d+.5)*(d+.5);
        h[3]=Math.pow(2,.98*comp-.86*comp*over);
      }
      g[3]+=r*(h[3]-g[3]);
      L[s]=left*g[3]; R[s]=right*g[3];
    }
    this.ott=amt; this.comp=comp; this.tick=t&7;
  }
}

class FxRack {
  constructor(sr) {
    this.sr=sr;
    this.echo=new VxEcho(sr); this.tank=new VxTank(sr); this.dyn=new VxDynamics(sr);
    this.rate=1-Math.exp(-152/sr); this.slow=1-Math.exp(-89/sr);
    this.hp=1-Math.exp(-2*Math.PI*19/sr);
    this.comeback=1-Math.exp(-15/sr);
    this.look=Math.ceil(sr*.0011);
    this.out=new Float64Array(3*this.look);
    this.clear();
  }
  clear() {
    this.echo.clear(); this.tank.clear(); this.dyn.clear();
    this.out.fill(0); this.out.fill(1,2*this.look);
    this.tick=this.hold=0; this.sum=this.look; this.lim=1;
    this.lp=this.bp=this.high=this.nt=this.dry=this.k=this.cut=0;
    this.bl=this.br=this.ll=this.lr=this.dcl=this.dcr=0;
    this.drive=this.tube=this.fold=this.crush=0;
    this.lastL=this.lastR=this.shL=this.shR=this.counter=0;
  }
  static foldAA(x,y) {
    const dx=x-y;
    return Math.abs(dx)<.0001 ? Math.sin(.5*(x+y)) : (Math.cos(y)-Math.cos(x))/dx;
  }
  shape(L,R,p) {
    // TPT state variable filter, continuously morphed between outputs.
    const sr=this.sr, r=this.rate, slow=this.slow, hp=this.hp;
    const low=p.filter==='lowpass'?1:0, band=p.filter==='bandpass'?1:0;
    const high=p.filter==='highpass'?1:0, nt=p.filter==='notch'?1:0;
    const dry=low*Math.max(0,Math.min(1,(p.cutoff-18000)*.0005));
    const g0=Math.tan(Math.PI*Math.min(.45,p.cutoff/sr));
    const damp=Math.SQRT2*Math.pow(.098,p.res*p.res*.52+p.res*.48);
    const tube=p.distortion==='tube'?1:0, fold=p.distortion==='fold'?1:0, crush=p.distortion==='crush'?1:0;
    let G=this.cut, k=this.k, lp=this.lp, bp=this.bp, nh=this.high, nn=this.nt, dd=this.dry;
    let bl=this.bl,br=this.br,ll=this.ll,lr=this.lr,dl=this.dcl,dr=this.dcr;
    let d=this.drive, wt=this.tube,wf=this.fold,wc=this.crush;
    let px=this.lastL,py=this.lastR,sx=this.shL,sy=this.shR,t=this.counter;
    if(!G) {
      G=g0; k=damp; lp=low-dry; bp=band; nh=high; nn=nt; dd=dry;
      d=p.drive; wt=tube; wf=fold; wc=crush;
    }
    for(let i=0;i<L.length;i++) {
      G+=slow*(g0-G); k+=slow*(damp-k);
      lp+=r*(low-dry-lp); bp+=r*(band-bp); nh+=r*(high-nh); nn+=r*(nt-nn); dd+=r*(dry-dd);
      const il=L[i],ir=R[i], a=1/(1+G*(G+k));
      const b1=a*(bl+G*(il-ll)), b2=a*(br+G*(ir-lr));
      const l1=ll+G*b1, l2=lr+G*b2;
      bl=2*b1-bl; br=2*b2-br; ll=2*l1-ll; lr=2*l2-lr;
      const cb=bp*Math.sqrt(k)-k*(nh+nn),cl=lp-nh,ci=dd+nh+nn;
      const x=il*ci+l1*cl+b1*cb, y=ir*ci+l2*cl+b2*cb;
      d+=r*(p.drive-d); wt+=r*(tube-wt); wf+=r*(fold-wf); wc+=r*(crush-wc);
      let l=x, h=y;
      if(d>1e-7) {
        // Antiderivative anti-aliasing over the interval of consecutive inputs.
        let f=0, q=0;
        if(wt>1e-6) {
          const drive=1+17*d*d, bias=.21*d, base=bias/Math.sqrt(1+bias*bias), gain=wt/(1+2.26*d*d);
          const ax=x*drive+bias, bx=px*drive+bias, ay=y*drive+bias, by=py*drive+bias;
          f+=gain*((ax+bx)/(Math.sqrt(1+ax*ax)+Math.sqrt(1+bx*bx))-base);
          q+=gain*((ay+by)/(Math.sqrt(1+ay*ay)+Math.sqrt(1+by*by))-base);
        }
        if(wf>1e-6) {
          const drive=1+48*d*d, gain=wf/(1+2.55*d);
          f+=gain*FxRack.foldAA(x*drive,px*drive); q+=gain*FxRack.foldAA(y*drive,py*drive);
        }
        if(wc>1e-6) {
          if(t<=0) {
            const steps=8192/(1+355*d*d*d*d*d*d);
            sx=Math.round(x*steps)/steps; sy=Math.round(y*steps)/steps;
            t+=1+sr*.00027*d*d;
          }
          t-=1;
          // Keep a trace of the resonator below the quantizer floor.
          f+=wc*(.91*sx+.09*x); q+=wc*(.91*sy+.09*y);
        }
        const wet=d*(2-d);
        l+=wet*(f-x); h+=wet*(q-y);
      }
      px=x; py=y;
      dl+=hp*(l-dl); dr+=hp*(h-dr);
      L[i]=l-dl; R[i]=h-dr;
    }
    this.cut=G; this.k=k; this.lp=lp; this.bp=bp; this.high=nh; this.nt=nn; this.dry=dd;
    this.bl=bl; this.br=br;this.ll=ll; this.lr=lr; this.dcl=dl; this.dcr=dr;
    this.drive=d; this.tube=wt; this.fold=wf; this.crush=wc;
    this.lastL=px; this.lastR=py; this.shL=sx; this.shR=sy; this.counter=t;
  }
  limit(L,R) {
    // Stereo soft knee and sliding average lookahead. Each peak is held until
    // its delayed sample exits the ring, so the gain has time to settle.
    const mem=this.out, n=this.look;
    let i=this.tick, h=this.hold, sum=this.sum, g=this.lim;
    for(let j=0;j<L.length;j++) {
      const l=L[j],r=R[j], a=Math.max(Math.abs(l),Math.abs(r));
      const dest=a<.72 ? 1 : a>=1.08 ? .90/a : 1-(a-.72)*(a-.72)/(.72*a);
      if(dest<=g) { g=dest; h=n; }
      // A slightly smaller peak must also inhibit gain recovery until it
      // exits the lookahead. Per-sample recovery never exceeds comeback.
      else if(dest<1 && dest<g+n*this.comeback) h=n;
      else if(h>0) --h;
      else g+=this.comeback*(dest-g);
      const use=sum/n;
      L[j]=mem[i]*use; R[j]=mem[n+i]*use;
      sum+=g-mem[2*n+i];
      mem[i]=l; mem[n+i]=r; mem[2*n+i]=g;
      if(++i===n) i=0;
    }
    this.tick=i; this.sum=sum; this.hold=h; this.lim=g;
  }
  render(l,r,p) {
    this.shape(l,r,p);
    this.dyn.process(l,r,p);
    this.echo.process(l,r,p);
    this.tank.process(l,r,p);
    this.limit(l,r);
  }
}

/* Procedural acoustics. Generate on the control thread at the rendering sample rate.
   No direct sound in the IR. Early reflections are paths to two spaced receivers.
   Late reverberation is a diffuse field with different decay at four scales. */
function createRoom(sr, room) {
  // room dimensions, source, listener, RT60, end of early field,
  // diffuse buildup time, early energy, irregularity, wall pressure coefficients
  const rooms = {
    Studio: [[6.7,8.3,3.45],[2.6,2.7,1.46],[3.83,5.1,1.18],
      .79,.071,.023,.42,.025,[.8,.74,.89],94843],
    Chapel: [[14.7,29.4,13.1],[6.6,9.1,2.2],[8.06,16,1.52],
      2.95,.153,.052,.235,.048,[.92,.89,.93],238442],
    Cavern: [[29.7,48.6,21.8],[16,16.1,3.72],[13.4,23.9,2.29],
      6.06,.254,.093,.15,.185,[.91,.89,.92],702963]
  };
  const [box, src, rec, rt, mix, rise, early, scatter, refl, seed] =
    Object.prototype.hasOwnProperty.call(rooms,room) ? rooms[room] : rooms.Chapel;
  let state = seed;
  const rand = () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const count = Math.ceil(sr * (rt * 1.045 + rise));
  const a = [new Float32Array(count), new Float32Array(count)];
  const dir = Math.hypot(src[0]-rec[0],src[1]-rec[1],src[2]-rec[2]);
  const mirror = (i,d) => box[d]*i + ((i&1) ? box[d]-src[d] : src[d]) - rec[d];

  // Pressure pulse with a sub-sample delay and path/ear-dependent absorption.
  function reflect(buf, arrival, level, hz) {
    const t = arrival*sr, n = Math.floor(t), f = t-n;
    if (n<0 || n+2>=count) return;
    const pole = Math.exp(-2*Math.PI*hz/sr);
    let amp = level * (1-pole);
    const end = Math.min(count-1,n+Math.ceil(1.7*sr/hz));
    for(let k=n;k<end;k++,amp*=pole) {
      buf[k] += amp*(1-f); buf[k+1] += amp*f;
    }
  }

  for(let i=-7;i<=7;i++) for(let j=-7;j<=7;j++) for(let k=-7;k<=7;k++) {
    const ix=Math.abs(i), iy=Math.abs(j), iz=Math.abs(k);
    const order=ix+iy+iz;
    if(!order || order>7) continue;
    const dx=mirror(i,0), dy=mirror(j,1), dz=mirror(k,2);
    const path=Math.hypot(dx,dy,dz);
    const t=Math.max(.0012, (path-dir)*(1+scatter*(2*rand()-1))/343);
    if(t>=mix) continue;
    const az=dx/path;
    const pressure=dir/path * refl[0]**ix * refl[1]**iy * refl[2]**iz *
      Math.min(1,(mix-t)/(mix*.36)) * (order>1 && rand()<.386 ? -1 : 1);
    const spread = .001 + order*.00072 + scatter*.023;
    for(let ray=0;ray<11;ray++) {
      const off = ray ? spread * (.07+rand()**1.55) : 0;
      const amp = ray ? pressure*(rand()-.5)*.79*Math.exp(-.36*off/spread) : pressure;
      const x = ray ? az*.6 + .4*(rand()*2-1) : az;
      for(let c=0;c<2;c++) {
        const side=x*(2*c-1);
        const jitter=ray ? (rand()-.5)*spread*.38 : 0;
        const arrival=t+off+jitter-.00042*side;
        reflect(a[c],arrival,amp*(1+.21*side),
          (14600+3500*side)/(1+.011*path+.11*order+(ray ? .38 : 0)));
      }
    }
  }

  const dr = [new Float32Array(count),new Float32Array(count)];
  const alpha = f=>1-Math.exp(-2*Math.PI*f/sr);
  const bass=alpha(360), mid=alpha(2450), air=alpha(7700);
  const dm = (-3*Math.LN10)/(rt*sr);
  const d0 = Math.exp(dm/1.07), d1 = Math.exp(dm),
        d2 = Math.exp(dm/.665), d3 = Math.exp(dm/.38);
  let e0=.79, e1=1, e2=.94, e3=.78;
  let shared=0;
  const lows=[0,0], mids=[0,0], highs=[0,0];
  const start=Math.floor(rise*.29*sr), span=rise*sr;
  for(let n=start;n<count;n++) {
    const u=Math.min(1,(n-start)/span);
    const gain=u*u*(3-2*u)*Math.min(1,(count-1-n)/(sr*.045));
    // Gradual increase in echo density. Low bands have longer coherence lengths.
    const density=.065+.935*u;
    const scale=1/Math.sqrt(density);
    shared+=bass*(rand()*2-1-shared);
    for(let c=0;c<2;c++) {
      const w=u===1||rand()<density ? (rand()*2-1)*scale : 0;
      const lo=lows[c]+=bass*(w-lows[c]);
      const mi=mids[c]+=mid*(w-mids[c]);
      const hi=highs[c]+=air*(w-highs[c]);
      dr[c][n]=gain*((.72*lo+.694*shared)*e0+(mi-lo)*e1+(hi-mi)*e2+(w-hi)*e3);
    }
    e0*=d0; e1*=d1; e2*=d2; e3*=d3;
  }
  // Keep sub-bass and pressure offsets out of the return.
  const hp=alpha(room==='Studio'?112:136), lp=alpha(12700);
  for(let c=0;c<2;c++) {
    const er=a[c], diffuse=dr[c];
    let en=0, dn=0, p=0, q=0, l=0;
    for(let n=0;n<count;n++) {
      p+=hp*(er[n]-p); q+=hp*(diffuse[n]-q);
      const y=er[n]-p, z=diffuse[n]-q;
      er[n]=y; diffuse[n]=z;
      en+=y*y; dn+=z*z;
    }
    const ge=Math.sqrt(early/Math.max(en,1e-9));
    const gd=Math.sqrt((1-early)/Math.max(dn,1e-9));
    for(let n=0;n<count;n++) {
      l+=lp*(ge*er[n]+gd*diffuse[n]-l);
      er[n]=l;
    }
  }
  return a;
}

// Two real channels in one complex transform. Store positive frequencies only.
class SpFFT {
  constructor(b) {
    this.b=b;
    const n=2*b;
    this.re=new Float64Array(n);
    this.im=new Float64Array(n);
    const plans=SpFFT.plans || (SpFFT.plans={});
    if(plans[b]) {
      this.cs=plans[b].cs; this.sn=plans[b].sn; this.order=plans[b].order;
      return;
    }
    this.cs=new Float64Array(b);
    this.sn=new Float64Array(b);
    this.order=new Uint32Array(n);
    for(let k=0;k<n;k++) {
      this.order[k]=(this.order[k>>>1]>>>1) | ((k&1)*b);
      if(k<b) {
        this.cs[k]=Math.cos(Math.PI*k/b);
        this.sn[k]=Math.sin(Math.PI*k/b);
      }
    }
    plans[b]={cs:this.cs,sn:this.sn,order:this.order};
  }
  transform(inv) {
    const {b,re,im,cs,sn,order}=this, n=b*2;
    for(let i=1;i<n;i++) {
      const j=order[i];
      if(i<j) {
        const r=re[i],s=im[i]; re[i]=re[j]; im[i]=im[j]; re[j]=r; im[j]=s;
      }
    }
    for(let half=1;half<n;half*=2) {
      const step=b/half;
      for(let a=0;a<n;a+=half*2) {
        for(let k=0,j=a;k<b;k+=step,j++) {
          const m=j+half, c=cs[k],s=inv?sn[k]:-sn[k];
          const tr=c*re[m]-s*im[m], ti=s*re[m]+c*im[m];
          re[m]=re[j]-tr; im[m]=im[j]-ti; re[j]+=tr; im[j]+=ti;
        }
      }
    }
  }
  forward(out,offset) {
    const {b,re,im}=this;
    re.fill(0,b); im.fill(0,b);
    this.transform(false);
    for(let i=0,j=offset;i<=b;i++,j+=4) {
      const z=i ? b*2-i : 0;
      out[j]=(re[i]+re[z])*.5;
      out[j+1]=(im[i]-im[z])*.5;
      out[j+2]=(im[i]+im[z])*.5;
      out[j+3]=(re[z]-re[i])*.5;
    }
  }
  inverse(x) {
    const {b,re,im}=this;
    for(let i=0,j=0;i<=b;i++,j+=4) {
      const z=i ? b*2-i : 0;
      re[i]=x[j]-x[j+3]; im[i]=x[j+1]+x[j+2];
      re[z]=x[j]+x[j+3]; im[z]=x[j+2]-x[j+1];
    }
    this.transform(true);
  }
}

class SpTier {
  constructor(ir) {
    const {block,parts,bins}=ir;
    this.b=block;
    this.parts=parts;
    this.bins=bins;
    this.stride=(block+1)*4;
    this.fft=new SpFFT(block);
    this.history=new Float32Array(parts*this.stride);
    this.sum=new Float64Array(this.stride);
    this.outL=new Float32Array(block);
    this.outR=new Float32Array(block);
    this.tailL=new Float32Array(block);
    this.tailR=new Float32Array(block);
    this.clear();
  }
  clear() {
    this.outL.fill(0); this.outR.fill(0);
    this.tailL.fill(0); this.tailR.fill(0);
    this.sum.fill(0);
    this.pos=0; this.slot=0; this.ready=0; this.done=0;
    this.silent=0; this.signal=false; this.active=false;
  }
  multiply(part) {
    const {bins,history,sum,stride}=this;
    let k=part*stride, j=(this.slot+part)%this.parts*stride;
    for(let i=0;i<stride;i+=4,k+=4,j+=4) {
      const a=bins[k], b=bins[k+1], c=history[j], d=history[j+1];
      const e=bins[k+2], f=bins[k+3], g=history[j+2], h=history[j+3];
      sum[i]+=a*c-b*d;
      sum[i+1]+=a*d+b*c;
      sum[i+2]+=e*g-f*h;
      sum[i+3]+=e*h+f*g;
    }
  }
  // Distribute all known partitions over the preceding quanta rather than
  // making one long burst every time a fresh input block becomes available.
  advance() {
    const {b,fft,history,sum,stride}=this;
    const until=Math.min(this.ready,Math.ceil(this.pos*this.ready/Math.max(1,b-128)));
    while(this.done<until) this.multiply(++this.done);
    if(this.pos!==b) return;
    if(this.signal) {
      fft.forward(history,this.slot*stride);
      this.multiply(0);
      this.silent=0; this.active=true;
    } else {
      history.fill(0,this.slot*stride,(this.slot+1)*stride);
      this.silent++;
    }
    if(this.silent>this.parts) { this.clear(); return; }
    fft.inverse(sum);
    const g=.5/b;
    for(let i=0;i<b;i++) {
      this.outL[i]=fft.re[i]*g+this.tailL[i];
      this.outR[i]=fft.im[i]*g+this.tailR[i];
      this.tailL[i]=fft.re[i+b]*g;
      this.tailR[i]=fft.im[i+b]*g;
    }
    sum.fill(0);
    this.slot=this.slot===0 ? this.parts-1 : this.slot-1;
    this.ready=Math.min(this.parts-1,this.ready+1);
    this.done=this.pos=0; this.signal=false;
  }
  tick(l,r,L,R,frames,add) {
    let start=0;
    const {b,fft,outL,outR}=this;
    while(start<frames) {
      const stop=Math.min(frames,start+b-this.pos);
      let i=this.pos;
      for(let n=start;n<stop;n++,i++) {
        const x=l[n], y=r[n];
        fft.re[i]=x; fft.im[i]=y;
        if(x!==0||y!==0) this.signal=true;
        L[n]=add?L[n]+outL[i]:outL[i]; R[n]=add?R[n]+outR[i]:outR[i];
      }
      start=stop; this.pos=i;
      if(this.signal||this.active) this.advance();
      else if(i===b) this.pos=0;
    }
  }
}

// Alignment without an extra queue: the late tier starts exactly B_large - B_small
// samples into the IR, cancelling its additional block latency.
class SpConvolver {
  constructor({block,parts,bins,lateBlock,lateParts}) {
    const split=parts*(block+1)*4;
    this.head=new SpTier({block,parts,bins:bins.subarray(0,split)});
    this.tail=lateParts?new SpTier({
      block:lateBlock,parts:lateParts,bins:bins.subarray(split)
    }):null;
  }
  tick(l,r,L,R,n) {
    this.head.tick(l,r,L,R,n,false);
    if(this.tail) this.tail.tick(l,r,L,R,n,true);
  }
  clear() {this.head.clear(); if(this.tail) this.tail.clear();}
}

class Space {
  constructor(sr) {
    this.sr=sr;
    this.current=null; this.previous=null; this.mix=-1;
    this.slew=1-Math.exp(-1/(sr*.009));
    this.allocate(128);
  }
  allocate(n) {
    this.wl=new Float32Array(n); this.wr=new Float32Array(n);
    this.ol=new Float32Array(n); this.or=new Float32Array(n);
  }
  static prepare(sr,ir) {
    const l=ir[0],r=ir[1]||l;
    if(!l || !l.length || !r.length) throw Error("Empty impulse response");
    const b=2**Math.max(7,Math.round(Math.log2(sr*.022)));
    const length=Math.min(l.length,r.length,Math.round(sr*10));
    const trim=length<Math.min(l.length,r.length);
    const lateBlock=Math.min(4096,4*b);
    const offset=lateBlock-b;
    const lateParts=offset>0 && length>b*48 ? Math.ceil((length-offset)/lateBlock):0;
    const parts=lateParts?offset/b:Math.ceil(length/b);
    const bins=new Float32Array(parts*(b+1)*4+lateParts*(lateBlock+1)*4);
    let fft=new SpFFT(b), head=0, freq=0;
    // Approximate perceptual normalization with a broad midrange weighting,
    // retaining a broadband floor for bright or near-silent uploaded IRs.
    const lp=1-Math.exp(-2*Math.PI*2700/sr);
    const hp=1-Math.exp(-2*Math.PI*95/sr);
    const white=lp/(2-lp)+hp/(2-hp)-2*lp*hp/(lp+hp-lp*hp);
    let lowL=0,lowR=0,midL=0,midR=0,e=0,m=0;
    for(let t=0;t<parts+lateParts;t++) {
      if(t===parts) fft=new SpFFT(lateBlock);
      for(let i=0;i<fft.b;i++) {
        const n=head+i, g=trim?Math.min(1,(length-1-n)/(sr*.12)):1;
        const x=n<length&&Number.isFinite(l[n]) ? l[n]*g : 0;
        const y=n<length&&Number.isFinite(r[n]) ? r[n]*g : 0;
        fft.re[i]=x; fft.im[i]=y;
        midL+=lp*(x-midL); midR+=lp*(y-midR);
        lowL+=hp*(x-lowL); lowR+=hp*(y-lowR);
        e+=x*x+y*y; m+=(midL-lowL)**2+(midR-lowR)**2;
      }
      fft.forward(bins,freq);
      head+=fft.b; freq+=4*(fft.b+1);
    }
    // Count the tail of the weighting filter for a one-sample response too.
    for(let i=0;i<.016*sr;i++) {
      midL*=1-lp; midR*=1-lp; lowL*=1-hp; lowR*=1-hp;
      m+=(midL-lowL)**2+(midR-lowR)**2;
    }
    const norm=1/Math.sqrt(Math.max(1e-9,.5*(.11*e+.89*m/white)));
    for(let j=0;j<bins.length;j++) bins[j]*=norm;
    return {sr,block:b,parts,bins,lateBlock,lateParts};
  }
  load(ir) {
    const h=ir.bins?ir:Space.prepare(this.sr,ir);
    if(h.sr!==this.sr) throw Error("Resample the impulse response to the engine rate");
    this.previous=this.mix>.0001?this.current:null;
    this.current=new SpConvolver(h);
    this.fade=0;
    this.fadeStep=1/(.155*this.sr);
    this.bypassed=false;
  }
  clear() {
    if(this.current) this.current.clear();
    this.previous=null; this.mix=-1; this.bypassed=false;
  }
  render(l,r,p) {
    if(!this.current) return;
    const wet=Math.max(0,Math.min(1,p.space||0)), frames=l.length;
    if(this.mix<0) this.mix=wet;
    if(wet===0 && this.mix<.00001) {
      if(!this.bypassed) {this.clear(); this.mix=0; this.bypassed=true;}
      return;
    }
    this.bypassed=false;
    if(this.wl.length<frames) this.allocate(frames);
    const {wl,wr,ol,or,previous,current,slew}=this;
    current.tick(l,r,wl,wr,frames);
    if(previous) previous.tick(l,r,ol,or,frames);
    let mix=this.mix, fade=this.fade;
    for(let i=0;i<frames;i++) {
      mix+=slew*(wet-mix);
      let a=wl[i],b=wr[i];
      if(previous) {
        fade=Math.min(1,fade+this.fadeStep);
        a=ol[i]+fade*(a-ol[i]); b=or[i]+fade*(b-or[i]);
      }
      // The return rises gently, keeping the attack present over most of the dial.
      const w=mix*(.64+.36*mix), d=Math.sqrt(Math.max(0,1-w*w));
      l[i]=d*l[i]+w*a; r[i]=d*r[i]+w*b;
    }
    this.mix=mix; this.fade=fade;
    if(fade>=1) this.previous=null;
  }
}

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
