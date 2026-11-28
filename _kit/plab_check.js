/* Physics Lab v2 content checker.  Usage:  node plab_check.js <path-to-physics-lab> [--quiet]
   Loads the real core/map/simlib/content files in Node with a stand-in canvas, then checks every word and discovery
   and RUNS every simulation (sliders at min and max, buttons pressed, pointer events, ~600 frames). Exit code 1 on any error. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=process.argv[2]||'.',quiet=process.argv.includes('--quiet');
const onlyArg=(process.argv.find(a=>a.startsWith('--only='))||'').slice(7).split(',').filter(Boolean);
const PARTIAL=onlyArg.length>0; /* checking just some content files: words defined in other files cannot be seen */
const errs=[],warns=[];
const E=m=>errs.push(m),Wn=m=>warns.push(m);

/* ---- stand-ins for the browser ---- */
global.window=global;
global.document={addEventListener(){},getElementById(){return null;},createElement(){return {style:{},getContext(){return ctxStub;},addEventListener(){}};},hidden:false};
global.localStorage={getItem(){return null;},setItem(){},removeItem(){}};
global.matchMedia=()=>({matches:false});
global.addEventListener=()=>{};
global.performance=global.performance||{now:()=>Date.now()};
const ctxStub=new Proxy({},{
  get(t,k){
    if(k in t)return t[k];
    if(k==='measureText')return s=>({width:String(s).length*6});
    if(k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern')return()=>({addColorStop(){}});
    if(k==='getImageData')return()=>({data:new Uint8ClampedArray(4)});
    return function(){};
  },
  set(t,k,v){
    if(k==='font'&&typeof v==='string'){const m=/(\d+(?:\.\d+)?)px/.exec(v);if(m){const s=parseFloat(m[1]);if(s<ctxStub.__min){ctxStub.__min=s;}}}
    t[k]=v;return true;}
});
ctxStub.__min=99;

function load(f){
  const p=path.join(root,'js',f);
  try{vm.runInThisContext(fs.readFileSync(p,'utf8'),{filename:f});}
  catch(e){E('LOAD '+f+': '+e.message);}
}
['core.js','map.js','simlib.js'].forEach(load);
if(!global.PL){console.log('PL missing');process.exit(1);}
PL.ctx=ctxStub;
const contentFiles=PARTIAL?onlyArg:fs.readdirSync(path.join(root,'js')).filter(f=>/^content-.*\.js$/.test(f)).sort();
contentFiles.forEach(load);
PL.errs.forEach(e=>E('registry: '+e));

/* ---- words ---- */
const wordIds=new Set(PL.wordList.map(w=>w.id));
const REF=/\{\{([a-z0-9_\-]+)(?:\|[^}]+)?\}\}/gi;
function refs(s,where){
  String(s||'').replace(REF,(m,id)=>{if(!PL.words[id]){if(PARTIAL)Wn(where+': {{'+id+'}} is not defined in the files being checked (fine if another world owns it)');else E(where+': unknown word {{'+id+'}}');}return m;});
}
PL.wordList.forEach(w=>{
  const at='word '+w.id;
  ['id','w','mean','ex','room'].forEach(k=>{if(!w[k])E(at+': missing '+k);});
  if(!/^[a-z0-9_\-]+$/.test(w.id||''))E(at+': id must be lowercase letters, digits, - or _');
  if(w.room&&!PL.roomById[w.room])E(at+': unknown room '+w.room);
  if(w.mean&&w.mean.split(/\s+/).length>28)Wn(at+': meaning is long ('+w.mean.split(/\s+/).length+' words)');
  if(w.ex&&w.w&&!new RegExp('\\b'+w.w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\w*','i').test(w.ex))E(at+': example sentence does not contain the word "'+w.w+'" (needed for the fill-the-gap game)');
  if(!w.ur)Wn(at+': no Urdu meaning');
  if(!w.formal)Wn(at+': no exam wording');
  (w.mix||[]).forEach(m=>{if(!wordIds.has(m))Wn(at+': mix word "'+m+'" not defined (yet)');});
  (w.mixQ||[]).forEach((q,i)=>{
    if(!q.s||q.s.indexOf('___')<0)E(at+': mixQ['+i+'] needs ___ in s');
    if(!PL.words[q.a]&&!wordIds.has(q.a)){/* ids a and b must be word ids */ Wn(at+': mixQ['+i+'] a="'+q.a+'" is not a word id');}
    if(q.ans!=='a'&&q.ans!=='b')E(at+': mixQ['+i+'] ans must be "a" or "b"');
  });
  refs(w.mean,at+' mean');refs(w.formal,at+' formal');
});

/* ---- discoveries ---- */
const ans=[0,0,0,0,0,0];let nchecks=0;
const API=()=>{
  const sl=[],bt=[];
  const api={state:{},slow:false,tickFn:null,drawFn:null,resetFn:null,ptr:null,canvas:{width:1040,height:680,getBoundingClientRect(){return {left:0,top:0,width:520,height:340};}},ctx:ctxStub,
    onTick(f){this.tickFn=f;},onDraw(f){this.drawFn=f;},onReset(f){this.resetFn=f;},onWin(){},onPointer(h){this.ptr=h;},reset(){if(this.resetFn)this.resetFn();},
    toast(){},caption(){},slider(l,min,max,v0,step,cb,fmt){sl.push({l,min,max,v0,step,cb,fmt});if(fmt){try{fmt(v0);}catch(e){E('fmt: '+e.message);}}return {value:v0};},
    button(l,cb){bt.push({l,cb});return {};},slowBtn(){bt.push({l:'slow',cb:()=>{this.slow=!this.slow;}});return {};}};
  return {api,sl,bt};
};
const seenIds=new Set();
PL.discs.forEach(d=>{
  const at='disc '+d.id;
  if(seenIds.has(d.id))E(at+': duplicate');seenIds.add(d.id);
  ['id','room','icon','title','spark','reveal','sim'].forEach(k=>{if(!d[k])E(at+': missing '+k);});
  if(!/^[a-z0-9_\-]+$/.test(d.id||''))E(at+': id must be lowercase letters, digits, - or _');
  if(d.room&&!PL.roomById[d.room])E(at+': unknown room '+d.room);
  if(!d.words||d.words.length<2)E(at+': needs at least 2 words');
  (d.words||[]).forEach(id=>{if(!wordIds.has(id))E(at+': unknown word in words: '+id);});
  ['spark','reveal','home','dinner'].forEach(k=>refs(d[k],at+' '+k));
  if(d.story){if(!d.story.text||!d.story.title)E(at+': story needs title and text');refs(d.story.text,at+' story');
    const n=String(d.story.text).split(/\s+/).length;if(n<110)Wn(at+': story is short ('+n+' words)');if(n>330)Wn(at+': story is long ('+n+' words)');}
  else Wn(at+': no story');
  if(d.inside){const t=typeof d.inside==='string'?d.inside:d.inside.text;if(!t)E(at+': inside has no text');refs(t,at+' inside');}
  else Wn(at+': no "how it works" layer');
  if(!Array.isArray(d.cover)||!d.cover.length)Wn(at+': no cover list (syllabus outcome numbers such as "1.2.3")');
  else d.cover.forEach(c=>{if(!/^[1-6]\.[1-8]\.\d+$|^S\.\d(\.\d+)?$/.test(c))E(at+': bad cover id "'+c+'" (use e.g. 1.2.3)');else if(d.room&&c.indexOf(d.room)!==0&&d.room[0]!=='S')Wn(at+': cover id '+c+' is outside its room '+d.room);});
  if(!d.home)Wn(at+': no home experiment');if(!d.dinner)Wn(at+': no dinner question');
  if(d.challenge){if(!d.challenge.text)E(at+': challenge needs text');if(d.challenge.check&&typeof d.challenge.check!=='function')E(at+': challenge.check must be a function');if(d.challenge.check&&!d.challenge.hint)Wn(at+': challenge has no hint');}
  else Wn(at+': no challenge');
  (d.checks||[]).forEach((c,i)=>{
    nchecks++;
    if(!c.q||!Array.isArray(c.opts)||c.opts.length<2||c.opts.length>4)E(at+': checks['+i+'] needs q and 2-4 opts');
    else if(!Number.isInteger(c.a)||c.a<0||c.a>=c.opts.length)E(at+': checks['+i+'] answer index out of range');
    else ans[c.a]++;
    if(!c.why)Wn(at+': checks['+i+'] has no why');
    refs(c.q,at+' check');
  });
  if((d.checks||[]).length<2)Wn(at+': fewer than 2 authored checks');
  /* reading level of the text a child reads */
  [['spark',d.spark],['reveal',d.reveal],['story',d.story&&d.story.text],['inside',d.inside&&(typeof d.inside==='string'?d.inside:d.inside.text)]].forEach(([k,t])=>{
    if(!t)return;
    String(t).replace(/<[^>]+>/g,'').replace(/\{\{([a-z0-9_\-]+)(?:\|([^}]+))?\}\}/gi,(m,id,x)=>x||id).split(/[.!?]+\s/).forEach(s=>{
      const n=s.trim().split(/\s+/).length;if(n>32)Wn(at+' '+k+': a sentence has '+n+' words: "'+s.trim().slice(0,60)+'..."');});
  });
  /* run the simulation */
  if(typeof d.sim==='function'){
    const {api,sl,bt}=API();
    ctxStub.__min=99;
    try{
      d.sim(api);
      const run=(n)=>{for(let i=0;i<n;i++){if(api.tickFn)api.tickFn(1/60);if(api.drawFn&&i%20===0)api.drawFn();}};
      if(!api.drawFn)E(at+': sim never called api.onDraw');
      if(api.drawFn)api.drawFn();
      run(60);
      sl.forEach(s=>{if(!(s.max>s.min))E(at+': slider "'+s.l+'" has max <= min');if(s.v0<s.min||s.v0>s.max)E(at+': slider "'+s.l+'" start value outside range');});
      [0,1].forEach(which=>{
        sl.forEach(s=>s.cb(which?s.max:s.min));
        bt.forEach(b=>{try{b.cb();}catch(e){E(at+': button "'+b.l+'": '+e.message);}run(80);});
        run(120);
      });
      sl.forEach(s=>s.cb(s.v0));
      if(api.ptr){['down','move','up'].forEach(k=>{if(api.ptr[k]){[[10,10],[260,170],[510,330],[-5,400]].forEach(p=>{try{api.ptr[k](p[0],p[1]);}catch(e){E(at+': pointer '+k+': '+e.message);}});run(10);}});}
      if(api.resetFn){try{api.resetFn();}catch(e){E(at+': reset: '+e.message);}}
      run(60);
      if(ctxStub.__min<17)E(at+': text inside the experiment is too small ('+ctxStub.__min+'px). On a phone the canvas is shown at about 2/3 size, so use 18px or more (17 is the minimum)');
      if(d.challenge&&typeof d.challenge.check==='function'){try{const r=d.challenge.check(api);if(typeof r!=='boolean'&&r!==undefined)Wn(at+': challenge.check should return true/false');}catch(e){E(at+': challenge.check: '+e.message);}}
    }catch(e){E(at+': sim threw: '+e.message+' ('+(e.stack||'').split('\n')[1]+')');}
  }
});

/* ---- coverage of the 23 syllabus sections ---- */
const cov=[];
PL.rooms.forEach(r=>{cov.push(r.id+':'+PL.roomDiscs(r.id).length+'d/'+PL.roomWords(r.id).length+'w');});
/* answer position balance */
if(nchecks>=12){const mx=Math.max.apply(null,ans),tot=ans.reduce((a,b)=>a+b,0);if(mx/tot>0.5)Wn('answer positions are unbalanced (the engine shuffles options anyway): '+ans.slice(0,4).join('/'));}

if(!quiet){
  console.log('words:',PL.wordList.length,' discoveries:',PL.discs.length,' authored checks:',nchecks,' content files:',contentFiles.join(', '));
  console.log('rooms (discoveries/words):',cov.join('  '));
}
const wr=quiet?warns.length:warns.length;
warns.slice(0,quiet?0:(process.argv.includes('--all')?99999:60)).forEach(w=>console.log('warn  '+w));
if(warns.length>60&&!quiet)console.log('warn  ... and '+(warns.length-60)+' more warnings');
errs.forEach(e=>console.log('ERROR '+e));
console.log((errs.length?'FAILED':'OK')+': '+errs.length+' errors, '+warns.length+' warnings');
process.exit(errs.length?1:0);
