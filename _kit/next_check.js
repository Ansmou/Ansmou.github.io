/* Physics Lab "next" preview: headless checker for episode files.
   node next_check.js ep-dt.js [ep-accel.js ...]        (files are in physics-lab/js)
   node next_check.js --all                              (every ep-*.js)
   Loads core, simlib, art, brain with browser stubs, then each episode file and:
     1. checks the episode's content (brain.js NEXT.checkEpisode)
     2. runs the toy: presses every stepper end and button, runs the clock, draws every frame, toggles every toggle
        and fails on any exception, on text smaller than 17px, on a toy that never calls api.ran()  */
'use strict';
var fs=require('fs'),path=require('path'),vm=require('vm');
var DIR=process.env.NEXT_JS||'C:/Users/ansar/Documents/Ansarmou git work/physics-lab/js';
var args=process.argv.slice(2),quiet=args.indexOf('--quiet')>-1;
var files=args.filter(function(a){return a[0]!=='-';});
if(args.indexOf('--all')>-1)files=fs.readdirSync(DIR).filter(function(f){return /^ep-.*\.js$/.test(f);});
if(!files.length){console.log('usage: node next_check.js ep-file.js ... | --all');process.exit(2);}

function noop(){}
var fonts=[];
function stubCtx(){
  var store={};
  return new Proxy(store,{
    get:function(t,k){
      if(k==='measureText')return function(s){return {width:String(s).length*9};};
      if(k==='createLinearGradient'||k==='createRadialGradient')return function(){return {addColorStop:noop};};
      if(k==='canvas')return {width:1040,height:680};
      if(k in t)return t[k];
      return noop;
    },
    set:function(t,k,v){if(k==='font')fonts.push(String(v));t[k]=v;return true;}
  });
}
function stubEl(){
  var e={style:{},classList:{add:noop,remove:noop,toggle:noop,contains:function(){return false;}},children:[],innerHTML:'',textContent:'',onclick:null,
    appendChild:function(c){e.children.push(c);return c;},querySelector:function(){return stubEl();},querySelectorAll:function(){return [stubEl(),stubEl()];},
    setAttribute:noop,addEventListener:noop,getContext:function(){return stubCtx();}};
  return e;
}
global.window=global;
global.addEventListener=noop;
global.document={getElementById:function(){return null;},createElement:function(){return stubEl();},addEventListener:noop,body:stubEl(),createTreeWalker:function(){return {nextNode:function(){return null;}};}};
var mem={};global.localStorage={getItem:function(k){return k in mem?mem[k]:null;},setItem:function(k,v){mem[k]=String(v);},removeItem:function(k){delete mem[k];}};
global.navigator={};global.performance={now:function(){return Date.now();}};
global.Image=function(){this.complete=false;this.naturalWidth=0;};
global.SFX=new Proxy({},{get:function(t,k){if(k==='engine')return function(){return {set:noop,stop:noop};};return noop;}});

function load(f){vm.runInThisContext(fs.readFileSync(path.join(DIR,f),'utf8'),{filename:f});}
['core.js','simlib.js','art.js','brain.js'].forEach(load);
PL.ctx=stubCtx();
/* a tiny word-registry check needs the words each episode file defines */
var fails=0,total=0;
function fail(m){fails++;console.log('  FAIL '+m);}

