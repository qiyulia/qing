/* 聊天 · 右侧互动设置抽屉（侧滑进入；点设置才挂载，关闭即卸载） */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};

  function svg(inner){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }
  var ICON = {
    pat:    svg('<circle cx="12" cy="12" r="2.8"/><path d="M6.6 6.6a7.6 7.6 0 0 0 0 10.8M17.4 6.6a7.6 7.6 0 0 1 0 10.8M3.8 3.8a11.6 11.6 0 0 0 0 16.4M20.2 3.8a11.6 11.6 0 0 1 0 16.4"/>'),
    reply:  svg('<path d="M20 11.4a7.6 7.6 0 0 1-7.6 7.6 8.2 8.2 0 0 1-3.2-.7L4.8 20l1.7-4.6A7.6 7.6 0 1 1 20 11.4Z"/><path d="M9 11.5h7M9 14.5h4"/>'),
    call:   svg('<path d="M6.4 3.6 9 8.2 7.3 10a11.6 11.6 0 0 0 6.7 6.7L15.8 15l4.6 2.6v2.5a1.9 1.9 0 0 1-2.1 1.9A16.4 16.4 0 0 1 4 5.7a1.9 1.9 0 0 1 2.4-2.1Z"/>'),
    recall: svg('<path d="M4.5 10h9.8a6 6 0 1 1 0 12H8"/><path d="m8.5 5.5-4 4.5 4 4.5"/>'),
    chat:   svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h10M7 13.5h7"/>'),
    other:  svg('<circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/>'),
    reset:  svg('<path d="M4.5 11a7.5 7.5 0 1 1 2.2 5.4"/><path d="M4.5 5.5V11H10"/>'),
    help:   svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.6 2.3c-.9.5-1.2 1-1.2 2"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>'),
    close:  svg('<path d="m6 6 12 12M18 6 6 18"/>'),
    back:   svg('<path d="m15 5-7 7 7 7"/>')
  };
  var ITEMS = [
    { key:'pat',    short:'拍一拍', name:'拍一拍',       cls:'ic-dark',
      desc:'ta 随机拍一拍你的概率；双击 ta 的头像也能主动拍回去。' },
    { key:'reply',  short:'回复',   name:'回复概率',     cls:'ic-white',
      desc:'你每发一条消息，ta 按这个概率回一句。0% 表示从不自动回复。' },
    { key:'call',   short:'通话',   name:'通话概率',     cls:'ic-light',
      desc:'按这个概率，ta 会发起一次语音通话，聊天里留下一条通话记录。' },
    { key:'recall', short:'撤回',   name:'撤回消息概率', cls:'ic-mid',
      desc:'ta 要回复时，按这个概率把话收回去，只留下撤回提示。' },
    { key:'chat',   short:'聊天设置', name:'聊天设置',   cls:'ic-pale',
      desc:'撤回、删除、拆词、多条回复、想加字卡、发表情包，六项行为各自的概率。' },
    { key:'other',  short:'其他',   name:'其他',         cls:'ic-white',
      desc:'ta 在空闲时主动找你：拍一拍、发消息、红包、问卷、引用、表情包、撤回、发朋友圈。后续继续补充。' }
  ];
  var CHAT_KEYS = [
    { k:'recall',  n:'撤回',        d:'回复后把话收回去' },
    { k:'del',     n:'删除',        d:'删掉最近一条消息' },
    { k:'split',   n:'拆词',        d:'把一句话拆成好几条发' },
    { k:'multi',   n:'多条回复',    d:'一次连着回好几条' },
    { k:'addCard', n:'想加字卡',    d:'把一句内置字卡收进字卡库' },
    { k:'sticker', n:'发表情包',    d:'从表情包字卡里随机发一张' }
  ];
  var PRO_KEYS = [
    { k:'idleMsg',   n:'主动发信息',   d:'空闲满 5 分钟后主动发一句' },
    { k:'pat',       n:'拍一拍我',     d:'空闲时拍一拍你' },
    { k:'redpacket', n:'发红包',       d:'空闲时丢一个红包过来' },
    { k:'survey',    n:'主动发问卷',   d:'空闲时发一张小问卷' },
    { k:'quote',     n:'引用回复',     d:'引用你之前说过的一句话' },
    { k:'sticker',   n:'发表情包',     d:'空闲时发一张表情包' },
    { k:'recall',    n:'撤回',         d:'空闲时撤回点什么' },
    { k:'moments',   n:'发朋友圈',     d:'往朋友圈里发一条动态' }
  ];
  function find(key){ for(var i=0;i<ITEMS.length;i++) if(ITEMS[i].key === key) return ITEMS[i]; return ITEMS[0]; }
  function it(ctx){ return ctx.state.data.interactions; }
  function pct(ctx, key){ return Number(it(ctx)[key] && it(ctx)[key].chance) || 0; }

  var sub = null, closing = false, closeTimer = null, rerender = null;
  function stepper(key, val, group){
    var attr = group ? ' data-pkey="' + key + '"' : '';
    return '<div class="ds-stepper">' +
      '<button data-minus="5"' + attr + '>－5%</button>' +
      '<input class="ds-num-input" type="number" min="0" max="100" step="1" value="' + val + '" data-pnum="' + key + '"' + attr + '>' +
      '<button data-plus="5"' + attr + '>＋5%</button></div>';
  }
  function pctRow(label, desc, val, dataKey, dataVal){
    return '<div class="ds-item"><div class="ds-item-head"><span>' + label + '</span><span class="di-val" data-num="' + dataKey + '">' + val + '%</span></div>' +
      '<div style="font-size:10px;color:#9a9a9a;margin-top:3px">' + desc + '</div>' +
      '<input class="ds-slider" type="range" min="0" max="100" step="1" value="' + val + '" data-pkey="' + dataKey + '" data-pval="' + dataVal + '">' +
      stepper(dataKey, val, true) +
      '<div class="ds-presets" data-pgroup="' + dataKey + '">' + [0,25,50,75,100].map(function(p){ return '<button data-pp="' + p + '" data-pkey="' + dataKey + '" data-pval="' + dataVal + '">' + p + '</button>'; }).join('') + '</div></div>';
  }
  function subShell(ctx, key, body){
    var x = find(key);
    return '<div class="drawer-mask" data-close></div>' +
      '<div class="drawer-panel" id="drPanel"><div class="drawer-sub">' +
        '<div class="app-bar">' +
          '<button class="bar-btn" data-back-sub aria-label="返回">' + ICON.back + '</button>' +
          '<div class="bar-title"><span>' + x.name + '</span></div>' +
          '<span style="width:38px"></span></div>' +
        '<div class="drawer-sub-body">' + body + '</div>' +
        '<button class="ds-done" data-done>完成</button>' +
      '</div></div>';
  }
  function mainHTML(ctx){
    var apps = ITEMS.map(function(x){
      return '<button class="drawer-app" data-app="' + x.key + '">' +
        '<span class="da-box ' + x.cls + '">' + ICON[x.key] + '</span>' +
        '<span class="da-name">' + x.short + '</span></button>';
    }).join('');
    return '<div class="drawer-mask" data-close></div>' +
      '<div class="drawer-panel" id="drPanel">' +
        '<div class="drawer-scroll">' +
          '<div class="drawer-head"><div class="drawer-title">互动设置</div>' +
            '<div class="drawer-tag"><span class="dot"></span> 本机运行 · 改动即时保存</div></div>' +
          '<div class="drawer-grid">' + apps + '</div>' +
          '<div class="drawer-tip">点上面的图标，进入对应设置里更改<br>这里是新建角色的默认值；每个角色可在通讯录 ✎ 单独改</div>' +
        '</div>' +
        '<div class="drawer-foot">' +
          '<button data-foot-reset><span class="df-ic">' + ICON.reset + '</span>重置</button>' +
          '<button data-foot-help><span class="df-ic">' + ICON.help + '</span>说明</button>' +
          '<button data-close><span class="df-ic">' + ICON.close + '</span>关闭</button>' +
        '</div></div>';
  }
  function singleHTML(ctx, key){
    var x = find(key), v = pct(ctx, key);
    var extra = '';
    if(key === 'pat'){
      extra = '<div class="ds-label">拍一拍文案</div>' +
        '<input class="ds-input" id="dsText" type="text" maxlength="30" value="' + ctx.esc(it(ctx).pat.text || '拍了拍你') + '" placeholder="拍了拍你">' +
        '<div class="ds-preview" id="dsPreview">' + ctx.esc(ctx.state.data.name) + ' ' + ctx.esc(it(ctx).pat.text || '拍了拍你') + '</div>' +
        '<div class="ds-toggle" data-toggle-random>随机拍一拍类型' +
          '<span class="switch' + (it(ctx).pat.randomType !== false ? ' on' : '') + '" id="randomSwitch"></span></div>' +
        '<div class="ds-note">开启：双击 ta 的头像，从「拍一拍」字卡库里随机取一条。<br>关闭：双击头像会弹出字卡列表，由你点一条再拍。</div>';
    }
    var body = '<div class="ds-kicker">互动设置</div><div class="ds-title">' + x.name + '</div>' +
      '<div class="ds-desc">' + x.desc + '</div>' +
      '<div class="ds-value"><span id="dsNum">' + v + '</span><small>%</small></div>' +
      '<input class="ds-slider" id="dsSlider" type="range" min="0" max="100" step="1" value="' + v + '">' +
      '<div class="ds-scale"><span>从不 · 0%</span><span>一半 · 50%</span><span>总是 · 100%</span></div>' +
      stepper(key, v, false) +
      '<div class="ds-presets">' + [0,25,50,75,100].map(function(p){ return '<button data-p="' + p + '">' + p + '%</button>'; }).join('') + '</div>' +
      '<div class="ds-note" style="margin-top:14px">这里的数值是「新建角色的默认值」；每个角色仍可在通讯录 ✎ 里单独修改。</div>' + extra;
    return subShell(ctx, key, body);
  }
  function chatHTML(ctx){
    var body = '<div class="ds-kicker">聊天设置</div><div class="ds-title">聊天里的六个小动作</div>' +
      '<div class="ds-desc">你发消息之后，ta 按各自概率做出反应。全部为 0% 时对话保持干净。</div><div class="ds-group">' +
      CHAT_KEYS.map(function(x){ return pctRow(x.n, x.d, it(ctx).chat[x.k] || 0, 'chat.' + x.k, ''); }).join('') + '</div>';
    return subShell(ctx, 'chat', body);
  }
  function otherHTML(ctx){
    var body = '<div class="ds-kicker">其他</div><div class="ds-title">ta 主动来找你</div>' +
      '<div class="ds-desc">空闲满 5 分钟后会检查一次，按概率触发其中一件。0% 就是关掉；后面还会继续往这里加东西。</div><div class="ds-group">' +
      PRO_KEYS.map(function(x){ return pctRow(x.n, x.d, it(ctx).proactive[x.k] || 0, 'proactive.' + x.k, ''); }).join('') + '</div>';
    return subShell(ctx, 'other', body);
  }
  function helpHTML(){
    var lines = ITEMS.map(function(x){
      return '<div class="drawer-row" style="cursor:default"><span class="dr-icon">' + ICON[x.key] + '</span>' +
        '<span style="flex:1;min-width:0"><b style="display:block;font-size:13px;font-weight:600">' + x.name + '</b>' +
        '<span style="display:block;font-size:11px;line-height:1.7;color:#8b8b8b;margin-top:4px">' + x.desc + '</span></span></div>';
    }).join('');
    return '<div class="drawer-mask" data-close></div>' +
      '<div class="drawer-panel" id="drPanel"><div class="drawer-sub">' +
        '<div class="app-bar"><button class="bar-btn" data-back-sub aria-label="返回">' + ICON.back + '</button>' +
          '<div class="bar-title"><span>使用说明</span></div><span style="width:38px"></span></div>' +
        '<div class="drawer-sub-body"><div class="ds-kicker">互动设置</div><div class="ds-title">怎么用</div>' +
          '<div class="ds-desc">点上面的 App 图标进入设置，拖动滑块或点快捷档位，数值立刻写入本机，关掉抽屉也生效。全部调到 0% 就等于关掉所有自动互动。</div>' +
          '<div class="drawer-group-title" style="margin-top:22px">六个图标</div><div class="drawer-list">' + lines + '</div>' +
          '<div class="ds-desc" style="margin-top:14px">双击 ta 的头像可以拍一拍；字卡库里能管理拍一拍、表情包、语音和触发词。</div>' +
        '</div><button class="ds-done" data-done>完成</button></div></div>';
  }

  M.chatSettingsView = {
    mount: function(ctx, el){
      sub = null; closing = false;
      clearTimeout(closeTimer);
      el.classList.remove('closing');
      el.innerHTML = mainHTML(ctx);
      void el.offsetHeight;

      function render(){
        el.innerHTML = sub === 'help' ? helpHTML()
          : (sub === 'chat' ? chatHTML(ctx)
          : (sub === 'other' ? otherHTML(ctx)
          : (sub ? singleHTML(ctx, sub) : mainHTML(ctx))));
        void el.offsetHeight;
      }
      rerender = render;
      function close(){
        if(closing) return;
        closing = true; el.classList.add('closing');
        closeTimer = setTimeout(function(){
          if(!el.classList.contains('closing')) return;
          ctx.closeApp('chatSettingsView');
        }, 340);
      }
      function setSingle(key, v){
        var n = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
        it(ctx)[key].chance = n; ctx.save();
        var num = el.querySelector('#dsNum'), s = el.querySelector('#dsSlider');
        if(num) num.textContent = n;
        if(s) s.value = n;
        el.querySelectorAll('.ds-num-input[data-pnum="' + key + '"]').forEach(function(x){ if(x !== document.activeElement) x.value = n; });
      }
      function setGroup(path, v){
        var parts = path.split('.'), group = parts[0], key = parts[1];
        if(!it(ctx)[group]) it(ctx)[group] = {};
        var n = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
        it(ctx)[group][key] = n; ctx.save();
        el.querySelectorAll('[data-num="' + path + '"]').forEach(function(x){ x.textContent = n + '%'; });
        el.querySelectorAll('[data-pkey="' + path + '"]').forEach(function(x){ if(x.classList.contains('ds-slider')) x.value = n; });
        el.querySelectorAll('.ds-num-input[data-pnum="' + path + '"]').forEach(function(x){ if(x !== document.activeElement) x.value = n; });
      }

      el.onclick = function(e){
        if(e.target.closest('[data-close]')){ close(); return; }
        var app = e.target.closest('[data-app]');
        if(app){ sub = app.getAttribute('data-app'); render(); return; }
        if(e.target.closest('[data-back-sub]') || e.target.closest('[data-done]')){ sub = null; render(); return; }
        if(e.target.closest('[data-foot-help]')){ sub = 'help'; render(); return; }
        if(e.target.closest('[data-foot-reset]')){
          ctx.state.data.interactions = ctx.defaultInteractions();
          ctx.save(); sub = null; render(); ctx.toast('已恢复默认值。');
          return;
        }
        if(e.target.closest('[data-toggle-random]')){
          var p = it(ctx).pat;
          p.randomType = p.randomType === false;
          ctx.save();
          var sw = el.querySelector('#randomSwitch'); if(sw) sw.classList.toggle('on', p.randomType !== false);
          ctx.toast(p.randomType !== false ? '双击头像将随机拍一拍。' : '双击头像会弹出字卡列表。');
          return;
        }
        var stp = e.target.closest('[data-minus],[data-plus]');
        if(stp){
          var delta = (stp.hasAttribute('data-minus') ? -1 : 1) * 5;
          var pk = stp.getAttribute('data-pkey');
          if(pk){
            var inp = el.querySelector('.ds-num-input[data-pnum="' + pk + '"]');
            setGroup(pk, (Number(inp && inp.value) || 0) + delta);
          }else if(sub && sub !== 'help' && sub !== 'chat' && sub !== 'other'){
            setSingle(sub, pct(ctx, sub) + delta);
          }
          return;
        }
        var pp = e.target.closest('[data-pp]');
        if(pp){ setGroup(pp.getAttribute('data-pkey'), pp.getAttribute('data-pp')); return; }
        var preset = e.target.closest('[data-p]');
        if(preset && sub && sub !== 'help' && sub !== 'chat' && sub !== 'other'){ setSingle(sub, preset.getAttribute('data-p')); return; }
      };
      el.oninput = function(e){
        if(e.target.classList && e.target.classList.contains('ds-num-input')){
          var n = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
          var pk = e.target.getAttribute('data-pkey');
          if(pk) setGroup(pk, n);
          else if(sub && sub !== 'help' && sub !== 'chat' && sub !== 'other') setSingle(sub, n);
          return;
        }
        if(e.target.id === 'dsSlider' && sub && sub !== 'help' && sub !== 'chat' && sub !== 'other'){ setSingle(sub, e.target.value); return; }
        if(e.target.classList.contains('ds-slider') && e.target.dataset.pkey){ setGroup(e.target.dataset.pkey, e.target.value); return; }
        if(e.target.id === 'dsText' && sub === 'pat'){
          var v = e.target.value.slice(0, 30);
          it(ctx).pat.text = v; ctx.save();
          var pv = el.querySelector('#dsPreview');
          if(pv) pv.textContent = ctx.state.data.name + ' ' + (v || '拍了拍你');
        }
      };
    },
    refresh: function(){ if(rerender && !closing && !sub) rerender(); },
    unmount: function(ctx, el){
      clearTimeout(closeTimer); closing = false; sub = null; rerender = null;
      el.onclick = el.oninput = null; el.innerHTML = '';
      el.classList.remove('closing');
    }
  };
})();
