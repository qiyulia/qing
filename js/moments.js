/* 聊天 · 朋友圈（微信式：封面 / 头像 / 图文动态 / 点赞 / 评论 / 删除） */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var timeTimer = null;
  var draft = { by:'me', images:[], openIdx:-1 };

  function timeAgo(ts){
    var diff = Date.now() - ts;
    if(diff < 60000) return '刚刚';
    if(diff < 3600000) return Math.floor(diff/60000) + ' 分钟前';
    var d = new Date(ts), now = new Date();
    if(d.toDateString() === now.toDateString()) return ctxPad(d.getHours()) + ':' + ctxPad(d.getMinutes());
    var yesterday = new Date(now.getTime() - 86400000);
    if(d.toDateString() === yesterday.toDateString()) return '昨天 ' + ctxPad(d.getHours()) + ':' + ctxPad(d.getMinutes());
    return (d.getMonth()+1) + '月' + d.getDate() + '日';
  }
  function ctxPad(n){ return (n < 10 ? '0' : '') + n; }
  function data(){ return window.CX_CTX.state.data.moments; }

  function nameOf(ctx, by){ return by === 'them' ? ctx.state.data.name : '我'; }
  function avatarOf(ctx, by){
    if(by === 'them') return ctx.avatarHTML('');
    return '<div class="avatar" style="background:#d8d8d8;color:#8a8a8a;font-size:14px;font-weight:600">我</div>';
  }
  function coverStyle(cover){
    return cover ? ' style="background-image:url(\'' + cover + '\')"' : '';
  }
  function paintCover(ctx, el){
    var c = el.querySelector('#momCover'); if(!c) return;
    var cover = data().cover;
    c.classList.toggle('has-photo', !!cover);
    c.style.backgroundImage = cover ? 'url("' + cover.replace(/"/g,'%22') + '")' : '';
  }

  function renderPosts(ctx, el){
    var box = el.querySelector('#momList'); if(!box) return;
    var posts = data().posts;
    if(!posts.length){
      box.innerHTML = '<div class="mom-empty">还没有动态。<br>点上面「记录此刻」发第一条吧。</div>';
      return;
    }
    box.innerHTML = posts.map(function(p, i){
      var imgs = p.images || [];
      var cols = imgs.length === 1 ? 'cols-1' : (imgs.length === 2 ? 'cols-2' : '');
      var h = '<div class="mom-post" data-idx="' + i + '">' + avatarOf(ctx, p.by) +
        '<div class="mom-main">' +
          '<div class="mom-name' + (p.by === 'them' ? ' them' : '') + '">' + ctx.esc(nameOf(ctx, p.by)) + '</div>';
      if(p.text) h += '<div class="mom-text">' + ctx.esc(p.text) + '</div>';
      if(imgs.length){
        h += '<div class="mom-imgs ' + cols + '">' + imgs.map(function(src){
          return '<i style="background-image:url(\'' + src + '\')"></i>';
        }).join('') + '</div>';
      }
      var liked = (p.likes || []).indexOf('me') >= 0;
      h += '<div class="mom-foot">' +
        '<span class="mom-time" data-created="' + p.created + '">' + timeAgo(p.created) + '</span>' +
        (p.by === 'me' ? '<button class="mom-del" data-do="del">删除</button>' : '') +
        '<button class="mom-act' + (liked ? ' liked' : '') + '" data-do="like">' + (liked ? '♥ 已赞' : '♡ 赞') + '</button>' +
        '<button class="mom-act" data-do="comment">评论 ' + ((p.comments||[]).length || '') + '</button>' +
      '</div>';
      var likeNames = (p.likes || []).map(function(x){ return x === 'me' ? '我' : ctx.state.data.name; });
      if(likeNames.length){
        h += '<div class="mom-likes"><span>♥</span><span>' + ctx.esc(likeNames.join('、')) + '</span></div>';
      }
      if((p.comments || []).length){
        h += '<div class="mom-comments">' + p.comments.map(function(c){
          return '<div class="mom-comment"><b>' + ctx.esc(nameOf(ctx, c.by)) + '：</b>' + ctx.esc(c.text) + '</div>';
        }).join('') + '</div>';
      }
      if(draft.openIdx === i){
        h += '<div class="mom-comment-box"><input id="momCommentInput" type="text" maxlength="200" placeholder="评论…"><button data-do="send-comment">发送</button></div>';
      }
      h += '</div></div>';
      return h;
    }).join('');
    ctx.paintAvatars();
  }
  function updateTimes(el){
    el.querySelectorAll('.mom-time[data-created]').forEach(function(n){
      n.textContent = timeAgo(+n.getAttribute('data-created'));
    });
  }

  /* ---------- 发表编辑器 ---------- */
  function openEditor(ctx, el){
    draft.by = 'me'; draft.images = []; draft.openIdx = -1;
    var ed = el.querySelector('#momEditor'); if(!ed) return;
    ed.classList.add('open');
    var ta = ed.querySelector('#momText'); if(ta) ta.value = '';
    paintEditor(ctx, el);
  }
  function closeEditor(el){
    var ed = el.querySelector('#momEditor'); if(ed) ed.classList.remove('open');
  }
  function paintEditor(ctx, el){
    var who = el.querySelector('#momWho');
    if(who) who.innerHTML = '<button data-by="me" class="' + (draft.by === 'me' ? 'on' : '') + '">以「我」发布</button>' +
                           '<button data-by="them" class="' + (draft.by === 'them' ? 'on' : '') + '">以「' + ctx.esc(ctx.state.data.name) + '」发布</button>';
    var pick = el.querySelector('#momPick');
    if(pick){
      var h = draft.images.map(function(src, i){
        return '<i style="background-image:url(\'' + src + '\')"><span data-rm="' + i + '">×</span></i>';
      }).join('');
      if(draft.images.length < 9) h += '<button class="add" data-addpic>＋</button>';
      pick.innerHTML = h;
    }
  }
  function publish(ctx, el){
    var ed = el.querySelector('#momEditor'), ta = ed && ed.querySelector('#momText');
    var text = ta ? ta.value.trim() : '';
    if(!text && !draft.images.length){ ctx.toast('写点什么，或选一张图。'); return; }
    data().posts.unshift({
      id:'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      by:draft.by, text:text.slice(0,1000), images:draft.images.slice(),
      created:Date.now(), likes:[], comments:[]
    });
    ctx.save();
    closeEditor(el);
    draft.images = [];
    renderPosts(ctx, el);
    var sc = el.querySelector('.mom-scroll'); if(sc) sc.scrollTop = 0;
    ctx.toast('已发表。');
  }

  M.momentsView = {
    mount: function(ctx, el){
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>朋友圈</span><small id="momSub">CHUANXUN</small></div>' +
          '<button class="bar-btn text" data-new>＋</button></div>' +
        '<div class="mom-scroll" id="momScroll">' +
          '<div class="mom-cover" id="momCover">' +
            '<div class="mom-cover-hint">点按更换封面</div>' +
            '<div class="mom-identity"><span class="mom-nick" data-name>' + ctx.esc(ctx.state.data.name) + '</span>' +
              ctx.avatarHTML('') + '</div>' +
          '</div>' +
          '<div class="mom-signature">有话慢慢说，不急着回也没关系。</div>' +
          '<div class="mom-post-bar">' +
            '<div class="mom-my-avatar">我</div>' +
            '<button class="mom-post-btn" data-new>记录此刻…</button>' +
          '</div>' +
          '<div id="momList"></div>' +
          '<div class="settings-foot">CHUANXUN · 朋友圈</div>' +
        '</div>' +
        '<div class="mom-editor" id="momEditor">' +
          '<div class="app-bar">' + BACK +
            '<div class="bar-title"><span>发表动态</span></div><span style="width:38px"></span></div>' +
          '<div class="mom-editor-body">' +
            '<textarea id="momText" maxlength="1000" placeholder="这一刻的想法…"></textarea>' +
            '<div class="mom-editor-label">以谁的身份发布</div>' +
            '<div class="mom-who" id="momWho"></div>' +
            '<div class="mom-editor-label">配图（最多 9 张）</div>' +
            '<div class="mom-pick" id="momPick"></div>' +
          '</div>' +
          '<div class="mom-editor-foot">' +
            '<button class="cancel" data-cancel>取消</button>' +
            '<button class="publish" data-publish>发表</button>' +
          '</div>' +
          '<input type="file" id="momImageInput" accept="image/*" multiple hidden>' +
        '</div>' +
        '<input type="file" id="momCoverInput" accept="image/*" hidden>';

      el.onclick = function(e){
        // 编辑器内部
        if(e.target.closest('#momEditor')){
          if(e.target.closest('[data-back]') || e.target.closest('[data-cancel]')){ closeEditor(el); return; }
          if(e.target.closest('[data-publish]')){ publish(ctx, el); return; }
          var who = e.target.closest('[data-by]');
          if(who){ draft.by = who.getAttribute('data-by'); paintEditor(ctx, el); return; }
          var rm = e.target.closest('[data-rm]');
          if(rm){ draft.images.splice(+rm.getAttribute('data-rm'), 1); paintEditor(ctx, el); return; }
          if(e.target.closest('[data-addpic]')){ el.querySelector('#momImageInput').click(); return; }
          return;
        }
        if(e.target.closest('[data-avatar]')) return;   // 换 ta 头像交给全局
        if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
        if(e.target.closest('[data-new]')){ openEditor(ctx, el); return; }
        if(e.target.closest('#momCover')){ el.querySelector('#momCoverInput').click(); return; }
        var post = e.target.closest('.mom-post'); if(!post) return;
        var i = +post.getAttribute('data-idx'), p = data().posts[i]; if(!p) return;
        var act = e.target.closest('[data-do]'); if(!act) return;
        var a = act.getAttribute('data-do');
        if(a === 'del'){
          data().posts.splice(i, 1); ctx.save(); draft.openIdx = -1; renderPosts(ctx, el); ctx.toast('已删除。'); return;
        }
        if(a === 'like'){
          p.likes = p.likes || [];
          var k = p.likes.indexOf('me');
          if(k >= 0) p.likes.splice(k, 1); else p.likes.push('me');
          ctx.save(); renderPosts(ctx, el); return;
        }
        if(a === 'comment'){
          draft.openIdx = draft.openIdx === i ? -1 : i;
          renderPosts(ctx, el);
          var input = el.querySelector('#momCommentInput');
          if(input) setTimeout(function(){ if(input.isConnected) input.focus(); }, 60);
          return;
        }
        if(a === 'send-comment'){
          var box = el.querySelector('#momCommentInput'), v = box ? box.value.trim() : '';
          if(!v){ ctx.toast('写点什么吧。'); return; }
          p.comments = p.comments || [];
          p.comments.push({ by:'me', text:v.slice(0,200), created:Date.now() });
          ctx.save(); draft.openIdx = -1; renderPosts(ctx, el); ctx.toast('已评论。');
        }
      };
      el.onkeydown = function(e){
        if(e.key === 'Enter' && e.target.id === 'momCommentInput'){
          e.preventDefault();
          var btn = el.querySelector('[data-do="send-comment"]'); if(btn) btn.click();
        }
      };
      el.onchange = function(e){
        if(e.target.id === 'momCoverInput'){
          var f = e.target.files && e.target.files[0];
          if(f) ctx.compressImage(f, 1600, .8, function(url, err){
            if(!url){ ctx.toast(err || '读取失败'); return; }
            data().cover = url; ctx.save(); paintCover(ctx, el); ctx.toast('封面已更新。');
          });
          e.target.value = ''; return;
        }
        if(e.target.id === 'momImageInput'){
          var files = Array.prototype.slice.call(e.target.files || []);
          if(!files.length) return;
          if(files.length + draft.images.length > 9){ ctx.toast('最多 9 张配图。'); }
          files.slice(0, Math.max(0, 9 - draft.images.length)).forEach(function(f){
            ctx.compressImage(f, 1200, .78, function(url, err){
              if(url) draft.images.push(url);
              else if(err) ctx.toast(err);
              paintEditor(ctx, el);
            });
          });
          e.target.value = '';
        }
      };
      paintCover(ctx, el);
      paintEditor(ctx, el);
      renderPosts(ctx, el);
      ctx.paintNames(); ctx.paintAvatars();
      timeTimer = setInterval(function(){ updateTimes(el); }, 30000);
    },
    refresh: function(ctx, el){
      paintCover(ctx, el); renderPosts(ctx, el); ctx.paintNames(); ctx.paintAvatars();
    },
    unmount: function(ctx, el){
      clearInterval(timeTimer); timeTimer = null;
      draft.openIdx = -1; draft.images = [];
      el.onclick = el.onkeydown = el.onchange = null;
      el.innerHTML = '';
    }
  };
})();
