/* 聊天 · 通用功能页（加群聊 / 音乐 / 信箱 / 心情 / 收藏 / 日历 / ta的手机 / 时钟 / 纪念日 / 回忆录 / 笔记 / 位置 / 集市 / 天气） */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var clockTimer = null;

  function calendarHTML(ctx){
    var d = new Date(), y = d.getFullYear(), m = d.getMonth(), today = d.getDate();
    var first = new Date(y, m, 1).getDay(), days = new Date(y, m+1, 0).getDate();
    var h = '<div class="feature-hero"><div class="fh-kicker">' + y + ' 年 ' + (m+1) + ' 月</div><div class="fh-main">日历</div>';
    h += '<div class="cal-grid">' + ['日','一','二','三','四','五','六'].map(function(w){ return '<i class="head">' + w + '</i>'; }).join('');
    for(var i=0;i<first;i++) h += '<i></i>';
    for(var n=1;n<=days;n++) h += '<i' + (n === today ? ' class="today"' : '') + '>' + n + '</i>';
    h += '</div></div>';
    return h;
  }
  function render(ctx, el, id){
    if(!id || !ctx.FEATURES[id]) return;
    var f = ctx.FEATURES[id], a = ctx.APPS[id], list = ctx.extrasOf(id);
    el.querySelector('#featureTitle').textContent = a.name;
    el.querySelector('#featureSub').textContent = 'CHUANXUN · ' + list.length + ' 条';
    var h = '<div class="settings-title">' + ctx.esc(a.name) + '</div>';
    if(id === 'clock'){
      h += '<div class="feature-hero"><div class="fh-kicker">此刻</div><div class="feature-clock" id="featureClock">' +
           ctx.nowHM() + ':' + ctx.pad(new Date().getSeconds()) + '</div><div class="fh-desc">' + ctx.esc(f.desc) + '</div></div>';
    }else if(id === 'calendar'){
      h += calendarHTML(ctx) + '<div class="settings-hint" style="padding:0 30px 14px">' + ctx.esc(f.desc) + '</div>';
    }else{
      h += '<div class="feature-hero"><div class="fh-kicker">' + ctx.esc(a.name) + '</div>' +
           '<div class="fh-main">' + ctx.esc(f.seed[0] || a.name) + '</div>' +
           '<div class="fh-desc">' + ctx.esc(f.desc) + '</div></div>';
    }
    h += '<div class="feature-add"><input id="featureInput" type="text" maxlength="120" placeholder="往这里写一条…"><button class="add-btn" id="featureAdd">添加</button></div>';
    h += '<div class="group-title">记录 · ' + list.length + '</div>';
    if(!list.length){
      h += '<div class="cards-empty">还没有记录。<br>在上面写一条，或看看默认放好的几句。</div>';
      f.seed.slice(1).forEach(function(t){
        h += '<div class="feature-list-row"><div><div class="fl-text">' + ctx.esc(t) + '</div><div class="fl-meta">默认示例</div></div></div>';
      });
    }else{
      h += '<div id="featureList">' + list.map(function(x, i){
        return '<div class="feature-list-row" data-idx="' + i + '"><div style="flex:1;min-width:0">' +
          '<div class="fl-text">' + ctx.esc(x.text) + '</div><div class="fl-meta">' + ctx.esc(x.t || '') + '</div></div>' +
          '<button class="mini-btn del" data-do="fdel">删除</button></div>';
      }).join('') + '</div>';
    }
    h += '<div class="settings-foot">CHUANXUN · ' + ctx.esc(a.name) + '</div>';
    el.querySelector('#featureBody').innerHTML = h;
    ctx.paintNames();
  }
  function add(ctx, el, id){
    var input = el.querySelector('#featureInput'), v = input.value.trim();
    if(!v){ ctx.toast('先写点什么吧。'); return; }
    ctx.extrasOf(id).unshift({ text:v.slice(0,120), t:ctx.nowHM() });
    ctx.save();
    render(ctx, el, id);
    ctx.toast('已记下。');
  }
  M.featureView = {
    mount: function(ctx, el, params){
      var id = (params && params.id) || ctx.state.featureId || 'notes';
      ctx.state.featureId = id;
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span id="featureTitle">功能</span><small id="featureSub"></small></div>' +
          '<span style="width:38px"></span></div>' +
        '<div class="settings-scroll" id="featureBody"></div>';
      el.onclick = function(e){
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        var del = e.target.closest('[data-do="fdel"]');
        if(del){
          var row = del.closest('[data-idx]');
          if(row){ ctx.extrasOf(id).splice(+row.getAttribute('data-idx'), 1); ctx.save(); render(ctx, el, id); }
          return;
        }
        if(e.target.closest('#featureAdd')) add(ctx, el, id);
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'featureInput'){ e.preventDefault(); add(ctx, el, id); }
      };
      render(ctx, el, id);
      if(id === 'clock'){
        clockTimer = setInterval(function(){
          var fc = el.querySelector('#featureClock');
          if(!fc){ clearInterval(clockTimer); clockTimer = null; return; }
          fc.textContent = ctx.nowHM() + ':' + ctx.pad(new Date().getSeconds());
        }, 1000);
      }
    },
    refresh: function(ctx, el){ render(ctx, el, ctx.state.featureId); },
    unmount: function(ctx, el){
      clearInterval(clockTimer); clockTimer = null;
      el.onclick = el.onkeydown = null; el.innerHTML = '';
    }
  };
})();
