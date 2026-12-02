/* 传讯 · 核心：数据层 / IndexedDB 写队列 / 懒加载路由 / 主屏 / 解锁 */
(function(){
  'use strict';

  var DB_NAME = 'chuanxun_db', DB_VER = 1, STORE = 'kv', STATE_KEY = 'state';
  var OLD_KEY = 'chuanxun.modern.v3', MIRROR_KEY = 'chuanxun.mirror.v1';
  var MAX_PAGES = 8, PER_PAGE = 8, LONG_PRESS_MS = 1000;
  var $ = function(id){ return document.getElementById(id); };
  var screen = $('screen'), lockView = $('lockView'), homeView = $('homeView');
  var homePager = $('homePager'), homePages = $('homePages');

  var DEFAULT_SVG = '<svg class="ph" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.6-3.7 3.4-5.8 7.2-5.8s6.6 2.1 7.2 5.8Z"/></svg>';
  function S(inner){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'; }

  /* ---------- 应用表 ---------- */
  var APPS = {
    msg:      { name:'传讯',   cls:'ic-dark',  svg:S('<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.7-.8L3.5 21l1.8-5.1a8.5 8.5 0 1 1 15.2-4.4Z"/>') },
    contacts: { name:'通讯录', cls:'ic-white', svg:S('<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="2.6"/><path d="M8 17c0-2.2 1.8-3.6 4-3.6s4 1.4 4 3.6"/>') },
    cards:    { name:'字卡库', cls:'ic-pale',  svg:S('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h10M7 13.5h7"/>') },
    photo:    { name:'相册',   cls:'ic-light', svg:S('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 4.5-4.5 3.5 3.5 3-3 5 5"/>') },
    set:      { name:'设置',   cls:'ic-mid',   svg:S('<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="2" fill="currentColor" stroke="none"/>') },
    group:    { name:'加群聊', cls:'ic-dark',  svg:S('<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><path d="M17 8v6M14 11h6"/>') },
    moments:  { name:'朋友圈', cls:'ic-white', svg:S('<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>') },
    music:    { name:'音乐',   cls:'ic-mid',   svg:S('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>') },
    mail:     { name:'信箱',   cls:'ic-light', svg:S('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>') },
    mood:     { name:'心情',   cls:'ic-pale',  svg:S('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><circle cx="9" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9.5" r="1" fill="currentColor" stroke="none"/>') },
    favorite: { name:'收藏',   cls:'ic-white', svg:S('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>') },
    calendar: { name:'日历',   cls:'ic-light', svg:S('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>') },
    taphone:  { name:'ta的手机', cls:'ic-dark', svg:S('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4M11 19h2"/>') },
    clock:    { name:'时钟',   cls:'ic-mid',   svg:S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>') },
    anniversary:{ name:'纪念日', cls:'ic-pale', svg:S('<path d="M4 6h16v3H4zM6 9v11h12V9M12 9v11"/><path d="M12 6c-2-2-4-2-4 0M12 6c2-2 4-2 4 0"/>') },
    memoir:   { name:'回忆录', cls:'ic-white', svg:S('<path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 13h8M8 16h5"/>') },
    notes:    { name:'笔记',   cls:'ic-light', svg:S('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>') },
    location: { name:'位置',   cls:'ic-pale',  svg:S('<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>') },
    market:   { name:'集市',   cls:'ic-mid',   svg:S('<path d="M4 9h16l-1 11H5z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>') },
    weather:  { name:'天气',   cls:'ic-white', svg:S('<circle cx="8" cy="8" r="3"/><path d="M17.5 19H7a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.3A3.5 3.5 0 0 1 17.5 19Z"/>') }
  };
  var ALL_IDS = Object.keys(APPS);
  var DOCK_IDS = ['msg','contacts','cards','set'];
  var FIRST_IDS = ['msg','contacts','cards','photo','set','group','moments','music',
                   'mail','mood','favorite','calendar','taphone','clock','anniversary','memoir',
                   'notes','location','market','weather'];

  var FEATURES = {
    group:      { desc:'把想一起说话的人放进同一个房间。这里先留一个位置，随时可以记下要拉的群。', seed:['想建一个只有我们几个的群','等大家都有空再拉'] },
    music:      { desc:'一起听过的歌，和当时没说出口的话。', seed:['那首 repeating 了一整晚的歌','下次见面放给你听'] },
    mail:       { desc:'慢一点的信，写长一点也没关系。', seed:['一封还没寄出的信','等天晴了再写结尾'] },
    mood:       { desc:'今天的天气在心里是什么样，记一笔就好。', seed:['平静','有一点想你'] },
    favorite:   { desc:'舍不得划走的字句，收进这里。', seed:['「不急着回也没关系」','那句晚安'] },
    calendar:   { desc:'把日子摊开看，哪些天要留出来。', seed:['留一个空白的周末','那天不安排别的事'] },
    taphone:    { desc:'ta 那台机器的这一面：名字、头像，和这里所有只属于本机的记录。', seed:['设备：本机镜像','连接：一直在线'] },
    clock:      { desc:'不催人的时间，只显示此刻。', seed:['慢一点也没关系'] },
    anniversary:{ desc:'值得被记住的日子，记下来就不会忘。', seed:['第一次说上话的那天','约定好的那天'] },
    memoir:     { desc:'把片段按时间收好，往后翻仍能对上。', seed:['那天的梧桐落了一地','后来我们都没再提'] },
    notes:      { desc:'随手记，不分类，也不要求完整。', seed:['记得买那本笔记本','想到什么先写下来'] },
    location:   { desc:'去过的地方，和还想一起去的地方。', seed:['路口那家小店','还没一起看过的海'] },
    market:     { desc:'想淘点什么、想留点什么，先记在这里。', seed:['一张旧唱片','一只缺了口的杯子'] },
    weather:    { desc:'示例占位，没有接入实时天气服务；你可以自己记下今天的天气。', seed:['今天风很好','夜里可能会凉'] }
  };

  var SYMBOLS = ['✓','○','●','△','▢','＋','－','×','÷','↗','∞','·'];
  var REPLY = ['收到。','在。','好。','嗯，我在听。','慢慢说，不急。','我看见了。'];
  var WEEK = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function nowHM(d){ d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function tick(){
    var d = new Date();
    $('sbTime').textContent = nowHM(d);
    $('bigClock').innerHTML = pad(d.getHours()) + '<span class="colon">:</span>' + pad(d.getMinutes());
    var date = (d.getMonth() + 1) + '月' + d.getDate() + '日';
    $('lockDate').textContent = date + ' · ' + WEEK[d.getDay()];
    $('widgetDate').textContent = date;
  }
  tick(); setInterval(tick, 20000);

  /* ---------- 数据结构 ---------- */
  function emptyPage(){ var p = []; for(var i=0;i<PER_PAGE;i++) p.push(null); return p; }
  function defaultLayout(){
    var out = [];
    for(var i=0;i<FIRST_IDS.length;i+=PER_PAGE){
      var row = FIRST_IDS.slice(i, i+PER_PAGE);
      while(row.length < PER_PAGE) row.push(null);
      out.push(row);
    }
    return out;
  }
  function normalizeLayout(pages){
    if(!Array.isArray(pages) || !pages.length) return defaultLayout();
    var out = pages.slice(0, MAX_PAGES).map(function(p){
      var row = Array.isArray(p) ? p.slice(0, PER_PAGE).map(function(id){ return APPS[id] ? id : null; }) : emptyPage();
      while(row.length < PER_PAGE) row.push(null);
      return row;
    });
    while(out.length < 3) out.push(emptyPage());
    var seen = {};
    out.forEach(function(p){ p.forEach(function(id){ if(id) seen[id] = true; }); });
    ALL_IDS.forEach(function(id){
      if(seen[id]) return;
      var placed = false;
      for(var i=0;i<out.length && !placed;i++){
        for(var j=0;j<PER_PAGE;j++){ if(!out[i][j]){ out[i][j] = id; placed = true; break; } }
      }
      if(!placed && out.length < MAX_PAGES){ var np = emptyPage(); np[0] = id; out.push(np); }
    });
    return out;
  }
  function defaults(){
    return { name:'ta', avatar:null, autoReply:false, messages:[], cards:[],
             layout:defaultLayout(), extras:{}, moments:{ cover:null, posts:[] } };
  }
  function normalizeMoments(m, extras){
    var out = { cover:null, posts:[] };
    if(m && typeof m === 'object'){
      if(typeof m.cover === 'string' && m.cover.indexOf('data:image/') === 0) out.cover = m.cover;
      if(Array.isArray(m.posts)){
        out.posts = m.posts.filter(function(p){ return p && typeof p.text === 'string'; }).map(function(p){
          return {
            id: p.id || ('p' + Math.random().toString(36).slice(2,9)),
            by: p.by === 'them' ? 'them' : 'me',
            text: String(p.text).slice(0, 1000),
            images: Array.isArray(p.images) ? p.images.filter(function(x){ return typeof x === 'string' && x.indexOf('data:image/') === 0; }).slice(0,9) : [],
            created: typeof p.created === 'number' ? p.created : Date.now(),
            likes: Array.isArray(p.likes) ? p.likes.filter(function(x){ return x === 'me' || x === 'them'; }) : [],
            comments: Array.isArray(p.comments) ? p.comments.filter(function(c){ return c && typeof c.text === 'string'; }).map(function(c){
              return { by:c.by === 'them' ? 'them' : 'me', text:String(c.text).slice(0,300), created: typeof c.created === 'number' ? c.created : Date.now() };
            }) : []
          };
        });
      }
    }
    // 旧版「朋友圈」记录迁移成动态
    if(!out.posts.length && extras && Array.isArray(extras.moments)){
      out.posts = extras.moments.filter(function(x){ return x && typeof x.text === 'string'; }).map(function(x){
        return { id:'p' + Math.random().toString(36).slice(2,9), by:'me', text:String(x.text), images:[], created:Date.now(), likes:[], comments:[] };
      });
    }
    return out;
  }
  function normalize(d){
    var base = defaults();
    if(!d || typeof d !== 'object') return base;
    var extras = {};
    if(d.extras && typeof d.extras === 'object'){
      Object.keys(d.extras).forEach(function(k){
        if(Array.isArray(d.extras[k])) extras[k] = d.extras[k].filter(function(x){ return x && typeof x.text === 'string'; });
      });
    }
    return {
      name: typeof d.name === 'string' && d.name ? d.name : base.name,
      avatar: (typeof d.avatar === 'string' && d.avatar.indexOf('data:image/') === 0) ? d.avatar : null,
      autoReply: !!d.autoReply,
      messages: Array.isArray(d.messages) ? d.messages.filter(function(m){ return m && typeof m.text === 'string' && (m.from === 'me' || m.from === 'them'); }) : [],
      cards: Array.isArray(d.cards) ? d.cards.filter(function(c){ return c && typeof c.text === 'string'; }) : [],
      layout: Array.isArray(d.layout) ? normalizeLayout(d.layout) : base.layout,
      extras: extras,
      moments: normalizeMoments(d.moments, extras)
    };
  }

  /* ---------- IndexedDB：大容量 + 串行写队列（每次变更立即落盘，1 秒内必写入） ---------- */
  var dbPromise = null;
  function openDB(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise(function(resolve, reject){
      if(!window.indexedDB){ reject(new Error('no-idb')); return; }
      var req;
      try{ req = indexedDB.open(DB_NAME, DB_VER); }catch(e){ reject(e); return; }
      req.onupgradeneeded = function(){
        var db = req.result;
        if(!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath:'k' });
      };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error || new Error('idb-open')); };
    });
    return dbPromise;
  }
  function idbGet(){
    return openDB().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE, 'readonly');
        var r = tx.objectStore(STORE).get(STATE_KEY);
        r.onsuccess = function(){ resolve(r.result ? r.result.v : null); };
        r.onerror = function(){ reject(r.error); };
      });
    });
  }
  function idbPut(v){
    return openDB().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({ k:STATE_KEY, v:v });
        tx.oncomplete = function(){ resolve(); };
        tx.onerror = function(){ reject(tx.error); };
      });
    });
  }
  function loadSync(){
    try{
      var raw = localStorage.getItem(MIRROR_KEY) || localStorage.getItem(OLD_KEY);
      if(raw) return normalize(JSON.parse(raw));
    }catch(e){}
    return defaults();
  }
  var writeChain = Promise.resolve();
  function save(){
    var snap;
    try{ snap = JSON.parse(JSON.stringify(state.data)); }catch(e){ return writeChain; }
    // 轻量镜像：秒开用，大图与多图交给 IndexedDB
    try{
      var mirror = JSON.parse(JSON.stringify(snap));
      if(mirror.avatar && mirror.avatar.length > 1000000) mirror.avatar = null;
      if(mirror.moments){
        if(mirror.moments.cover && mirror.moments.cover.length > 1000000) mirror.moments.cover = null;
        mirror.moments.posts = mirror.moments.posts.map(function(p){
          var q = JSON.parse(JSON.stringify(p)); q.images = []; return q;
        });
      }
      localStorage.setItem(MIRROR_KEY, JSON.stringify(mirror));
    }catch(e){}
    writeChain = writeChain
      .then(function(){ return idbPut(snap); })
      .catch(function(){ return idbPut(snap); })
      .catch(function(){ try{ localStorage.setItem(OLD_KEY, JSON.stringify(snap)); }catch(e){} });
    return writeChain;
  }
  function storageEstimate(cb){
    if(!navigator.storage || !navigator.storage.estimate){ cb('IndexedDB · 大容量'); return; }
    navigator.storage.estimate().then(function(e){
      var mb = function(n){ return n >= 1024*1024*1024 ? (n/1024/1024/1024).toFixed(1) + ' GB' : (n/1024/1024).toFixed(1) + ' MB'; };
      cb('已用 ' + mb(e.usage || 0) + ' / 约 ' + mb(e.quota || 0));
    }).catch(function(){ cb('IndexedDB · 已启用'); });
  }

  var state = { data: loadSync(), unlocked:false, page:0, featureId:null };
  function avatarHTML(cls){ return '<div class="avatar ' + (cls || '') + '" data-avatar>' + DEFAULT_SVG + '</div>'; }
  function lastMsg(){ var m = state.data.messages; return m.length ? m[m.length-1] : null; }
  function extrasOf(id){
    if(!Array.isArray(state.data.extras[id])) state.data.extras[id] = [];
    return state.data.extras[id];
  }

  var toastTimer;
  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 1900);
  }
  function paintNames(){
    document.querySelectorAll('[data-name]').forEach(function(el){ el.textContent = state.data.name; });
    $('lockNotify').innerHTML = '<span class="mark"></span><div>与 ' + esc(state.data.name) + ' 的对话<br><span>轻触上滑，继续聊</span></div>';
  }
  function paintAvatars(){
    var url = state.data.avatar;
    document.querySelectorAll('[data-avatar]').forEach(function(el){
      var ph = el.querySelector('.ph');
      el.classList.toggle('has-photo', !!url);
      if(url){
        el.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
        el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center';
        if(ph) ph.style.display = 'none';
      }else{ el.style.backgroundImage = ''; if(ph) ph.style.display = ''; }
    });
  }

  /* ---------- 懒加载 + 懒渲染路由 ---------- */
  window.CX_MODULES = window.CX_MODULES || {};
  var ROUTES = {
    listView:     { file:'chat',      z:30 },
    chatView:     { file:'chat',      z:40, keepAlive:true },
    contactsView: { file:'contacts',  z:42 },
    cardsView:    { file:'cards',     z:43 },
    settingsView: { file:'settings',  z:44 },
    nameView:     { file:'settings',  z:46 },
    aboutView:    { file:'settings',  z:46 },
    featureView:  { file:'features',  z:45 },
    momentsView:  { file:'moments',   z:45 }
  };
  var views = {};
  var filePromises = {};
  function loadFile(name){
    if(filePromises[name]) return filePromises[name];
    filePromises[name] = new Promise(function(resolve, reject){
      var s = document.createElement('script');
      s.src = 'js/' + name + '.js';
      s.onload = function(){ resolve(); };
      s.onerror = function(){ delete filePromises[name]; reject(new Error('加载失败')); };
      document.head.appendChild(s);
    });
    return filePromises[name];
  }
  function viewState(id){ return views[id] || (views[id] = { mounted:false, mod:null, token:0, active:false }); }

  function openApp(id, params){
    var el = $(id), cfg = ROUTES[id]; if(!el || !cfg) return;
    var v = viewState(id), token = ++v.token;
    function proceed(mod){
      if(token !== v.token) return;
      if(!cfg.keepAlive || !v.mounted){
        if(v.mod && v.mod.unmount) v.mod.unmount(ctx, el);
        el.innerHTML = '';
        v.mod = mod;
        mod.mount(ctx, el, params || {});
        v.mounted = true;
      }else{
        v.mod = mod;
        if(mod.onShow) mod.onShow(ctx, el, params || {});
      }
      el.classList.add('active'); v.active = true;
    }
    if(cfg.keepAlive && v.mounted && v.mod){ proceed(v.mod); return; }
    if(!v.mounted) el.innerHTML = '<div class="view-loading">加载中…</div>';
    loadFile(cfg.file).then(function(){
      if(token !== v.token) return;
      var mod = window.CX_MODULES[id];
      if(mod) proceed(mod);
      else el.innerHTML = '<div class="view-loading">加载失败，返回重试</div>';
    }).catch(function(){
      if(token !== v.token) return;
      el.innerHTML = '<div class="view-loading">加载失败，返回重试</div>';
    });
  }
  function closeApp(id){
    var el = $(id), cfg = ROUTES[id]; if(!el) return;
    el.classList.remove('active');
    var v = views[id];
    if(v){ v.token++; v.active = false; }
    if(!cfg || cfg.keepAlive || !v || !v.mounted) return;
    if(v.mod && v.mod.onHide) v.mod.onHide(ctx, el);
    if(v.mod && v.mod.unmount) v.mod.unmount(ctx, el);
    el.innerHTML = '';
    v.mounted = false; v.mod = null;
  }
  function closeAllApps(){
    Object.keys(ROUTES).forEach(function(id){ closeApp(id); });
  }
  function closeTop(){
    var best = null, bz = -1;
    Object.keys(ROUTES).forEach(function(id){
      var v = views[id];
      if(v && v.active && ROUTES[id].z > bz){ bz = ROUTES[id].z; best = id; }
    });
    if(best){ closeApp(best); return true; }
    return false;
  }
  function goHome(){ closeAllApps(); homeView.classList.add('active'); goPage(state.page); }
  function openList(){ if(isLocked()) return; openApp('listView'); }
  function openChat(){
    if(isLocked()) return;
    openApp('listView');
    openApp('chatView');
  }
  function refreshMounted(){
    paintNames(); paintAvatars();
    Object.keys(views).forEach(function(id){
      var v = views[id];
      if(v && v.mounted && v.mod && v.mod.refresh) v.mod.refresh(ctx, $(id));
    });
  }

  /* ---------- 主屏：渲染 / 分页 / 长按 1 秒拖动 ---------- */
  function iconHTML(id){
    var a = APPS[id]; if(!a) return '';
    var badge = (id === 'msg') ? '<span class="badge hide">0</span>' : '';
    return '<button class="icon" data-act="' + id + '"><span class="icon-box ' + a.cls + '">' + a.svg + badge + '</span><span class="icon-label">' + a.name + '</span></button>';
  }
  function renderHome(){
    var layout = state.data.layout;
    if(state.page >= layout.length) state.page = layout.length - 1;
    if(state.page < 0) state.page = 0;
    homePages.innerHTML = layout.map(function(row, pi){
      return '<div class="home-page" data-page="' + pi + '"><div class="home-grid">' +
        row.map(function(id, si){
          return '<div class="icon-slot" data-page="' + pi + '" data-slot="' + si + '">' + (id ? iconHTML(id) : '') + '</div>';
        }).join('') + '</div></div>';
    }).join('');
    $('homeDots').innerHTML = layout.map(function(_, i){ return '<i data-page="' + i + '"' + (i === state.page ? ' class="on"' : '') + '></i>'; }).join('');
    $('dockBar').innerHTML = DOCK_IDS.map(function(id){ return iconHTML(id); }).join('');
    goPage(state.page, true);
  }
  function goPage(p, instant){
    var n = state.data.layout.length;
    state.page = Math.max(0, Math.min(n - 1, p));
    if(instant) homePages.classList.add('no-anim');
    homePages.style.transform = 'translateX(' + (-state.page * 100) + '%)';
    if(instant) requestAnimationFrame(function(){ homePages.classList.remove('no-anim'); });
    $('homeDots').querySelectorAll('i').forEach(function(d, i){ d.classList.toggle('on', i === state.page); });
  }
  function homeInteractive(){ return homeView.classList.contains('active') && !document.querySelector('.app.active') && !isLocked(); }

  var press = null, drag = null, edgeTimer = null, suppressClick = false;
  function nearestSlot(x, y){
    var page = homePages.querySelector('.home-page[data-page="' + state.page + '"]');
    if(!page) return null;
    var slots = page.querySelectorAll('.icon-slot'), best = null, bestD = Infinity;
    slots.forEach(function(s){
      var b = s.getBoundingClientRect(), cx = b.left + b.width/2, cy = b.top + b.height/2;
      var d = (x-cx)*(x-cx) + (y-cy)*(y-cy);
      if(d < bestD){ bestD = d; best = s; }
    });
    return best;
  }
  function highlight(slot){
    homePages.querySelectorAll('.icon-slot.target').forEach(function(s){ s.classList.remove('target'); });
    if(slot) slot.classList.add('target');
  }
  function updateDragTarget(){
    if(!drag) return;
    var s = nearestSlot(drag.x, drag.y);
    if(s){ drag.tp = +s.getAttribute('data-page'); drag.ts = +s.getAttribute('data-slot'); highlight(s); }
  }
  function stepPage(dir){
    var next = state.page + dir;
    if(dir > 0 && next >= state.data.layout.length && state.data.layout.length < MAX_PAGES){
      state.data.layout.push(emptyPage()); renderHome();
    }
    if(next < 0 || next >= state.data.layout.length) return;
    if(drag) drag.edge = 0;
    goPage(next); updateDragTarget();
  }
  function startDrag(e){
    var id = press.id; if(!APPS[id]) return;
    var ghost = document.createElement('div');
    ghost.className = 'icon-ghost'; ghost.innerHTML = iconHTML(id);
    var b = ghost.querySelector('.badge'); if(b) b.remove();
    document.body.appendChild(ghost);
    ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
    if(press.icon) press.icon.classList.add('is-source');
    document.body.classList.add('app-dragging');
    drag = { id:id, sp:press.sp, ss:press.ss, tp:press.sp, ts:press.ss,
             x:e.clientX, y:e.clientY, edge:0, ghost:ghost };
    edgeTimer = setInterval(function(){ if(drag && drag.edge) stepPage(drag.edge); }, 620);
  }
  homePager.addEventListener('pointerdown', function(e){
    if(!homeInteractive() || e.button === 2) return;
    var icon = e.target.closest('.icon');
    press = {
      sx:e.clientX, sy:e.clientY, icon:icon,
      id: icon ? icon.getAttribute('data-act') : null,
      sp: icon ? +icon.closest('.icon-slot').getAttribute('data-page') : -1,
      ss: icon ? +icon.closest('.icon-slot').getAttribute('data-slot') : -1,
      moved:false, mode:'', longPressed:false, lpTimer:null
    };
    if(icon){
      press.lpTimer = setTimeout(function(){
        if(!press || press.moved || !press.icon) return;
        press.longPressed = true;
        press.icon.classList.add('ready-drag');
      }, LONG_PRESS_MS);
    }
  });
  window.addEventListener('pointermove', function(e){
    if(!press) return;
    var dx = e.clientX - press.sx, dy = e.clientY - press.sy;
    var threshold = press.longPressed ? 6 : 14;
    if(!press.moved && Math.abs(dx) + Math.abs(dy) < threshold) return;
    if(!press.moved){
      press.moved = true;
      clearTimeout(press.lpTimer);
      if(press.icon && press.longPressed){
        press.mode = 'drag';
        press.icon.classList.remove('ready-drag');
        startDrag(e);
      }else{
        press.icon = null;
        press.mode = 'swipe';
        homePages.classList.add('no-anim');
      }
    }
    if(press.mode === 'drag'){
      drag.x = e.clientX; drag.y = e.clientY;
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      var sr = screen.getBoundingClientRect();
      if(e.clientX > sr.right - 34) drag.edge = 1;
      else if(e.clientX < sr.left + 34) drag.edge = -1;
      else drag.edge = 0;
      updateDragTarget();
    }else{
      homePages.style.transform = 'translateX(calc(' + (-state.page * 100) + '% + ' + (dx * .7) + 'px))';
    }
  });
  function endPress(e){
    if(!press) return;
    clearTimeout(press.lpTimer);
    if(press.icon) press.icon.classList.remove('ready-drag');
    if(press.mode === 'drag' && drag){
      clearInterval(edgeTimer);
      var layout = state.data.layout, d = drag;
      if(d.tp !== d.sp || d.ts !== d.ss){
        var other = layout[d.tp][d.ts];
        layout[d.sp][d.ss] = other || null;
        layout[d.tp][d.ts] = d.id;
        save();
      }
      if(d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      document.body.classList.remove('app-dragging');
      highlight(null); drag = null;
      suppressClick = true; setTimeout(function(){ suppressClick = false; }, 320);
      renderHome();
    }else if(press.mode === 'swipe'){
      var dx = (e.clientX || press.sx) - press.sx;
      homePages.classList.remove('no-anim');
      if(Math.abs(dx) > Math.min(90, screen.clientWidth * .22)) goPage(state.page + (dx < 0 ? 1 : -1));
      else goPage(state.page);
      suppressClick = true; setTimeout(function(){ suppressClick = false; }, 320);
    }
    press = null;
  }
  window.addEventListener('pointerup', endPress);
  window.addEventListener('pointercancel', endPress);
  $('homeDots').addEventListener('click', function(e){
    var d = e.target.closest('i[data-page]'); if(d) goPage(+d.getAttribute('data-page'));
  });
  homePager.addEventListener('wheel', function(e){
    if(!homeInteractive() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if(!homePager._wheelLock){
      homePager._wheelLock = true;
      goPage(state.page + (e.deltaX > 0 ? 1 : -1));
      setTimeout(function(){ homePager._wheelLock = false; }, 320);
    }
  }, {passive:false});

  /* ---------- 解锁 / 返回 ---------- */
  function isLocked(){ return !state.unlocked; }
  function unlock(){
    if(!isLocked()) return;
    state.unlocked = true;
    lockView.classList.remove('dragging');
    lockView.style.transform = ''; lockView.style.opacity = '';
    lockView.classList.remove('active'); lockView.classList.add('lift');
    homeView.classList.add('active');
    screen.classList.add('is-unlocked');
    goPage(0, true);
  }
  function relock(){
    closeAllApps();
    homeView.classList.remove('active');
    lockView.classList.remove('lift','dragging');
    lockView.style.transform = ''; lockView.style.opacity = '';
    lockView.classList.add('active');
    screen.classList.remove('is-unlocked');
    state.unlocked = false;
  }
  var startY = 0, dist = 0, dragging = false;
  lockView.addEventListener('pointerdown', function(e){
    if(!isLocked()) return;
    dragging = true; startY = e.clientY; dist = 0; lockView.classList.add('dragging');
  });
  window.addEventListener('pointermove', function(e){
    if(!dragging || !isLocked()) return;
    dist = Math.max(0, startY - e.clientY);
    lockView.style.transform = 'translateY(' + (-dist) + 'px)';
    lockView.style.opacity = String(Math.max(.35, 1 - dist / 620));
  });
  function endDrag(){
    if(!dragging) return;
    dragging = false; lockView.classList.remove('dragging');
    if(dist > Math.min(150, screen.clientHeight * .2)) unlock();
    else { lockView.style.transform = ''; lockView.style.opacity = ''; }
    dist = 0;
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  $('unlockHint').addEventListener('click', unlock);
  screen.addEventListener('wheel', function(e){ if(isLocked() && e.deltaY < -18) unlock(); }, {passive:true});
  document.addEventListener('keydown', function(e){
    if(isLocked() && (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); unlock(); return; }
    if(e.key === 'Escape'){ closeTop(); return; }
    if(homeInteractive() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')){
      e.preventDefault(); goPage(state.page + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  /* ---------- 图标点击 ---------- */
  function handleAct(a){
    if(isLocked() || !APPS[a]) return;
    if(a === 'msg') openList();
    else if(a === 'contacts') openApp('contactsView');
    else if(a === 'cards') openApp('cardsView');
    else if(a === 'photo') pickAvatar();
    else if(a === 'set') openApp('settingsView');
    else if(a === 'moments') openApp('momentsView');
    else { state.featureId = a; openApp('featureView', { id:a }); }
  }
  homePager.addEventListener('click', function(e){
    if(suppressClick) return;
    var btn = e.target.closest('[data-act]'); if(btn) handleAct(btn.getAttribute('data-act'));
  });
  $('dockBar').addEventListener('click', function(e){
    var btn = e.target.closest('[data-act]'); if(btn) handleAct(btn.getAttribute('data-act'));
  });
  $('homeBtn').addEventListener('click', goHome);

  /* ---------- 图片压缩 / 头像 ---------- */
  function compressImage(file, maxSide, quality, cb){
    if(!file || file.type.indexOf('image/') !== 0){ cb(null, '请选择图片文件'); return; }
    if(file.size > 25 * 1024 * 1024){ cb(null, '图片太大了'); return; }
    var fr = new FileReader();
    fr.onload = function(ev){
      var img = new Image();
      img.onload = function(){
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var cw = Math.max(1, Math.round(img.width * scale)), ch = Math.max(1, Math.round(img.height * scale));
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, 0, 0, cw, ch);
        try{ cb(c.toDataURL('image/jpeg', quality)); }catch(err){ cb(null, '处理失败'); }
      };
      img.onerror = function(){ cb(null, '读取失败'); };
      img.src = ev.target.result;
    };
    fr.onerror = function(){ cb(null, '读取失败'); };
    fr.readAsDataURL(file);
  }
  function pickAvatar(){ $('avatarInput').click(); }
  $('avatarInput').addEventListener('change', function(e){
    var file = e.target.files && e.target.files[0];
    if(!file){ return; }
    compressImage(file, 1000, .85, function(url, err){
      if(!url){ toast(err || '读取失败'); return; }
      state.data.avatar = url;
      save(); refreshMounted(); toast('头像已更新，已存入本机。');
    });
    e.target.value = '';
  });
  document.addEventListener('click', function(e){
    var av = e.target.closest('[data-avatar]');
    if(av && av.closest('.view.active')) pickAvatar();
  });

  /* ---------- 导出 / 导入 ---------- */
  function exportData(){
    var blob = new Blob([JSON.stringify(state.data)], { type:'application/json' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'chuanxun-backup.json';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 1000);
    toast('已导出备份文件。');
  }
  $('importInput').addEventListener('change', function(e){
    var file = e.target.files && e.target.files[0]; if(!file) return;
    var reader = new FileReader();
    reader.onload = function(ev){
      try{
        state.data = normalize(JSON.parse(ev.target.result));
        state.page = 0; save(); renderHome(); refreshMounted(); toast('导入完成。');
      }catch(err){ toast('文件格式不对，导入失败。'); }
    };
    reader.onerror = function(){ toast('读取失败。'); };
    reader.readAsText(file); e.target.value = '';
  });

  /* ---------- 模块上下文 ---------- */
  var ctx = {
    $:$, esc:esc, toast:toast, pad:pad, nowHM:nowHM, WEEK:WEEK,
    state:state, save:save, defaults:defaults, normalize:normalize,
    DEFAULT_SVG:DEFAULT_SVG, avatarHTML:avatarHTML, paintNames:paintNames, paintAvatars:paintAvatars,
    APPS:APPS, FEATURES:FEATURES, ALL_IDS:ALL_IDS, DOCK_IDS:DOCK_IDS,
    extrasOf:extrasOf, lastMsg:lastMsg, lastMsgTime:lastMsg,
    goHome:goHome, openApp:openApp, closeApp:closeApp, closeTop:closeTop,
    openChat:openChat, openList:openList, pickAvatar:pickAvatar,
    refreshMounted:refreshMounted, renderHome:renderHome, goPage:goPage,
    compressImage:compressImage, storageEstimate:storageEstimate, exportData:exportData,
    importPick:function(){ $('importInput').click(); },
    SYMBOLS:SYMBOLS, REPLY:REPLY, isLocked:isLocked, relock:relock,
    emptyPage:emptyPage, defaultLayout:defaultLayout, MAX_PAGES:MAX_PAGES, PER_PAGE:PER_PAGE
  };
  window.CX_CTX = ctx;

  /* ---------- 桌面工具 ---------- */
  $('toolRelock').addEventListener('click', relock);
  $('toolReset').addEventListener('click', function(){
    state.data.messages = []; save(); refreshMounted(); toast('消息已清空。');
  });

  /* ---------- 启动：镜像秒开 → IndexedDB 覆盖 ---------- */
  function refreshAll(){
    renderHome(); refreshMounted();
  }
  refreshAll();
  idbGet().then(function(v){
    if(v){ state.data = normalize(v); state.page = 0; refreshAll(); }
    else { save(); }
  }).catch(function(){
    try{ localStorage.setItem(OLD_KEY, JSON.stringify(state.data)); }catch(e){}
  });
  // 页面切到后台前，把最新状态再排一次写队列，保证 1 秒内的改动不丢
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') save(); });
  window.addEventListener('pagehide', save);
})();
