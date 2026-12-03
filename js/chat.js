/* 聊天 · 聊天页（唯一常驻视图；媒体消息 / 拍一拍 / 表情包 / 工具箱 / 自动行为） */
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
  function buildRow(ctx, m, index){
    if(m.from === 'sys'){
      var sys = document.createElement('div'); sys.className = 'sys-msg'; sys.textContent = m.text;
      return sys;
    }
    var row = document.createElement('div');
    row.className = 'msg-row ' + (m.from === 'me' ? 'mine' : 'theirs');
    row.dataset.idx = index;
    var content;

    if(m.kind === 'redpacket'){
      content = document.createElement('div');
      content.className = 'redpacket' + (m.claimed ? ' claimed' : '');
      content.innerHTML = '<div class="rp-top"><span class="rp-ic">¥</span><span>' + (m.amount || 8) + '.00</span></div>' +
        '<div class="rp-sub">' + (m.claimed ? '已领取' : '点一下领取') + '</div>';
      content.setAttribute('data-rp','');
    }else if(m.kind === 'survey'){
      content = document.createElement('div'); content.className = 'survey';
      var h = '<div class="sv-q">' + ctx.esc(m.text) + '</div>';
      (m.opts || []).forEach(function(o, i){ h += '<div class="sv-opt' + (m.answer === o ? ' picked' : '') + '" data-opt="' + i + '">' + ctx.esc(o) + '</div>'; });
      if(m.answer) h += '<div class="sv-done">已选：' + ctx.esc(m.answer) + '</div>';
      content.innerHTML = h;
    }else{
      var bub = document.createElement('div');
      bub.className = 'bubble';
      if(m.kind === 'image' || m.image){
        bub.className += m.kind === 'sticker' ? ' sticker-bubble' : ' img-bubble';
        if(m.text && m.text !== '[图片]' && m.text !== '[表情包]'){
          var t = document.createElement('div'); t.className = 'quote-ref'; t.textContent = m.text; bub.appendChild(t);
        }
        bub.appendChild(img(m.image));
      }else if(m.audio){
        bub.className += ' voice-bubble';
        bub.innerHTML = '<span class="voice-wave"><i></i><i></i><i></i><i></i><i></i></span><span>' + (m.dur || 3) + '″</span>';
        bub.setAttribute('data-audio','');
      }else if(m.kind === 'quote'){
        bub.className += ' quote-bubble';
        var r = document.createElement('span'); r.className = 'quote-ref'; r.textContent = m.ref || ''; bub.appendChild(r);
        var q = document.createElement('span'); q.textContent = m.text; bub.appendChild(q);
      }else{
        bub.textContent = m.text;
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
    var msgs = ctx.state.data.messages;
    var count = +(inner.dataset.count || 0);
    var empty = el.querySelector('#chatEmpty');
    if(empty) empty.classList.toggle('hide', msgs.length > 0);
    if(count === 0 || msgs.length < count){ inner.innerHTML = ''; count = 0; }
    var lastMin = count > 0 ? toMin(msgs[count-1] && msgs[count-1].t) : -999;
    for(var i = count; i < msgs.length; i++){
      var m = msgs[i], mm = toMin(m.t);
      if(i === 0 || (mm >= 0 && mm - lastMin >= 5)){
        var d = document.createElement('div'); d.className = 'time-divider'; d.textContent = m.t;
        inner.appendChild(d); lastMin = mm;
      }
      inner.appendChild(buildRow(ctx, m, i));
    }
    inner.dataset.count = msgs.length;
    ctx.paintNames(); ctx.paintAvatars();
    scrollBottom(el);
  }
  function redraw(ctx, el){
    var inner = el.querySelector('#msgInner'); if(inner) inner.dataset.count = 0;
    syncMessages(ctx, el);
  }
  function showTyping(ctx, el){
    var t = el.querySelector('#typingStatus'); if(t) t.classList.add('show');
    ctx.paintAvatars();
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

  /* ---------- 触发词：聊天里打出触发词，ta 用对应字卡回应 ---------- */
  function triggeredCard(ctx, text){
    var cards = ctx.allCards();
    for(var i=0;i<cards.length;i++){
      var words = (cards[i].trigger || '').split(/[,，、\s]+/).filter(Boolean);
      for(var j=0;j<words.length;j++) if(text.indexOf(words[j]) >= 0) return cards[i];
    }
    return null;
  }
  function sendCardAsThem(ctx, c){
    var name = ctx.state.data.name;
    if(c.image) return push(ctx, { from:'them', text:'[表情包]', kind:'sticker', image:c.image, t:ctx.nowHM() });
    if(c.audio) return push(ctx, { from:'them', text:'[语音]', audio:c.audio, voiceText:c.voiceText || c.text, dur:c.dur || 3, t:ctx.nowHM() });
    if(c.cat === 'pat') return push(ctx, { from:'sys', text:name + ' ' + c.text, t:ctx.nowHM() });
    return push(ctx, { from:'them', text:c.text, t:ctx.nowHM() });
  }

  /* ---------- 我发消息之后的 ta 反应 ---------- */
  function scheduleBehavior(ctx, el, myText){
    var hit = triggeredCard(ctx, myText || '');
    if(hit){
      clearTimers(el);
      later(function(){ showTyping(ctx, el); }, 520);
      later(function(){ hideTyping(el); sendCardAsThem(ctx, hit); }, 1250);
      return;
    }
    var I = ctx.state.data.interactions;
    var chat = I.chat || {}, pat = I.pat || {};
    clearTimers(el);
    var name = ctx.state.data.name;
    var withTyping = false;

    // 立即阶段
    if(roll(pat.chance)) later(function(){
      push(ctx, { from:'sys', text:name + ' ' + ctx.patText(), t:ctx.nowHM() });
    }, 420 + Math.random()*320);
    if(roll(I.call && I.call.chance)) later(function(){
      push(ctx, { from:'sys', text:name + ' 发起了一次语音通话 · 已接通 1 分钟', t:ctx.nowHM() });
    }, 860 + Math.random()*380);
    if(roll(chat.del)) later(function(){
      var msgs = ctx.state.data.messages, last = ctx.lastFrom('me');
      if(last){ msgs.splice(msgs.indexOf(last), 1); ctx.save(); redraw(ctx, el); }
      push(ctx, { from:'sys', text:name + ' 删除了一条消息', t:ctx.nowHM() });
    }, 620 + Math.random()*300);
    if(roll(chat.addCard)) later(function(){
      var ok = ctx.addUserCard(ctx.chatText(), 'chat');
      push(ctx, { from:'sys', text:name + (ok ? ' 把一句话收进了字卡库' : ' 翻了翻字卡库'), t:ctx.nowHM() });
    }, 760 + Math.random()*340);
    if(roll(chat.sticker)) later(function(){
      var src = ctx.stickerImage();
      if(src) push(ctx, { from:'them', text:'[表情包]', kind:'sticker', image:src, t:ctx.nowHM() });
    }, 940 + Math.random()*380);

    // 回复阶段
    var willReply = roll(I.reply && I.reply.chance);
    if(willReply){
      withTyping = true;
      later(function(){ showTyping(ctx, el); }, 1100 + Math.random()*380);
      later(function(){
        hideTyping(el);
        if(roll(I.recall && I.recall.chance) || roll(chat.recall)){
          push(ctx, { from:'sys', text:name + ' 撤回了一条消息', t:ctx.nowHM() }); return;
        }
        if(roll(chat.split)){
          var chars = ctx.chatText().replace(/\s/g,'').split('').slice(0, 10);
          chars.forEach(function(ch, i){ later(function(){ push(ctx, { from:'them', text:ch, t:ctx.nowHM() }); }, i*260); });
          return;
        }
        var n = roll(chat.multi) ? 2 + Math.floor(Math.random()*2) : 1;
        for(var i=0;i<n;i++){
          (function(k){ later(function(){ push(ctx, { from:'them', text:ctx.chatText(), t:ctx.nowHM() }); }, k*420); })(i);
        }
      }, 1900 + Math.random()*560);
    }
    if(!withTyping) hideTyping(el);
  }

  /* ---------- 空闲 5 分钟后的主动行为 ---------- */
  function proactiveTick(ctx, el){
    if(document.visibilityState !== 'visible') return;
    if(Date.now() - lastActivity < 5 * 60 * 1000) return;
    var p = ctx.state.data.interactions.proactive || {};
    var fired = [];
    Object.keys(p).forEach(function(k){ if(roll(p[k])) fired.push(k); });
    if(!fired.length) return;
    var k = ctx.pick(fired), name = ctx.state.data.name;
    lastActivity = Date.now();
    var msg = null;
    switch(k){
      case 'idleMsg': push(ctx, { from:'them', text:ctx.chatText(), t:ctx.nowHM() }); break;
      case 'pat': push(ctx, { from:'sys', text:name + ' ' + ctx.patText(), t:ctx.nowHM() }); break;
      case 'redpacket': push(ctx, { from:'them', text:'[红包]', kind:'redpacket', amount:1+Math.floor(Math.random()*88), t:ctx.nowHM() }); break;
      case 'survey': push(ctx, { from:'them', text:ctx.pick(['今天过得怎么样？','想先聊哪一件？','周末有空吗？']) || '今天过得怎么样？',
                                 kind:'survey', opts:['还不错','一般般','有点累','下次再说'], t:ctx.nowHM() }); break;
      case 'quote':
        var last = ctx.lastFrom('me');
        push(ctx, { from:'them', text:last ? '这句我一直记着。' : '刚看到。', kind:'quote', ref:last ? last.text : '', t:ctx.nowHM() });
        break;
      case 'sticker': var s = ctx.stickerImage(); if(s) push(ctx, { from:'them', text:'[表情包]', kind:'sticker', image:s, t:ctx.nowHM() }); break;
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
    var name = ctx.state.data.name;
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
    box.innerHTML = list.length ? list.map(function(c, i){
      return '<button data-sticker="' + ctx.esc(c.id) + '"><img src="' + c.image + '" alt=""></button>';
    }).join('') : '<div class="sp-empty">还没有表情包。<br>去「字卡库 → 表情包」从相册导入几张吧。</div>';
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
            '<div class="ce-sub" style="font-size:11px;color:#c0c0c0">点头像换图 · 双击头像拍一拍</div>' +
          '</div>' +
          '<div class="msg-inner" id="msgInner" data-count="0"></div>' +
          '<div class="typing-status" id="typingStatus"><div class="avatar" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
            '<span>' + ctx.esc(ctx.state.data.name) + ' 正在输入</span><span class="ts-dots"><i></i><i></i><i></i></span></div>' +
        '</div>' +
        '<div class="sticker-panel" id="stickerPanel"></div>' +
        '<div class="pending-bar" id="pendingBar">' +
          '<div class="pb-img" id="pendingImg"></div>' +
          '<div class="pb-body"><b>待发送图片</b>可以直接点发送，也可以先写一句再发</div>' +
          '<button class="pb-del" id="pendingDel">×</button></div>' +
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
        '<input type="file" id="chatImageInput" accept="image/*" hidden>';

      function send(){
        var input = el.querySelector('#msgInput'), text = input.value.trim();
        if(!text && !pendingImage) return;
        var m = { from:'me', text:text || '[图片]', t:ctx.nowHM() };
        if(pendingImage){ m.image = pendingImage; m.kind = 'image'; }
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
        if(e.target.closest('[data-avatar]')) return;   // 单击换图 / 双击拍一拍由下面接管
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('[data-set]')){ ctx.openApp('chatSettingsView'); return; }
        if(e.target.closest('#sendBtn')){ send(); return; }
        if(e.target.closest('#imgBtn')){ el.querySelector('#chatImageInput').click(); return; }
        if(e.target.closest('#toolBtn')){ ctx.openApp('toolboxView'); return; }
        if(e.target.closest('#stickerBtn')){
          renderStickers(ctx, el);
          el.querySelector('#stickerPanel').classList.toggle('open'); return;
        }
        if(e.target.closest('#pendingDel')){
          pendingImage = null; el.querySelector('#pendingBar').classList.remove('show'); return;
        }
        var st = e.target.closest('[data-sticker]');
        if(st){
          var c = ctx.cardsOf('sticker').filter(function(x){ return x.id === st.getAttribute('data-sticker'); })[0];
          if(c && c.image){
            push(ctx, { from:'me', text:'[表情包]', kind:'sticker', image:c.image, t:ctx.nowHM() });
            lastActivity = Date.now();
            el.querySelector('#stickerPanel').classList.remove('open');
          }
          return;
        }
        var po = e.target.closest('[data-pat]');
        if(po){
          var i = +po.getAttribute('data-pat'), list = ctx.cardsOf('pat');
          var text = i >= 0 && list[i] ? list[i].text : '拍了拍你';
          push(ctx, { from:'sys', text:patMeText(text, ctx.state.data.name), t:ctx.nowHM() });
          el.querySelector('#patSheet').classList.remove('open');
          ctx.toast('拍了拍 ' + ctx.state.data.name);
          return;
        }
        if(e.target.closest('#patCancel') || e.target.id === 'patSheet'){
          el.querySelector('#patSheet').classList.remove('open'); return;
        }
        // 红包 / 问卷 / 语音
        var rp = e.target.closest('[data-rp]');
        if(rp){
          var row = rp.closest('.msg-row'), idx = +row.dataset.idx, msg = ctx.state.data.messages[idx];
          if(msg && !msg.claimed){
            msg.claimed = true; ctx.save();
            rp.classList.add('claimed'); rp.querySelector('.rp-sub').textContent = '已领取';
            push(ctx, { from:'sys', text:'你领取了 ' + ctx.state.data.name + ' 的红包', t:ctx.nowHM() });
          }
          return;
        }
        var opt = e.target.closest('[data-opt]');
        if(opt){
          var r2 = opt.closest('.msg-row'), i2 = +r2.dataset.idx, m2 = ctx.state.data.messages[i2];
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
          var r3 = au.closest('.msg-row'), m3 = ctx.state.data.messages[+r3.dataset.idx];
          if(m3 && m3.audio){ try{ new Audio(m3.audio).play(); }catch(err){ ctx.toast('播放失败'); } }
          return;
        }
      };
      el.ondblclick = function(e){
        if(e.target.closest('[data-avatar]')){ e.preventDefault(); patBack(ctx, el); }
      };
      el.oninput = function(e){
        if(e.target.id === 'msgInput'){
          e.target.style.height = 'auto';
          e.target.style.height = Math.min(96, e.target.scrollHeight) + 'px';
        }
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
      clearInterval(idleTimer);
      idleTimer = setInterval(function(){ proactiveTick(ctx, el); }, 30000);
      ctx.onChatActivity = function(){ lastActivity = Date.now(); };
    },
    onShow: function(ctx, el){ syncMessages(ctx, el); renderStickers(ctx, el); ctx.paintNames(); ctx.paintAvatars(); scrollBottom(el); },
    refresh: function(ctx, el){ syncMessages(ctx, el); },
    onHide: function(ctx, el){ clearTimers(el); },
    unmount: function(ctx, el){
      clearTimers(el); clearInterval(idleTimer); idleTimer = null;
      el.onclick = el.ondblclick = el.oninput = el.onkeydown = el.onchange = null;
      el.innerHTML = '';
    }
  };
})();
