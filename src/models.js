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
