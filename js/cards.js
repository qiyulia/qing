/* 聊天 · 字卡库：批量添加 / 触发词 / 导入导出 / 去重 / 恢复内置 / 多选批量 / 图片与语音 */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var ui = { cat:'chat', q:'', multi:false, sel:{}, editor:null };

  function cats(ctx){
    return ctx.BUILTIN_CATS.concat(ctx.state.data.customCats.map(function(x){
      return { id:x.id, name:x.name, custom:true };
    }));
  }
  function isMedia(cat){ return cat === 'sticker' || cat === 'voice'; }
  function hashText(s){
    var t = String(s||'').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
    var h = 5381;
    for(var i=0;i<t.length;i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return 'h' + (h >>> 0).toString(36);
  }
  function cardKey(c){
    if(c.image) return c.category + '|img|' + c.image.slice(-120);
    if(c.audio) return c.category + '|aud|' + (c.text || '').slice(0,80);
    return c.category + '|txt|' + hashText(c.text);
  }

  function render(ctx, el){
    var data = ctx.state.data;
    var all = cats(ctx);
    el.querySelector('#cardsSub').textContent = (data.builtinOn ? ctx.BUILTIN.length + ' 内置 · ' : '') + data.cards.length + ' 张自定义';
    var sw = el.querySelector('#builtinSwitch'); if(sw) sw.classList.toggle('on', data.builtinOn);
    el.querySelector('#catBar').innerHTML = all.map(function(c){
      return '<button class="cat-tab' + (ui.cat === c.id ? ' on' : '') + '" data-cat="' + ctx.esc(c.id) + '">' + ctx.esc(c.name) + (c.custom ? '<i data-delcat="' + ctx.esc(c.id) + '">×</i>' : '') + '</button>';
    }).join('') + '<button class="cat-tab add" data-addcat>＋ 自定义</button>';

    var list = ctx.allCards().filter(function(c){ return (c.category || c.cat) === ui.cat; });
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
      box.innerHTML = '<div class="cards-empty">' + (ui.q.trim() ? '没有找到匹配的字卡。<br>换个词试试。' : '这个分类还是空的。<br>点上面「＋ 添加字卡」写几句吧。') + '</div>';
      return;
    }
    box.innerHTML = list.map(function(c){
      var checked = !!ui.sel[c.id], body = '';
      if(c.image) body = '<div class="card-sticker" style="background-image:url(\'' + c.image + '\')"></div>';
      else if(c.audio) body = '<div class="card-voice"><span class="play-ic">▶</span><span>' + ctx.esc(c.text) + '</span><small>' + (c.dur ? c.dur + '″' : '语音') + '</small></div>';
      else body = '<div class="card-text">' + ctx.esc(c.text) + '</div>';
      var tags = (c.builtin ? '<span class="card-tag builtin">内置</span>' : '') +
                 (c.trigger ? '<span class="card-tag">触发词 · ' + ctx.esc(c.trigger) + '</span>' : '') +
                 ((c.category||c.cat) === 'place' ? '<span class="card-tag">仅地图使用</span>' : '') +
                 (c.appendMode === '未回复追问' ? '<span class="card-tag">' + c.appendAfterSec + '″ 追问</span>' : '');
      var actions = c.builtin ? '' :
        '<button class="mini-btn" data-do="edit">修改</button><button class="mini-btn del" data-do="delete">删除</button>';
      return '<div class="card-item' + (checked ? ' picked' : '') + '" data-id="' + ctx.esc(c.id) + '">' +
        (ui.multi && !c.builtin ? '<span class="card-check' + (checked ? ' on' : '') + '"></span>' : '') +
        '<span class="card-quote">“</span>' +
        '<div class="card-body">' + body +
          '<div class="card-meta">' + (c.builtin ? '内置字卡 · 只读' : ctx.esc(c.t || '自定义')) + ' ' + tags + '</div></div>' +
        (actions ? '<div class="card-actions">' + actions + '</div>' : '') + '</div>';
    }).join('');
  }

  /* ---------- 编辑字卡表单 ---------- */
  function catOptions(ctx, selected){
    return cats(ctx).map(function(c){
      return '<option value="' + ctx.esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + ctx.esc(c.name) + (c.noPick ? '（不参与抽卡）' : '') + '</option>';
    }).join('');
  }
  function openEditor(ctx, el, mode, card){
    ui.editor = { mode:mode, id:card ? card.id : null, file:null, fileName:'' };
    var cat = card ? (card.category || card.cat) : ui.cat;
    var ed = el.querySelector('#cardEditor');
    ed.querySelector('.ce-title').textContent = mode === 'edit' ? '编辑字卡' : '添加字卡';
    ed.querySelector('#editorText').value = card ? (card.text || '') : '';
    ed.querySelector('#editorCat').innerHTML = catOptions(ctx, cat);
    ed.querySelector('#editorCat').value = cat;
    ed.querySelector('#editorTrigger').value = card ? (card.trigger || '') : '';
    ed.querySelector('#editorAppend').value = card ? (card.appendMode || '追发回复') : '追发回复';
    ed.querySelector('#editorAfter').value = card ? (card.appendAfterSec || 30) : 30;
    ed.querySelector('#editorFileName').textContent = card && (card.image || card.audio) ? '已有文件（可不改）' : '';
    syncFileRow(el, cat);
    ed.classList.add('open');
    setTimeout(function(){ if(!card) ed.querySelector('#editorText').focus(); }, 60);
  }
  function closeEditor(el){
    var ed = el.querySelector('#cardEditor'); if(ed) ed.classList.remove('open');
    ui.editor = null;
  }
  function syncFileRow(el, cat){
    var row = el.querySelector('#editorFileRow'), btn = el.querySelector('#editorFileBtn'), inp = el.querySelector('#editorFile');
    var show = isMedia(cat);
    if(row) row.style.display = show ? '' : 'none';
    if(btn){ btn.style.display = show ? '' : 'none'; btn.textContent = cat === 'sticker' ? '选择图片' : '选择音频（mp3）'; }
    if(inp) inp.setAttribute('accept', cat === 'sticker' ? 'image/*' : 'audio/*,.mp3,.m4a');
  }
  function pickEditorFile(ctx, el, file){
    if(!file || !ui.editor) return;
    var cat = el.querySelector('#editorCat').value;
    ui.editor.fileName = file.name;
    el.querySelector('#editorFileName').textContent = file.name;
    if(cat === 'sticker'){
      ctx.compressImage(file, 600, .82, function(url){
        if(!url){ ctx.toast('图片读取失败'); return; }
        if(ui.editor) ui.editor.file = { image:url };
      });
    }else{
      if(file.type.indexOf('audio/') !== 0 && !/\.(mp3|m4a|wav|aac|ogg)$/i.test(file.name)){ ctx.toast('请选择音频文件'); return; }
      if(file.size > 12 * 1024 * 1024){ ctx.toast('音频超过 12MB，已跳过'); return; }
      var fr = new FileReader();
      fr.onload = function(ev){ if(ui.editor) ui.editor.file = { audio:ev.target.result, dur:3 }; };
      fr.readAsDataURL(file);
    }
  }
  function saveEditor(ctx, el){
    if(!ui.editor) return;
    var data = ctx.state.data;
    var cat = el.querySelector('#editorCat').value;
    var trigger = el.querySelector('#editorTrigger').value.trim().slice(0,120);
    var appendMode = el.querySelector('#editorAppend').value;
    var appendAfterSec = Math.max(1, Math.min(3600, Math.round(Number(el.querySelector('#editorAfter').value)||30)));
    var raw = el.querySelector('#editorText').value;
    var lines = raw.split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    var media = ui.editor.file;
    if(!lines.length && !media){ ctx.toast('先写点内容，或选一个文件。'); return; }
    if(!lines.length) lines = [ui.editor.fileName.replace(/\.[^.]+$/,'') || '字卡'];

    var existing = {}, pending = [], added = 0, dup = 0;
    ctx.allCards().forEach(function(c){ existing[cardKey(c)] = true; });
    function makeCard(text, withMedia){
      var obj = { category:cat, cat:cat, text:text.slice(0,1000), trigger:trigger,
                  triggerWords:trigger.split(/[\s,，、；;]+/).filter(Boolean),
                  appendMode:appendMode, appendAfterSec:appendAfterSec, t:ctx.nowHM() };
      if(withMedia){
        if(withMedia.image) obj.image = withMedia.image;
        if(withMedia.audio){ obj.audio = withMedia.audio; obj.voiceText = text; obj.voiceMediaId = 'media-'+Date.now().toString(36); obj.dur = 3; }
      }
      return ctx.normalizeCard(obj);
    }
    function addLine(text, withMedia){
      var c = makeCard(text, withMedia);
      if(!c || existing[cardKey(c)]){ dup++; return; }
      existing[cardKey(c)] = true; pending.push(c); added++;
    }
    if(ui.editor.mode === 'edit'){
      var card = data.cards.filter(function(c){ return c.id === ui.editor.id; })[0];
      if(!card){ ctx.toast('这张字卡已经不在了。'); closeEditor(el); return; }
      delete existing[cardKey(card)];
      card.text = lines[0].slice(0,1000);
      card.cat = card.category = cat;
      card.trigger = trigger; card.triggerWords = trigger.split(/[\s,，、；;]+/).filter(Boolean);
      card.appendMode = appendMode; card.appendAfterSec = appendAfterSec;
      if(media){
        card.image = media.image || null; card.audio = media.audio || null;
        if(media.audio){ card.voiceText = card.text; card.dur = 3; card.voiceMediaId = 'media-'+Date.now().toString(36); }
      }
      existing[cardKey(card)] = true;
      lines.slice(1).forEach(function(line){ addLine(line, null); });
      if(pending.length) data.cards = pending.concat(data.cards);
      ctx.save(); closeEditor(el); render(ctx, el);
      ctx.toast('字卡已更新' + (added ? '，另加 ' + added + ' 张' : '') + (dup ? '，跳过 ' + dup + ' 张重复' : '') + '。');
    }else{
      lines.forEach(function(line, i){ addLine(line, i === 0 ? media : null); });
      if(pending.length) data.cards = pending.concat(data.cards);
      ui.cat = cat; ctx.save(); closeEditor(el); render(ctx, el);
      ctx.toast('添加 ' + added + ' 张' + (dup ? '，跳过 ' + dup + ' 张重复' : '') + '。');
    }
  }

  /* ---------- 批量操作 ---------- */
  function exportCards(ctx){
    var list = ctx.allCards().filter(function(c){ return (c.category||c.cat) === ui.cat; });
    var txt = list.map(function(c){ return c.text || ''; }).filter(Boolean).join('\n');
    var blob = new Blob([txt], { type:'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = '字卡-' + ui.cat + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 800);
    ctx.toast('已导出 ' + list.length + ' 张字卡。');
  }
  function dedupe(ctx, el){
    var seen = {}, removed = 0;
    ctx.state.data.cards = ctx.state.data.cards.filter(function(c){
      var k = cardKey(c);
      if(seen[k]){ removed++; return false; }
      seen[k] = true; return true;
    });
    ctx.save(); render(ctx, el); ctx.toast(removed ? '已去掉 ' + removed + ' 张重复字卡。' : '没有重复字卡。');
  }
  function restoreBuiltin(ctx, el){
    var texts = {}; ctx.BUILTIN.forEach(function(c){ texts[hashText(c.text)] = true; });
    var before = ctx.state.data.cards.length;
    ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return !texts[hashText(c.text)]; });
    ctx.state.data.builtinOn = true;
    ctx.save(); render(ctx, el);
    ctx.toast('内置字卡已恢复显示' + (before !== ctx.state.data.cards.length ? '，并清掉 ' + (before-ctx.state.data.cards.length) + ' 张重复自定义卡' : '') + '。');
  }
  function batchTrigger(ctx, el){
    var ids = Object.keys(ui.sel);
    if(!ids.length){ ctx.toast('先在多选里选几张字卡。'); return; }
    var old = el.querySelector('#batchRow'); if(old) old.remove();
    var row = document.createElement('div'); row.className = 'inline-row'; row.id = 'batchRow';
    row.innerHTML = '<input id="batchInput" type="text" maxlength="120" placeholder="多个触发词用空格分隔">' +
      '<button class="add-btn" id="batchOk">保存</button><button class="add-btn ghost" id="batchCancel">取消</button>';
    el.querySelector('#catBar').parentNode.insertBefore(row, el.querySelector('#catBar').nextSibling);
    row.querySelector('#batchInput').focus();
    row.querySelector('#batchOk').onclick = function(){
      var v = row.querySelector('#batchInput').value.trim().slice(0,120);
      var w = v.split(/[\s,，、；;]+/).filter(Boolean);
      ctx.state.data.cards.forEach(function(c){
        if(ids.indexOf(c.id) < 0) return;
        c.trigger = v; c.triggerWords = w;
      });
      ctx.save(); row.remove(); render(ctx, el); ctx.toast('已给 ' + ids.length + ' 张字卡设置触发词。');
    };
    row.querySelector('#batchCancel').onclick = function(){ row.remove(); };
  }

  M.cardsView = {
    mount: function(ctx, el){
      ui = { cat:'chat', q:'', multi:false, sel:{}, editor:null };
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>字卡库</span><small id="cardsSub"></small></div>' +
          '<button class="bar-btn text" id="multiBtn">多选</button></div>' +
        '<div class="settings-scroll">' +
          '<div class="cards-top">' +
            '<div class="builtin-row"><span>内置字卡</span><span class="switch" id="builtinSwitch"></span></div>' +
            '<div class="cat-bar" id="catBar"></div>' +
            '<div class="card-search"><input id="cardSearch" type="text" placeholder="搜索字卡 / 触发词…"></div>' +
            '<div class="cards-tools">' +
              '<button id="addCardBtn">＋ 添加字卡</button><button data-tool="import">导入</button>' +
              '<button data-tool="export">导出</button><button data-tool="dedupe">去重</button>' +
              '<button data-tool="restore">恢复内置</button>' +
            '</div>' +
          '</div>' +
          '<div class="group-title">字卡 · <span id="cardsCount">0</span></div>' +
          '<div id="cardsList"></div>' +
          '<div class="multi-bar" id="multiBar"><button id="multiDel">删除选中</button><button id="multiTrigger">批量触发词</button><button id="multiAll">全选本页</button></div>' +
          '<div class="settings-hint">一行一句，可一次粘贴多行批量添加；重复句子按文本归一化后自动跳过。触发词多个用空格分隔，聊天里命中就优先说那张卡。「地点」分类只在地图 / 让 ta 发位置时使用，不参与聊天抽卡。语音 mp3 建议 1.5MB 以内。</div>' +
          '<div class="settings-foot">CHUANXUN · 字卡库</div>' +
        '</div>' +
        '<div class="card-editor" id="cardEditor"><div class="ce-card">' +
          '<div class="ce-head"><h3 class="ce-title">编辑字卡</h3><button class="ce-close" id="editorClose" aria-label="关闭">×</button></div>' +
          '<div class="ce-label">内容</div>' +
          '<textarea id="editorText" rows="5" maxlength="4000" placeholder="一行一张字卡，可一次粘贴多行批量添加"></textarea>' +
          '<div class="ce-tip">一行一张字卡，按换行 split 批量入库。</div>' +
          '<div class="ce-label">分类</div><select id="editorCat"></select>' +
          '<div class="ce-label">触发词 · 可选</div>' +
          '<input id="editorTrigger" type="text" maxlength="120" placeholder="多个用空格分隔，如：想你 晚安 在吗">' +
          '<div class="ce-tip">聊天里打出其中任意一个词，ta 就优先用这张字卡回你。</div>' +
          '<div class="ce-label">追加方式</div>' +
          '<select id="editorAppend"><option>追发回复</option><option>未回复追问</option></select>' +
          '<div class="ce-label">多少秒没回复就追问</div>' +
          '<input id="editorAfter" type="number" min="1" max="3600" value="30">' +
          '<div class="ce-label" id="editorFileRow" style="display:none">文件</div>' +
          '<button class="ce-file" id="editorFileBtn" style="display:none">文件</button>' +
          '<div class="ce-filename" id="editorFileName"></div>' +
          '<div class="ce-foot"><button class="ce-cancel" id="editorCancel">取消</button><button class="ce-save" id="editorSave">保存</button></div>' +
        '</div></div>' +
        '<input type="file" id="editorFile" hidden>' +
        '<input type="file" id="cardImportFile" accept=".txt,.json,text/plain" hidden>';

      el.onclick = function(e){
        if(e.target.closest('#editorClose') || e.target.closest('#editorCancel') || e.target === el.querySelector('#cardEditor')){ closeEditor(el); return; }
        if(e.target.closest('#editorSave')){ saveEditor(ctx, el); return; }
        if(e.target.closest('#editorFileBtn')){ el.querySelector('#editorFile').click(); return; }
        if(e.target.closest('#batchOk') || e.target.closest('#batchCancel')) return;   // 由行内按钮自己处理
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        var delcat = e.target.closest('[data-delcat]');
        if(delcat){
          var cid = delcat.getAttribute('data-delcat'); e.stopPropagation();
          ctx.state.data.customCats = ctx.state.data.customCats.filter(function(x){ return x.id !== cid; });
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return (c.category||c.cat) !== cid; });
          if(ui.cat === cid) ui.cat = 'chat';
          ctx.save(); render(ctx, el); ctx.toast('分类已删除。'); return;
        }
        if(e.target.closest('[data-addcat]')){ inlineCatInput(ctx, el); return; }
        if(e.target.closest('#catNewOk')){ confirmCat(ctx, el); return; }
        if(e.target.closest('#catNewCancel')){ var nr = el.querySelector('#catNewRow'); if(nr) nr.remove(); return; }
        var tab = e.target.closest('[data-cat]');
        if(tab){ ui.cat = tab.getAttribute('data-cat'); ui.multi = false; ui.sel = {}; render(ctx, el); return; }
        if(e.target.closest('#builtinSwitch')){
          ctx.state.data.builtinOn = !ctx.state.data.builtinOn;
          ctx.save(); render(ctx, el);
          ctx.toast(ctx.state.data.builtinOn ? '内置字卡已开启。' : '内置字卡已关闭。'); return;
        }
        if(e.target.closest('#addCardBtn')){ openEditor(ctx, el, 'add', null); return; }
        var tool = e.target.closest('[data-tool]');
        if(tool){
          var t = tool.getAttribute('data-tool');
          if(t === 'import') el.querySelector('#cardImportFile').click();
          else if(t === 'export') exportCards(ctx);
          else if(t === 'dedupe') dedupe(ctx, el);
          else if(t === 'restore') restoreBuiltin(ctx, el);
          return;
        }
        if(e.target.closest('#multiBtn')){ ui.multi = !ui.multi; ui.sel = {}; render(ctx, el); return; }
        if(e.target.closest('#multiTrigger')){ batchTrigger(ctx, el); return; }
        if(e.target.closest('#multiDel')){
          var n = Object.keys(ui.sel).length;
          if(!n){ ctx.toast('还没选中字卡。'); return; }
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return !ui.sel[c.id]; });
          ui.sel = {}; ui.multi = false; ctx.save(); render(ctx, el); ctx.toast('已删除 ' + n + ' 张。'); return;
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
        if(btn && btn.getAttribute('data-do') === 'delete'){
          ctx.state.data.cards = ctx.state.data.cards.filter(function(c){ return c.id !== id; });
          ctx.save(); render(ctx, el); ctx.toast('这张字卡已删除。'); return;
        }
        if(card.builtin){ ctx.toast('内置字卡只读，可在上方一键关闭或恢复。'); return; }
        openEditor(ctx, el, 'edit', card);
      };
      el.oninput = function(e){ if(e.target.id === 'cardSearch'){ ui.q = e.target.value; render(ctx, el); } };
      el.onchange = function(e){
        if(e.target.id === 'editorCat'){ syncFileRow(el, e.target.value); return; }
        if(e.target.id === 'editorFile'){ pickEditorFile(ctx, el, e.target.files && e.target.files[0]); e.target.value = ''; return; }
        if(e.target.id === 'cardImportFile'){
          var f = e.target.files && e.target.files[0]; e.target.value = '';
          if(!f) return;
          var fr = new FileReader();
          fr.onload = function(ev){
            var lines = String(ev.target.result||'').split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
            if(!lines.length){ ctx.toast('文件里没有内容。'); return; }
            var existing = {}; ctx.allCards().forEach(function(c){ existing[cardKey(c)] = true; });
            var added = 0;
            lines.forEach(function(line){
              var c = ctx.normalizeCard({ category:ui.cat, cat:ui.cat, text:line.slice(0,1000), t:ctx.nowHM() });
              if(c && !existing[cardKey(c)]){ existing[cardKey(c)] = true; ctx.state.data.cards.unshift(c); added++; }
            });
            ctx.save(); render(ctx, el); ctx.toast('导入 ' + added + ' 张，重复已跳过。');
          };
          fr.readAsText(f); return;
        }
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'editorText' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); saveEditor(ctx, el); }
      };
      render(ctx, el);
    },
    refresh: function(ctx, el){ render(ctx, el); },
    unmount: function(ctx, el){ el.onclick = el.oninput = el.onchange = el.onkeydown = null; el.innerHTML = ''; }
  };

  function inlineCatInput(ctx, el){
    var bar = el.querySelector('#catBar'); if(!bar || el.querySelector('#catNewRow')) return;
    var row = document.createElement('div'); row.className = 'inline-row'; row.id = 'catNewRow';
    row.innerHTML = '<input id="catNewInput" type="text" maxlength="8" placeholder="分类名称，最多 8 个字">' +
      '<button class="add-btn" id="catNewOk">确定</button><button class="add-btn ghost" id="catNewCancel">取消</button>';
    bar.parentNode.insertBefore(row, bar.nextSibling);
    row.querySelector('#catNewInput').focus();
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
})();
