/* LM-KIT v1 - shared kid-friendly basics for the Little Machines games.
   It NEVER renames, rewrites or deletes a game's saved data. */
(function(){
'use strict';
if(window.LM)return;
var CFG=window.LM_CONFIG||{};
var LM=window.LM={version:1,cfg:CFG,hidden:false};
function safe(f){try{return f();}catch(e){}}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;}

/* 1. SAVED-DATA SAFETY NET
   - keeps one untouched copy of each save the first time this version runs (small saves only)
   - if the browser's storage is ever full, the safety copies are dropped first so they can
     never stop a real save from working */
safe(function(){
  var S=window.localStorage,SUF='_backup_v1',_set=Storage.prototype.setItem;
  if(!S)return;
  Storage.prototype.setItem=function(k,v){
    try{return _set.call(this,k,v);}
    catch(e){
      if(this===S&&String(k).slice(-SUF.length)!==SUF){
        var freed=false;
        try{Object.keys(S).forEach(function(x){if(x.slice(-SUF.length)===SUF){S.removeItem(x);freed=true;}});}catch(_){}
        if(freed)return _set.call(this,k,v);
      }
      throw e;
    }
  };
  var exact=CFG.saveKeys||[],pre=CFG.savePrefixes||[],used=0;
  Object.keys(S).forEach(function(k){
    if(k.slice(-SUF.length)===SUF)return;
    var hit=exact.indexOf(k)>-1||pre.some(function(p){return k.indexOf(p)===0;});
    if(!hit)return;
    var raw=S.getItem(k);
    if(raw&&raw.length<=400000&&used+raw.length<=1200000&&S.getItem(k+SUF)===null){
      safe(function(){_set.call(S,k+SUF,raw);used+=raw.length;});
    }
  });
});

/* 2. AUDIO: every AudioContext goes through one gain node (global mute) and is
   suspended while the app is hidden (no sound from a background tab) */
var ctxs=[],muted=false;
if(CFG.mute)safe(function(){muted=localStorage.getItem('lmMute')==='1';});
safe(function(){
  var Base=window.AudioContext||window.webkitAudioContext;
  if(!Base)return;
  var W=function(){
    var c=arguments.length?new Base(arguments[0]):new Base();
    safe(function(){
      var real=c.destination,g=c.createGain();
      g.gain.value=muted?0:1;g.connect(real);
      Object.defineProperty(c,'destination',{configurable:true,get:function(){return g;}});
      c.__lmGain=g;
    });
    ctxs.push(c);
    return c;
  };
  W.prototype=Base.prototype;
  window.AudioContext=W;window.webkitAudioContext=W;
});
LM._ctxs=ctxs; /* exposed for testing */
LM.isMuted=function(){return muted;};
LM.setMuted=function(m){
  muted=!!m;
  safe(function(){localStorage.setItem('lmMute',muted?'1':'0');});
  ctxs.forEach(function(c){safe(function(){c.__lmGain.gain.setTargetAtTime(muted?0:1,c.currentTime,.02);});});
  if(LM.refreshMute)LM.refreshMute();
};

/* 3. PAUSE WHEN HIDDEN: sound stops and interval timers hold still while the tab/app is in the
   background; games can also listen for the 'lm:hidden' / 'lm:visible' events */
document.addEventListener('visibilitychange',function(){
  LM.hidden=document.hidden;
  ctxs.forEach(function(c){safe(function(){if(document.hidden||LM.paused)c.suspend();else c.resume();});});
  safe(function(){window.dispatchEvent(new Event(document.hidden?'lm:hidden':'lm:visible'));});
});
safe(function(){
  var si=window.setInterval;
  window.setInterval=function(fn,ms){
    if(typeof fn!=='function')return si.apply(window,arguments);
    var rest=Array.prototype.slice.call(arguments,2);
    return si.call(window,function(){if(document.hidden||LM.paused)return;return fn.apply(this,rest);},ms);
  };
});
/* while the "Back to Little Machines?" box is open, the game behind it freezes (frames and timers hold still, sound pauses) */
safe(function(){
  var raf=window.requestAnimationFrame;
  window.requestAnimationFrame=function(cb){
    return raf.call(window,function wrap(t){if(LM.paused){raf.call(window,wrap);return;}return cb(t);});
  };
});
LM.paused=false;
LM.setPaused=function(p){
  p=!!p;if(p===LM.paused)return;
  LM.paused=p;
  ctxs.forEach(function(c){safe(function(){if(p||document.hidden)c.suspend();else c.resume();});});
  safe(function(){window.dispatchEvent(new Event(p?'lm:modal-open':'lm:modal-close'));});
};

/* "last played" note for the hub's Continue button: one NEW key, never touches a game's own data */
safe(function(){
  var g=location.pathname.split('/').filter(Boolean)[0];
  if(g&&!/\.html?$/.test(g))localStorage.setItem('lmLast',JSON.stringify({g:g,t:Date.now()}));
});

/* 4. SMALL HELPERS FOR GAMES */
LM.read=function(k,d){try{var r=localStorage.getItem(k);return r==null?d:JSON.parse(r);}catch(e){return d;}};
LM.write=function(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
LM.download=function(name,text,mime){
  safe(function(){
    var b=new Blob([text],{type:mime||'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
  });
};

/* 5. "HOME" BUTTON (always asks first) AND, WHERE A GAME HAS NO SOUND BUTTON, A MUTE BUTTON */
function askLeave(){
  if(document.getElementById('lmLeave'))return;
  var o=el('div','lmOv'),card=el('div','lmCard');
  o.id='lmLeave';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');
  card.innerHTML='<h2>🏠 Back to Little Machines?</h2><p></p>';
  card.querySelector('p').textContent=CFG.leaveNote||'Your saved progress is kept.';
  var keep=el('button','lmBtn lmKeep','💚 Keep playing'),go=el('button','lmBtn lmGo','🏠 Yes, go home');
  keep.type='button';go.type='button';
  function close(){o.remove();LM.setPaused(false);}
  keep.onclick=close;
  go.onclick=function(){location.href=CFG.homeUrl||'/';};
  card.appendChild(keep);card.appendChild(go);o.appendChild(card);
  o.addEventListener('click',function(e){if(e.target===o)close();});
  o.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
  document.body.appendChild(o);LM.setPaused(true);keep.focus();
}

/* 6. SCREEN-READER NAMES for emoji-only buttons */
var ICON={'🔊':'Sound','🔇':'Sound','⏸':'Pause','▶':'Play','✕':'Close','✖':'Close','❌':'Close',
  '↩':'Undo','↪':'Redo','➕':'Zoom in','➖':'Zoom out','🏠':'Home','📷':'Change camera view',
  '🗑':'Delete','✏':'Rename','✅':'Done','🔄':'Turn','↺':'Start over'};
function nameOf(b){
  if(b.hasAttribute('aria-label')||b.getAttribute('aria-labelledby'))return;
  var t=(b.textContent||'').replace(/\s+/g,' ').trim();
  if(!t){if(b.title)b.setAttribute('aria-label',b.title);return;}
  if(/[A-Za-z0-9]/.test(t))return;
  var k=t.replace(/️/g,''),first=Array.from(k)[0];
  var n=ICON[k]||ICON[first]||b.title;
  if(n)b.setAttribute('aria-label',n);
}
function labelIn(n){
  if(n.nodeType!==1)return;
  if(n.tagName==='BUTTON')nameOf(n);
  var bs=n.querySelectorAll?n.querySelectorAll('button'):[];
  for(var i=0;i<bs.length;i++)nameOf(bs[i]);
}

function ready(f){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',f);else f();}
ready(function(){
  var b=document.body;if(!b)return;
  if(CFG.home!==false){
    var h=el('button','','🏠');h.id='lmHome';h.type='button';
    h.setAttribute('aria-label','Back to Little Machines');h.title='Back to Little Machines';
    if(CFG.homeStyle)h.style.cssText+=CFG.homeStyle;
    h.addEventListener('click',askLeave);b.appendChild(h);
  }
  if(CFG.mute){
    var m=el('button','','');m.id='lmMute';m.type='button';
    if(CFG.muteStyle)m.style.cssText+=CFG.muteStyle;
    LM.refreshMute=function(){
      m.textContent=muted?'🔇':'🔊';
      m.setAttribute('aria-label',muted?'Sound is off. Tap to turn on':'Sound is on. Tap to turn off');
    };
    m.addEventListener('click',function(){LM.setMuted(!muted);});
    LM.refreshMute();b.appendChild(m);
  }
  labelIn(b);
  safe(function(){
    new MutationObserver(function(ms){ms.forEach(function(mu){for(var i=0;i<mu.addedNodes.length;i++)labelIn(mu.addedNodes[i]);});})
      .observe(b,{childList:true,subtree:true});
  });
});
})();
