/* 传讯 · 字卡库 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};

  function renderCards(ctx, el){
    var box = el.querySelector('#cardsList'); if(!box) return;
    var cards = ctx.state.data.cards;
    el.querySelector('#cardsSub').textContent = cards.length + ' 张字卡';
    el.querySelector('#cardsCount').textContent = cards.length;
    if(!cards.length){
      box.innerHTML = '<div class="cards-empty">字卡库还是空的。<br>在上面写一句，收进来吧。</div>';
      return;
    }
    box.innerHTML = cards.map(function(c, i){
      var used = c.used || 0;
      return '<div class="card-item" data-idx="' + i + '"><span class="card-quote">“</span>' +
        '<div class="card-body"><div class="card-text">' + ctx.esc(c.text) + '</div>' +
        '<div class="card-meta">' + ctx.esc(c.t || '') + ' · ' + (used ? '已送达 ' + used + ' 次' : '待送达') + '</div></div>' +
        '<div class="card-actions"><button class="mini-btn deliver" data-do="deliver">送达</button>' +
        '<button class="mini-btn del" data-do="delete">删除</button></div></div>';
    }).join('');
    ctx.paintNames();
  }
  function addCard(ctx, el, alsoDeliver){
    var input = el.querySelector('#cardInput'), text = input.value.trim();
    if(!text){ ctx.toast('先写一句话吧。'); return; }
    ctx.state.data.cards.unshift({
      id:'c' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      text:text.slice(0,200), t:ctx.nowHM(), used:0
    });
    ctx.save(); input.value = '';
    if(alsoDeliver) deliver(ctx, el, 0);
    else { renderCards(ctx, el); ctx.toast('已收进字卡库。'); }
  }
  function deliver(ctx, el, i){
    var c = ctx.state.data.cards[i]; if(!c) return;
    ctx.state.data.messages.push({ from:'them', text:c.text, t:ctx.nowHM() });
    c.used = (c.used || 0) + 1;
    ctx.save();
    ctx.closeApp('cardsView');
    ctx.openChat();
    ctx.refreshMounted();
    ctx.toast('已送达，去看消息吧。');
  }
  M.cardsView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' +
          '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>' +
          '<div class="bar-title"><span>字卡库</span><small id="cardsSub">0 张字卡</small></div>' +
          '<button class="bar-btn text" id="cardsClear">清空</button>' +
        '</div>' +
        '<div class="settings-scroll">' +
          '<div class="settings-title">字卡库</div>' +
          '<div class="card-add">' +
            '<textarea id="cardInput" rows="3" maxlength="200" placeholder="写一句 ta 会说的话…"></textarea>' +
            '<div class="card-add-foot"><span>存进库里，随时送达</span>' +
              '<div class="add-btns"><button class="add-btn ghost" id="cardAddSend">加并送达</button><button class="add-btn" id="cardAdd">添加</button></div></div>' +
          '</div>' +
          '<div class="settings-hint">点「加并送达」可一步到位；也可以先添加，之后再点字卡或「送达」。这句话会作为 <span data-name>' + ctx.esc(ctx.state.data.name) + '</span> 发来的消息进入对话，字卡不会消失，可反复送达。</div>' +
          '<div class="group-title">已收字卡 · <span id="cardsCount">0</span></div>' +
          '<div id="cardsList"></div>' +
          '<div class="settings-foot">CHUANXUN · 字卡</div>' +
        '</div>';
      el.onclick = function(e){
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('#cardsClear')){
          if(!ctx.state.data.cards.length){ ctx.toast('字卡库已经是空的。'); return; }
          ctx.state.data.cards = []; ctx.save(); renderCards(ctx, el); ctx.toast('字卡库已清空。');
          return;
        }
        if(e.target.closest('#cardAdd')){ addCard(ctx, el, false); return; }
        if(e.target.closest('#cardAddSend')){ addCard(ctx, el, true); return; }
        var item = e.target.closest('.card-item'); if(!item) return;
        var i = +item.getAttribute('data-idx'), btn = e.target.closest('[data-do]');
        if(btn && btn.getAttribute('data-do') === 'delete'){
          ctx.state.data.cards.splice(i, 1); ctx.save(); renderCards(ctx, el); ctx.toast('这张字卡已删除。'); return;
        }
        deliver(ctx, el, i);
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'cardInput' && (e.metaKey || e.ctrlKey)){
          e.preventDefault(); addCard(ctx, el, false);
        }
      };
      renderCards(ctx, el);
    },
    refresh: function(ctx, el){ renderCards(ctx, el); },
    unmount: function(ctx, el){ el.onclick = el.onkeydown = null; el.innerHTML = ''; }
  };
})();
