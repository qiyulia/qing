/* 传讯 · 会话列表 + 聊天页（聊天页为唯一常驻视图，离开不销毁、只做增量更新） */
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

  /* ---------------- 会话列表 ---------------- */
  function renderList(ctx, el){
    var box = el.querySelector('#chatList'); if(!box) return;
    var q = (el.querySelector('#searchInput') || {}).value || '';
    q = q.trim().toLowerCase();
    var last = ctx.lastMsg(), preview = last ? last.text : '（暂无消息）';
    if(q && ctx.state.data.name.toLowerCase().indexOf(q) < 0 && preview.toLowerCase().indexOf(q) < 0){
      box.innerHTML = '<div class="list-empty">没有找到相关消息。<br>换个词再试试。</div>';
      return;
    }
    box.innerHTML = '<div class="chat-item" id="chatItem">' + ctx.avatarHTML('') +
      '<div class="meta"><div class="name" data-name>' + ctx.esc(ctx.state.data.name) + '</div>' +
      '<div class="preview">' + ctx.esc(preview) + '</div></div>' +
      '<div class="side"><span class="time">' + (last ? ctx.esc(last.t) : '') + '</span></div></div>';
    ctx.paintNames(); ctx.paintAvatars();
  }
  M.listView = {
    mount: function(ctx, el){
      el.innerHTML = bar('传讯', '收件箱 · 1 个会话',
        '<button class="bar-btn" data-set aria-label="设置"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="2" fill="currentColor" stroke="none"/></svg></button>') +
        '<div class="search-row"><input id="searchInput" type="text" placeholder="搜索姓名或消息…"></div>' +
        '<div class="chat-list" id="chatList"></div>' +
        '<div class="list-foot">— 消息仅存于本机，不上传云端 —</div>';
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;              // 头像交给全局换图
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('[data-set]')){ ctx.openApp('settingsView'); return; }
        if(e.target.closest('#chatItem')) ctx.openApp('chatView');
      };
      el.oninput = function(e){ if(e.target.id === 'searchInput') renderList(ctx, el); };
      renderList(ctx, el);
    },
    refresh: function(ctx, el){ renderList(ctx, el); },
    onHide: function(){},
    unmount: function(ctx, el){ el.onclick = el.oninput = null; el.innerHTML = ''; }
  };

  /* ---------------- 聊天页 ---------------- */
  function meAvatar(){
    var a = document.createElement('div');
    a.className = 'avatar sm'; a.style.background = '#767676'; a.style.color = '#fff';
    a.style.fontSize = '13px'; a.textContent = '我';
    return a;
  }
  function buildRow(ctx, m){
    var row = document.createElement('div');
    row.className = 'msg-row ' + (m.from === 'me' ? 'mine' : 'theirs');
    var bub = document.createElement('div'); bub.className = 'bubble'; bub.textContent = m.text;
    if(m.from === 'me'){ row.appendChild(bub); row.appendChild(meAvatar()); }
    else{
      var av = document.createElement('div');
      av.className = 'avatar sm'; av.setAttribute('data-avatar',''); av.innerHTML = ctx.DEFAULT_SVG;
      row.appendChild(av); row.appendChild(bub);
    }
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
    var typing = el.querySelector('#typingRow');
    if(count === 0 || msgs.length < count){ inner.innerHTML = ''; count = 0; typing = null; }
    var lastMin = count > 0 ? toMin(msgs[count-1] && msgs[count-1].t) : -999;
    for(var i = count; i < msgs.length; i++){
      var m = msgs[i], mm = toMin(m.t);
      if(i === 0 || (mm >= 0 && mm - lastMin >= 5)){
        var d = document.createElement('div'); d.className = 'time-divider'; d.textContent = m.t;
        if(typing) inner.insertBefore(d, typing); else inner.appendChild(d);
        lastMin = mm;
      }
      var row = buildRow(ctx, m);
      if(typing) inner.insertBefore(row, typing); else inner.appendChild(row);
    }
    inner.dataset.count = msgs.length;
    ctx.paintNames(); ctx.paintAvatars();
    scrollBottom(el);
  }
  function showTyping(ctx, el){
    if(el.querySelector('#typingRow')) return;
    var inner = el.querySelector('#msgInner'); if(!inner) return;
    var row = document.createElement('div'); row.className = 'msg-row theirs typing'; row.id = 'typingRow';
    var av = document.createElement('div'); av.className = 'avatar sm'; av.setAttribute('data-avatar',''); av.innerHTML = ctx.DEFAULT_SVG;
    var bub = document.createElement('div'); bub.className = 'bubble'; bub.innerHTML = '<i></i><i></i><i></i>';
    row.appendChild(av); row.appendChild(bub); inner.appendChild(row);
    ctx.paintAvatars(); scrollBottom(el);
  }
  function hideTyping(el){ var t = el.querySelector('#typingRow'); if(t) t.remove(); }

  var replyTimer = null, typingTimer = null;
  M.chatView = {
    mount: function(ctx, el){
      el.innerHTML = bar('<span data-name>' + ctx.esc(ctx.state.data.name) + '</span>', '在线',
        '<button class="bar-btn" data-set aria-label="设置"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="2" fill="currentColor" stroke="none"/></svg></button>') +
        '<div class="msg-wrap" id="msgWrap">' +
          '<div class="chat-empty" id="chatEmpty">' +
            '<div class="avatar lg" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
            '<div class="ce-name" data-name>' + ctx.esc(ctx.state.data.name) + '</div>' +
            '<div class="ce-sub">还没有消息，发第一条吧</div>' +
            '<div class="ce-sub" style="font-size:11px;color:#c0c0c0">点按头像可更换</div>' +
          '</div>' +
          '<div class="msg-inner" id="msgInner" data-count="0"></div>' +
        '</div>' +
        '<div class="emoji-panel" id="emojiPanel">' +
          ctx.SYMBOLS.map(function(x){ return '<button type="button">' + x + '</button>'; }).join('') +
        '</div>' +
        '<div class="composer">' +
          '<button class="emoji-btn" id="emojiBtn" aria-label="添加符号"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><circle cx="9" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9.5" r="1" fill="currentColor" stroke="none"/></svg></button>' +
          '<textarea id="msgInput" rows="1" placeholder="写点什么…"></textarea>' +
          '<button class="send-btn" id="sendBtn">发送</button>' +
        '</div>';

      function send(){
        var input = el.querySelector('#msgInput'), text = input.value.trim();
        if(!text) return;
        ctx.state.data.messages.push({ from:'me', text:text, t:ctx.nowHM() });
        ctx.save();
        input.value = ''; input.style.height = '';
        var ep = el.querySelector('#emojiPanel'); if(ep) ep.classList.remove('open');
        syncMessages(ctx, el); ctx.refreshMounted();
        input.focus();
        if(!ctx.state.data.autoReply) return;
        clearTimeout(replyTimer); clearTimeout(typingTimer);
        replyTimer = setTimeout(function(){
          showTyping(ctx, el);
          typingTimer = setTimeout(function(){
            hideTyping(el);
            ctx.state.data.messages.push({ from:'them', text:ctx.REPLY[Math.floor(Math.random()*ctx.REPLY.length)], t:ctx.nowHM() });
            ctx.save(); syncMessages(ctx, el); ctx.refreshMounted();
          }, 900 + Math.random()*600);
        }, 800 + Math.random()*700);
      }
      el._send = send;
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;
        if(e.target.closest('[data-back]')){ ctx.closeApp('chatView'); return; }
        if(e.target.closest('[data-set]')){ ctx.openApp('settingsView'); return; }
        if(e.target.closest('#sendBtn')){ send(); return; }
        if(e.target.closest('#emojiBtn')){ el.querySelector('#emojiPanel').classList.toggle('open'); return; }
        var sym = e.target.closest('#emojiPanel button');
        if(sym){
          var input = el.querySelector('#msgInput');
          input.value += sym.textContent; input.focus();
          input.style.height = 'auto'; input.style.height = Math.min(96, input.scrollHeight) + 'px';
        }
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
      syncMessages(ctx, el);
    },
    onShow: function(ctx, el){ syncMessages(ctx, el); ctx.paintNames(); ctx.paintAvatars(); scrollBottom(el); },
    refresh: function(ctx, el){ syncMessages(ctx, el); },
    onHide: function(){},
    unmount: function(ctx, el){
      clearTimeout(replyTimer); clearTimeout(typingTimer);
      el.onclick = el.oninput = el.onkeydown = null; el.innerHTML = '';
    }
  };
})();
