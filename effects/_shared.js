/* ============================================================
   Vibe Coding 特效台 · 公共脚本（零依赖）
   - 全屏按钮 / 返回
   - 被 PPT 以 iframe 嵌入时：方向键转发给父页面翻页
   - 父页面 fx-pause / fx-resume 生命周期（切走幻灯片时暂停）
   - FX.confetti 彩带 / FX.toast / FX.store
   ============================================================ */
(function(){
  'use strict';
  var IN_IFRAME = window.parent !== window;
  var FX = window.FX = {
    inIframe: IN_IFRAME,
    paused: false,
    _pauseCbs: [], _resumeCbs: [],
    onPause: function(fn){ this._pauseCbs.push(fn); },
    onResume: function(fn){ this._resumeCbs.push(fn); }
  };
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  FX.reducedMotion = prefersReduced;

  /* ---------- 全屏 ---------- */
  function toggleFullscreen(){
    var el = document.documentElement;
    if(!document.fullscreenElement){
      (el.requestFullscreen || el.webkitRequestFullscreen || function(){}).call(el);
    }else{
      (document.exitFullscreen || document.webkitExitFullscreen || function(){}).call(document);
    }
  }
  FX.fullscreen = toggleFullscreen;
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-fx-fullscreen]');
    if(b){ e.preventDefault(); toggleFullscreen(); }
  });
  document.addEventListener('fullscreenchange', function(){
    document.querySelectorAll('[data-fx-fullscreen]').forEach(function(b){
      b.innerHTML = document.fullscreenElement ? '⛶ 退出全屏' : '⛶ 全屏';
    });
  });

  /* ---------- 键盘桥接：iframe 内按翻页键 → 通知父 deck ---------- */
  if(IN_IFRAME){
    var navKeys = {ArrowRight:1,ArrowDown:1,PageDown:1,ArrowLeft:-1,ArrowUp:-1,PageUp:-1};
    window.addEventListener('keydown', function(e){
      var t = e.target;
      if(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t && t.isContentEditable) return;
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      var dir = navKeys[e.key];
      if(dir){ e.preventDefault(); window.parent.postMessage({type:'deck-nav', dir:dir}, '*'); }
    });
  }

  /* ---------- 父页面生命周期消息 ---------- */
  window.addEventListener('message', function(e){
    if(e.data && e.data.type === 'fx-pause' && !FX.paused){
      FX.paused = true; FX._pauseCbs.forEach(function(fn){ try{fn();}catch(_){} });
    }
    if(e.data && e.data.type === 'fx-resume' && FX.paused){
      FX.paused = false; FX._resumeCbs.forEach(function(fn){ try{fn();}catch(_){} });
    }
  });
  document.addEventListener('visibilitychange', function(){
    if(document.hidden){ FX.paused = true; FX._pauseCbs.forEach(function(fn){try{fn();}catch(_){}}); }
    else if(!IN_IFRAME){ FX.paused = false; FX._resumeCbs.forEach(function(fn){try{fn();}catch(_){}}); }
  });

  /* ---------- Toast ---------- */
  FX.toast = function(msg, ms){
    var el = document.querySelector('.fx-toast');
    if(!el){
      el = document.createElement('div');
      el.className = 'fx-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function(){ el.classList.remove('show'); }, ms || 1800);
  };

  /* ---------- localStorage JSON 存储 ---------- */
  FX.store = {
    get: function(k, def){
      try{ var v = localStorage.getItem('fx:'+k); return v ? JSON.parse(v) : (def===undefined?null:def); }
      catch(_){ return def===undefined?null:def; }
    },
    set: function(k, v){ try{ localStorage.setItem('fx:'+k, JSON.stringify(v)); }catch(_){} },
    del: function(k){ try{ localStorage.removeItem('fx:'+k); }catch(_){} }
  };

  /* ---------- 工具 ---------- */
  FX.rand = function(a, b){ return a + Math.random()*(b-a); };
  FX.randInt = function(a, b){ return Math.floor(a + Math.random()*(b-a+1)); };
  FX.pick = function(arr){ return arr[Math.floor(Math.random()*arr.length)]; };
  FX.lerp = function(a,b,t){ return a+(b-a)*t; };

  /* ---------- 彩带 / 粒子庆祝 ---------- */
  var ACCENT = ['#5ef2c6','#7aa2ff','#c984ff','#ffd27a','#ff8ab0','#ffffff'];
  FX.confetti = function(opts){
    if(prefersReduced) return;
    opts = opts || {};
    var dur = opts.duration || 2200;
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;z-index:90;pointer-events:none';
    var dpr = Math.min(window.devicePixelRatio||1, 2);
    function resize(){ canvas.width = innerWidth*dpr; canvas.height = innerHeight*dpr; }
    resize(); window.addEventListener('resize', resize);
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    var W = innerWidth, H = innerHeight;
    var parts = [];
    var count = opts.count || 160;
    var origin = opts.x !== undefined ? {x:opts.x, y:opts.y||0} : null;
    for(var i=0;i<count;i++){
      var ang = origin ? FX.rand(-Math.PI*0.85, -Math.PI*0.15) : FX.rand(0, Math.PI*2);
      var spd = origin ? FX.rand(7, 15) : FX.rand(3, 8);
      parts.push({
        x: origin ? origin.x : FX.rand(0, W),
        y: origin ? origin.y : FX.rand(-H*0.2, 0),
        vx: Math.cos(ang)*spd,
        vy: origin ? Math.sin(ang)*spd : FX.rand(2,5),
        w: FX.rand(6,12), h: FX.rand(8,16),
        color: FX.pick(opts.colors||ACCENT),
        rot: FX.rand(0,Math.PI*2), vr: FX.rand(-.25,.25),
        shape: Math.random()<.3 ? 'circle' : 'rect'
      });
    }
    var start = performance.now(), raf = 0, running = true;
    function frame(now){
      if(!running) return;
      var t = (now-start)/dur;
      ctx.clearRect(0,0,W,H);
      for(var i=0;i<parts.length;i++){
        var p = parts[i];
        p.vy += 0.22; p.vx *= .992;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if(t > .75) ctx.globalAlpha = Math.max(0, 1-(t-.75)/.25);
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        if(p.shape==='circle'){ ctx.beginPath(); ctx.arc(0,0,p.w/2,0,7); ctx.fill(); }
        else ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if(t < 1) raf = requestAnimationFrame(frame);
      else stop();
    }
    function stop(){
      running = false; cancelAnimationFrame(raf);
      canvas.remove(); window.removeEventListener('resize', resize);
    }
    FX._confettiStop = stop;
    raf = requestAnimationFrame(frame);
    return stop;
  };

  /* ---------- 统一顶栏注入（页面 body 标签上写 data-fx-title 即可） ---------- */
  document.addEventListener('DOMContentLoaded', function(){
    if(document.querySelector('.fx-topbar')) return;
    var title = document.body.getAttribute('data-fx-title');
    if(!title) return;
    var sub = document.body.getAttribute('data-fx-sub') || 'Vibe Coding 特效台';
    var bar = document.createElement('div');
    bar.className = 'fx-topbar';
    bar.innerHTML =
      '<a class="fx-back" href="index.html" title="返回特效台">← 返回</a>' +
      '<div class="fx-title">'+title+'<small>'+sub+'</small></div>' +
      '<span class="fx-spacer"></span>' +
      '<span class="fx-badge">纯 HTML · 无依赖 · 离线可跑</span>' +
      '<button class="fx-iconbtn" data-fx-fullscreen type="button">⛶ 全屏</button>';
    document.body.insertBefore(bar, document.body.firstChild);
  });
})();
