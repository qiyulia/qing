/* 聊天 · 通讯录 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  M.contactsView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' +
          '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>' +
          '<div class="bar-title"><span>通讯录</span><small>1 位联系人</small></div>' +
          '<span style="width:38px"></span>' +
        '</div>' +
        '<div class="settings-scroll" style="background:#fff">' +
          '<div class="contact-row" id="contactRow">' +
            '<div class="avatar xl" data-avatar>' + ctx.DEFAULT_SVG + '</div>' +
            '<span class="c-name" data-name>' + ctx.esc(ctx.state.data.name) + '</span><span class="arrow">›</span>' +
          '</div>' +
        '</div>';
      el.onclick = function(e){
        if(e.target.closest('[data-avatar]')) return;   // 换图交给全局
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('#contactRow')){ ctx.closeApp('contactsView'); ctx.openChat(); }
      };
      ctx.paintNames(); ctx.paintAvatars();
    },
    refresh: function(ctx){ ctx.paintNames(); ctx.paintAvatars(); },
    unmount: function(ctx, el){ el.onclick = null; el.innerHTML = ''; }
  };
})();
