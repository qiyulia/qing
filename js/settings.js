/* 聊天 · 设置（资料 / 美化 / 后台 / 数据 / 关于）/ 名称 / 关于 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var TABS = [ {k:'profile',n:'资料'}, {k:'beauty',n:'美化'}, {k:'engine',n:'后台'}, {k:'data',n:'数据'}, {k:'about',n:'关于'} ];
  var tab = 'profile';

  function read(ctx, path){
    var parts = path.split('.'), cur = ctx.state.data.settings || {};
    for(var i=0;i<parts.length;i++){ cur = cur && cur[parts[i]]; }
    return cur === undefined || cur === null ? 0 : Number(cur);
  }
  function write(ctx, path, v){
    var parts = path.split('.'), cur = ctx.state.data.settings;
    for(var i=0;i<parts.length-1;i++){ if(!cur[parts[i]]) cur[parts[i]] = {}; cur = cur[parts[i]]; }
    cur[parts[parts.length-1]] = v;
    ctx.save();
  }
  function numRow(ctx, path, label, min, max, def, unit, step){
    var v = read(ctx, path);
    return '<div class="ov-row" data-path="' + path + '" data-min="' + min + '" data-max="' + max + '" data-step="' + (step||5) + '">' +
      '<div class="ov-head"><span>' + label + '</span><span class="ov-def">默认值</span></div>' +
      '<div class="ov-ctrl">' +
        '<button class="ov-step" data-dec>－' + (step||5) + '</button>' +
        '<input class="ov-input" type="number" min="' + min + '" max="' + max + '" value="' + v + '" data-num="' + path + '">' +
        '<button class="ov-step" data-inc>＋' + (step||5) + '</button>' +
        '<span class="ov-unit">' + (unit || '%') + '</span>' +
      '</div></div>';
  }
  function group(ctx, title, rows){
    return '<div class="group-title">' + title + '</div><div class="group">' + rows.join('') + '</div>';
  }
  function paintStorage(ctx, el){
    var v = el.querySelector('#storageValue'); if(!v) return;
    ctx.storageEstimate(function(txt){ if(v.isConnected) v.textContent = txt; });
  }

  function body(ctx){
    var d = ctx.state.data;
    if(tab === 'profile'){
      return '<div class="settings-title">资料</div>' +
        '<div class="profile-card" id="profileCard">' +
          '<div class="avatar xl" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
          '<div><div class="p-name" data-name>' + ctx.esc(d.name) + '</div><div class="p-sub">点头像换图，点名称改名</div></div>' +
          '<span class="arrow">›</span></div>' +
        group(ctx, '基本信息', [
          '<div class="row" data-nav="name">名称 <span class="value" data-name>' + ctx.esc(d.name) + '</span> <span class="arrow">›</span></div>',
          '<div class="row" data-nav="avatar">更换头像 <span class="arrow">›</span></div>',
          '<div class="row" data-nav="contacts">角色与单独设置 <span class="value">' + d.contacts.length + ' 位</span> <span class="arrow">›</span></div>'
        ]) +
        '<div class="settings-hint">当前角色：' + ctx.esc(ctx.roleName()) + '。点通讯录里的名字可切换角色，聊天记录互不干扰；所有消息、信、朋友圈都按 roleId 隔离。</div>' +
        group(ctx, '本机记录', [
          '<div class="row">备注 <span class="value">' + (d.note ? ctx.esc(d.note.slice(0,14)) : '未填写') + '</span></div>',
          '<div class="row">生日 <span class="value">' + (d.birthday || '未填写') + '</span></div>'
        ]);
    }
    if(tab === 'beauty'){
      return '<div class="settings-title">美化</div>' +
        group(ctx, '外观', [
          '<div class="row" data-nav="avatar">ta 的头像 <span class="arrow">›</span></div>',
          '<div class="row" data-nav="moments">朋友圈封面 <span class="arrow">›</span></div>',
          '<div class="row" data-do="resetLayout">重置图标布局 <span class="arrow">›</span></div>',
          '<div class="row" data-do="addPage">新增一页 <span class="arrow">›</span></div>'
        ]) +
        '<div class="settings-hint">整体保持黑、白、灰。每页 8 格，左右滑动翻页；长按图标 1 秒后可拖动，超过屏幕会自动滚动。</div>';
    }
    if(tab === 'engine'){
      var g1 = group(ctx, '回复 · 每句话最少/最多、最快/最慢', [
        numRow(ctx,'reply.chance','回复概率',0,100,100,'%',5),
        numRow(ctx,'reply.minSec','回复最快（秒）',0,60,1,'秒',1),
        numRow(ctx,'reply.maxSec','回复最慢（秒）',0,120,3,'秒',1),
        numRow(ctx,'reply.cardsMin','每句话最少几张卡',1,8,1,'张',1),
        numRow(ctx,'reply.cardsMax','每句话最多几张卡',1,8,1,'张',1)
      ]);
      var g2 = group(ctx, '表达', [
        numRow(ctx,'expression.mood','情绪出现',0,100,0,'%',5),
        numRow(ctx,'expression.patMe','拍我',0,100,0,'%',5),
        numRow(ctx,'expression.sticker','主动发表情包',0,100,0,'%',5),
        numRow(ctx,'expression.voice','发语音字卡',0,100,0,'%',5),
        numRow(ctx,'expression.readNoReply','已读不回',0,100,0,'%',5),
        numRow(ctx,'expression.join','多字卡拼接概率',0,100,0,'%',5),
        numRow(ctx,'expression.joinMin','拼接最少条',1,8,1,'条',1),
        numRow(ctx,'expression.joinMax','拼接最多条',1,8,3,'条',1)
      ]);
      var g3 = group(ctx, '消息互动', [
        numRow(ctx,'msgInteract.recallSelf','撤回自己消息',0,100,0,'%',5),
        numRow(ctx,'msgInteract.fav','收藏消息',0,100,0,'%',5),
        numRow(ctx,'msgInteract.jealousy','提到其他角色时吃醋',0,100,0,'%',5),
        numRow(ctx,'extra.quoteUser','引用「你发的消息」概率',0,100,85,'%',5),
        numRow(ctx,'extra.cardAsk','字卡征询',0,100,0,'%',5),
        numRow(ctx,'extra.voiceToText','语音转文字（1 开 / 0 关）',0,1,1,'',1),
        numRow(ctx,'extra.inviteLocation','邀请开启定位',0,100,0,'%',5)
      ]);
      return '<div class="settings-title">后台</div>' +
        '<div class="settings-hint" style="margin-top:0">这里的数值是「新建角色的默认值」；每个角色仍可在通讯录 ✎ 里单独修改，取值时 override ?? settings。<br>概率 ±5% 步进，秒 / 条数 ±1，也可以直接打字输入。</div>' +
        g1 + g2 + g3 +
        '<div class="group"><div class="row" data-do="resetEngine">恢复默认参数</div></div>';
    }
    if(tab === 'data'){
      return '<div class="settings-title">数据</div>' +
        group(ctx, '本地存储 · shiyi-db / IndexedDB', [
          '<div class="row" id="storageRow">存储用量 <span class="value" id="storageValue">读取中…</span></div>',
          '<div class="row" data-do="export">导出数据 <span class="arrow">›</span></div>',
          '<div class="row" data-do="import">导入数据 <span class="arrow">›</span></div>'
        ]) +
        '<div class="settings-hint">21 张表按版本逐次升级，改动立即排队写入，1 秒内的操作也不会丢。备份不包含本地音频文件。</div>' +
        group(ctx, '清理', [
          '<div class="row danger" data-do="clear">删除本次聊天（按 roleId，不可恢复）</div>',
          '<div class="row" data-do="clearMarket">清理已结束的集市卡片</div>',
          '<div class="row danger" data-do="reset">恢复默认（全部数据）</div>',
          '<div class="row" data-do="relock">重新上锁</div>'
        ]);
    }
    return '<div class="settings-title">关于</div>' +
      '<div class="about-body">一个只保留黑、白与一段对话的界面。<br>名称、头像、消息、字卡、朋友圈、图标布局与各个功能页的数据都留在这台设备的 IndexedDB 里，不经服务器，刷新也不会丢。<br>功能页按需加载与渲染，离开即卸载，聊天页除外。</div>' +
      '<div class="settings-foot">CHUANXUN · 1.0</div>';
  }

  M.settingsView = {
    mount: function(ctx, el){
      tab = 'profile';
      function render(){
        el.innerHTML =
          '<div class="app-bar">' + BACK + '<div class="bar-title"><span>设置</span></div><span style="width:38px"></span></div>' +
          '<div class="set-tabs">' + TABS.map(function(t){
            return '<button data-tab="' + t.k + '"' + (t.k === tab ? ' class="on"' : '') + '>' + t.n + '</button>';
          }).join('') + '</div>' +
          '<div class="settings-scroll">' + body(ctx) + '<div class="settings-foot">CHUANXUN · 1.0</div></div>';
        paintStorage(ctx, el); ctx.paintNames(); ctx.paintAvatars();
      }
      render();
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        var tb = e.target.closest('[data-tab]');
        if(tb){ tab = tb.getAttribute('data-tab'); render(); return; }
        var nav = e.target.closest('[data-nav]');
        if(nav){
          var k = nav.getAttribute('data-nav');
          if(k === 'name') ctx.openApp('nameView');
          else if(k === 'avatar') ctx.pickAvatar();
          else if(k === 'contacts') ctx.openApp('contactsView');
          else if(k === 'moments') ctx.openApp('momentsView');
          return;
        }
        var step = e.target.closest('[data-inc],[data-dec]');
        if(step){
          var row = step.closest('.ov-row'), inp = row.querySelector('.ov-input');
          var st = +row.getAttribute('data-step'), lo = +row.getAttribute('data-min'), hi = +row.getAttribute('data-max');
          var v = Math.max(lo, Math.min(hi, (Number(inp.value)||0) + (step.hasAttribute('data-inc') ? st : -st)));
          write(ctx, row.getAttribute('data-path'), v); render(); return;
        }
        if(e.target.closest('#storageRow')){ paintStorage(ctx, el); return; }
        var row = e.target.closest('[data-do]'); if(!row) return;
        var act = row.getAttribute('data-do');
        if(act === 'clear'){
          ctx.state.data.messages.length = 0; ctx.save(); ctx.refreshMounted(); ctx.toast('当前角色的聊天已清空。');
        }else if(act === 'reset'){
          try{ localStorage.removeItem('chuanxun.modern.v3'); }catch(e){}
          ctx.state.data = ctx.defaults(); ctx.state.page = 0;
          ctx.save(); ctx.renderHome(); ctx.refreshMounted(); ctx.toast('已恢复默认。'); render();
        }else if(act === 'resetEngine'){
          ctx.state.data.settings = ctx.defaultInteractions(); ctx.state.data.interactions = ctx.state.data.settings;
          ctx.save(); render(); ctx.toast('默认参数已恢复。');
        }else if(act === 'clearMarket'){
          var a = ctx.state.data.messages;
          ctx.state.data.messages = a.filter(function(m){
            return !(m.type === 'market' && (m.status === '收下' || m.status === '退回' || m.status === '买下' || (Date.now() - (m.ts||0) > 86400000)));
          });
          ctx.save(); ctx.refreshMounted(); ctx.toast('已清理结束的集市卡片。'); render();
        }else if(act === 'resetLayout'){
          ctx.state.data.layout = ctx.defaultLayout(); ctx.state.page = 0;
          ctx.save(); ctx.renderHome(); ctx.toast('图标布局已重置。');
        }else if(act === 'addPage'){
          if(ctx.state.data.layout.length >= ctx.MAX_PAGES){ ctx.toast('最多 ' + ctx.MAX_PAGES + ' 页。'); return; }
          ctx.state.data.layout.push(ctx.emptyPage());
          ctx.save(); ctx.renderHome(); ctx.goPage(ctx.state.data.layout.length - 1); ctx.toast('已新增一页。');
        }else if(act === 'export') ctx.exportData();
        else if(act === 'import') ctx.importPick();
        else if(act === 'relock'){ ctx.closeApp('settingsView'); ctx.relock(); }
      };
      el.onchange = el.oninput = function(e){
        if(e.type !== 'change' || !e.target.classList || !e.target.classList.contains('ov-input')) return;
        var row = e.target.closest('.ov-row');
        var lo = +row.getAttribute('data-min'), hi = +row.getAttribute('data-max');
        var v = Math.max(lo, Math.min(hi, Math.round(Number(e.target.value)||0)));
        write(ctx, row.getAttribute('data-path'), v);
        e.target.value = v;
      };
    },
    refresh: function(ctx){ ctx.paintNames(); ctx.paintAvatars(); },
    unmount: function(ctx, el){ el.onclick = el.onchange = el.oninput = null; el.innerHTML = ''; }
  };

  M.nameView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar"><button class="bar-btn text" data-cancel>取消</button>' +
          '<div class="bar-title"><span>名称</span></div>' +
          '<button class="bar-btn text" data-save>保存</button></div>' +
        '<div class="settings-scroll">' +
          '<div class="group-title" style="padding-top:24px">当前角色的名称</div>' +
          '<div class="group"><input class="name-input" id="nameInput" type="text" maxlength="20" placeholder="输入名称"></div>' +
          '<div class="settings-hint">这个名字会显示在聊天顶部、通讯录、朋友圈，以及 ta 发来的系统提示里。切换角色后各自独立。</div>' +
        '</div>';
      var input = el.querySelector('#nameInput'); input.value = ctx.roleName();
      function saveName(){
        var v = input.value.trim();
        if(!v){ ctx.toast('名称不能为空。'); return; }
        var id = ctx.roleId(), c = ctx.state.data.contacts.filter(function(x){ return x.id === id; })[0];
        if(c) c.name = v.slice(0, 20);
        ctx.state.data.name = v.slice(0, 20); ctx.save();
        ctx.closeApp('nameView'); ctx.refreshMounted(); ctx.toast('名称已更新。');
      }
      el.onclick = function(e){
        if(e.target.closest('[data-cancel]')){ ctx.closeApp('nameView'); return; }
        if(e.target.closest('[data-save]')) saveName();
      };
      el.onkeydown = function(e){ if(e.key === 'Enter' && e.target.id === 'nameInput'){ e.preventDefault(); saveName(); } };
      setTimeout(function(){ if(input.isConnected) input.focus(); }, 320);
    },
    unmount: function(ctx, el){ el.onclick = el.onkeydown = null; el.innerHTML = ''; }
  };

  M.aboutView = {
    mount: function(ctx, el){
      el.innerHTML = '<div class="app-bar">' + BACK + '<div class="bar-title"><span>关于</span></div><span style="width:38px"></span></div>' +
        '<div class="settings-scroll"><div class="settings-title">关于</div>' +
        '<div class="about-body">按你的要求略过。</div><div class="settings-foot">CHUANXUN · 1.0</div></div>';
      el.onclick = function(e){ if(e.target.closest('[data-back]')) ctx.closeApp('aboutView'); };
    },
    unmount: function(ctx, el){ el.onclick = null; el.innerHTML = ''; }
  };
})();
