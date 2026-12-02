/* 传讯 · 设置 / 名称 / 关于 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';

  function paintStorage(ctx, el){
    var v = el.querySelector('#storageValue'); if(!v) return;
    ctx.storageEstimate(function(txt){ if(v.isConnected) v.textContent = txt; });
  }

  M.settingsView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>设置</span></div><span style="width:38px"></span></div>' +
        '<div class="settings-scroll">' +
          '<div class="settings-title">设置</div>' +
          '<div class="profile-card" id="profileCard">' +
            '<div class="avatar xl" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
            '<div><div class="p-name" data-name>' + ctx.esc(ctx.state.data.name) + '</div><div class="p-sub">点头像换图，点名称改名</div></div>' +
            '<span class="arrow">›</span>' +
          '</div>' +
          '<div class="group-title">对话</div>' +
          '<div class="group">' +
            '<div class="row" data-nav="name">名称 <span class="value" id="nameValue" data-name>' + ctx.esc(ctx.state.data.name) + '</span> <span class="arrow">›</span></div>' +
            '<div class="row" data-nav="avatar">更换头像 <span class="arrow">›</span></div>' +
            '<div class="row" data-toggle="auto">自动回复 <span class="switch' + (ctx.state.data.autoReply ? ' on' : '') + '" id="autoSwitch"></span></div>' +
            '<div class="row danger" data-do="clear">清空聊天记录</div>' +
          '</div>' +
          '<div class="settings-hint">点 ta 的头像即可从相册选图更换，图片会自动处理为黑白。<br>开启自动回复后，发送消息时会收到一条简短回复；默认关闭，对话保持干净。</div>' +
          '<div class="group-title">主屏</div>' +
          '<div class="group">' +
            '<div class="row" data-do="resetLayout">重置图标布局 <span class="arrow">›</span></div>' +
            '<div class="row" data-do="addPage">新增一页 <span class="arrow">›</span></div>' +
          '</div>' +
          '<div class="settings-hint">每页 8 格，左右滑动翻页；长按图标 1 秒后可拖动，拖到屏幕边缘会自动翻页，松手即落到那一页。</div>' +
          '<div class="group-title">本地存储 · IndexedDB</div>' +
          '<div class="group">' +
            '<div class="row" id="storageRow">存储用量 <span class="value" id="storageValue">读取中…</span></div>' +
            '<div class="row" data-do="export">导出数据 <span class="arrow">›</span></div>' +
            '<div class="row" data-do="import">导入数据 <span class="arrow">›</span></div>' +
          '</div>' +
          '<div class="settings-hint">名称、头像、消息、字卡、朋友圈、图标布局和每个页面写的内容都存在浏览器的大容量 IndexedDB 里；每次改动都会立即排队写入，1 秒内的操作也不会丢。换域名或换设备时用「导出 / 导入数据」搬迁。</div>' +
          '<div class="group-title">通用</div>' +
          '<div class="group">' +
            '<div class="row" data-nav="about">关于 <span class="arrow">›</span></div>' +
            '<div class="row" data-do="reset">恢复默认</div>' +
            '<div class="row" data-do="relock">重新上锁</div>' +
          '</div>' +
          '<div class="settings-foot">CHUANXUN · 1.0</div>' +
        '</div>';
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;   // 换图交给全局
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        var nav = e.target.closest('[data-nav]');
        if(nav){
          var k = nav.getAttribute('data-nav');
          if(k === 'name'){ ctx.openApp('nameView'); }
          else if(k === 'avatar') ctx.pickAvatar();
          else if(k === 'about') ctx.openApp('aboutView');
          return;
        }
        if(e.target.closest('[data-toggle]')){
          ctx.state.data.autoReply = !ctx.state.data.autoReply;
          ctx.save();
          var sw = el.querySelector('#autoSwitch'); if(sw) sw.classList.toggle('on', ctx.state.data.autoReply);
          ctx.toast(ctx.state.data.autoReply ? '自动回复已开启。' : '自动回复已关闭。');
          return;
        }
        if(e.target.closest('#storageRow')){ paintStorage(ctx, el); return; }
        var row = e.target.closest('[data-do]'); if(!row) return;
        var act = row.getAttribute('data-do');
        if(act === 'clear'){
          ctx.state.data.messages = []; ctx.save(); ctx.refreshMounted(); ctx.toast('聊天记录已清空。');
        }else if(act === 'reset'){
          ctx.state.data = ctx.defaults(); ctx.state.page = 0;
          ctx.save(); ctx.renderHome(); ctx.refreshMounted(); ctx.toast('已恢复默认。');
        }else if(act === 'resetLayout'){
          ctx.state.data.layout = ctx.defaultLayout(); ctx.state.page = 0;
          ctx.save(); ctx.renderHome(); ctx.toast('图标布局已重置。');
        }else if(act === 'addPage'){
          if(ctx.state.data.layout.length >= ctx.MAX_PAGES){ ctx.toast('最多 ' + ctx.MAX_PAGES + ' 页。'); return; }
          ctx.state.data.layout.push(ctx.emptyPage());
          ctx.save(); ctx.renderHome(); ctx.goPage(ctx.state.data.layout.length - 1);
          ctx.toast('已新增一页。');
        }else if(act === 'export') ctx.exportData();
        else if(act === 'import') ctx.importPick();
        else if(act === 'relock'){ ctx.closeApp('settingsView'); ctx.relock(); }
      };
      paintStorage(ctx, el);
      ctx.paintNames(); ctx.paintAvatars();
    },
    refresh: function(ctx, el){
      var sw = el.querySelector('#autoSwitch'); if(sw) sw.classList.toggle('on', ctx.state.data.autoReply);
      ctx.paintNames(); ctx.paintAvatars();
    },
    unmount: function(ctx, el){ el.onclick = null; el.innerHTML = ''; }
  };

  M.nameView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' +
          '<button class="bar-btn text" data-cancel>取消</button>' +
          '<div class="bar-title"><span>名称</span></div>' +
          '<button class="bar-btn text" data-save>保存</button></div>' +
        '<div class="settings-scroll">' +
          '<div class="group-title" style="padding-top:24px">对话名称</div>' +
          '<div class="group"><input class="name-input" id="nameInput" type="text" maxlength="20" placeholder="输入名称"></div>' +
          '<div class="settings-hint">这个名字会显示在会话列表、通讯录、聊天顶部和朋友圈。</div>' +
        '</div>';
      var input = el.querySelector('#nameInput'); input.value = ctx.state.data.name;
      function saveName(){
        var v = input.value.trim();
        if(!v){ ctx.toast('名称不能为空。'); return; }
        ctx.state.data.name = v.slice(0, 20); ctx.save();
        ctx.closeApp('nameView'); ctx.refreshMounted(); ctx.toast('名称已更新。');
      }
      el.onclick = function(e){
        if(e.target.closest('[data-cancel]')){ ctx.closeApp('nameView'); return; }
        if(e.target.closest('[data-save]')) saveName();
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'nameInput'){ e.preventDefault(); saveName(); }
      };
      setTimeout(function(){ if(input.isConnected) input.focus(); }, 320);
    },
    unmount: function(ctx, el){ el.onclick = el.onkeydown = null; el.innerHTML = ''; }
  };

  M.aboutView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>关于</span></div><span style="width:38px"></span></div>' +
        '<div class="settings-scroll">' +
          '<div class="settings-title">关于</div>' +
          '<div class="about-body">一个只保留黑、白与一段对话的界面。<br>名称、头像、消息、字卡、朋友圈和图标布局都留在这台设备的 IndexedDB 里，容量比普通网页存储大得多，不经服务器，刷新也不会丢。<br>功能页按需加载与渲染，离开即卸载，聊天页除外。</div>' +
          '<div class="settings-foot">CHUANXUN · 1.0</div>' +
        '</div>';
      el.onclick = function(e){ if(e.target.closest('[data-back]')) ctx.closeApp('aboutView'); };
    },
    unmount: function(ctx, el){ el.onclick = null; el.innerHTML = ''; }
  };
})();
