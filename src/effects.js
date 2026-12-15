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
