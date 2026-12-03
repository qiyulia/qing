/* 聊天 · 字卡库：分类 / 内置字卡 / 批量添加 / 去重 / 搜索 / 多选删除 / 图片与语音导入 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var ui = { cat:'chat', q:'', multi:false, sel:{} };

  function cats(ctx){
    return ctx.BUILTIN_CATS.concat(ctx.state.data.customCats.map(function(x){
      return { id:x.id, name:x.name, custom:true };
    }));
  }
  function catName(ctx, id){
    var all = cats(ctx);
    for(var i=0;i<all.length;i++) if(all[i].id === id) return all[i].name;
    return '自定义';
  }
  function isMedia(cat){ return cat === 'sticker' || cat === 'voice'; }
  function cardKey(c){
    if(c.image) return c.cat + '|img|' + c.image.slice(-120);
    if(c.audio) return c.cat + '|aud|' + c.text.slice(0,80);
    return c.cat + '|txt|' + (c.text || '').trim();
  }

  function render(ctx, el){
    var data = ctx.state.data;
    var all = cats(ctx);
    el.querySelector('#cardsSub').textContent = (data.builtinOn ? ctx.BUILTIN.length + ' 内置 · ' : '') + data.cards.length + ' 张自定义';
    var sw = el.querySelector('#builtinSwitch'); if(sw) sw.classList.toggle('on', data.builtinOn);

    el.querySelector('#catBar').innerHTML = all.map(function(c){
      return '<button class="cat-tab' + (ui.cat === c.id ? ' on' : '') + '" data-cat="' + ctx.esc(c.id) + '">' + ctx.esc(c.name) + (c.custom ? '<i data-delcat="' + ctx.esc(c.id) + '">×</i>' : '') + '</button>';
    }).join('') + '<button class="cat-tab add" data-addcat>＋ 自定义</button>';

    var media = isMedia(ui.cat);
    el.querySelector('#cardAddBox').classList.toggle('media-mode', media);
    var importBtn = el.querySelector('#cardImport');
    if(importBtn){
      importBtn.textContent = ui.cat === 'sticker' ? '＋ 从相册导入表情包' : (ui.cat === 'voice' ? '＋ 导入 mp3 语音' : '');
      importBtn.style.display = media ? '' : 'none';
    }
    var hint = el.querySelector('#cardHint');
    if(hint) hint.textContent = ui.cat === 'sticker' ? '从本地相册选图片，可一次选多张；图片自动压缩后存进本机。'
      : ui.cat === 'voice' ? '导入 mp3 / m4a 等音频，可一次选多个；文件名作为默认文案。'
      : '一行一句，可以一次写好几句；重复的句子会自动跳过。';

    var list = ctx.allCards().filter(function(c){ return c.cat === ui.cat; });
    if(ui.q.trim()){
      var q = ui.q.trim().toLowerCase();
      list = list.filter(function(c){
        return (c.text || '').toLowerCase().indexOf(q) >= 0 || (c.trigger || '').toLowerCase().indexOf(q) >= 0;
      });
    }
    el.querySelector('#cardsCount').textContent = list.length;
    el.querySelector('#multiBtn').textContent = ui.multi ? '取消' : '多选';
    el.querySelector('#multiBar').classList.toggle('show', ui.multi);
    var box = el.querySelector('#cardsList');
    if(!list.length){
      box.innerHTML = '<div class="cards-empty">' + (ui.q.trim() ? '没有找到匹配的字卡。<br>换个词试试。' : '这个分类还是空的。<br>在上面写几句，或导入内容吧。') + '</div>';
      return;
    }
    box.innerHTML = list.map(function(c){
      var key = c.id;
      var checked = !!ui.sel[key];
      var body = '';
      if(c.image) body = '<div class="card-sticker" style="background-image:url(\'' + c.image + '\')"></div>';
      else if(c.audio) body = '<div class="card-voice"><span class="play-ic">▶</span><span>' + ctx.esc(c.text) + '</span><small>' + (c.dur ? c.dur + '″' : '语音') + '</small></div>';
      else body = '<div class="card-text">' + ctx.esc(c.text) + '</div>';
      var tags = (c.builtin ? '<span class="card-tag builtin">内置</span>' : '') +
                 (c.trigger ? '<span class="card-tag">触发词 · ' + ctx.esc(c.trigger) + '</span>' : '');
      return '<div class="card-item' + (checked ? ' picked' : '') + '" data-id="' + ctx.esc(key) + '">' +
        (ui.multi && !c.builtin ? '<span class="card-check' + (checked ? ' on' : '') + '"></span>' : '') +
        '<span class="card-quote">“</span>' +
        '<div class="card-body">' + body +
          '<div class="card-meta">' + (c.builtin ? '内置字卡' : ctx.esc(c.t || '')) + ' · ' + (c.used ? '已送达 ' + c.used + ' 次' : '待送达') + ' ' + tags + '</div>' +
        '</div>' +
        '<div class="card-actions">' +
          '<button class="mini-btn deliver" data-do="deliver">送达</button>' +
          (!c.builtin ? '<button class="mini-btn del" data-do="trigger">触发词</button>' : '') +
          (!c.builtin ? '<button class="mini-btn del" data-do="delete">删除</button>' : '') +
        '</div></div>';
    }).join('');
  }

  function addLines(ctx, el, alsoDeliver){
    var data = ctx.state.data;
    var input = el.querySelector('#cardInput'), raw = input.value;
    var trigger = (el.querySelector('#cardTrigger') || {}).value || '';
    trigger = trigger.trim().slice(0, 120);
    var lines = raw.split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    if(!lines.length){ ctx.toast('先写一句吧，一行写一句。'); return; }
    var existing = {};
    ctx.allCards().forEach(function(c){ existing[cardKey(c)] = true; });
    var added = 0, dup = 0, firstIdx = -1;
    lines.forEach(function(line){
      var card = ctx.normalizeCard({ cat:ui.cat, text:line.slice(0, 1000), trigger:trigger, t:ctx.nowHM() });
      if(!card || existing[cardKey(card)]){ dup++; return; }
      existing[cardKey(card)] = true;
      data.cards.unshift(card); added++;
      if(firstIdx < 0) firstIdx = 0;
    });
    ctx.save(); input.value = '';
    render(ctx, el);
    if(alsoDeliver && added){ deliver(ctx, el, data.cards[0].id); }
    else ctx.toast('添加 ' + added + ' 张' + (dup ? '，跳过 ' + dup + ' 张重复' : '') + '。');
  }
  function deliver(ctx, el, id){
    var c = ctx.allCards().filter(function(x){ return x.id === id; })[0]; if(!c) return;
    var name = ctx.state.data.name;
    if(c.image){
      ctx.state.data.messages.push({ from:'them', text:'[表情包]', image:c.image, t:ctx.nowHM() });
    }else if(c.audio){
      ctx.state.data.messages.push({ from:'them', text:'[语音]', audio:c.audio, voiceText:c.voiceText || c.text, dur:c.dur || 3, t:ctx.nowHM() });
    }else if(c.cat === 'pat'){
      ctx.state.data.messages.push({ from:'sys', text:name + ' ' + c.text, t:ctx.nowHM() });
    }else{
      ctx.state.data.messages.push({ from:'them', text:c.text, t:ctx.nowHM() });
    }
    if(!c.builtin){ c.used = (c.used || 0) + 1; }
    ctx.save();
    ctx.closeApp('cardsView');
    ctx.openChat();
    ctx.refreshMounted();
    ctx.toast('已送达，去看消息吧。');
  }
  function importMedia(ctx, el, files){
    var arr = Array.prototype.slice.call(files || []);
    if(!arr.length) return;
    var data = ctx.state.data, added = 0, dup = 0, pending = arr.length;
    var existing = {};
    ctx.allCards().forEach(function(c){ existing[cardKey(c)] = true; });
    function finish(){
      ctx.save();
      if(--pending > 0) return;
      render(ctx, el);
      ctx.toast('导入 ' + added + ' 张' + (dup ? '，跳过 ' + dup + ' 张重复' : '') + '。');
    }
    arr.forEach(function(f){
      if(ui.cat === 'sticker'){
        ctx.compressImage(f, 600, .82, function(url, err){
          if(url){
            var c = ctx.normalizeCard({ cat:'sticker', text:f.name.replace(/\.[^.]+$/,'').slice(0,60), image:url, t:ctx.nowHM() });
            if(c && !existing[cardKey(c)]){ existing[cardKey(c)] = true; data.cards.unshift(c); added++; }
            else dup++;
          }
          finish();
        });
      }else{
        if(f.type.indexOf('audio/') !== 0 && !/\.(mp3|m4a|wav|aac|ogg)$/i.test(f.name)){ dup++; finish(); return; }
        if(f.size > 12 * 1024 * 1024){ ctx.toast('音频超过 12MB，已跳过'); dup++; finish(); return; }
        var fr = new FileReader();
        fr.onload = function(ev){
          var c = ctx.normalizeCard({ cat:'voice', text:f.name.replace(/\.[^.]+$/,'').slice(0,60), audio:ev.target.result, voiceText:f.name, dur:3, t:ctx.nowHM() });
          if(c && !existing[cardKey(c)]){ existing[cardKey(c)] = true; data.cards.unshift(c); added++; }
          else dup++;
          finish();
        };
        fr.onerror = function(){ dup++; finish(); };
        fr.readAsDataURL(f);
      }
    });
  }

  M.cardsView = {
    mount: function(ctx, el){
      ui = { cat:'chat', q:'', multi:false, sel:{} };
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>字卡库</span><small id="cardsSub"></small></div>' +
          '<button class="bar-btn text" id="multiBtn">多选</button></div>' +
        '<div class="settings-scroll">' +
          '<div class="cards-top">' +
            '<div class="builtin-row"><span>内置字卡</span><span class="switch" id="builtinSwitch"></span></div>' +
            '<div class="cat-bar" id="catBar"></div>' +
            '<div class="card-search"><input id="cardSearch" type="text" placeholder="搜索字卡 / 触发词…"></div>' +
          '</div>' +
          '<div class="card-add" id="cardAddBox">' +
            '<textarea id="cardInput" rows="4" maxlength="4000" placeholder="一行一句，可以写好几句…"></textarea>' +
            '<input id="cardTrigger" type="text" maxlength="120" placeholder="触发词（可选，多个用逗号隔开；聊天里打出即触发）">' +
            '<button class="import-btn" id="cardImport"></button>' +
            '<div class="card-add-foot"><span id="cardHint"></span>' +
              '<div class="add-btns"><button class="add-btn ghost" id="cardAddSend">加并送达</button><button class="add-btn" id="cardAdd">添加</button></div></div>' +
          '</div>' +
          '<div class="group-title">字卡 · <span id="cardsCount">0</span></div>' +
          '<div id="cardsList"></div>' +
          '<div class="multi-bar" id="multiBar"><button id="multiDel">删除选中</button><button id="multiAll">全选本页</button></div>' +
          '<div class="settings-foot">CHUANXUN · 字卡库</div>' +
        '</div>' +
        '<input type="file" id="cardFile" accept="image/*" multiple hidden>' +
        '<input type="file" id="cardAudio" accept="audio/*,.mp3,.m4a" multiple hidden>';

      el.onclick = function(e){
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        var delcat = e.target.closest('[data-delcat]');
        if(delcat){
          var cid = delcat.getAttribute('data-delcat');
          e.stopPropagation();
          ctx.state.data.customCats = ctx.state.data.customCats.filter(function(x){ return x.id !== cid; });
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return c.cat !== cid; });
          if(ui.cat === cid) ui.cat = 'chat';
          ctx.save(); render(ctx, el); ctx.toast('分类已删除。'); return;
        }
        if(e.target.closest('[data-addcat]')){ inlineCatInput(ctx, el); return; }
        if(e.target.closest('#catNewOk')){ confirmCat(ctx, el); return; }
        if(e.target.closest('#catNewCancel')){ var nr = el.querySelector('#catNewRow'); if(nr) nr.remove(); return; }
        if(e.target.closest('#triggerOk')){ confirmTrigger(ctx, el); return; }
        if(e.target.closest('#triggerCancel')){ var tr = el.querySelector('#triggerRow'); if(tr) tr.remove(); return; }
        var tab = e.target.closest('[data-cat]');
        if(tab){ ui.cat = tab.getAttribute('data-cat'); ui.multi = false; ui.sel = {}; render(ctx, el); return; }
        if(e.target.closest('#builtinSwitch')){
          ctx.state.data.builtinOn = !ctx.state.data.builtinOn;
          ctx.save(); render(ctx, el);
          ctx.toast(ctx.state.data.builtinOn ? '内置字卡已开启。' : '内置字卡已关闭。');
          return;
        }
        if(e.target.closest('#multiBtn')){
          ui.multi = !ui.multi; ui.sel = {}; render(ctx, el); return;
        }
        if(e.target.closest('#cardImport')){
          el.querySelector(ui.cat === 'sticker' ? '#cardFile' : '#cardAudio').click(); return;
        }
        if(e.target.closest('#cardAdd')){ addLines(ctx, el, false); return; }
        if(e.target.closest('#cardAddSend')){ addLines(ctx, el, true); return; }
        if(e.target.closest('#multiDel')){
          var n = Object.keys(ui.sel).length;
          if(!n){ ctx.toast('还没选中字卡。'); return; }
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return !ui.sel[c.id]; });
          ui.sel = {}; ui.multi = false; ctx.save(); render(ctx, el); ctx.toast('已删除 ' + n + ' 张。');
          return;
        }
        if(e.target.closest('#multiAll')){
          ctx.cardsOf(ui.cat).forEach(function(c){ if(!c.builtin) ui.sel[c.id] = true; });
          render(ctx, el); return;
        }
        var item = e.target.closest('.card-item'); if(!item) return;
        var id = item.getAttribute('data-id'), card = ctx.allCards().filter(function(c){ return c.id === id; })[0];
        if(!card) return;
        var btn = e.target.closest('[data-do]');
        if(ui.multi && !card.builtin && !btn){
          if(ui.sel[id]) delete ui.sel[id]; else ui.sel[id] = true;
          render(ctx, el); return;
        }
        if(!btn){ if(ui.multi) return; deliver(ctx, el, id); return; }
        var act = btn.getAttribute('data-do');
        if(act === 'delete'){
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return c.id !== id; });
          ctx.save(); render(ctx, el); ctx.toast('这张字卡已删除。'); return;
        }
        if(act === 'trigger'){ inlineTrigger(ctx, el, item, card); return; }
        deliver(ctx, el, id);
      };
      el.oninput = function(e){ if(e.target.id === 'cardSearch'){ ui.q = e.target.value; render(ctx, el); } };
      el.onchange = function(e){
        if(e.target.id === 'cardFile' || e.target.id === 'cardAudio'){
          importMedia(ctx, el, e.target.files); e.target.value = '';
        }
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'cardInput' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); addLines(ctx, el, false); }
      };
      render(ctx, el);
    },
    refresh: function(ctx, el){ render(ctx, el); },
    unmount: function(ctx, el){
      el.onclick = el.oninput = el.onchange = el.onkeydown = null; el.innerHTML = '';
    }
  };
  function inlineCatInput(ctx, el){
    var bar = el.querySelector('#catBar'); if(!bar || el.querySelector('#catNewRow')) return;
    var row = document.createElement('div');
    row.className = 'inline-row'; row.id = 'catNewRow';
    row.innerHTML = '<input id="catNewInput" type="text" maxlength="8" placeholder="分类名称，最多 8 个字">' +
      '<button class="add-btn" id="catNewOk">确定</button><button class="add-btn ghost" id="catNewCancel">取消</button>';
    bar.parentNode.insertBefore(row, bar.nextSibling);
    var inp = row.querySelector('#catNewInput'); if(inp) inp.focus();
  }
  function confirmCat(ctx, el){
    var inp = el.querySelector('#catNewInput'); if(!inp) return;
    var name = inp.value.trim().slice(0, 8);
    if(!name){ ctx.toast('分类名不能为空。'); return; }
    var id = 'u' + Date.now().toString(36);
    ctx.state.data.customCats.push({ id:id, name:name });
    var row = el.querySelector('#catNewRow'); if(row) row.remove();
    ui.cat = id; ctx.save(); render(ctx, el); ctx.toast('已新增分类「' + name + '」。');
  }
  function inlineTrigger(ctx, el, item, card){
    var old = el.querySelector('#triggerRow'); if(old) old.remove();
    var row = document.createElement('div');
    row.className = 'inline-row'; row.id = 'triggerRow';
    row.innerHTML = '<input id="triggerInput" type="text" maxlength="120" placeholder="触发词，多个用逗号隔开">' +
      '<button class="add-btn" id="triggerOk">保存</button><button class="add-btn ghost" id="triggerCancel">取消</button>';
    item.parentNode.insertBefore(row, item.nextSibling);
    row.querySelector('#triggerInput').value = card.trigger || '';
    row.dataset.cardId = card.id;
    row.querySelector('#triggerInput').focus();
  }
  function confirmTrigger(ctx, el){
    var row = el.querySelector('#triggerRow'); if(!row) return;
    var v = row.querySelector('#triggerInput').value.trim().slice(0, 120);
    var card = ctx.state.data.cards.filter(function(c){ return c.id === row.dataset.cardId; })[0];
    if(card){ card.trigger = v; ctx.save(); }
    render(ctx, el); ctx.toast('触发词已保存。');
  }
})();
