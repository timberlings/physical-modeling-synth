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