/* load EVERY episode file first (in the order index.html uses), so a word from any chapter exists when another chapter is checked */
var allEp=fs.readdirSync(DIR).filter(function(f){return /^ep-.*\.js$/.test(f);}).sort(),order=[],byFile={};
try{var ih=fs.readFileSync(path.join(DIR,'..','index.html'),'utf8'),re=/js\/(ep-[^"'?]+\.js)/g,mm;while((mm=re.exec(ih)))if(allEp.indexOf(mm[1])>=0&&order.indexOf(mm[1])<0)order.push(mm[1]);}catch(e){}
allEp.forEach(function(f){if(order.indexOf(f)<0)order.push(f);});
order.forEach(function(f){var b0=NEXT.episodes.length;try{load(f);byFile[f]={eps:NEXT.episodes.slice(b0)};}catch(e){byFile[f]={err:e.message,eps:[]};}});
files.forEach(function(f){
  var bf=byFile[f];if(!bf){fail(f+': file not found in '+DIR);return;}
  if(bf.err){fail(f+': could not load: '+bf.err);return;}
  bf.eps.forEach(function(d){
    total++;if(!quiet)console.log('episode '+d.id+'  ('+f+')');
    var probs=NEXT.checkEpisode(d,PL.words);probs.forEach(fail);
    /* ---- the toy ---- */
    var ctrls={steppers:[],buttons:[],toggles:[]},ran=0,runInfo=[],sayCount=0;
    var api={state:{},tickFn:null,drawFn:null,ptr:null,canvas:{width:1040,height:680},ctx:PL.ctx,cleanup:null,
      onTick:function(fn){this.tickFn=fn;},onDraw:function(fn){this.drawFn=fn;},onPointer:function(h){this.ptr=h;},
      say:function(){sayCount++;},ran:function(i){ran++;runInfo.push(i);},
      stepper:function(label,min,max,v0,cb){ctrls.steppers.push({label:label,min:min,max:max,v0:v0,cb:cb});return stubEl();},
      button:function(label,cb){ctrls.buttons.push({label:label,cb:cb});return stubEl();},
      toggle:function(label,cb){ctrls.toggles.push({label:label,cb:cb});return stubEl();}};
    try{d.toy(api);}catch(e){fail(d.id+': toy() threw '+e.message);return;}
    if(typeof api.tickFn!=='function'||typeof api.drawFn!=='function'){fail(d.id+': toy must call api.onTick and api.onDraw');return;}
    if(!ctrls.buttons.length)fail(d.id+': toy needs at least one button (for example a GO button)');
    if(ctrls.steppers.length+ctrls.buttons.length+ctrls.toggles.length>8)fail(d.id+': too many controls ('+(ctrls.steppers.length+ctrls.buttons.length+ctrls.toggles.length)+'): keep it to 8 or fewer');
    fonts.length=0;
    function run(sec){try{for(var i=0;i<sec*30;i++){api.tickFn(1/30);if(i%3===0)api.drawFn();}}catch(e){fail(d.id+': '+e.message+' | '+(e.stack||'').split('\n')[1]);return false;}return true;}
    var ok=run(1);
    ok=ok&&(function(){
      /* each stepper to both ends, then every button, running the clock after each; toggles on, run, off */
      for(var s=0;s<ctrls.steppers.length;s++){var st=ctrls.steppers[s];try{st.cb(st.max,1);st.cb(st.min,-1);st.cb(st.v0,1);}catch(e){fail(d.id+': stepper "'+st.label+'" threw '+e.message);return false;}if(!run(1))return false;}
      for(var b=0;b<ctrls.buttons.length;b++){try{ctrls.buttons[b].cb();}catch(e){fail(d.id+': button "'+ctrls.buttons[b].label+'" threw '+e.message);return false;}if(!run(9))return false;}
      for(var t=0;t<ctrls.toggles.length;t++){try{ctrls.toggles[t].cb(true);}catch(e){fail(d.id+': toggle threw '+e.message);return false;}if(!run(2))return false;try{ctrls.toggles[t].cb(false);}catch(e){}}
      /* a second pass with every stepper at its maximum, then its minimum, pressing every button */
      [1,0].forEach(function(hi){ctrls.steppers.forEach(function(st){st.cb(hi?st.max:st.min,hi?1:-1);});ctrls.buttons.forEach(function(bt){bt.cb();run(9);});});
      return true;})();
    if(ok&&!ran)fail(d.id+': the toy never called api.ran() after its buttons were pressed and 9 seconds passed');
    var small=fonts.map(function(x){var m=/(\d+(?:\.\d+)?)px/.exec(x);return m?+m[1]:99;}).filter(function(n){return n<17;});
    if(small.length)fail(d.id+': canvas text smaller than 17px was drawn ('+small.slice(0,3).join(', ')+'px)');
    if(api.cleanup)try{api.cleanup();}catch(e){fail(d.id+': cleanup threw '+e.message);}
    if(!quiet)console.log('  toy: '+ctrls.steppers.length+' steppers, '+ctrls.buttons.length+' buttons, '+ctrls.toggles.length+' toggles, ran() x'+ran+', turn '+(d.turn||[]).length+', recall '+(d.recall||[]).length+', words '+(d.words||[]).length);
  });
});
if(NEXT.errs.length)NEXT.errs.forEach(function(e){fail('registry: '+e);});
if(PL.errs.length)PL.errs.forEach(function(e){fail('PL: '+e);});
console.log(fails?('FAILED: '+fails+' problem(s) in '+total+' episode(s)'):('OK: '+total+' episode(s) passed'));
process.exit(fails?1:0);
