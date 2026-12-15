// All levels, material settings and FX here are synthesis parameters, never samples.
const initPatch = {
  glass:.84, metal:.23, pluck:.64, hardness:.56, position:.36, noise:.28,
  decay:4.3, damping:.36, shape:.35, width:.78, drift:.25, release:2.2, bend:0,
  filter:'lowpass', cutoff:14900, res:.12, drive:.085, distortion:'tube',
  comp:.22, ott:.12, delay:.19, time:.36, feedback:.37, reverb:.21, size:.66, tone:.63,
  room:'Chapel', space:.33, bpm:125, arp:false, rate:'1/16', mode:'Up', span:1, gate:.68,
  swing:.04, variation:.09, pattern:[2,1,1,1,1,1,2,1,1,1,1,1,2,1,1,1],
  gOn:true,mOn:true,pOn:true,
  gTune:0,gFine:0,gTail:1,mTune:0,mFine:0,mTail:1,pTune:0,pFine:0,pTail:1
}
const presets = [
  ['Crystal Bloom','Hybrid',{gTail:1.17,mTail:.62,pTail:.37,mFine:-3,pFine:2,noise:.35,reverb:.30,ott:.18}],
  ['Sea of Glass','Glass',{glass:1,metal:.03,pluck:.14,decay:6.2,release:4.1,hardness:.39,shape:.62,noise:.07,space:.48,delay:.14,reverb:.29,room:'Cavern',drift:.19,time:.54,cutoff:11700}],
  ['Silk & Cedar','Pluck',{glass:.1,metal:0,pluck:1,decay:2.2,damping:.62,position:.44,release:.54,shape:.12,noise:.47,drift:.42,hardness:.44,delay:.04,room:'Studio',space:.36,reverb:.09,drive:.2,comp:.32,ott:.23}],
  ['Titanium Rain','Metal',{gTune:12,gTail:.77,mTail:1.19,pTail:.31,glass:.26,metal:.87,pluck:.2,decay:3.65,release:1.72,shape:.61,noise:.16,position:.68,hardness:.71,drift:.36,damping:.5,space:.3,delay:.29,time:.24,feedback:.47,cutoff:9400}],
  ['Frozen Harp','Hybrid',{gTune:12,gFine:4,gTail:1.42,pTail:.74,glass:.6,metal:.08,pluck:.85,position:.23,hardness:.68,noise:.33,shape:.48,decay:3.05,release:1.3,width:.95,drift:.4,space:.43,delay:.24,feedback:.45,ott:.26,reverb:.19}],
  ['Porcelain Dust','Glass',{glass:.91,metal:.16,pluck:.26,decay:1.55,release:.63,damping:.6,shape:.88,position:.76,noise:.56,drift:.53,hardness:.74,delay:.09,time:.18,space:.21,reverb:.14,room:'Studio',drive:.3,cutoff:8530}],
  ['Velvet Tines','Metal',{gFine:4,mFine:-2,gTail:1.08,pTail:.6,glass:.27,metal:.77,pluck:.37,position:.51,decay:4.5,damping:.75,shape:.06,release:1.1,noise:.19,hardness:.27,drive:.4,ott:.12,comp:.32,delay:.12,cutoff:4200,res:.19,room:'Studio',space:.26,reverb:.18}],
  ['Apricot Koto','Pluck',{glass:.17,metal:.28,pluck:1,decay:1.85,position:.15,drift:.55,shape:.35,hardness:.83,noise:.54,damping:.42,release:.38,drive:.19,delay:.22,time:.27,reverb:.08,space:.19,room:'Studio',ott:.25}],
  ['Halo Chamber','Hybrid',{gFine:3,mFine:-4,pTune:-12,pTail:.34,mTail:.65,glass:.78,metal:.43,pluck:.26,hardness:.14,position:.56,noise:.09,shape:.15,decay:8.8,release:5.8,cutoff:5600,res:.21,drive:.19,space:.56,room:'Cavern',time:.72,delay:.2,reverb:.36,size:.9,tone:.55}],
  ['Mercury Fold','Metal',{glass:.18,metal:.92,pluck:.44,shape:.77,decay:1.32,release:.48,hardness:.74,damping:.33,noise:.12,drive:.28,distortion:'fold',filter:'lowpass',cutoff:6100,res:.24,space:.13,reverb:.17,delay:.23,time:.18,ott:.36,comp:.21}],
  ['Pixel Dew','Hybrid',{mTune:7,gTune:12,gTail:1.15,pTail:.66,glass:.72,metal:.15,pluck:.79,position:.24,noise:.29,decay:1.1,damping:.34,release:.37,hardness:.62,drift:.15,cutoff:8700,res:.22,drive:.26,distortion:'crush',space:.2,room:'Studio',delay:.27,time:.36,reverb:.12,ott:.4}],
  ['After the Snow','Glass',{glass:1,metal:0,pluck:0,shape:.38,hardness:.54,position:.36,noise:.1,decay:6.5,damping:.27,release:4.58,width:1,drift:.28,drive:0,delay:.11,reverb:.24,space:.31,tone:.8,ott:.05}],
  ['Palm Mute','Pluck',{glass:0,metal:0,pluck:1,hardness:.62,drift:.31,noise:.37,position:.28,decay:.82,release:.21,damping:.63,shape:.07,drive:.38,comp:.48,ott:.25,delay:0,reverb:0,room:'Studio',space:.23,cutoff:5100,width:.54}],
  ['Bell Foundry','Metal',{glass:0,metal:1,pluck:0,shape:.92,hardness:.67,position:.55,noise:.25,decay:6.1,release:3.22,damping:.36,space:.39,room:'Chapel',delay:0,reverb:.12,ott:0,comp:.13,drive:.13,cutoff:17400}],
  ['Iridescent Steps','Arp',{gFine:3,mTune:12,mFine:-5,mTail:.43,pTail:.6,arp:true,span:2,mode:'Bounce',bpm:116,gate:.56,pattern:[2,1,0,1,1,0,2,1,0,1,1,0,2,1,1,0],glass:.78,metal:.34,pluck:.62,hardness:.6,decay:1.52,release:.47,delay:.29,time:.388,space:.26,reverb:.17}],
  ['Copper Clock','Arp',{mFine:4,mTail:.69,glass:.09,metal:.63,pluck:.89,arp:true,span:2,mode:'Played',rate:'1/8',bpm:138,swing:.26,gate:.34,hardness:.77,noise:.37,decay:.95,damping:.52,shape:.46,release:.16,room:'Studio',space:.23,delay:.31,time:.326,drive:.23,ott:.26}]
].map(([name,type,params])=>({name,type,p:{...initPatch,...params}}))
const presetTrim=[1,.92,1.22,1.08,1.11,1.24,.76,1.28,.82,1.19,1.42,.90,1.26,1.02,1.41,1.5]
presets.forEach((preset,i)=>preset.p.trim=presetTrim[i])
