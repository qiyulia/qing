/* 聊天 · 核心：数据层 / IndexedDB 写队列 / 懒加载路由 / 主屏 / 解锁 */
(function(){
  'use strict';

  /* shiyi-db：version 逐次 +1；onupgradeneeded 里幂等 createObjectStore，以后加表只需 +1 */
  var DB_NAME = 'shiyi-db', DB_VER = 1;
  var LEGACY_DB = 'chuanxun_db', LEGACY_STORE = 'kv', LEGACY_KEY = 'state';
  var STORE = 'state', STATE_KEY = 'doc';
  var OLD_KEY = 'chuanxun.modern.v3', MIRROR_KEY = 'chuanxun.mirror.v1';
  var STORES = [
    'profiles','contacts','chats','groups','moments','cards','stickers','media',
    'music','calendar','notes','anniversaries','letters','market','wallet',
    'steps','moods','photos','locations','settings','daily'
  ];
  var ROLE_INDEX = ['chats','moments','letters'];
  var MAX_PAGES = 8, PER_PAGE = 8, LONG_PRESS_MS = 1000;
  var $ = function(id){ return document.getElementById(id); };
  var screen = $('screen'), lockView = $('lockView'), homeView = $('homeView');
  var homePager = $('homePager'), homePages = $('homePages');

  var DEFAULT_SVG = '<svg class="ph" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.6-3.7 3.4-5.8 7.2-5.8s6.6 2.1 7.2 5.8Z"/></svg>';
  function S(inner){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'; }

  /* ---------- 应用表 ---------- */
  var APPS = {
    msg:      { name:'聊天',   cls:'ic-dark',  svg:S('<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.7-.8L3.5 21l1.8-5.1a8.5 8.5 0 1 1 15.2-4.4Z"/>') },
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
  var MAX_SLOTS = 48;
  function defaultLayout(){
    var out = [];
    for(var i=0;i<FIRST_IDS.length;i+=PER_PAGE){
      var row = FIRST_IDS.slice(i, i+PER_PAGE);
      while(row.length < PER_PAGE) row.push(null);
      out.push(row);
    }
    return out;
  }
  function compactRow(row){
    var r = row.slice();
    while(r.length && r[r.length-1] === null) r.pop();
    return r;
  }
  function normalizeLayout(pages){
    var out = (Array.isArray(pages) ? pages.slice(0, MAX_PAGES) : []).map(function(p){
      var row = Array.isArray(p) ? p.slice(0, MAX_SLOTS).map(function(id){ return APPS[id] ? id : null; }) : [];
      row = compactRow(row);
      while(row.length < PER_PAGE) row.push(null);
      return row;
    });
    if(!out.length) return defaultLayout();
    while(out.length < 3) out.push(emptyPage());
    var seen = {};
    out.forEach(function(p){ p.forEach(function(id){ if(id) seen[id] = true; }); });
    ALL_IDS.forEach(function(id){
      if(seen[id]) return;
      var placed = false;
      for(var i=0;i<out.length && !placed;i++){
        for(var j=0;j<Math.max(PER_PAGE, out[i].length);j++){ if(!out[i][j]){ out[i][j] = id; placed = true; break; } }
      }
      if(!placed && out.length < MAX_PAGES){ var np = emptyPage(); np[0] = id; out.push(np); }
    });
    return out;
  }

  /* ---------- 内置字卡（每类约 10 条，可在字卡库一键开关，不写入用户数据） ---------- */
  function stickerSVG(eyes, mouth){
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" rx="22" fill="#f2f2f2"/>' +
      '<circle cx="50" cy="50" r="34" fill="#111"/>' + eyes + mouth + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  var EYES = {
    dot:  '<circle cx="39" cy="43" r="4" fill="#f2f2f2"/><circle cx="61" cy="43" r="4" fill="#f2f2f2"/>',
    line: '<rect x="32" y="41" width="14" height="4" rx="2" fill="#f2f2f2"/><rect x="54" y="41" width="14" height="4" rx="2" fill="#f2f2f2"/>',
    wink: '<circle cx="39" cy="43" r="4" fill="#f2f2f2"/><rect x="55" y="41" width="12" height="4" rx="2" fill="#f2f2f2"/>',
    up:   '<path d="M33 45q6-7 12 0M55 45q6-7 12 0" stroke="#f2f2f2" stroke-width="4" fill="none" stroke-linecap="round"/>'
  };
  var MOUTH = {
    smile: '<path d="M38 60q12 12 24 0" stroke="#f2f2f2" stroke-width="4" fill="none" stroke-linecap="round"/>',
    flat:  '<rect x="38" y="61" width="24" height="4" rx="2" fill="#f2f2f2"/>',
    o:     '<circle cx="50" cy="63" r="6" fill="none" stroke="#f2f2f2" stroke-width="4"/>',
    sad:   '<path d="M38 68q12-12 24 0" stroke="#f2f2f2" stroke-width="4" fill="none" stroke-linecap="round"/>',
    grin:  '<path d="M36 58h28a14 14 0 0 1-28 0Z" fill="#f2f2f2"/>'
  };
  function silentWav(sec){
    var rate = 8000, n = rate * sec, len = 44 + n * 2;
    var b = new Uint8Array(len);
    function str(off, s){ for(var i=0;i<s.length;i++) b[off+i] = s.charCodeAt(i); }
    function u32(off, v){ b[off]=v&255; b[off+1]=(v>>8)&255; b[off+2]=(v>>16)&255; b[off+3]=(v>>24)&255; }
    function u16(off, v){ b[off]=v&255; b[off+1]=(v>>8)&255; }
    str(0,'RIFF'); u32(4, len-8); str(8,'WAVE'); str(12,'fmt ');
    u32(16,16); u16(20,1); u16(22,1); u32(24,rate); u32(28,rate*2); u16(32,2); u16(34,16);
    str(36,'data'); u32(40, n*2);
    var bin = '';
    for(var i=0;i<len;i+=4096){
      bin += String.fromCharCode.apply(null, b.subarray(i, Math.min(i+4096, len)));
    }
    return 'data:audio/wav;base64,' + btoa(bin);
  }
  var BUILTIN = [];
  (function(){
    var chat = ['在。','刚看到。','慢慢说，我不急。','嗯，我在听。','今天过得怎么样？','先歇会儿吧。','没事，我等你。','这句我记下了。','别熬太晚。','明天再聊也行。'];
    var pat = ['拍了拍你的肩膀','拍了拍你的头','轻轻拍了拍你','拍了拍你的手背','拍了拍你，没说话','拍了拍你的帽檐','拍了拍你一下又一下','拍了拍你，示意看这边','拍了拍你的背影','拍了拍你，说别走神'];
    var mood = ['今天有点闷，但看到你就好些。','心里放晴了一点。','不想讲话，也不用你哄。','有点困，陪我坐一会儿。','刚刚莫名开心了一下。','别问，就是想安静待着。','风挺舒服的。','今天给自己放个假。','有点想你，不严重。','没事，就是想记一笔。'];
    var jealousy = ['刚才是提到别人了吗？','嗯，我听见了。','那我呢。','不生气，就是记一下。','你夸谁呢。','我这边信号不太好，再说一遍？','好，我不追问。','这句话我先存着。','那我先安静一下。','没事，你继续说。'];
    var append = ['还在吗？','刚那句没说完。','等你有空再回。','我又想补一句。','别急着划走。','刚才说到哪儿了。','算了，也没什么。','记得看消息。','慢慢来，我等。','就这一句。'];
    var quiz = ['我们第一次说上话是哪天？','我最常说的是哪句？','你猜我现在在想什么？','下次见面先去哪儿？','我偏爱的天气是？','你记得我提过的那家店吗？','一起听的那首歌叫什么？','我说过最多次的字是？','你选左边还是右边？','默契这题算你赢。'];
    var place = ['路口那家旧书店','还没一起看过的海','常去的那条河边','天台，风很大的那次','便利店门口','车站的长椅','公园第三张椅子','楼下拐角','那条有梧桐的路','还没命名的地方'];
    var faces = [[EYES.dot,MOUTH.smile],[EYES.line,MOUTH.flat],[EYES.wink,MOUTH.grin],[EYES.up,MOUTH.o],[EYES.dot,MOUTH.o],[EYES.line,MOUTH.smile],[EYES.wink,MOUTH.flat],[EYES.up,MOUTH.grin],[EYES.dot,MOUTH.sad],[EYES.line,MOUTH.o]];
    var voice = ['刚醒，声音还有点哑。','路上风挺大的，你听。','这句我录了三遍。','没什么事，就是想让你听听。','嗯，我在。','先不说了，晚点再聊。','刚路过那家店，还开着。','给你留了一句。','今天的云很好看。','别急，慢慢来。'];
    function add(cat, arr){ arr.forEach(function(t,i){ BUILTIN.push({ id:'bi-'+cat+'-'+i, cat:cat, category:cat, text:t, builtin:true }); }); }
    add('chat',chat); add('pat',pat); add('mood',mood); add('jealousy',jealousy);
    add('append',append); add('quiz',quiz); add('place',place);
    faces.forEach(function(f,i){ BUILTIN.push({ id:'bi-sticker-'+i, cat:'sticker', category:'sticker', text:'表情 '+(i+1), image:stickerSVG(f[0],f[1]), builtin:true }); });
    var wav = silentWav(1);
    voice.forEach(function(t,i){ BUILTIN.push({ id:'bi-voice-'+i, cat:'voice', category:'voice', text:t, voiceText:t, audio:wav, dur:2 + (i%4), builtin:true }); });
  })();
  /* 地点分类只在地图 / 让 ta 发位置时使用，不参与聊天抽卡 */
  var BUILTIN_CATS = [
    { id:'chat',     name:'聊天',     icon:'chat' },
    { id:'pat',      name:'拍一拍',   icon:'pat' },
    { id:'mood',     name:'情绪',     icon:'mood' },
    { id:'sticker',  name:'表情包',   icon:'sticker' },
    { id:'voice',    name:'语音',     icon:'voice' },
    { id:'jealousy', name:'修罗场',   icon:'jealousy' },
    { id:'append',   name:'追加',     icon:'append' },
    { id:'quiz',     name:'默契问答', icon:'quiz' },
    { id:'place',    name:'地点',     icon:'place', noPick:true }
  ];
  var CAT_ALIAS = { emotion:'mood', feelings:'mood', '情绪':'mood', '修罗场':'jealousy', '追加':'append', '默契问答':'quiz', '地点':'place',
                    '聊天':'chat', '拍一拍':'pat', '表情包':'sticker', '语音':'voice' };

  function defaultInteractions(){
    // settings = 新建角色的默认值；每位角色可在通讯录 ✎ 里单独覆盖概率
    return {
      pat:{ chance:0, text:'拍了拍你', randomType:true },
      reply:{ chance:100, minSec:1, maxSec:3, cardsMin:1, cardsMax:1 },
      call:{ chance:0 }, recall:{ chance:0 },
      expression:{ mood:0, patMe:0, sticker:0, voice:0, readNoReply:0, join:0, joinMin:1, joinMax:3 },
      msgInteract:{ recallSelf:0, fav:0, jealousy:0 },
      extra:{ quoteUser:85, cardAsk:0, voiceToText:1, inviteLocation:0 },
      chat:{ recall:0, del:0, split:0, multi:0, addCard:0, sticker:0 },
      proactive:{ idleMsg:0, pat:0, redpacket:0, survey:0, quote:0, sticker:0, recall:0, moments:0 }
    };
  }
  function num(v, def){ var n = Number(v); return isFinite(n) ? n : def; }
  function clampRange(v, lo, hi, def){ return Math.max(lo, Math.min(hi, Math.round(num(v, def)))); }
  function clampPct(v){
    var n = Number(v);
    if(!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }
  function normalizeInteractions(it){
    var base = defaultInteractions();
    if(!it || typeof it !== 'object') return base;
    var text = (it.pat && typeof it.pat.text === 'string' && it.pat.text.trim())
      ? it.pat.text.trim().slice(0, 30) : base.pat.text;
    return {
      pat:    { chance:clampPct(it.pat && it.pat.chance), text:text,
                randomType: it.pat ? it.pat.randomType !== false : true },
      reply:  { chance:clampPct(it.reply && it.reply.chance),
                minSec:clampRange(it.reply && it.reply.minSec, 0, 60, 1),
                maxSec:clampRange(it.reply && it.reply.maxSec, 0, 120, 3),
                cardsMin:clampRange(it.reply && it.reply.cardsMin, 1, 8, 1),
                cardsMax:clampRange(it.reply && it.reply.cardsMax, 1, 8, 1) },
      call:   { chance:clampPct(it.call && it.call.chance) },
      recall: { chance:clampPct(it.recall && it.recall.chance) },
      expression: (function(){
        var e = (it.expression && typeof it.expression === 'object') ? it.expression : {};
        return { mood:clampPct(e.mood), patMe:clampPct(e.patMe), sticker:clampPct(e.sticker), voice:clampPct(e.voice),
                 readNoReply:clampPct(e.readNoReply), join:clampPct(e.join),
                 joinMin:clampRange(e.joinMin,1,8,1), joinMax:clampRange(e.joinMax,1,8,3) };
      })(),
      msgInteract: (function(){
        var e = (it.msgInteract && typeof it.msgInteract === 'object') ? it.msgInteract : {};
        return { recallSelf:clampPct(e.recallSelf), fav:clampPct(e.fav), jealousy:clampPct(e.jealousy) };
      })(),
      extra: (function(){
        var e = (it.extra && typeof it.extra === 'object') ? it.extra : {};
        return { quoteUser:clampPct(e.quoteUser !== undefined ? e.quoteUser : 85),
                 cardAsk:clampPct(e.cardAsk), voiceToText:e.voiceToText === 0 ? 0 : 1,
                 inviteLocation:clampPct(e.inviteLocation) };
      })(),
      chat: (function(){
        var c = (it.chat && typeof it.chat === 'object') ? it.chat : {};
        return {
          recall:clampPct(c.recall), del:clampPct(c.del), split:clampPct(c.split),
          multi:clampPct(c.multi), addCard:clampPct(c.addCard), sticker:clampPct(c.sticker)
        };
      })(),
      proactive: (function(){
        var p = (it.proactive && typeof it.proactive === 'object') ? it.proactive : {};
        return {
          idleMsg:clampPct(p.idleMsg), pat:clampPct(p.pat), redpacket:clampPct(p.redpacket),
          survey:clampPct(p.survey), quote:clampPct(p.quote), sticker:clampPct(p.sticker),
          recall:clampPct(p.recall), moments:clampPct(p.moments)
        };
      })()
    };
  }
  function localDateKey(d){
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
  }
  function catOf(c){ return CAT_ALIAS[c] || c || 'chat'; }
  function wordsOf(s){
    return String(s == null ? '' : s).split(/[\s,，、；;]+/).map(function(x){ return x.trim(); }).filter(Boolean).slice(0, 12);
  }
  function normalizeCard(c){
    if(!c || typeof c !== 'object') return null;
    var cat = catOf(typeof c.category === 'string' ? c.category : (typeof c.cat === 'string' ? c.cat : 'chat')).slice(0, 40);
    var text = typeof c.text === 'string' ? c.text.slice(0, 1000) : '';
    var image = (typeof c.image === 'string' && c.image.indexOf('data:image/') === 0) ? c.image : null;
    var audio = (typeof c.audio === 'string' && c.audio.indexOf('data:audio/') === 0) ? c.audio : null;
    if(!text && !image && !audio) return null;
    var tw = Array.isArray(c.triggerWords) ? c.triggerWords.filter(function(x){ return typeof x === 'string'; }).slice(0,12)
                                          : wordsOf(c.trigger);
    return {
      id: c.id || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2,6)),
      cat:cat, category:cat, text:text, image:image, audio:audio,
      voiceText: typeof c.voiceText === 'string' ? c.voiceText.slice(0, 300) : null,
      dur: clampPct(c.dur) || 0,
      trigger: tw.join(' '), triggerWords: tw,
      voiceMediaId: typeof c.voiceMediaId === 'string' ? c.voiceMediaId.slice(0,60) : null,
      appendMode: c.appendMode === '未回复追问' ? '未回复追问' : '追发回复',
      appendAfterSec: Math.max(1, Math.min(3600, Math.round(Number(c.appendAfterSec) || 30))),
      used: clampPct(c.used), t: typeof c.t === 'string' ? c.t : '',
      builtin: !!c.builtin
    };
  }
  function normalizeCustomCats(v){
    if(!Array.isArray(v)) return [];
    return v.slice(0, 20).filter(function(x){ return x && typeof x.id === 'string' && typeof x.name === 'string'; })
      .map(function(x){ return { id:x.id.slice(0,40), name:x.name.slice(0,12) }; });
  }
  var MSG_TYPES = ['text','card','image','sticker','voice','redpacket','questionnaire','market','letter','call','location','game','music'];
  function normalizeMessage(m){
    if(!m || typeof m.text !== 'string') return null;
    if(m.from !== 'me' && m.from !== 'them' && m.from !== 'sys') return null;
    var kind = typeof m.kind === 'string' ? m.kind.slice(0, 24) : '';
    var type = typeof m.type === 'string' ? m.type.slice(0, 24) : '';
    if(MSG_TYPES.indexOf(type) < 0) type = ({ redpacket:'redpacket', survey:'questionnaire', questionnaire:'questionnaire',
      image:'image', sticker:'sticker', voice:'voice', quote:'text', location:'location', call:'call',
      market:'market', letter:'letter', game:'game', music:'music', card:'card' })[kind] || 'text';
    return {
      id: m.id || ('m' + Date.now().toString(36) + Math.random().toString(36).slice(2,6)),
      from:m.from, type:type, kind:kind, text:m.text.slice(0, 2000),
      t: typeof m.t === 'string' ? m.t : '', ts: typeof m.ts === 'number' ? m.ts : Date.now(),
      roleId: typeof m.roleId === 'string' ? m.roleId.slice(0,40) : '',
      status: m.status === 'recalled' ? 'recalled' : 'normal',
      quoteId: typeof m.quoteId === 'string' ? m.quoteId.slice(0,60) : '',
      ask: !!m.ask,
      sticker: (typeof m.sticker === 'string' && m.sticker.indexOf('data:image/') === 0) ? m.sticker : null,
      image: (typeof m.image === 'string' && m.image.indexOf('data:image/') === 0) ? m.image : null,
      audio: (typeof m.audio === 'string' && m.audio.indexOf('data:audio/') === 0) ? m.audio : null,
      voiceText: typeof m.voiceText === 'string' ? m.voiceText.slice(0, 300) : null,
      dur: clampPct(m.dur) || 0,
      ref: typeof m.ref === 'string' ? m.ref.slice(0, 300) : '',
      amount: clampPct(m.amount) || 0,
      claimed: !!m.claimed,
      opts: Array.isArray(m.opts) ? m.opts.filter(function(x){ return typeof x === 'string'; }).slice(0,8).map(function(x){ return x.slice(0,40); }) : [],
      answer: typeof m.answer === 'string' ? m.answer.slice(0,40) : '',
      cards: Array.isArray(m.cards) ? m.cards.filter(function(x){ return typeof x === 'string'; }).slice(0,8) : []
    };
  }
  function defaults(){
    var inter = defaultInteractions();
    return {
      name:'ta', avatar:null, note:'', birthday:'',
      currentRoleId:'ta', chats:{ ta:[] }, messages:[],
      profiles:{ me:{ name:'我', avatar:null }, ta:{ name:'ta', avatar:null } },
      contacts:[{ id:'ta', name:'ta', avatar:null, note:'', birthday:'', override:{} }],
      cards:[], builtinOn:true, customCats:[],
      layout:defaultLayout(), extras:{},
      moments:{ cover:null, posts:[] }, letters:[], favorites:[], groups:[],
      stickers:{ public:[], me:[], ta:[] }, media:{},
      music:{ list:[], current:null, judged:{}, miniOpen:false, voiceToText:true },
      calendar:{ marks:{}, todos:{}, lastStart:null },
      notes:[], anniversaries:[], market:{ items:[], orders:[], wishes:[], recent:[] },
      wallet:{ me:100, ta:100 }, steps:{ date:localDateKey(), me:0, ta:0, taSetting:0 },
      moods:{}, photos:[], locations:{ me:{x:32,y:44}, ta:{x:68,y:56}, spots:[], safe:[], quick:['我到啦','你到哪了？'], shared:false },
      settings:inter, interactions:inter, daily:{ date:localDateKey(), proactiveMsg:0, pat:0, inviteListen:0, questionnaire:0, letter:0 },
      momentsCfg:{ likeChance:0, commentChance:0, postChance:0, maxPerDay:0, minGap:30, maxGap:180, cardsPerPost:1 },
      replyV2:true, schema:2
    };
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
            roleId: typeof p.roleId === 'string' ? p.roleId.slice(0,40) : 'ta',
            visibility: typeof p.visibility === 'string' ? p.visibility.slice(0,20) : 'all',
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
    var settings = normalizeInteractions(d.settings || d.interactions);
    // 旧存档里回复是 0%，升级后默认打开；升级过一次就不再覆盖用户自己的设置
    if(!d.replyV2){ settings.reply.chance = 100; }
    var role = typeof d.currentRoleId === 'string' && d.currentRoleId ? d.currentRoleId.slice(0,40) : 'ta';
    var chats = {};
    if(d.chats && typeof d.chats === 'object'){
      Object.keys(d.chats).slice(0, 40).forEach(function(k){
        if(Array.isArray(d.chats[k])) chats[k.slice(0,40)] = d.chats[k].map(normalizeMessage).filter(Boolean);
      });
    }
    var legacy = Array.isArray(d.messages) ? d.messages.map(normalizeMessage).filter(Boolean) : [];
    if(legacy.length && !chats[role]) chats[role] = legacy;
    if(!chats[role]) chats[role] = [];
    var contacts = Array.isArray(d.contacts) && d.contacts.length ? d.contacts.slice(0, 40).filter(function(x){ return x && typeof x.id === 'string'; }).map(function(x){
      return { id:x.id.slice(0,40), name:(typeof x.name === 'string' && x.name ? x.name.slice(0,20) : 'ta'),
               avatar:null, note:typeof x.note === 'string' ? x.note.slice(0,100) : '',
               birthday:typeof x.birthday === 'string' ? x.birthday.slice(0,20) : '',
               override:(x.override && typeof x.override === 'object') ? x.override : {} };
    }) : base.contacts.slice();
    if(!contacts.some(function(c){ return c.id === role; })) contacts.unshift({ id:role, name:role, avatar:null, note:'', birthday:'', override:{} });
    var daily = (d.daily && typeof d.daily === 'object') ? d.daily : {};
    var today = localDateKey();
    if(daily.date !== today) daily = { date:today, proactiveMsg:0, pat:0, inviteListen:0, questionnaire:0, letter:0 };
    var out = {
      name: typeof d.name === 'string' && d.name ? d.name : base.name,
      avatar: (typeof d.avatar === 'string' && d.avatar.indexOf('data:image/') === 0) ? d.avatar : null,
      note: typeof d.note === 'string' ? d.note.slice(0,200) : '',
      birthday: typeof d.birthday === 'string' ? d.birthday.slice(0,20) : '',
      currentRoleId: role,
      chats: chats,
      messages: chats[role],
      profiles: (d.profiles && typeof d.profiles === 'object') ? d.profiles : base.profiles,
      contacts: contacts,
      cards: Array.isArray(d.cards) ? d.cards.map(normalizeCard).filter(Boolean) : [],
      builtinOn: d.builtinOn !== false,
      customCats: normalizeCustomCats(d.customCats),
      layout: Array.isArray(d.layout) ? normalizeLayout(d.layout) : base.layout,
      extras: extras,
      settings: settings, interactions: settings,
      replyV2: true, schema:2,
      moments: normalizeMoments(d.moments, extras),
      letters: Array.isArray(d.letters) ? d.letters.slice(0,300).filter(function(l){ return l && typeof l.text === 'string'; }).map(function(l){
        return { id:l.id || ('l'+Math.random().toString(36).slice(2,8)), box:l.box === 'mine' ? 'mine' : (l.box === 'reply' ? 'reply' : 'his'),
                 text:String(l.text).slice(0,2000), roleId:typeof l.roleId === 'string' ? l.roleId : 'ta',
                 read:!!l.read, replyTo:typeof l.replyTo === 'string' ? l.replyTo : '', created:typeof l.created === 'number' ? l.created : Date.now() };
      }) : [],
      favorites: Array.isArray(d.favorites) ? d.favorites.slice(0,500) : [],
      groups: Array.isArray(d.groups) ? d.groups.slice(0,30) : [],
      stickers: (d.stickers && typeof d.stickers === 'object') ? { public:Array.isArray(d.stickers.public)?d.stickers.public:[], me:Array.isArray(d.stickers.me)?d.stickers.me:[], ta:Array.isArray(d.stickers.ta)?d.stickers.ta:[] } : base.stickers,
      media: (d.media && typeof d.media === 'object') ? d.media : {},
      music: (d.music && typeof d.music === 'object') ? Object.assign({}, base.music, d.music) : base.music,
      calendar: (d.calendar && typeof d.calendar === 'object') ? Object.assign({}, base.calendar, d.calendar) : base.calendar,
      notes: Array.isArray(d.notes) ? d.notes.slice(0,200) : [],
      anniversaries: Array.isArray(d.anniversaries) ? d.anniversaries.slice(0,100) : [],
      market: (d.market && typeof d.market === 'object') ? Object.assign({}, base.market, d.market) : base.market,
      wallet: (d.wallet && typeof d.wallet === 'object') ? { me:Number(d.wallet.me)||0, ta:Number(d.wallet.ta)||0 } : base.wallet,
      steps: (d.steps && typeof d.steps === 'object') ? Object.assign({}, base.steps, d.steps) : base.steps,
      moods: (d.moods && typeof d.moods === 'object') ? d.moods : {},
      photos: Array.isArray(d.photos) ? d.photos.slice(0,300) : [],
      locations: (d.locations && typeof d.locations === 'object') ? Object.assign({}, base.locations, d.locations) : base.locations,
      daily: daily,
      momentsCfg: (d.momentsCfg && typeof d.momentsCfg === 'object') ? Object.assign({}, base.momentsCfg, d.momentsCfg) : base.momentsCfg
    };
    if(out.moments.posts.length) out.moments.posts.forEach(function(p){ if(!p.roleId) p.roleId = 'ta'; });
    if(out.letters.length) out.letters.forEach(function(l){ if(!l.roleId) l.roleId = 'ta'; });
    return out;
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
        // 以后 DB_VER +1 时，这里只会补建缺失的表，不会动已有数据
        STORES.forEach(function(name){
          if(db.objectStoreNames.contains(name)) return;
          var os = db.createObjectStore(name, { keyPath:'id' });
          if(ROLE_INDEX.indexOf(name) >= 0) os.createIndex('roleId', 'roleId', { unique:false });
          if(name === 'calendar' || name === 'moods' || name === 'steps') os.createIndex('dateKey', 'dateKey', { unique:false });
          if(name === 'cards') os.createIndex('category', 'category', { unique:false });
          if(name === 'chats' || name === 'letters') os.createIndex('ts', 'ts', { unique:false });
        });
      };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error || new Error('idb-open')); };
    });
    return dbPromise;
  }
  function legacyGet(){
    return new Promise(function(resolve){
      if(!window.indexedDB){ resolve(null); return; }
      var req;
      try{ req = indexedDB.open(LEGACY_DB); }catch(e){ resolve(null); return; }
      req.onsuccess = function(){
        var db = req.result;
        if(!db.objectStoreNames.contains(LEGACY_STORE)){ resolve(null); return; }
        try{
          var r = db.transaction(LEGACY_STORE,'readonly').objectStore(LEGACY_STORE).get(LEGACY_KEY);
          r.onsuccess = function(){ resolve(r.result ? r.result.v : null); };
          r.onerror = function(){ resolve(null); };
        }catch(e){ resolve(null); }
      };
      req.onerror = function(){ resolve(null); };
    });
  }
  function idbGetRaw(){
    return openDB().then(function(db){
      return new Promise(function(resolve, reject){
        var r = db.transaction(STORE, 'readonly').objectStore(STORE).get(STATE_KEY);
        r.onsuccess = function(){ resolve(r.result ? r.result.v : null); };
        r.onerror = function(){ reject(r.error); };
      });
    });
  }
  /* 选内容最丰富的一份；带 schema:2 的新版 state 绝对优先，保证「恢复默认」不会被旧存档拉回 */
  function richScore(v){
    if(!v || typeof v !== 'object') return -1;
    var n = 0;
    if(Array.isArray(v.messages)) n += v.messages.length;
    else if(v.chats && typeof v.chats === 'object') Object.keys(v.chats).forEach(function(k){ if(Array.isArray(v.chats[k])) n += v.chats[k].length; });
    if(Array.isArray(v.cards)) n += v.cards.length;
    if(v.moments && Array.isArray(v.moments.posts)) n += v.moments.posts.length;
    if(v.name && v.name !== 'ta') n += 1;
    return (v.schema >= 2 ? 100000 : 0) + n;
  }
  function loadBest(){
    return Promise.all([
      idbGetRaw().catch(function(){ return null; }),
      legacyGet().catch(function(){ return null; }),
      Promise.resolve(loadSyncRaw())
    ]).then(function(arr){
      var c = arr.filter(function(x){ return x && typeof x === 'object'; });
      c.sort(function(a,b){ return richScore(b) - richScore(a); });
      return c[0] || null;
    });
  }
  /* 按角色写三张带 roleId 索引的表，其余 store 存各自子文档，方便后续按条件查询 */
  function idbPut(v){
    return openDB().then(function(db){
      return new Promise(function(resolve, reject){
        var names = [STORE].concat(STORES);
        var tx = db.transaction(names, 'readwrite');
        tx.objectStore(STORE).put({ k:STATE_KEY, v:v });
        function put(name, obj){ try{ tx.objectStore(name).put(obj); }catch(e){} }
        var role = v.currentRoleId || 'ta';
        put('profiles', { id:'doc', roleId:role, name:v.name, avatar:v.avatar, note:v.note, birthday:v.birthday, currentRoleId:role, profiles:v.profiles });
        put('contacts', { id:'doc', roleId:role, list:v.contacts });
        Object.keys(v.chats || {}).forEach(function(k){
          put('chats', { id:'chat-'+k, roleId:k, ts:Date.now(), list:v.chats[k] });
        });
        put('groups', { id:'doc', roleId:role, list:v.groups });
        put('moments', { id:'doc-'+role, roleId:role, cover:v.moments.cover, posts:(v.moments.posts||[]).filter(function(p){ return p.roleId === role; }) });
        put('cards', { id:'doc', category:'all', list:v.cards, builtinOn:v.builtinOn, customCats:v.customCats });
        put('stickers', { id:'doc', value:v.stickers });
        put('media', { id:'doc', value:v.media });
        put('music', { id:'doc', value:v.music });
        put('calendar', { id:'doc', dateKey:localDateKey(), value:v.calendar });
        put('notes', { id:'doc', value:v.notes });
        put('anniversaries', { id:'doc', value:v.anniversaries });
        put('letters', { id:'doc-'+role, roleId:role, ts:Date.now(), list:(v.letters||[]).filter(function(l){ return l.roleId === role; }) });
        put('market', { id:'doc', value:v.market });
        put('wallet', { id:'doc', value:v.wallet });
        put('steps', { id:'doc', dateKey:v.steps.date, value:v.steps });
        put('moods', { id:'doc', dateKey:localDateKey(), value:v.moods });
        put('photos', { id:'doc', value:v.photos });
        put('locations', { id:'doc', value:v.locations });
        put('settings', { id:'doc', value:v.settings, layout:v.layout, extras:v.extras, momentsCfg:v.momentsCfg });
        put('daily', { id:'doc', dateKey:v.daily.date, value:v.daily });
        tx.oncomplete = function(){ resolve(); };
        tx.onerror = function(){ reject(tx.error); };
      });
    });
  }
  function loadSyncRaw(){
    try{
      var raw = localStorage.getItem(MIRROR_KEY) || localStorage.getItem(OLD_KEY);
      if(raw) return JSON.parse(raw);
    }catch(e){}
    return null;
  }
  function loadSync(){
    var raw = loadSyncRaw();
    return raw ? normalize(raw) : defaults();
  }
  var writeChain = Promise.resolve();
  function save(){
    try{
      var d = state.data;
      if(d.chats) d.chats[d.currentRoleId || 'ta'] = d.messages;
      if(d.daily && d.daily.date !== localDateKey()) d.daily = { date:localDateKey(), proactiveMsg:0, pat:0, inviteListen:0, questionnaire:0, letter:0 };
    }catch(e){}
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
    chatView:         { file:'chat',          z:40, keepAlive:true },
    chatSettingsView: { file:'chat-settings', z:60 },
    contactsView:     { file:'contacts',      z:42 },
    cardsView:        { file:'cards',         z:43 },
    settingsView:     { file:'settings',      z:44 },
    nameView:         { file:'settings',      z:46 },
    aboutView:        { file:'settings',      z:46 },
    featureView:      { file:'features',      z:45 },
    momentsView:      { file:'moments',       z:45 },
    toolboxView:      { file:'toolbox',       z:47 },
    systemView:       { file:'system',        z:45 }
  };
  var SYSTEM_IDS = ['group','music','mail','mood','favorite','calendar','taphone','clock',
                    'anniversary','memoir','notes','location','market','weather'];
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
    if(!cfg || !v || !v.mounted) return;
    if(v.mod && v.mod.onHide) v.mod.onHide(ctx, el);
    if(cfg.keepAlive) return;   // 聊天页常驻，但离开时照样停止行为渲染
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
  function openChat(){
    if(isLocked()) return;
    openApp('chatView');   // 点「聊天」直接进对话，不再经过会话列表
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
  function slotCount(row){ return Math.max(PER_PAGE, Math.min(MAX_SLOTS, row.length)); }
  function renderHome(){
    var layout = state.data.layout;
    if(state.page >= layout.length) state.page = layout.length - 1;
    if(state.page < 0) state.page = 0;
    homePages.innerHTML = layout.map(function(row, pi){
      var n = slotCount(row), cells = [];
      for(var si=0;si<n;si++) cells.push('<div class="icon-slot" data-page="' + pi + '" data-slot="' + si + '">' + (row[si] ? iconHTML(row[si]) : '') + '</div>');
      return '<div class="home-page" data-page="' + pi + '"><div class="home-grid">' + cells.join('') + '</div></div>';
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
  function tidyPage(row){
    var r = compactRow(row);
    while(r.length < PER_PAGE) r.push(null);
    return r;
  }
  function ensureSlot(row, idx){ while(row.length <= idx) row.push(null); }

  var press = null, drag = null, edgeTimer = null, suppressClick = false;
  function currentPageEl(){ return homePages.querySelector('.home-page[data-page="' + state.page + '"]'); }
  function nearestSlot(x, y){
    var page = currentPageEl();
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
    var page = currentPageEl();
    if(!page) return;
    var slots = page.querySelectorAll('.icon-slot'), last = slots[slots.length-1];
    var pr = page.getBoundingClientRect();
    // 滚到这一页底部、指针再往下拖：把图标接到这一页末尾（超出屏幕就滚动）
    if(last && drag.y > pr.bottom - 40 && last.getBoundingClientRect().bottom <= pr.bottom + 24){
      drag.append = state.page; drag.tp = state.page; drag.ts = -1;
      highlight(null); return;
    }
    drag.append = null;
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
    drag = { id:id, sp:press.sp, ss:press.ss, tp:press.sp, ts:press.ss, append:null,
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
      }else if(Math.abs(dy) > Math.abs(dx) * 1.15){
        // 纵向：交给页面自己的滚动，不翻页
        press.icon = null; press.mode = 'scroll';
      }else{
        press.icon = null;
        press.mode = 'swipe';
        homePages.classList.add('no-anim');
      }
    }
    if(press.mode === 'drag'){
      drag.x = e.clientX; drag.y = e.clientY;
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      var sr = screen.getBoundingClientRect(), page = currentPageEl();
      if(e.clientX > sr.right - 34) drag.edge = 1;
      else if(e.clientX < sr.left + 34) drag.edge = -1;
      else drag.edge = 0;
      if(page){
        var pr = page.getBoundingClientRect();
        if(e.clientY > pr.bottom - 46) page.scrollTop += 16;
        else if(e.clientY < pr.top + 46) page.scrollTop -= 16;
      }
      updateDragTarget();
    }else if(press.mode === 'swipe'){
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
      if(d.append !== null){
        // 追加到页尾：先裁掉尾部空格，再接在最后一个图标后面
        layout[d.sp][d.ss] = null;
        layout[d.append] = tidyPage(layout[d.append]);
        layout[d.append] = compactRow(layout[d.append]).concat([d.id]);
        layout[d.append] = tidyPage(layout[d.append]);
        if(d.sp !== d.append) layout[d.sp] = tidyPage(layout[d.sp]);
        save();
      }else if(d.tp !== d.sp || d.ts !== d.ss){
        ensureSlot(layout[d.tp], d.ts);
        var other = layout[d.tp][d.ts] || null;
        layout[d.sp][d.ss] = other;
        layout[d.tp][d.ts] = d.id;
        layout[d.sp] = tidyPage(layout[d.sp]);
        layout[d.tp] = tidyPage(layout[d.tp]);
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
    }else if(press.mode === 'scroll'){
      suppressClick = true; setTimeout(function(){ suppressClick = false; }, 260);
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
    if(a === 'msg') openChat();
    else if(a === 'contacts') openApp('contactsView');
    else if(a === 'cards') openApp('cardsView');
    else if(a === 'photo') pickAvatar();
    else if(a === 'set') openApp('settingsView');
    else if(a === 'moments') openApp('momentsView');
    else if(SYSTEM_IDS.indexOf(a) >= 0){ state.featureId = a; openApp('systemView', { id:a }); }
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
  var avatarClickTimer = null;
  document.addEventListener('click', function(e){
    var av = e.target.closest('[data-avatar]');
    if(!av || !av.closest('.view.active')) return;
    // 聊天页里双击 ta 头像是「拍一拍」：等一拍，确认不是双击再换图
    if(e.detail >= 2){ clearTimeout(avatarClickTimer); return; }
    clearTimeout(avatarClickTimer);
    avatarClickTimer = setTimeout(function(){ pickAvatar(); }, 260);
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
    openChat:openChat, pickAvatar:pickAvatar,
    refreshMounted:refreshMounted, renderHome:renderHome, goPage:goPage,
    compressImage:compressImage, storageEstimate:storageEstimate, exportData:exportData,
    importPick:function(){ $('importInput').click(); },
    SYMBOLS:SYMBOLS, REPLY:REPLY, isLocked:isLocked, relock:relock,
    emptyPage:emptyPage, defaultLayout:defaultLayout, MAX_PAGES:MAX_PAGES, PER_PAGE:PER_PAGE,
    MAX_SLOTS:MAX_SLOTS, compactRow:compactRow,
    defaultInteractions:defaultInteractions,
    BUILTIN:BUILTIN, BUILTIN_CATS:BUILTIN_CATS, normalizeCard:normalizeCard,
    allCards:function(){
      var mine = state.data.cards.slice();
      return state.data.builtinOn ? mine.concat(BUILTIN) : mine;
    },
    cardsOf:function(cat){ return ctx.allCards().filter(function(c){ return c.cat === cat; }); },
    pick:function(arr){ return arr.length ? arr[Math.floor(Math.random()*arr.length)] : null; },
    addSys:function(text){ ctx.pushMsg({ from:'sys', text:text }); },
    roleId:function(){ return state.data.currentRoleId || 'ta'; },
    roleName:function(){
      var id = ctx.roleId(), c = state.data.contacts.filter(function(x){ return x.id === id; })[0];
      return c ? c.name : (id === 'ta' ? state.data.name : id);
    },
    setRole:function(id){
      var d = state.data;
      if(!id || id === d.currentRoleId) return;
      d.chats[d.currentRoleId] = d.messages;
      d.currentRoleId = id;
      if(!d.chats[id]) d.chats[id] = [];
      d.messages = d.chats[id];
      if(!d.contacts.some(function(c){ return c.id === id; })) d.contacts.push({ id:id, name:id, avatar:null, note:'', birthday:'', override:{} });
      var c = d.contacts.filter(function(x){ return x.id === id; })[0];
      d.name = c ? c.name : id;
      save(); paintNames(); refreshMounted();
    },
    /* 取值：contacts[i].override ?? settings（settings 是新建角色的默认值） */
    eff:function(path, def){
      var d = state.data, id = d.currentRoleId || 'ta';
      var c = d.contacts.filter(function(x){ return x.id === id; })[0];
      var ov = c && c.override ? c.override[path] : undefined;
      if(ov !== undefined && ov !== null && ov !== '') return Number(ov);
      var parts = String(path).split('.'), cur = d.settings || {};
      for(var i=0;i<parts.length;i++){ cur = cur && cur[parts[i]]; }
      return (cur === undefined || cur === null) ? def : Number(cur);
    },
    setOverride:function(path, v){
      var d = state.data, id = d.currentRoleId || 'ta';
      var c = d.contacts.filter(function(x){ return x.id === id; })[0];
      if(!c){ c = { id:id, name:id, avatar:null, note:'', birthday:'', override:{} }; d.contacts.push(c); }
      if(!c.override) c.override = {};
      if(v === null) delete c.override[path];
      else c.override[path] = Math.max(0, Math.min(100, Math.round(Number(v)||0)));
      save();
    },
    /* 每日计数器：每次动作前比对本地日期，不同就整组归零 */
    daily:function(){
      var d = state.data, k = localDateKey();
      if(!d.daily || d.daily.date !== k){ d.daily = { date:k, proactiveMsg:0, pat:0, inviteListen:0, questionnaire:0, letter:0 }; save(); }
      return d.daily;
    },
    bumpDaily:function(key, max){
      var x = ctx.daily();
      if(max !== undefined && x[key] >= max) return false;
      x[key] = (Number(x[key]) || 0) + 1; save(); return true;
    },
    query:function(store, roleId){
      return openDB().then(function(db){
        return new Promise(function(resolve){
          if(!db.objectStoreNames.contains(store) || ROLE_INDEX.indexOf(store) < 0){ resolve([]); return; }
          var idx = db.transaction(store,'readonly').objectStore(store).index('roleId');
          var r = idx.getAll(IDBKeyRange.only(roleId || ctx.roleId()));
          r.onsuccess = function(){ resolve(r.result || []); };
          r.onerror = function(){ resolve([]); };
        });
      }).catch(function(){ return []; });
    },
    /* 抽卡：触发词优先；地点分类不参与；否则随机 1~N 条 */
    pickCard:function(category, userText, min, max){
      var pool = ctx.allCards().filter(function(c){
        var cc = c.category || c.cat;
        return cc === category && cc !== 'place' && !c.image && !c.audio;
      });
      if(!pool.length) return [];
      var txt = String(userText || '');
      for(var i=0;i<pool.length;i++){
        var w = pool[i].triggerWords || wordsOf(pool[i].trigger);
        for(var j=0;j<w.length;j++) if(w[j] && txt.indexOf(w[j]) >= 0) return [pool[i]];
      }
      var lo = Math.max(1, Number(min)||1), hi = Math.max(lo, Number(max)||lo);
      var n = lo + Math.floor(Math.random()*(hi-lo+1));
      var arr = pool.slice();
      for(var k=arr.length-1;k>0;k--){ var t=Math.floor(Math.random()*(k+1)), tmp=arr[k]; arr[k]=arr[t]; arr[t]=tmp; }
      return arr.slice(0, Math.min(n, arr.length));
    },
    MSG_TYPES:MSG_TYPES, localDateKey:localDateKey, CAT_ALIAS:CAT_ALIAS,
    pushMsg:function(m){
      if(!m.roleId) m.roleId = ctx.roleId();
      if(!m.ts) m.ts = Date.now();
      var full = normalizeMessage(m);
      if(!full) return;
      state.data.messages.push(full);
      if(ctx.onChatActivity) ctx.onChatActivity();
      save(); refreshMounted();
      return full;
    },
    lastFrom:function(from){
      var a = state.data.messages;
      for(var i=a.length-1;i>=0;i--) if(a[i].from === from) return a[i];
      return null;
    },
    addUserCard:function(text, cat){
      var c = normalizeCard({ cat:cat || 'chat', text:text, t:nowHM() });
      if(!c) return false;
      var exists = state.data.cards.some(function(x){ return x.text.trim() === c.text.trim() && x.cat === c.cat; });
      if(exists) return false;
      state.data.cards.unshift(c); save(); refreshMounted();
      return true;
    },
    postMoment:function(text, by, images){
      state.data.moments.posts.unshift({
        id:'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
        by:by === 'me' ? 'me' : 'them', roleId:ctx.roleId(), visibility:'all',
        text:String(text).slice(0,300), images:Array.isArray(images)?images.slice(0,9):[],
        created:Date.now(), likes:[], comments:[]
      });
      save(); refreshMounted();
    },
    chatText:function(){
      var c = ctx.pick(ctx.cardsOf('chat'));
      return c ? (c.text || '').trim() : ctx.pick(REPLY) || '在。';
    },
    addLetter:function(box, text, replyTo){
      state.data.letters.unshift({ id:'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
        box:box, text:String(text).slice(0,2000), roleId:ctx.roleId(), read:false, replyTo:replyTo||'', created:Date.now() });
      save(); refreshMounted();
    },
    toggleFav:function(item){
      var f = state.data.favorites, i = f.findIndex(function(x){ return x.key === item.key; });
      if(i >= 0){ f.splice(i,1); ctx.toast('已取消收藏'); }
      else { f.unshift(Object.assign({ ts:Date.now(), roleId:ctx.roleId() }, item)); ctx.toast('已收藏'); }
      save(); refreshMounted();
    },
    patText:function(){
      var c = ctx.pick(ctx.cardsOf('pat'));
      return c ? (c.text || '拍了拍你') : '拍了拍你';
    },
    stickerImage:function(){
      var c = ctx.pick(ctx.cardsOf('sticker'));
      return c && c.image ? c.image : null;
    }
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
  loadBest().then(function(v){
    if(v){ state.data = normalize(v); state.page = 0; refreshAll(); save(); }
    else { save(); }
  }).catch(function(){
    try{ localStorage.setItem(OLD_KEY, JSON.stringify(state.data)); }catch(e){}
  });
  // 页面切到后台前，把最新状态再排一次写队列，保证 1 秒内的改动不丢
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') save(); });
  window.addEventListener('pagehide', save);
})();
