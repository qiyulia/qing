/* 聊天 · 聊天页（唯一常驻视图）：联合消息类型 / 长按菜单 / 角色隔离 / 字卡引擎 / 概率行为 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};

  function bar(title, sub, right){
    return '<div class="app-bar">' +
      '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>' +
      '<div class="bar-title"><span>' + title + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      (right || '<span style="width:38px"></span>') + '</div>';
  }
  function toMin(t){ var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1])*60 + (+m[2]) : -1; }
  function roll(p){ return Math.random() * 100 < (Number(p) || 0); }
  function rnd(lo, hi){ return Number(lo) + Math.random() * (Number(hi) - Number(lo)); }

  function meAvatar(){
    var a = document.createElement('div');
    a.className = 'avatar msg-av'; a.style.background = '#767676'; a.style.color = '#fff';
    a.style.fontSize = '15px'; a.textContent = '我';
    return a;
  }
  function themAvatar(ctx){
    var av = document.createElement('div');
    av.className = 'avatar msg-av'; av.setAttribute('data-avatar',''); av.innerHTML = ctx.DEFAULT_SVG;
    return av;
  }
  function img(url, cls){
    var i = document.createElement('img'); i.src = url; i.alt = ''; i.className = cls || '';
    return i;
  }
  function msgs(ctx){ return ctx.state.data.messages; }
  function findMsg(ctx, id){
    var a = msgs(ctx);
    for(var i=0;i<a.length;i++) if(a[i].id === id) return a[i];
    return null;
  }
  var CARD_LABEL = { market:'集市', letter:'信', call:'通话', location:'位置', game:'游戏', music:'音乐', card:'字卡' };

  function buildRow(ctx, m, index){
    if(m.status === 'recalled'){
      var rc = document.createElement('div'); rc.className = 'sys-msg';
      rc.textContent = (m.from === 'me' ? '你' : ctx.roleName()) + ' 撤回了一条消息';
      return rc;
    }
    if(m.from === 'sys'){
      var sys = document.createElement('div'); sys.className = 'sys-msg'; sys.textContent = m.text;
      return sys;
    }
    var row = document.createElement('div');
    row.className = 'msg-row ' + (m.from === 'me' ? 'mine' : 'theirs');
    row.dataset.idx = index;
    var type = m.type || 'text', content;

    if(type === 'redpacket' || m.kind === 'redpacket'){
      content = document.createElement('div');
      content.className = 'redpacket' + (m.claimed ? ' claimed' : '');
      content.innerHTML = '<div class="rp-top"><span class="rp-ic">¥</span><span>' + (m.amount || 8) + '.00</span></div>' +
        '<div class="rp-sub">' + (m.claimed ? '已领取' : '点一下领取') + '</div>';
      content.setAttribute('data-rp','');
    }else if(type === 'questionnaire' || m.kind === 'survey'){
      content = document.createElement('div'); content.className = 'survey';
      var h = '<div class="sv-q">' + ctx.esc(m.text) + '</div>';
      (m.opts || []).forEach(function(o, i){ h += '<div class="sv-opt' + (m.answer === o ? ' picked' : '') + '" data-opt="' + i + '">' + ctx.esc(o) + '</div>'; });
      if(m.answer) h += '<div class="sv-done">已选：' + ctx.esc(m.answer) + '</div>';
      content.innerHTML = h;
    }else{
      var bub = document.createElement('div');
      bub.className = 'bubble';
      if(type === 'image' || m.image){
        bub.className += type === 'sticker' ? ' sticker-bubble' : ' img-bubble';
        if(m.text && m.text !== '[图片]' && m.text !== '[表情包]'){
          var t = document.createElement('div'); t.className = 'quote-ref'; t.textContent = m.text; bub.appendChild(t);
        }
        bub.appendChild(img(m.image));
      }else if(type === 'voice' || m.audio){
        bub.className += ' voice-bubble';
        bub.innerHTML = '<span class="voice-wave"><i></i><i></i><i></i><i></i><i></i></span><span>' + (m.dur || 3) + '″</span>';
        if(ctx.eff('extra.voiceToText', 1) >= 1 && (m.voiceText || m.text)){
          var vt = document.createElement('div'); vt.className = 'voice-text'; vt.textContent = m.voiceText || m.text; bub.appendChild(vt);
        }
        bub.setAttribute('data-audio','');
      }else{
        if(m.quoteId || m.ref){
          var q = findMsg(ctx, m.quoteId);
          var r = document.createElement('span'); r.className = 'quote-ref';
          r.textContent = q ? (q.from === 'me' ? '我：' : ctx.roleName() + '：') + q.text : (m.ref || '');
          bub.appendChild(r);
        }
        if(m.cards && m.cards.length){
          bub.className += ' card-bubble';
          var tag = document.createElement('span'); tag.className = 'card-tagline'; tag.textContent = (CARD_LABEL[type] || '字卡') + ' · ' + m.cards.length + ' 句';
          bub.appendChild(tag);
          var joined = document.createElement('span'); joined.className = 'card-joined';
          joined.textContent = m.cards.join('  '); bub.appendChild(joined);
        }else{
          var body = document.createElement('span'); body.textContent = m.text; bub.appendChild(body);
          if(CARD_LABEL[type]){
            var lab = document.createElement('span'); lab.className = 'card-tagline'; lab.textContent = CARD_LABEL[type];
            bub.appendChild(lab);
          }
        }
        if(m.ask){
          var ask = document.createElement('button'); ask.className = 'ask-btn'; ask.setAttribute('data-ask','');
          ask.textContent = '收进字卡库'; bub.appendChild(ask);
        }
        if(m.sticker){
          bub.appendChild(img(m.sticker, 'inline-sticker'));
        }
      }
      content = bub;
    }
    if(m.from === 'me'){ row.appendChild(content); row.appendChild(meAvatar()); }
    else{ row.appendChild(themAvatar(ctx)); row.appendChild(content); }
    return row;
  }
  function scrollBottom(el){
    requestAnimationFrame(function(){ var w = el.querySelector('#msgWrap'); if(w) w.scrollTop = w.scrollHeight; });
  }
  function syncMessages(ctx, el){
    var inner = el.querySelector('#msgInner'); if(!inner) return;
    var list = msgs(ctx);
    var count = +(inner.dataset.count || 0);
    var empty = el.querySelector('#chatEmpty');
    if(empty) empty.classList.toggle('hide', list.length > 0);
    if(inner.dataset.role !== ctx.roleId()){ inner.innerHTML = ''; count = 0; inner.dataset.role = ctx.roleId(); }
    if(count === 0 || list.length < count){ inner.innerHTML = ''; count = 0; }
    var lastMin = count > 0 ? toMin(list[count-1] && list[count-1].t) : -999;
    for(var i = count; i < list.length; i++){
      var m = list[i], mm = toMin(m.t);
      if(i === 0 || (mm >= 0 && mm - lastMin >= 5)){
        var d = document.createElement('div'); d.className = 'time-divider'; d.textContent = m.t;
        inner.appendChild(d); lastMin = mm;
      }
      inner.appendChild(buildRow(ctx, m, i));
    }
    inner.dataset.count = list.length;
    ctx.paintNames(); ctx.paintAvatars();
    scrollBottom(el);
  }
  function redraw(ctx, el){
    var inner = el.querySelector('#msgInner');
    if(inner){ inner.innerHTML = ''; inner.dataset.count = 0; inner.dataset.role = ''; }
    syncMessages(ctx, el);
  }
  function showTyping(ctx, el){
    var t = el.querySelector('#typingStatus'); if(t) t.classList.add('show');
    ctx.paintAvatars(); scrollBottom(el);
  }
  function hideTyping(el){
    var t = el.querySelector('#typingStatus'); if(t) t.classList.remove('show');
  }

  var timers = [], pendingImage = null, idleTimer = null, lastActivity = Date.now();
  function later(fn, ms){ timers.push(setTimeout(fn, ms)); }
  function clearTimers(el){
    timers.forEach(clearTimeout); timers = []; hideTyping(el);
  }
  function push(ctx, m){ return ctx.pushMsg(m); }

  /* ---------- 我发消息之后的 ta 反应 ---------- */
  function otherNames(ctx){
    var id = ctx.roleId();
    return ctx.state.data.contacts.filter(function(c){ return c.id !== id && c.name; }).map(function(c){ return c.name; });
  }
  function scheduleBehavior(ctx, el, myText){
    clearTimers(el);
    var E = ctx.eff, name = ctx.roleName();

    // 吃醋：消息里提到其他联系人 → 修罗场分类
    var jealous = otherNames(ctx).some(function(n){ return myText && myText.indexOf(n) >= 0; });
    if(jealous && roll(E('msgInteract.jealousy', 0))){
      later(function(){ showTyping(ctx, el); }, 420);
      later(function(){
        hideTyping(el);
        var hit = ctx.pickCard('jealousy', myText, 1, 1)[0];
        push(ctx, { from:'them', type:'text', text:hit ? hit.text : '刚才是提到别人了吗？', t:ctx.nowHM() });
      }, 1250);
      return;
    }

    // 触发词优先：命中就只说那张卡
    var hit = ctx.pickCard('chat', myText, 1, 1)[0];
    var triggerHit = hit && (hit.triggerWords || []).some(function(w){ return w && myText.indexOf(w) >= 0; });
    if(triggerHit){
      later(function(){ showTyping(ctx, el); }, 480);
      later(function(){ hideTyping(el); sendCard(ctx, hit); }, 1250);
      return;
    }

    // 立即阶段
    if(roll(E('pat.chance',0))) later(function(){
      push(ctx, { from:'sys', text:name + ' ' + ctx.patText(), t:ctx.nowHM() });
    }, 420 + Math.random()*320);
    if(roll(E('call.chance',0))) later(function(){
      push(ctx, { from:'them', type:'call', text:name + ' 发起了一次语音通话 · 已接通 1 分钟', t:ctx.nowHM() });
    }, 860 + Math.random()*380);
    if(roll(E('chat.del',0))) later(function(){
      var a = msgs(ctx), last = ctx.lastFrom('me');
      if(last){ a.splice(a.indexOf(last), 1); ctx.save(); redraw(ctx, el); }
      push(ctx, { from:'sys', text:name + ' 删除了一条消息', t:ctx.nowHM() });
    }, 620 + Math.random()*300);
    if(roll(E('chat.addCard',0))) later(function(){
      var ok = ctx.addUserCard(ctx.chatText(), 'chat');
      push(ctx, { from:'sys', text:name + (ok ? ' 把一句话收进了字卡库' : ' 翻了翻字卡库'), t:ctx.nowHM() });
    }, 760 + Math.random()*340);
    if(roll(E('chat.sticker',0)) || roll(E('expression.sticker',0))) later(function(){
      var s = ctx.stickerImage();
      if(s) push(ctx, { from:'them', text:'[表情包]', type:'sticker', image:s, t:ctx.nowHM() });
    }, 940 + Math.random()*380);

    // 字卡征询：ta 问「这句话能不能收进字卡库的聊天分类」
    if(roll(E('extra.cardAsk',0))) later(function(){
      push(ctx, { from:'them', type:'card', text:'这句话能不能收进字卡库的聊天分类？', ask:true, ref:myText, t:ctx.nowHM() });
    }, 1500);

    // 回复阶段：回复最快/最慢（秒）之间显示「正在输入」
    var minSec = E('reply.minSec',1), maxSec = Math.max(minSec, E('reply.maxSec',3));
    var wait = Math.round(rnd(minSec, maxSec) * 1000);
    later(function(){ showTyping(ctx, el); }, Math.min(650, wait * .35));
    later(function(){
      hideTyping(el);
      if(!roll(E('reply.chance',100))) return;                       // 回复概率
      if(roll(E('expression.readNoReply',0))) return;                // 已读不回：整轮不回复
      if(roll(E('recall.chance',0)) || roll(E('chat.recall',0))){
        push(ctx, { from:'sys', text:name + ' 撤回了一条消息', t:ctx.nowHM() }); return;
      }
      // TA 引用：约 85% 引用「你发的消息」，否则引 ta 自己最后一条
      if(roll(E('proactive.quote',0))){
        var src = roll(E('extra.quoteUser',85)) ? ctx.lastFrom('me') : ctx.lastFrom('them');
        push(ctx, { from:'them', type:'text', text:'这句我一直记着。', quoteId:src ? src.id : '', ref:src ? src.text : '', t:ctx.nowHM() });
        return;
      }
      if(roll(E('chat.split',0))){
        var chars = ctx.chatText().replace(/\s/g,'').split('').slice(0, 10);
        chars.forEach(function(ch, i){ later(function(){ push(ctx, { from:'them', text:ch, t:ctx.nowHM() }); }, i*260); });
        return;
      }
      // 多字卡拼接：命中就把抽到的多条挤进同一个气泡
      var joined = roll(E('expression.join',0));
      var lo = joined ? E('expression.joinMin',1) : E('reply.cardsMin',1);
      var hi = joined ? Math.max(lo, E('expression.joinMax',3)) : Math.max(lo, E('reply.cardsMax',1));
      var picked = ctx.pickCard('chat', myText, lo, hi);
      if(picked.length > 1){
        var sticker = roll(E('expression.sticker',0)) ? ctx.stickerImage() : null;
        push(ctx, { from:'them', type:'card', text:'', cards:picked.map(function(c){ return c.text; }), sticker:sticker, t:ctx.nowHM() });
        return;
      }
      var n = roll(E('chat.multi',0)) ? 2 + Math.floor(Math.random()*2) : 1;
      for(var i=0;i<n;i++){
        (function(k){ later(function(){
          var c = picked[k] || ctx.pick(ctx.cardsOf('chat'));
          var sticker = roll(E('expression.sticker',0)) ? ctx.stickerImage() : null;
          push(ctx, { from:'them', type:'text', text:c ? c.text.trim() : ctx.chatText(), sticker:sticker, t:ctx.nowHM() });
        }, k*420); })(i);
      }
    }, Math.max(900, wait));
  }
  function sendCard(ctx, c){
    var name = ctx.roleName();
    if(c.image) return push(ctx, { from:'them', text:'[表情包]', type:'sticker', image:c.image, t:ctx.nowHM() });
    if(c.audio) return push(ctx, { from:'them', text:'[语音]', type:'voice', audio:c.audio, voiceText:c.voiceText || c.text, dur:c.dur || 3, t:ctx.nowHM() });
    if((c.category || c.cat) === 'pat') return push(ctx, { from:'sys', text:name + ' ' + c.text, t:ctx.nowHM() });
    return push(ctx, { from:'them', type:'card', text:c.text, cards:[c.text], t:ctx.nowHM() });
  }

  /* ---------- 空闲主动行为 + 每日计数器 ---------- */
  function proactiveTick(ctx, el){
    if(document.visibilityState !== 'visible') return;
    if(Date.now() - lastActivity < 5 * 60 * 1000) return;
    var p = ctx.state.data.interactions.proactive || {}, fired = [];
    Object.keys(p).forEach(function(k){ if(roll(p[k])) fired.push(k); });
    if(!fired.length) return;
    if(!ctx.bumpDaily('proactiveMsg', 99)) return;
    var k = ctx.pick(fired), name = ctx.roleName();
    lastActivity = Date.now();
    switch(k){
      case 'idleMsg': push(ctx, { from:'them', text:ctx.chatText(), t:ctx.nowHM() }); break;
      case 'pat': if(ctx.bumpDaily('pat',99)) push(ctx, { from:'sys', text:name + ' ' + ctx.patText(), t:ctx.nowHM() }); break;
      case 'redpacket': push(ctx, { from:'them', text:'[红包]', type:'redpacket', amount:1+Math.floor(Math.random()*88), t:ctx.nowHM() }); break;
      case 'survey': if(ctx.bumpDaily('questionnaire',99))
        push(ctx, { from:'them', text:ctx.pick(['今天过得怎么样？','想先聊哪一件？','周末有空吗？']) || '今天过得怎么样？',
                    type:'questionnaire', opts:['还不错','一般般','有点累','下次再说'], t:ctx.nowHM() }); break;
      case 'quote':
        var src = roll(ctx.eff('extra.quoteUser',85)) ? ctx.lastFrom('me') : ctx.lastFrom('them');
        push(ctx, { from:'them', type:'text', text:'这句我一直记着。', quoteId:src ? src.id : '', ref:src ? src.text : '', t:ctx.nowHM() });
        break;
      case 'sticker': var s = ctx.stickerImage(); if(s) push(ctx, { from:'them', text:'[表情包]', type:'sticker', image:s, t:ctx.nowHM() }); break;
      case 'recall': push(ctx, { from:'sys', text:name + ' 撤回了一条消息', t:ctx.nowHM() }); break;
      case 'moments': ctx.postMoment(ctx.chatText()); push(ctx, { from:'sys', text:name + ' 发了一条朋友圈', t:ctx.nowHM() }); break;
    }
  }

  /* ---------- 双击 ta 头像：拍一拍 ---------- */
  function patMeText(text, name){
    var t = String(text || '拍了拍你'), i = t.indexOf('你');
    if(i < 0) return '你' + t;
    return '你' + t.slice(0, i) + ' ' + name + (t.slice(i+1) ? ' ' + t.slice(i+1) : '');
  }
  function patBack(ctx, el){
    var name = ctx.roleName();
    var list = ctx.cardsOf('pat');
    var random = ctx.state.data.interactions.pat.randomType !== false;
    function send(text){
      push(ctx, { from:'sys', text:patMeText(text, name), t:ctx.nowHM() });
      ctx.toast('拍了拍 ' + name);
    }
    if(random || !list.length){ send(ctx.pick(list) ? ctx.pick(list).text : '拍了拍你'); return; }
    var sheet = el.querySelector('#patSheet'); if(!sheet) return;
    sheet.querySelector('#patList').innerHTML = list.map(function(c, i){
      return '<div class="pat-opt" data-pat="' + i + '"><span class="po-ic">✦</span>' + ctx.esc(c.text) + '</div>';
    }).join('') || '<div class="pat-opt" data-pat="-1">拍了拍你</div>';
    sheet.classList.add('open');
  }

  function renderStickers(ctx, el){
    var box = el.querySelector('#stickerPanel'); if(!box) return;
    var list = ctx.cardsOf('sticker').filter(function(c){ return c.image; });
    box.innerHTML = list.length ? list.map(function(c){
      return '<button data-sticker="' + ctx.esc(c.id) + '"><img src="' + c.image + '" alt=""></button>';
    }).join('') : '<div class="sp-empty">还没有表情包。<br>去「字卡库 → 表情包」从相册导入几张吧。</div>';
  }

  /* ---------- 长按消息：撤回 / 存为表情 / 引用 / 收藏 / 删除 ---------- */
  var pressTimer = null, pressIdx = -1;
  function openMsgSheet(ctx, el, idx){
    var m = msgs(ctx)[idx]; if(!m || m.from === 'sys') return;
    var sheet = el.querySelector('#msgSheet'); if(!sheet) return;
    sheet.dataset.idx = idx;
    sheet.querySelector('#msText').textContent = (m.text || '[媒体消息]').slice(0, 40);
    sheet.classList.add('open');
  }
  function msgAction(ctx, el, act){
    var sheet = el.querySelector('#msgSheet'); if(!sheet) return;
    var idx = +sheet.dataset.idx, m = msgs(ctx)[idx];
    sheet.classList.remove('open');
    if(!m) return;
    if(act === 'recall'){
      m.status = 'recalled'; ctx.save(); redraw(ctx, el); ctx.toast('已撤回');
    }else if(act === 'sticker'){
      if(!m.image){ ctx.toast('这条不是图片消息'); return; }
      ctx.state.data.stickers.public.unshift({ id:'s'+Date.now().toString(36), src:m.image, t:ctx.nowHM() });
      ctx.save(); ctx.toast('已存为表情');
    }else if(act === 'quote'){
      var inp = el.querySelector('#msgInput');
      if(inp){ inp.value = '「' + (m.text||'').slice(0,30) + '」'; inp.focus(); }
      el.dataset.quoteId = m.id;
      ctx.toast('已带上引用，发送即可');
    }else if(act === 'fav'){
      ctx.toggleFav({ key:'msg-'+m.id, type:'chat', text:m.text, ref:m.id });
    }else if(act === 'delete'){
      msgs(ctx).splice(idx,1); ctx.save(); redraw(ctx, el); ctx.toast('已删除');
    }
  }

  M.chatView = {
    mount: function(ctx, el){
      lastActivity = Date.now(); pendingImage = null;
      el.innerHTML = bar('<span data-name>' + ctx.esc(ctx.state.data.name) + '</span>', '在线',
        '<div style="display:flex;align-items:center;gap:7px">' +
          '<div class="avatar" data-avatar style="width:32px;height:32px;border-radius:10px">' + ctx.DEFAULT_SVG + '</div>' +
          '<button class="bar-btn" data-set aria-label="设置"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="2" fill="currentColor" stroke="none"/></svg></button></div>') +
        '<div class="msg-wrap" id="msgWrap">' +
          '<div class="chat-empty" id="chatEmpty">' +
            '<div class="avatar lg" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
            '<div class="ce-name" data-name>' + ctx.esc(ctx.state.data.name) + '</div>' +
            '<div class="ce-sub">还没有消息，发第一条吧</div>' +
            '<div class="ce-sub" style="font-size:11px;color:#c0c0c0">点头像换图 · 双击头像拍一拍 · 长按消息更多操作</div>' +
          '</div>' +
          '<div class="msg-inner" id="msgInner" data-count="0"></div>' +
        '</div>' +
        '<div class="loc-mini" id="locMini"><span class="lm-dot"></span><span id="locMiniText">共享定位中</span><button id="locMiniClose">×</button></div>' +
        '<div class="sticker-panel" id="stickerPanel"></div>' +
        '<div class="pending-bar" id="pendingBar">' +
          '<div class="pb-img" id="pendingImg"></div>' +
          '<div class="pb-body"><b>待发送图片</b>可以直接点发送，也可以先写一句再发</div>' +
          '<button class="pb-del" id="pendingDel">×</button></div>' +
        '<div class="typing-status" id="typingStatus"><div class="avatar" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
          '<span>' + ctx.esc(ctx.state.data.name) + ' 正在输入</span><span class="ts-dots"><i></i><i></i><i></i></span></div>' +
        '<div class="composer">' +
          '<button class="emoji-btn" id="stickerBtn" aria-label="表情包"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><circle cx="9" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9.5" r="1" fill="currentColor" stroke="none"/></svg></button>' +
          '<button class="tool-btn" id="toolBtn" aria-label="工具箱"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg></button>' +
          '<textarea id="msgInput" rows="1" placeholder="写点什么…"></textarea>' +
          '<button class="img-btn" id="imgBtn" aria-label="发送图片"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 4.5-4.5 3.5 3.5 3-3 5 5"/></svg></button>' +
          '<button class="send-btn" id="sendBtn">发送</button>' +
        '</div>' +
        '<div class="pat-sheet" id="patSheet"><div class="pat-card">' +
          '<h3>选一句拍一拍</h3><p>点一条，就拍一下 ' + ctx.esc(ctx.state.data.name) + '</p>' +
          '<div class="pat-list" id="patList"></div>' +
          '<button class="pat-cancel" id="patCancel">取消</button></div></div>' +
        '<div class="pat-sheet" id="msgSheet"><div class="pat-card">' +
          '<h3>这条消息</h3><p id="msText"></p>' +
          '<div class="pat-list" id="msList">' +
            '<div class="pat-opt" data-msg="recall">撤回</div>' +
            '<div class="pat-opt" data-msg="sticker">存为表情</div>' +
            '<div class="pat-opt" data-msg="quote">引用</div>' +
            '<div class="pat-opt" data-msg="fav">收藏</div>' +
            '<div class="pat-opt" data-msg="delete">删除</div>' +
          '</div>' +
          '<button class="pat-cancel" id="msgCancel">取消</button></div></div>' +
        '<input type="file" id="chatImageInput" accept="image/*" hidden>';

      function send(){
        var input = el.querySelector('#msgInput'), text = input.value.trim();
        if(!text && !pendingImage) return;
        var m = { from:'me', type:pendingImage ? 'image' : 'text', text:text || '[图片]', t:ctx.nowHM() };
        if(pendingImage){ m.image = pendingImage; }
        if(el.dataset.quoteId){ m.quoteId = el.dataset.quoteId; delete el.dataset.quoteId; }
        push(ctx, m);
        input.value = ''; input.style.height = '';
        el.querySelector('#pendingBar').classList.remove('show');
        pendingImage = null;
        el.querySelector('#stickerPanel').classList.remove('open');
        lastActivity = Date.now();
        input.focus();
        scheduleBehavior(ctx, el, m.text);
      }
      el._send = send;

      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('[data-set]')){ ctx.openApp('chatSettingsView'); return; }
        if(e.target.closest('#sendBtn')){ send(); return; }
        if(e.target.closest('#imgBtn')){ el.querySelector('#chatImageInput').click(); return; }
        if(e.target.closest('#toolBtn')){ ctx.openApp('toolboxView'); return; }
        if(e.target.closest('#stickerBtn')){ renderStickers(ctx, el); el.querySelector('#stickerPanel').classList.toggle('open'); return; }
        if(e.target.closest('#pendingDel')){ pendingImage = null; el.querySelector('#pendingBar').classList.remove('show'); return; }
        if(e.target.closest('#locMiniClose')){ el.querySelector('#locMini').classList.remove('show'); ctx.state.data.locations.shared=false; ctx.save(); return; }
        var ask = e.target.closest('[data-ask]');
        if(ask){
          var ar = ask.closest('.msg-row'), am = msgs(ctx)[+ar.dataset.idx];
          if(am && am.ref){ ctx.addUserCard(am.ref, 'chat'); ctx.toast('已收进「聊天」字卡库'); }
          return;
        }
        var ma = e.target.closest('[data-msg]');
        if(ma){ msgAction(ctx, el, ma.getAttribute('data-msg')); return; }
        if(e.target.closest('#msgCancel') || e.target.id === 'msgSheet'){ el.querySelector('#msgSheet').classList.remove('open'); return; }
        var st = e.target.closest('[data-sticker]');
        if(st){
          var c = ctx.cardsOf('sticker').filter(function(x){ return x.id === st.getAttribute('data-sticker'); })[0];
          if(c && c.image){
            push(ctx, { from:'me', text:'[表情包]', type:'sticker', image:c.image, t:ctx.nowHM() });
            lastActivity = Date.now(); el.querySelector('#stickerPanel').classList.remove('open');
          }
          return;
        }
        var po = e.target.closest('[data-pat]');
        if(po){
          var i = +po.getAttribute('data-pat'), list = ctx.cardsOf('pat');
          var text = i >= 0 && list[i] ? list[i].text : '拍了拍你';
          push(ctx, { from:'sys', text:patMeText(text, ctx.roleName()), t:ctx.nowHM() });
          el.querySelector('#patSheet').classList.remove('open'); ctx.toast('拍了拍 ' + ctx.roleName());
          return;
        }
        if(e.target.closest('#patCancel') || e.target.id === 'patSheet'){ el.querySelector('#patSheet').classList.remove('open'); return; }
        var rp = e.target.closest('[data-rp]');
        if(rp){
          var row = rp.closest('.msg-row'), idx = +row.dataset.idx, msg = msgs(ctx)[idx];
          if(msg && !msg.claimed){
            msg.claimed = true; ctx.save();
            rp.classList.add('claimed'); rp.querySelector('.rp-sub').textContent = '已领取';
            push(ctx, { from:'sys', text:'你领取了 ' + ctx.roleName() + ' 的红包', t:ctx.nowHM() });
          }
          return;
        }
        var opt = e.target.closest('[data-opt]');
        if(opt){
          var r2 = opt.closest('.msg-row'), i2 = +r2.dataset.idx, m2 = msgs(ctx)[i2];
          if(m2 && !m2.answer){
            m2.answer = m2.opts[+opt.getAttribute('data-opt')]; ctx.save();
            var sv = r2.querySelector('.survey');
            sv.querySelectorAll('.sv-opt').forEach(function(o, oi){ o.classList.toggle('picked', m2.opts[oi] === m2.answer); });
            var done = document.createElement('div'); done.className = 'sv-done'; done.textContent = '已选：' + m2.answer; sv.appendChild(done);
            push(ctx, { from:'sys', text:'问卷已提交：' + m2.answer, t:ctx.nowHM() });
          }
          return;
        }
        var au = e.target.closest('[data-audio]');
        if(au){
          var r3 = au.closest('.msg-row'), m3 = msgs(ctx)[+r3.dataset.idx];
          if(m3 && m3.audio){ try{ new Audio(m3.audio).play(); }catch(err){ ctx.toast('播放失败'); } }
          return;
        }
      };
      el.ondblclick = function(e){ if(e.target.closest('[data-avatar]')){ e.preventDefault(); patBack(ctx, el); } };
      el.addEventListener('pointerdown', function(e){
        var row = e.target.closest('.msg-row');
        if(!row || e.target.closest('[data-avatar]') || e.target.closest('button')) return;
        pressIdx = +row.dataset.idx;
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function(){ openMsgSheet(ctx, el, pressIdx); }, 520);
      });
      ['pointerup','pointercancel','pointermove','pointerleave'].forEach(function(ev){
        el.addEventListener(ev, function(){ clearTimeout(pressTimer); });
      });
      el.oninput = function(e){
        if(e.target.id === 'msgInput'){ e.target.style.height = 'auto'; e.target.style.height = Math.min(96, e.target.scrollHeight) + 'px'; }
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'msgInput' && !e.shiftKey){ e.preventDefault(); send(); }
      };
      el.onchange = function(e){
        if(e.target.id === 'chatImageInput'){
          var f = e.target.files && e.target.files[0];
          if(f) ctx.compressImage(f, 1400, .82, function(url, err){
            if(!url){ ctx.toast(err || '读取失败'); return; }
            pendingImage = url;
            el.querySelector('#pendingImg').style.backgroundImage = 'url("' + url.replace(/"/g,'%22') + '")';
            el.querySelector('#pendingBar').classList.add('show');
            ctx.toast('图片已放好，可写字引用后发送。');
          });
          e.target.value = '';
        }
      };
      syncMessages(ctx, el);
      var loc = ctx.state.data.locations;
      if(loc && loc.shared){
        var lm = el.querySelector('#locMini');
        if(lm){ lm.classList.add('show'); el.querySelector('#locMiniText').textContent = '共享定位中 · 距离 ' + locDist(loc) + ' m'; }
      }
      clearInterval(idleTimer);
      idleTimer = setInterval(function(){ proactiveTick(ctx, el); }, 30000);
      ctx.onChatActivity = function(){ lastActivity = Date.now(); };
    },
    onShow: function(ctx, el){ redraw(ctx, el); renderStickers(ctx, el); ctx.paintNames(); ctx.paintAvatars(); scrollBottom(el); },
    refresh: function(ctx, el){ syncMessages(ctx, el); },
    onHide: function(ctx, el){ clearTimers(el); },
    unmount: function(ctx, el){
      clearTimers(el); clearInterval(idleTimer); idleTimer = null; clearTimeout(pressTimer);
      el.onclick = el.ondblclick = el.oninput = el.onkeydown = el.onchange = null;
      el.innerHTML = '';
    }
  };
  function locDist(loc){
    var a = loc.me || {x:0,y:0}, b = loc.ta || {x:0,y:0};
    return Math.round(Math.sqrt(Math.pow(a.x-b.x,2)+Math.pow(a.y-b.y,2)) * 12);
  }
})();
