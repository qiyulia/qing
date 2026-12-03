/* 聊天 · 通讯录：点名字切换当前 roleId 并进聊天；✎ 单独改这个角色的覆盖值 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var FIELDS = [
    { g:'回复', list:[
      { k:'reply.chance', n:'回复概率' },
      { k:'expression.readNoReply', n:'已读不回' },
      { k:'expression.join', n:'多字卡拼接' },
      { k:'expression.sticker', n:'文字配表情包' }
    ]},
    { g:'表达', list:[
      { k:'pat.chance', n:'拍一拍我' },
      { k:'call.chance', n:'通话概率' },
      { k:'recall.chance', n:'撤回消息概率' },
      { k:'expression.mood', n:'情绪出现' },
      { k:'expression.voice', n:'发语音字卡' }
    ]},
    { g:'消息互动', list:[
      { k:'chat.recall', n:'撤回' },
      { k:'chat.del', n:'删除' },
      { k:'chat.split', n:'拆词' },
      { k:'chat.multi', n:'多条回复' },
      { k:'chat.addCard', n:'想加字卡' },
      { k:'msgInteract.jealousy', n:'提到其他角色时吃醋' }
    ]},
    { g:'主动', list:[
      { k:'proactive.idleMsg', n:'主动发信息' },
      { k:'proactive.pat', n:'拍一拍' },
      { k:'proactive.redpacket', n:'发红包' },
      { k:'proactive.survey', n:'发问卷' },
      { k:'proactive.quote', n:'引用回复' },
      { k:'proactive.moments', n:'发朋友圈' }
    ]}
  ];
  var sub = null;

  function effRow(ctx, f){
    var v = ctx.eff(f.k, 0), c = ctx.state.data.contacts.filter(function(x){ return x.id === ctx.roleId(); })[0];
    var own = c && c.override && c.override[f.k] !== undefined;
    return '<div class="ov-row" data-k="' + f.k + '">' +
      '<div class="ov-head"><span>' + f.n + '</span>' + (own ? '<span class="ov-own">已单独设置</span>' : '<span class="ov-def">跟随默认</span>') + '</div>' +
      '<div class="ov-ctrl">' +
        '<button class="ov-step" data-step="-5">－5</button>' +
        '<input class="ov-input" type="number" min="0" max="100" step="1" value="' + v + '" data-in="' + f.k + '">' +
        '<button class="ov-step" data-step="5">＋5</button>' +
        '<span class="ov-unit">%</span>' +
        (own ? '<button class="ov-clear" data-clear="' + f.k + '">恢复默认</button>' : '') +
      '</div></div>';
  }
  function listHTML(ctx){
    var d = ctx.state.data, cur = ctx.roleId();
    var rows = d.contacts.map(function(c){
      var n = (d.chats[c.id] || []).length;
      return '<div class="contact-row' + (c.id === cur ? ' cur' : '') + '" data-role="' + ctx.esc(c.id) + '">' +
        '<div class="avatar xl" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
        '<div class="cr-body"><span class="c-name">' + ctx.esc(c.name) + '</span>' +
          '<span class="c-sub">' + n + ' 条消息' + (c.id === cur ? ' · 当前角色' : '') + '</span></div>' +
        '<button class="cr-edit" data-edit="' + ctx.esc(c.id) + '" aria-label="单独设置">✎</button>' +
        '<span class="arrow">›</span></div>';
    }).join('');
    return '<div class="app-bar">' + BACK +
        '<div class="bar-title"><span>通讯录</span><small>' + d.contacts.length + ' 位角色</small></div>' +
        '<button class="bar-btn text" id="addRole">＋</button></div>' +
      '<div class="settings-scroll" style="background:#fff">' +
        '<div class="settings-hint" style="margin:0;padding:12px 16px">点名字 = 切换成这个角色并进入聊天，每个角色的聊天记录互不干扰。<br>点 ✎ 单独改这个角色的回复与概率；没改的项沿用设置里的默认值。</div>' +
        '<div class="group-title">角色</div><div class="group" id="contactList">' + rows + '</div>' +
        '<div class="settings-foot">CHUANXUN · 角色隔离</div>' +
      '</div>';
  }
  function editHTML(ctx, id){
    var c = ctx.state.data.contacts.filter(function(x){ return x.id === id; })[0] || { name:id, override:{} };
    var body = FIELDS.map(function(g){
      return '<div class="group-title">' + g.g + '</div><div class="group">' + g.list.map(function(f){ return effRow(ctx, f); }).join('') + '</div>';
    }).join('');
    return '<div class="app-bar">' +
        '<button class="bar-btn" data-back-list aria-label="返回">' + BACK.match(/<svg[\s\S]*?<\/svg>/)[0] + '</button>' +
        '<div class="bar-title"><span>' + ctx.esc(c.name) + ' · 单独设置</span><small>覆盖值</small></div>' +
        '<span style="width:38px"></span></div>' +
      '<div class="settings-scroll">' +
        '<div class="settings-title">单独设置</div>' +
        '<div class="settings-hint" style="margin-top:0">设置里的数值是「新建角色的默认值」；这里单独改的覆盖值只作用于「' + ctx.esc(c.name) + '」，取值时 override ?? settings。<br>±5% 步进，也可以直接打字输入。</div>' +
        body +
        '<div class="group"><div class="row danger" data-clear-all>清空这个角色的所有覆盖值</div></div>' +
        '<div class="settings-foot">CHUANXUN · 每角色独立</div>' +
      '</div>';
  }

  M.contactsView = {
    mount: function(ctx, el){
      sub = null;
      function render(){ el.innerHTML = sub ? editHTML(ctx, sub) : listHTML(ctx); ctx.paintNames(); ctx.paintAvatars(); }
      render();
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;
        if(e.target.closest('[data-back]')){
          if(sub){ sub = null; render(); return; }
          ctx.goHome(); return;
        }
        if(e.target.closest('[data-back-list]')){ sub = null; render(); return; }
        if(e.target.closest('#addRole')){
          var name = window.prompt('新角色的名字'); if(!name) return;
          var id = 'r' + Date.now().toString(36);
          ctx.state.data.contacts.push({ id:id, name:name.trim().slice(0,20), avatar:null, note:'', birthday:'', override:{} });
          ctx.save(); render(); ctx.toast('已新增角色「' + name.trim().slice(0,20) + '」'); return;
        }
        var ed = e.target.closest('[data-edit]');
        if(ed){ e.stopPropagation(); ctx.setRole(ed.getAttribute('data-edit')); sub = ctx.roleId(); render(); return; }
        var clr = e.target.closest('[data-clear]');
        if(clr){ ctx.setOverride(clr.getAttribute('data-clear'), null); render(); ctx.toast('已恢复默认'); return; }
        if(e.target.closest('[data-clear-all]')){
          var c = ctx.state.data.contacts.filter(function(x){ return x.id === sub; })[0];
          if(c) c.override = {};
          ctx.save(); render(); ctx.toast('覆盖值已清空'); return;
        }
        var step = e.target.closest('[data-step]');
        if(step){
          var row = step.closest('.ov-row'), inp = row.querySelector('.ov-input');
          var v = Math.max(0, Math.min(100, (Number(inp.value)||0) + Number(step.getAttribute('data-step'))));
          ctx.setOverride(row.getAttribute('data-k'), v); render(); return;
        }
        var role = e.target.closest('[data-role]');
        if(role){
          var id = role.getAttribute('data-role');
          ctx.setRole(id);
          ctx.closeApp('contactsView'); ctx.openChat();
          ctx.toast('已切换到「' + ctx.roleName() + '」');
          return;
        }
      };
      el.onchange = el.oninput = function(e){
        if(e.target.classList && e.target.classList.contains('ov-input') && e.type === 'change'){
          var v = Math.max(0, Math.min(100, Math.round(Number(e.target.value)||0)));
          ctx.setOverride(e.target.getAttribute('data-in'), v); render();
        }
      };
      ctx.paintNames(); ctx.paintAvatars();
    },
    refresh: function(ctx, el){ ctx.paintNames(); ctx.paintAvatars(); },
    unmount: function(ctx, el){ el.onclick = el.onchange = el.oninput = null; el.innerHTML = ''; sub = null; }
  };
})();
