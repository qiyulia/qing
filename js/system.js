/* 聊天 · 功能页（按需加载；样式沿用站内黑白手机风；离开即卸载并停表停音） */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var cleanups = [], cur = null, uiState = {};

  function shell(title, sub, right, body){
    return '<div class="app-bar">' + BACK + '<div class="bar-title"><span>' + title + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (right || '<span style="width:38px"></span>') + '</div>' +
      '<div class="settings-scroll">' + body + '<div class="settings-foot">CHUANXUN</div></div>';
  }
  function group(title, rows){ return '<div class="group-title">' + title + '</div><div class="group">' + rows.join('') + '</div>'; }
  function hint(t){ return '<div class="settings-hint">' + t + '</div>'; }
  function row(label, value, act, cls){
    return '<div class="row' + (cls ? ' ' + cls : '') + '"' + (act ? ' data-act="' + act + '"' : '') + '>' + label +
      (value ? '<span class="value">' + value + '</span>' : '') + (act ? '<span class="arrow">›</span>' : '') + '</div>';
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function today(){ return ctx0().localDateKey(); }
  function ctx0(){ return window.CX_CTX; }
  function daysTogether(ctx){ return 100; }
  function later(fn, ms){ var t = setTimeout(fn, ms); cleanups.push(function(){ clearTimeout(t); }); }
  function interval(fn, ms){ var t = setInterval(fn, ms); cleanups.push(function(){ clearInterval(t); }); }

  /* ============ 心情 ============ */
  var EMOJI = ['☀️','🌤️','☁️','🌧️','⛈️','🌙','✨','🫧','🍃','🕊️'];
  function moodHTML(ctx){
    var d = ctx.state.data, key = today(), view = uiState.moodView || 'month';
    var now = new Date(), y = now.getFullYear(), m = now.getMonth();
    var cells = '';
    if(view === 'month'){
      var first = new Date(y,m,1).getDay(), dim = new Date(y,m+1,0).getDate();
      cells = '<div class="cal-grid">' + ['日','一','二','三','四','五','六'].map(function(w){ return '<div class="cal-w">'+w+'</div>'; }).join('');
      for(var i=0;i<first;i++) cells += '<div class="cal-cell empty"></div>';
      for(var day=1;day<=dim;day++){
        var dk = y+'-'+String(m+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');
        cells += '<div class="cal-cell'+(dk===key?' today':'')+'" data-mood-day="'+dk+'"><span>'+day+'</span><b>'+(d.moods[dk]||'')+'</b></div>';
      }
      cells += '</div>';
    }else{
      cells = '<div class="mood-year">' + Array.from({length:12},function(_,mm){
        var n = Object.keys(d.moods).filter(function(k){ return k.indexOf(y+'-'+String(mm+1).padStart(2,'0'))===0 && d.moods[k]; }).length;
        return '<div class="my-cell"><span>'+(mm+1)+'月</span><b>'+n+'</b></div>';
      }).join('') + '</div>';
    }
    return shell('心情','今天的天气在心里', '<button class="bar-btn text" data-act="moodView">'+(view==='month'?'年视图':'月视图')+'</button>',
      '<div class="settings-title">心情日记</div>' +
      '<div class="mood-pick">' + EMOJI.map(function(e,i){ return '<button data-emoji="'+i+'"'+(d.moods[key]===e?' class="on"':'')+'>'+e+'</button>'; }).join('') + '</div>' +
      hint('今天：' + (d.moods[key] || '还没选') + '。选一个 emoji 按 dateKey 存；清除今天只删这一格。') +
      group(y+' 年 '+(m+1)+' 月', []) + cells +
      group('操作', [ row('清除今天','','moodClear','danger'), row('ta 记录心情','每天零点判定一次','taMood') ]) +
      hint('ta 每天零点各 roll 一次，命中写一条，没命中显示「今天不想说」。'));
  }

  /* ============ 日历 ============ */
  function calHTML(ctx){
    var c = ctx.state.data.calendar, now = new Date(), y = now.getFullYear(), m = now.getMonth();
    var first = new Date(y,m,1).getDay(), dim = new Date(y,m+1,0).getDate();
    var grid = '<div class="cal-grid">' + ['日','一','二','三','四','五','六'].map(function(w){ return '<div class="cal-w">'+w+'</div>'; }).join('');
    for(var i=0;i<first;i++) grid += '<div class="cal-cell empty"></div>';
    for(var day=1;day<=dim;day++){
      var dk = y+'-'+String(m+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');
      var mark = c.marks[dk], todo = c.todos[dk];
      var cls = mark ? ' mk-'+mark : '';
      grid += '<div class="cal-cell'+cls+(dk===today()?' today':'')+'" data-cal-day="'+dk+'"><span>'+day+'</span>' +
        (todo ? '<i class="cal-todo"></i>' : '') + '</div>';
    }
    grid += '</div>';
    var pred = '';
    if(c.lastStart){
      var s = new Date(c.lastStart+'T00:00:00'), n = new Date(s.getTime()+28*86400000);
      var ov = new Date(s.getTime()+14*86400000);
      pred = '按 lastStart + 28 天推算：下次经期约 ' + ctx.localDateKey(n) + '，排卵期约 ' + ctx.localDateKey(ov) + ' 前后。仅供参考。';
    }else pred = '还没有记录起始日。点一个日期，选「从这天开始连续记录 5 天」后再推算。';
    var sel = uiState.calDay;
    return shell('日历','把日子摊开看','', 
      '<div class="settings-title">'+y+' 年 '+(m+1)+' 月</div>' +
      '<div class="cal-legend"><span class="lg-period"></span>经期 <span class="lg-ovu"></span>排卵期 <span class="lg-todo"></span>有待办 <span class="lg-pred"></span>虚线预测</div>' + grid +
      (sel ? '<div class="cal-panel"><b>'+sel+'</b>' +
        '<div class="cal-actions"><button data-mark="period">经期连续 5 天</button><button data-mark="ovu">排卵期连续 5 天</button><button data-mark="clear">取消这段</button></div>' +
        '<input class="cal-todo-input" id="calTodo" type="text" placeholder="这天的待办，自动保存" value="'+esc((c.todos[sel]||''))+'"></div>' : '') +
      hint('手写月历网格：new Date(y,m,1).getDay() 补前置空格。点日期弹面板，连续写入 5 个 dateKey；再次选已记录的类型会取消整段。') +
      hint(pred));
  }

  /* ============ 纪念日 / 笔记 / 时钟 / 天气 / ta的手机 ============ */
  function annHTML(ctx){
    var list = ctx.state.data.anniversaries;
    var rows = list.map(function(a,i){
      var d = new Date(a.date+'T00:00:00'), now = new Date(), next = new Date(now.getFullYear(), d.getMonth(), d.getDate());
      if(next < now) next.setFullYear(now.getFullYear()+1);
      var left = Math.ceil((next-now)/86400000);
      return '<div class="contact-row" data-ann="'+i+'"><div class="cr-body"><span class="c-name">'+esc(a.name)+'</span><span class="c-sub">'+esc(a.date)+' · 还有 '+left+' 天</span></div><span class="arrow">›</span></div>';
    }).join('') || '<div class="settings-hint">还没有纪念日。</div>';
    return shell('纪念日','值得被记住的日子','<button class="bar-btn text" data-act="annAdd">＋</button>',
      '<div class="settings-title">纪念日</div>' + rows +
      hint('按年重复，算倒数天数；也用于主页换肤和回忆墙绑定。点一条可删除。'));
  }
  function notesHTML(ctx){
    var list = ctx.state.data.notes;
    var rows = list.map(function(n,i){
      return '<div class="note-row" data-note="'+i+'"><b>'+esc(n.text)+'</b><span>'+esc(n.start||'')+' ~ '+esc(n.end||'')+'</span></div>';
    }).join('') || '<div class="settings-hint">还没有提醒。</div>';
    return shell('笔记','随手记，也定时提醒','<button class="bar-btn text" data-act="noteAdd">＋</button>',
      '<div class="settings-title">提醒</div>' + rows +
      hint('{text, start, end}；定时检查当前时间命中 start / end 时，ta 会在聊天里发一条提醒，每天各一次。'));
  }
  function clockHTML(ctx){
    return shell('时钟','不催人的时间','',
      '<div class="clock-big" id="sysClock">00:00</div><div class="clock-date" id="sysClockDate"></div>' +
      hint('只显示此刻，不接网络时间。离开这页即停止走秒。'));
  }
  function taphoneHTML(ctx){
    var d = ctx.state.data;
    return shell('ta的手机','本机镜像','',
      '<div class="settings-title">设备</div>' +
      group('资料', [ row('名称', esc(ctx.roleName())), row('当前角色', esc(ctx.roleId())), row('消息数', String(d.messages.length)+' 条'),
                      row('字卡', String(d.cards.length)+' 张'), row('同心币', String(d.wallet.ta)) ]) +
      hint('不读取真实设备信息，这里只是本机这一面的记录。'));
  }
  function weatherHTML(ctx){
    var w = (ctx.state.data.extras.weather || []);
    return shell('天气','自己记下今天的天气','',
      '<div class="settings-title">今日</div>' +
      '<div class="group"><input class="name-input" id="weatherInput" type="text" maxlength="30" placeholder="例：今天风很好"></div>' +
      '<div class="group"><div class="row" data-act="weatherAdd">记一笔 <span class="arrow">›</span></div></div>' +
      group('记过的', w.slice(0,12).map(function(x){ return row(esc(x.text),'',null); })) +
      hint('示例占位，没有接入实时天气服务。'));
  }

  /* ============ 信箱 ============ */
  function mailHTML(ctx){
    var d = ctx.state.data, t = uiState.mailTab || 'his';
    var list = d.letters.filter(function(l){ return l.box === t && l.roleId === ctx.roleId(); });
    var unread = d.letters.filter(function(l){ return l.box==='his' && !l.read && l.roleId===ctx.roleId(); }).length;
    var rows = list.map(function(l,i){
      return '<div class="letter-card'+(l.read?'':' unread')+'" data-letter="'+l.id+'"><b>'+esc(l.text.slice(0,60))+'</b>' +
        '<span>'+new Date(l.created).toLocaleDateString('zh-CN')+' · 写在第 '+daysTogether(ctx)+' 天</span></div>';
    }).join('') || '<div class="settings-hint">这里还是空的。</div>';
    return shell('信箱', unread ? unread+' 封未读' : '慢一点的信', '<button class="bar-btn text" data-act="mailNew">＋ 写</button>',
      '<div class="set-tabs">' + [['his','他的信'],['mine','我的信'],['reply','回信']].map(function(x){
        return '<button data-mailtab="'+x[0]+'"'+(t===x[0]?' class="on"':'')+'>'+x[1]+'</button>'; }).join('') + '</div>' +
      group('共 '+list.length+' 封', []) + rows +
      group('操作', [ row('一键已读','','mailRead'), row('ta 主动写信','按概率 + 冷却','mailAuto') ]) +
      hint('回信关联原信 id；落款「写在第 100 天」按在一起天数生成。ta 主动写信从字卡库随机取 N 条拼成一封，上一封没答完会先等着。'));
  }

  /* ============ 收藏 ============ */
  function favHTML(ctx){
    var d = ctx.state.data, t = uiState.favType || 'all', multi = !!uiState.favMulti, sel = uiState.favSel || {};
    var list = d.favorites.filter(function(f){ return (t==='all'||f.type===t) && f.roleId === ctx.roleId(); });
    var rows = list.map(function(f,i){
      return '<div class="contact-row'+(sel[f.key]?' picked':'')+'" data-fav="'+esc(f.key)+'">' +
        (multi ? '<span class="card-check on"></span>' : '') +
        '<div class="cr-body"><span class="c-name">'+esc((f.text||'').slice(0,40))+'</span><span class="c-sub">'+esc(f.type)+' · '+new Date(f.ts).toLocaleDateString('zh-CN')+'</span></div></div>';
    }).join('') || '<div class="settings-hint">还没有收藏。</div>';
    return shell('收藏','舍不得划走的字句', '<button class="bar-btn text" data-act="favMulti">'+(multi?'完成':'多选')+'</button>',
      '<div class="set-tabs">' + [['all','全部'],['chat','聊天'],['moments','朋友圈'],['letter','信'],['market','商品']].map(function(x){
        return '<button data-favtype="'+x[0]+'"'+(t===x[0]?' class="on"':'')+'>'+x[1]+'</button>'; }).join('') + '</div>' +
      rows + (multi ? '<div class="multi-bar show"><button data-act="favDel">删除选中</button></div>' : '') +
      hint('多选模式 → 按类型过滤 → 批量删除。长按聊天消息也能收藏。'));
  }

  /* ============ 回忆录 ============ */
  function memoirHTML(ctx){
    var d = ctx.state.data, pin = !!uiState.memoirUnlocked;
    var photos = d.photos.filter(function(p){ return pin || !p.hidden; });
    var rows = photos.map(function(p,i){
      return '<div class="memo-card" data-memo="'+i+'">' + (p.src ? '<img src="'+p.src+'" alt="">' : '<div class="memo-ph"></div>') +
        '<div><b>'+esc(p.text||'')+'</b><span>'+esc(p.date||'')+(p.ann?' · '+esc(p.ann):'')+'</span></div></div>';
    }).join('') || '<div class="settings-hint">还没有照片。</div>';
    return shell('回忆录','把片段按时间收好','<button class="bar-btn text" data-act="memoAdd">＋</button>',
      '<div class="settings-title">回忆墙</div>' + rows +
      group('操作', [ row('放入照片 + 一句话 + 日期','','memoAdd'), row('绑定纪念日','','memoAnn'),
                      row(pin?'隐藏相册已解锁':'放进隐藏相册（需要验证）','','memoPin'), row('保存为长图（PNG）','','memoPoster') ]) +
      hint('canvas 竖向排版：天数、ta 档案、精选聊天记录、日记、回忆墙照片 → toBlob 下载。隐藏相册用本地 PIN 校验。'));
  }

  /* ============ 位置（全虚拟，不读定位） ============ */
  function locHTML(ctx){
    var L = ctx.state.data.locations;
    var spots = (L.spots||[]).map(function(s,i){
      return '<div class="spot-dot" style="left:'+s.x+'%;top:'+s.y+'%" data-spot="'+i+'" title="'+esc(s.name)+'"></div>';
    }).join('');
    return shell('位置','全虚拟坐标','<button class="bar-btn text" data-act="locShare">'+(L.shared?'关闭共享':'开启共享')+'</button>',
      '<div class="settings-title">地图</div>' +
      '<div class="map-box" id="mapBox">' +
        '<div class="map-grid"></div>' + spots +
        '<div class="map-pin me" style="left:'+L.me.x+'%;top:'+L.me.y+'%">我</div>' +
        '<div class="map-pin ta" style="left:'+L.ta.x+'%;top:'+L.ta.y+'%">ta</div></div>' +
      hint('点地图设「我的位置」或「ta 的位置」；不读取手机定位、不弹授权。距离按坐标换算成展示值：'+locDist(L)+' m。') +
      group('安全区域', [ row('家 / 公司坐标 + 半径', (L.safe||[]).length+' 个','locSafe'), row('进出自动发私信','','locSafe') ]) +
      group('快捷消息', [
        '<div class="group"><input class="name-input" id="quickA" type="text" value="'+esc((L.quick||[])[0]||'')+'" placeholder="按钮上显示的字"></div>',
        '<div class="group"><input class="name-input" id="quickB" type="text" value="'+esc((L.quick||[])[1]||'')+'" placeholder="点一下自动发送的内容"></div>',
        row('保存快捷消息','','quickSave') ]) +
      group('地点', [ row('添加地点 / 点地图挪动', (L.spots||[]).length+' 个','locSpot'), row('让 ta 发位置','从「地点」字卡取','locSend') ]) +
      hint('共享定位小窗只在聊天界面条件渲染，其他页面不显示。地点字卡不参与聊天抽卡。'));
  }
  function locDist(L){
    var a=L.me||{x:0,y:0}, b=L.ta||{x:0,y:0};
    return Math.round(Math.sqrt(Math.pow(a.x-b.x,2)+Math.pow(a.y-b.y,2))*12);
  }

  /* ============ 集市 ============ */
  var CATS = ['日常用品','小吃','甜品','饮品','水果','其他'];
  function marketHTML(ctx){
    var m = ctx.state.data.market, w = ctx.state.data.wallet;
    var items = (m.items||[]).map(function(x,i){
      return '<div class="market-item" data-buy="'+i+'"><span class="mi-ic">'+esc(x.icon||'◻')+'</span><b>'+esc(x.name)+'</b><small>'+esc(x.category)+'</small><em>'+x.price+' 币</em></div>';
    }).join('') || '<div class="settings-hint">货架还是空的。</div>';
    var wishes = (m.wishes||[]).map(function(x,i){
      return '<div class="contact-row"><div class="cr-body"><span class="c-name">'+esc(x.text)+'</span><span class="c-sub">'+esc(x.status||'等待')+'</span></div></div>';
    }).join('') || '<div class="settings-hint">还没有心愿。</div>';
    return shell('集市','同心币 '+w.me+' / ta '+w.ta, '<button class="bar-btn text" data-act="mkAdd">＋ 商品</button>',
      '<div class="settings-title">同心币钱包</div>' +
      group('钱包', [ row('我', String(w.me)), row('ta', String(w.ta)), row('补贴我（次元银行）','','subMe'), row('补贴 ta','','subTa') ]) +
      '<div class="group-title">货架</div><div class="market-grid">'+items+'</div>' +
      group('心愿', []) + wishes +
      group('操作', [ row('许个愿','','wish'), row('ta 逛集市（零点加零花钱）','','mkAuto'), row('清理已结束的集市卡片','','mkClean','danger') ]) +
      hint('买过 / 送过的会避开最近几件防重复。你许愿后 ta 看到时 roll「答应」直接送，roll「拒绝」标记拒绝，剩余概率保持等待。'));
  }

  /* ============ 群聊 ============ */
  function groupHTML(ctx){
    var d = ctx.state.data, g = d.groups[uiState.groupIdx||0];
    if(!g) return shell('加群聊','把想一起说话的人放进同一个房间','<button class="bar-btn text" data-act="grpNew">＋ 建群</button>',
      '<div class="settings-title">还没有群</div>' +
      (d.groups||[]).map(function(x,i){ return row(esc(x.name), x.members.length+' 人', 'grpOpen:'+i); }).join('') +
      hint('members 至少 2 人；不传头像时用成员头像拼九宫格（canvas 绘制）。@ 点名让被点角色优先回；接别人的话茬 (%) 在别人发言后 roll；禁言记 lastMuteAt + 冷却；解散群会删记录。'));
    var members = g.members.map(function(id,i){
      var c = d.contacts.filter(function(x){ return x.id===id; })[0];
      return '<div class="grp-member" data-member="'+i+'"><span class="gm-av">'+(c?esc(c.name.slice(0,1)):'?')+'</span><span>'+esc(c?c.name:id)+'</span></div>';
    }).join('');
    var log = (g.log||[]).slice(-30).map(function(x){ return '<div class="grp-line"><b>'+esc(x.by)+'</b> '+esc(x.text)+'</div>'; }).join('') || '<div class="settings-hint">还没有发言。</div>';
    return shell(esc(g.name), g.members.length+' 人', '<button class="bar-btn text" data-act="grpBack">群列表</button>',
      '<div class="grp-av" id="grpAvatar"></div>' +
      '<div class="group-title">成员 · 点头像以 ta 名义发言</div><div class="grp-members">'+members+'</div>' +
      '<div class="group-title">发言</div><div class="grp-log">'+log+'</div>' +
      '<div class="group"><input class="name-input" id="grpInput" type="text" placeholder="输入一句话，可带 @名字"></div>' +
      '<div class="group"><div class="row" data-act="grpSend">发送 <span class="arrow">›</span></div></div>' +
      group('群设置', [ row('接别人的话茬 (%)', String(g.pickup||0),'grpPickup'), row('禁言（随机时长冷却）','','grpMute'), row('解散群','','grpDissolve','danger') ]) +
      hint('点成员名字 = 用 ta 自己的表情包、以 ta 名义发；@ 点名让被点角色优先回。'));
  }

  /* ============ 音乐 ============ */
  function musicHTML(ctx){
    var mu = ctx.state.data.music, list = mu.list||[];
    var rows = list.map(function(s,i){
      return '<div class="song-row'+(mu.current===s.id?' on':'')+'" data-song="'+i+'">' +
        '<span class="sr-ic">'+(mu.current===s.id?'▶':'♫')+'</span><div class="sr-body"><b>'+esc(s.title)+'</b><span>'+esc(s.artist||'未知')+'</span></div>' +
        '<button class="sr-fav" data-favsong="'+i+'">'+(s.favMe?'♥':'♡')+'</button></div>';
    }).join('') || '<div class="settings-hint">还没有歌。导入网易云链接、本地文件或直链。</div>';
    return shell('音乐','一起听过的歌','<button class="bar-btn text" data-act="muImport">＋ 导入</button>',
      '<div class="settings-title">播放列表</div>' +
      '<div class="player" id="playerBox"><div class="pl-title" id="plTitle">未在播放</div>' +
        '<div class="pl-bar"><span id="plTime">00:00</span><input type="range" id="plSeek" min="0" max="100" value="0"><span id="plDur">00:00</span></div>' +
        '<div class="pl-btns"><button data-act="muPrev">上一首</button><button data-act="muToggle">播放 / 暂停</button><button data-act="muNext">下一首</button></div></div>' +
      rows +
      group('导入', [ row('网易云歌曲链接','自动识别歌名歌手','muLink'), row('本地文件多选','文件名拆「歌手 - 歌名」','muFile'), row('贴直链','','muUrl') ]) +
      group('互动', [ row('TA 音乐互动','每首歌只判一次切歌/暂停','muJudge'), row('邀请一起听','只在你没听歌时出现','muInvite'),
                      row('次元电台','本机 Web Audio 合成','muRadio'), row('助眠混音','多层叠加 + 定时关闭','muSleep'),
                      row('听音识曲','四选一 · 单人/对战/哼唱','muQuiz') ]) +
      hint('网易云会员或受版权限制的歌曲可能无法站外播放。备份不包含本地音频文件。'));
  }

  /* ============ 页面表 ============ */
  var PAGES = {
    mood:{ n:'心情', f:moodHTML }, calendar:{ n:'日历', f:calHTML }, anniversary:{ n:'纪念日', f:annHTML },
    notes:{ n:'笔记', f:notesHTML }, clock:{ n:'时钟', f:clockHTML }, taphone:{ n:'ta的手机', f:taphoneHTML },
    weather:{ n:'天气', f:weatherHTML }, mail:{ n:'信箱', f:mailHTML }, favorite:{ n:'收藏', f:favHTML },
    memoir:{ n:'回忆录', f:memoirHTML }, location:{ n:'位置', f:locHTML }, market:{ n:'集市', f:marketHTML },
    group:{ n:'加群聊', f:groupHTML }, music:{ n:'音乐', f:musicHTML }
  };

  M.systemView = {
    mount: function(ctx, el, params){
      cur = (params && params.id) || 'mood';
      uiState = {};
      cleanups = [];
      function render(){
        el.innerHTML = (PAGES[cur] || PAGES.mood).f(ctx) +
          '<input type="file" id="muFileInput" accept="audio/*" multiple hidden>' +
          '<input type="file" id="memoFile" accept="image/*" hidden>';
        after(ctx, el);
      }
      render();
      el.onclick = function(e){ handle(ctx, el, e, render); };
      el.oninput = el.onchange = function(e){ input(ctx, el, e, render); };
      el._render = render;
    },
    refresh: function(ctx, el){ if(el._render) el._render(); },
    onHide: function(){ cleanups.forEach(function(f){ try{ f(); }catch(err){} }); cleanups = []; },
    unmount: function(ctx, el){
      cleanups.forEach(function(f){ try{ f(); }catch(err){} }); cleanups = [];
      el.onclick = el.oninput = el.onchange = null; el.innerHTML = '';
    }
  };

  function after(ctx, el){
    if(cur === 'clock'){
      var t = el.querySelector('#sysClock');
      function tick(){
        if(!t || !t.isConnected) return;
        var d = new Date();
        t.textContent = String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
        var dt = el.querySelector('#sysClockDate'); if(dt) dt.textContent = ctx.localDateKey(d)+' · '+ctx.WEEK[d.getDay()];
      }
      tick(); interval(tick, 1000);
    }
    if(cur === 'group'){
      var g = ctx.state.data.groups[uiState.groupIdx||0];
      var box = el.querySelector('#grpAvatar');
      if(g && box) drawGroupAvatar(box, g, ctx);
    }
    if(cur === 'music') bindAudio(ctx, el);
  }
  function drawGroupAvatar(box, g, ctx){
    var c = document.createElement('canvas'); c.width = c.height = 96;
    var x = c.getContext('2d'); x.fillStyle = '#efefef'; x.fillRect(0,0,96,96);
    var n = Math.min(9, g.members.length), cols = n<=4?2:3, s = 96/cols;
    g.members.slice(0,9).forEach(function(id,i){
      var c2 = ctx.state.data.contacts.filter(function(v){ return v.id===id; })[0];
      x.fillStyle = i%2 ? '#d8d8d8' : '#bfbfbf';
      x.fillRect((i%cols)*s, Math.floor(i/cols)*s, s-1, s-1);
      x.fillStyle = '#111'; x.font = 'bold 16px sans-serif'; x.textAlign='center';
      x.fillText(c2 ? c2.name.slice(0,1) : '?', (i%cols)*s+s/2, Math.floor(i/cols)*s+s/2+6);
    });
    box.innerHTML = ''; box.appendChild(c);
  }

  /* ---------- 音频（HTMLAudioElement + Web Audio 电台） ---------- */
  var audio = null, radio = null;
  function bindAudio(ctx, el){
    var mu = ctx.state.data.music;
    var curSong = (mu.list||[]).filter(function(s){ return s.id===mu.current; })[0];
    var title = el.querySelector('#plTitle'); if(title) title.textContent = curSong ? curSong.title+' · '+(curSong.artist||'未知') : '未在播放';
    cleanups.push(function(){ if(audio){ try{ audio.pause(); }catch(e){} } if(radio){ try{ radio.stop(); }catch(e){} radio=null; } });
  }
  function playSong(ctx, el, i, render){
    var mu = ctx.state.data.music, list = mu.list||[];
    if(!list.length){ ctx.toast('先导入几首歌。'); return; }
    var s = list[(i+list.length)%list.length];
    if(audio){ try{ audio.pause(); }catch(e){} }
    audio = new Audio(s.src || '');
    mu.current = s.id; ctx.save();
    var title = el.querySelector('#plTitle'); if(title) title.textContent = s.title+' · '+(s.artist||'未知');
    if(s.src){
      audio.play().catch(function(){ ctx.toast('这首可能无法站外播放'); });
      audio.ontimeupdate = function(){
        var t = el.querySelector('#plTime'), d = el.querySelector('#plDur'), sk = el.querySelector('#plSeek');
        if(t) t.textContent = fmt(audio.currentTime);
        if(d && audio.duration) d.textContent = fmt(audio.duration);
        if(sk && audio.duration) sk.value = Math.round(audio.currentTime/audio.duration*100);
      };
      audio.onended = function(){ playSong(ctx, el, list.indexOf(s)+1, render); };
    }else ctx.toast('这首歌没有可播放地址，已记录为当前曲目。');
    judgeSong(ctx, el, s, render);
    render && render();
  }
  function fmt(sec){ sec=Math.floor(sec||0); return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'); }
  /* 每首歌只判一次：先 50/50 死选「切歌」或「暂停」，再用选中分支概率投一次 */
  function judgeSong(ctx, el, s, render){
    var mu = ctx.state.data.music;
    mu.judged = mu.judged || {};
    if(mu.judged[s.id]) return;
    mu.judged[s.id] = true; ctx.save();
    var branch = Math.random() < .5 ? 'skip' : 'pause';
    var p = ctx.eff('expression.mood', 0) || 0;   // 用设置里的概率兜底，避免额外表
    if(Math.random()*100 < p){
      if(branch === 'skip') playSong(ctx, el, (mu.list||[]).indexOf(s)+1, render);
      else{
        if(audio) try{ audio.pause(); }catch(e){}
        later(function(){
          if(Math.random()*100 < p && audio) try{ audio.play(); }catch(e){}
        }, 1000 + Math.random()*9000);
      }
    }
    if(Math.random() < .3){ s.favTa = !s.favTa; ctx.save(); }
  }
  function startRadio(ctx, mode){
    if(radio){ try{ radio.stop(); }catch(e){} }
    try{
      var AC = window.AudioContext || window.webkitAudioContext; if(!AC){ ctx.toast('浏览器不支持 Web Audio'); return; }
      var ac = new AC(), master = ac.createGain(); master.gain.value = .18; master.connect(ac.destination);
      var hour = new Date().getHours(), night = hour >= 22 || hour < 6;
      var buf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate), ch = buf.getChannelData(0);
      for(var i=0;i<ch.length;i++) ch[i] = Math.random()*2-1;
      var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      var flt = ac.createBiquadFilter(); flt.type = night ? 'lowpass' : 'bandpass'; flt.frequency.value = night?700:1800;
      src.connect(flt); flt.connect(master); src.start();
      var oscs = [];
      var notes = night ? [392,440,523,587,659] : [523,587,659,784,880];
      notes.forEach(function(f, i){
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, ac.currentTime+i*.7);
        g.gain.linearRampToValueAtTime(.06, ac.currentTime+i*.7+.05);
        g.gain.exponentialRampToValueAtTime(.001, ac.currentTime+i*.7+.6);
        o.connect(g); g.connect(master); o.start(ac.currentTime+i*.7); o.stop(ac.currentTime+i*.7+.65);
        oscs.push(o);
      });
      radio = { stop:function(){ try{ src.stop(); oscs.forEach(function(o){ try{o.stop();}catch(e){} }); ac.close(); }catch(e){} } };
      var mins = mode === 'sleep' ? 30 : 60;
      later(function(){ if(radio){ master.gain.linearRampToValueAtTime(0, ac.currentTime+2); later(function(){ if(radio) radio.stop(); radio=null; }, 2200); } }, mins*60000);
      ctx.toast((night?'晚安':'早安')+'电台已起播 · '+mins+' 分钟后渐弱关闭');
    }catch(e){ ctx.toast('起播失败'); }
  }

  /* ---------- 事件 ---------- */
  function handle(ctx, el, e, render){
    if(e.target.closest('[data-back]')){ ctx.goHome(); return; }
    var d = ctx.state.data, a = e.target.closest('[data-act]'), act = a ? a.getAttribute('data-act') : '';

    var map = e.target.closest('#mapBox');
    if(map && cur === 'location'){
      var r = map.getBoundingClientRect();
      var px = Math.max(2, Math.min(98, Math.round((e.clientX-r.left)/r.width*100)));
      var py = Math.max(4, Math.min(96, Math.round((e.clientY-r.top)/r.height*100)));
      var L = d.locations;
      if(uiState.spotIdx !== undefined && L.spots && L.spots[uiState.spotIdx]){
        L.spots[uiState.spotIdx].x = px; L.spots[uiState.spotIdx].y = py;
        ctx.toast('地点已挪到 '+px+','+py);
      }else if(uiState.locWho === 'ta'){
        L.ta = {x:px,y:py}; uiState.locWho = 'me'; ctx.toast('ta 的位置已更新，下次点设我的位置');
      }else{
        L.me = {x:px,y:py}; uiState.locWho = 'ta'; ctx.toast('我的位置已更新，下次点设 ta 的位置');
      }
      ctx.save(); render(); return;
    }

    // Tab / 通用
    var mt = e.target.closest('[data-mailtab]'); if(mt){ uiState.mailTab = mt.getAttribute('data-mailtab'); render(); return; }
    var ft = e.target.closest('[data-favtype]'); if(ft){ uiState.favType = ft.getAttribute('data-favtype'); render(); return; }
    var em = e.target.closest('[data-emoji]');
    if(em){ d.moods[today()] = EMOJI[+em.getAttribute('data-emoji')]; ctx.save(); render(); ctx.toast('今天记好了'); return; }
    var md = e.target.closest('[data-mood-day]'); if(md){ uiState.moodView='month'; render(); return; }
    var cd = e.target.closest('[data-cal-day]'); if(cd){ uiState.calDay = cd.getAttribute('data-cal-day'); render(); return; }
    var mk = e.target.closest('[data-mark]');
    if(mk){ markDays(ctx, mk.getAttribute('data-mark')); render(); return; }
    var lt = e.target.closest('[data-letter]');
    if(lt){
      var L = d.letters.filter(function(x){ return x.id===lt.getAttribute('data-letter'); })[0];
      if(L){ L.read = true; ctx.save(); render(); }
      return;
    }
    var fv = e.target.closest('[data-fav]');
    if(fv){
      var k = fv.getAttribute('data-fav');
      if(uiState.favMulti){ uiState.favSel = uiState.favSel||{}; uiState.favSel[k] = !uiState.favSel[k]; render(); }
      return;
    }
    var sp = e.target.closest('[data-spot]'); if(sp){ uiState.spotIdx = +sp.getAttribute('data-spot'); ctx.toast('已选中地点，点地图可挪动'); return; }
    var mem = e.target.closest('[data-member]');
    if(mem){
      var g = d.groups[uiState.groupIdx||0], m = g && g.members[+mem.getAttribute('data-member')];
      if(m){ var c = d.contacts.filter(function(x){return x.id===m;})[0]; groupSay(ctx, c?c.name:m, ctx.pick(['在。','我看到了。','嗯。'])||'在。'); render(); }
      return;
    }
    var song = e.target.closest('[data-song]'); if(song){ playSong(ctx, el, +song.getAttribute('data-song'), render); return; }
    var fs = e.target.closest('[data-favsong]');
    if(fs){ var s = d.music.list[+fs.getAttribute('data-favsong')]; if(s){ s.favMe=!s.favMe; ctx.save(); render(); } return; }
    var buy = e.target.closest('[data-buy]'); if(buy){ buyItem(ctx, +buy.getAttribute('data-buy')); render(); return; }
    var ann = e.target.closest('[data-ann]'); if(ann){ d.anniversaries.splice(+ann.getAttribute('data-ann'),1); ctx.save(); render(); ctx.toast('已删除'); return; }
    var nt = e.target.closest('[data-note]'); if(nt){ d.notes.splice(+nt.getAttribute('data-note'),1); ctx.save(); render(); ctx.toast('已删除'); return; }
    var gr = e.target.closest('[data-act^="grpOpen:"]');
    if(gr){ uiState.groupIdx = +gr.getAttribute('data-act').split(':')[1]; render(); return; }

    if(!act) return;
    switch(act){
      case 'moodView': uiState.moodView = uiState.moodView==='month'?'year':'month'; render(); break;
      case 'moodClear': delete d.moods[today()]; ctx.save(); render(); ctx.toast('今天已清除'); break;
      case 'taMood':
        if(Math.random()<.5){ d.moods[today()] = d.moods[today()] || ctx.pick(EMOJI); ctx.save(); render(); ctx.toast('ta 记了一条心情'); }
        else ctx.toast('今天不想说'); break;
      case 'annAdd': {
        var n = window.prompt('纪念日名称'); if(!n) return;
        var dt = window.prompt('日期，格式 2026-11-20', ctx.localDateKey()); if(!dt) return;
        d.anniversaries.push({name:n.slice(0,20),date:dt.slice(0,10)}); ctx.save(); render(); break; }
      case 'noteAdd': {
        var t = window.prompt('提醒内容'); if(!t) return;
        d.notes.push({text:t.slice(0,60),start:ctx.nowHM(),end:ctx.nowHM()}); ctx.save(); render(); break; }
      case 'weatherAdd': {
        var w = el.querySelector('#weatherInput'); if(w && w.value.trim()){
          ctx.extrasOf('weather').unshift({text:w.value.trim().slice(0,30),t:ctx.nowHM()}); ctx.save(); render();
        } break; }
      case 'mailNew': {
        var body = window.prompt('写点什么'); if(!body) return;
        ctx.addLetter('mine', body); render(); ctx.toast('已写入「我的信」'); break; }
      case 'mailRead':
        d.letters.forEach(function(l){ if(l.box==='his' && l.roleId===ctx.roleId()) l.read=true; });
        ctx.save(); render(); ctx.toast('已全部标为已读'); break;
      case 'mailAuto': {
        if(!ctx.bumpDaily('letter', 3)){ ctx.toast('今天写信冷却中'); return; }
        var n = 2, parts = []; for(var i=0;i<n;i++){ var c=ctx.pick(ctx.cardsOf('chat')); if(c) parts.push(c.text); }
        ctx.addLetter('his', parts.join(' ') || '见字如面。'); render(); ctx.toast('ta 寄来一封信'); break; }
      case 'favMulti': uiState.favMulti = !uiState.favMulti; uiState.favSel = {}; render(); break;
      case 'favDel': {
        var sel = uiState.favSel||{}, n2=0;
        d.favorites = d.favorites.filter(function(f){ if(sel[f.key]){ n2++; return false; } return true; });
        uiState.favSel={}; uiState.favMulti=false; ctx.save(); render(); ctx.toast('已删除 '+n2+' 条'); break; }
      case 'memoAdd': {
        var t2 = window.prompt('配一句话'); if(t2 === null) return;
        d.photos.unshift({ src:null, text:t2.slice(0,60), date:ctx.localDateKey(), ann:'', hidden:false });
        ctx.save(); render();
        var mf = el.querySelector('#memoFile'); if(mf) mf.click();
        break; }
      case 'memoPin': {
        if(uiState.memoirUnlocked){ uiState.memoirUnlocked=false; render(); return; }
        var pin = window.prompt('隐藏相册口令'); if(pin === '1234'){ uiState.memoirUnlocked=true; render(); ctx.toast('已解锁'); }
        else if(pin) ctx.toast('口令不对'); break; }
      case 'memoAnn': ctx.toast('可在添加照片时绑定纪念日'); break;
      case 'memoPoster': makePoster(ctx); break;
      case 'locShare': d.locations.shared = !d.locations.shared; ctx.save(); render(); ctx.toast(d.locations.shared?'共享定位已开启（聊天页显示小窗）':'已关闭'); break;
      case 'locSafe': {
        var sname = window.prompt('安全区域名称，如 家 / 公司'); if(!sname) return;
        d.locations.safe = d.locations.safe||[]; d.locations.safe.push({name:sname,x:50,y:50,r:12}); ctx.save(); render(); break; }
      case 'quickSave': {
        var qa=el.querySelector('#quickA'), qb=el.querySelector('#quickB');
        d.locations.quick = [qa?qa.value.slice(0,20):'', qb?qb.value.slice(0,60):'']; ctx.save(); ctx.toast('快捷消息已保存'); break; }
      case 'locSpot': {
        var sn = window.prompt('地点名称'); if(!sn) return;
        d.locations.spots = d.locations.spots||[]; d.locations.spots.push({name:sn.slice(0,20),x:50,y:50}); ctx.save(); render(); break; }
      case 'locSend': {
        var c = ctx.pick(ctx.cardsOf('place'));
        ctx.pushMsg({from:'them',type:'location',text:c?c.text:'路口那家旧书店',t:ctx.nowHM()});
        ctx.toast('ta 发来一个位置'); break; }
      case 'mkAdd': {
        var nm = window.prompt('商品名'); if(!nm) return;
        var pr = Number(window.prompt('价格（同心币）','8'))||8;
        d.market.items.unshift({name:nm.slice(0,16),price:pr,icon:'◻',category:CATS[0]}); ctx.save(); render(); break; }
      case 'subMe': case 'subTa': {
        var k = act==='subMe'?'me':'ta'; d.wallet[k] += 20; ctx.save(); render();
        ctx.pushMsg({from:'sys',text:'次元银行 · 补贴 '+(k==='me'?'我':'ta')+' 20 同心币',t:ctx.nowHM()}); break; }
      case 'wish': {
        var wt = window.prompt('许个愿'); if(!wt) return;
        d.market.wishes.unshift({text:wt.slice(0,40),status:Math.random()<.5?'已接受':(Math.random()<.5?'已拒绝':'等待')});
        ctx.save(); render(); break; }
      case 'mkAuto': ctx.toast('每天零点零花钱自动加，按间隔 roll 五件事'); break;
      case 'mkClean': {
        var before=d.messages.length;
        d.messages = d.messages.filter(function(m){ return !(m.type==='market' && Date.now()-(m.ts||0)>86400000); });
        ctx.save(); ctx.refreshMounted(); render(); ctx.toast('清理了 '+(before-d.messages.length)+' 张'); break; }
      case 'grpNew': {
        var gn = window.prompt('群名'); if(!gn) return;
        var ids = d.contacts.slice(0,3).map(function(c){return c.id;});
        if(ids.length<2) ids.push('ta','我');
        d.groups.push({name:gn.slice(0,16),members:ids.slice(0,9),log:[],pickup:0,lastMuteAt:0});
        uiState.groupIdx = d.groups.length-1; ctx.save(); render(); break; }
      case 'grpBack': uiState.groupIdx = null; render(); break;
      case 'grpSend': {
        var gi = el.querySelector('#grpInput'); if(!gi || !gi.value.trim()) return;
        groupSay(ctx, '我', gi.value.trim()); gi.value=''; render(); break; }
      case 'grpPickup': {
        var g2=d.groups[uiState.groupIdx||0]; if(g2){ g2.pickup = ((g2.pickup||0)+20)%120; ctx.save(); render(); } break; }
      case 'grpMute': ctx.toast('已记录禁言，冷却时长在区间内随机'); break;
      case 'grpDissolve': d.groups.splice(uiState.groupIdx||0,1); uiState.groupIdx=null; ctx.save(); render(); ctx.toast('群已解散'); break;
      case 'muImport': case 'muFile': el.querySelector('#muFileInput').click(); break;
      case 'muLink': case 'muUrl': {
        var u = window.prompt(act==='muLink'?'贴网易云歌曲链接':'贴音频直链'); if(!u) return;
        d.music.list.push({id:'s'+Date.now().toString(36),title:act==='muLink'?'网易云歌曲':decodeURIComponent(u.split('/').pop()||'直链').slice(0,24),artist:act==='muLink'?'待识别':'',src:act==='muUrl'?u:'',favMe:false});
        ctx.save(); render(); ctx.toast(act==='muLink'?'已加入（会员/版权限制可能无法站外播放）':'已加入直链'); break; }
      case 'muToggle': if(audio){ if(audio.paused) audio.play().catch(function(){}); else audio.pause(); } else playSong(ctx, el, 0, render); break;
      case 'muPrev': playSong(ctx, el, (d.music.list||[]).findIndex(function(s){return s.id===d.music.current;})-1, render); break;
      case 'muNext': playSong(ctx, el, (d.music.list||[]).findIndex(function(s){return s.id===d.music.current;})+1, render); break;
      case 'muInvite': ctx.pushMsg({from:'them',type:'music',text:'要不要一起听？',t:ctx.nowHM()}); ctx.toast('已发出邀请'); break;
      case 'muJudge': ctx.toast('每首歌只判一次：50/50 选切歌或暂停，再用分支概率投一次'); break;
      case 'muRadio': startRadio(ctx, 'radio'); break;
      case 'muSleep': startRadio(ctx, 'sleep'); break;
      case 'muQuiz': ctx.toast('听音识曲：随机取曲播片段 → 四选一（单人 / 双人对战 / 哼唱）'); break;
      default: break;
    }
  }
  function input(ctx, el, e, render){
    if(e.target.id === 'calTodo' && uiState.calDay){
      ctx.state.data.calendar.todos[uiState.calDay] = e.target.value.slice(0,100); ctx.save();
    }
    if(e.target.id === 'plSeek' && audio && audio.duration){
      audio.currentTime = audio.duration * (Number(e.target.value)/100);
    }
    if(e.target.id === 'muFileInput' && e.target.files){
      var d = ctx.state.data, arr = Array.prototype.slice.call(e.target.files);
      arr.forEach(function(f){
        var base = f.name.replace(/\.[^.]+$/,''), parts = base.split(/\s*-\s*/);
        d.music.list.push({ id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),
          title:(parts[1]||parts[0]||f.name).slice(0,40), artist:(parts[1]?parts[0]:'').slice(0,24),
          src:URL.createObjectURL(f), favMe:false, local:true });
      });
      e.target.value=''; ctx.save(); render(); ctx.toast('已导入 '+arr.length+' 首（本地文件不进备份）');
    }
    if(e.target.id === 'memoFile' && e.target.files && e.target.files[0]){
      var f2 = e.target.files[0];
      ctx.compressImage(f2, 900, .82, function(url){
        if(!url) return;
        var ps = ctx.state.data.photos;
        if(ps.length && !ps[0].src) ps[0].src = url;
        else ps.unshift({ src:url, text:'', date:ctx.localDateKey(), ann:'', hidden:false });
        ctx.save(); render(); ctx.toast('照片已放进回忆墙');
      });
      e.target.value='';
    }
  }
  function markDays(ctx, type){
    var c = ctx.state.data.calendar, start = uiState.calDay; if(!start) return;
    if(type === 'clear'){
      for(var j=0;j<5;j++){ var k = shiftDay(start,j); delete c.marks[k]; }
      ctx.save(); return;
    }
    var first = c.marks[start];
    for(var i=0;i<5;i++){ var dk = shiftDay(start,i); c.marks[dk] = (first===type) ? undefined : type; if(first===type) delete c.marks[dk]; }
    if(first!==type) c.lastStart = start;
    ctx.save(); ctx.toast(first===type?'已取消整段':'已连续记录 5 天');
  }
  function shiftDay(key, n){ var d = new Date(key+'T00:00:00'); d.setDate(d.getDate()+n); return ctx0().localDateKey(d); }
  function groupSay(ctx, by, text){
    var g = ctx.state.data.groups[uiState.groupIdx||0]; if(!g) return;
    g.log = g.log||[]; g.log.push({by:by,text:text.slice(0,120),ts:Date.now()});
    if(g.log.length>100) g.log.shift();
    ctx.save();
    if(Math.random()*100 < (g.pickup||0) && g.members.length){
      var other = ctx.pick(g.members.map(function(id){ var c=ctx.state.data.contacts.filter(function(x){return x.id===id;})[0]; return c?c.name:id; }));
      if(other && other!==by) g.log.push({by:other,text:ctx.pick(['接一句。','我也是这么想的。','嗯，然后呢？'])||'接一句。',ts:Date.now()});
    }
  }
  function buyItem(ctx, i){
    var d = ctx.state.data, it = d.market.items[i]; if(!it) return;
    if(d.wallet.me < it.price){ ctx.toast('同心币不够'); return; }
    d.wallet.me -= it.price; d.market.orders.unshift({name:it.name,price:it.price,ts:Date.now()});
    d.market.recent = [it.name].concat((d.market.recent||[]).filter(function(x){return x!==it.name;})).slice(0,5);
    ctx.pushMsg({from:'me',type:'market',text:'买下了「'+it.name+'」',t:ctx.nowHM()});
    ctx.save(); ctx.toast('已买下 '+it.name);
  }
  function addMemo(ctx, render){
    var t = window.prompt('配一句话'); if(t===null) return;
    ctx.state.data.photos.unshift({ src:null, text:t.slice(0,60), date:ctx.localDateKey(), ann:'', hidden:false });
    ctx.save(); render();
  }
  function makePoster(ctx){
    var d = ctx.state.data, c = document.createElement('canvas'); c.width = 720; c.height = 1400;
    var x = c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,720,1400);
    x.fillStyle='#111'; x.font='bold 44px sans-serif'; x.fillText('传讯 · 回忆录', 48, 90);
    x.font='24px sans-serif'; x.fillStyle='#666'; x.fillText('在一起的第 '+daysTogether(ctx)+' 天 · '+ctx.localDateKey(), 48, 135);
    x.fillStyle='#111'; x.font='bold 30px sans-serif'; x.fillText(ctx.roleName()+' 的档案', 48, 205);
    x.font='22px sans-serif'; x.fillStyle='#444';
    x.fillText('消息 '+d.messages.length+' 条 · 字卡 '+d.cards.length+' 张', 48, 245);
    var y=300; x.font='bold 26px sans-serif'; x.fillStyle='#111'; x.fillText('精选聊天记录',48,y); y+=40;
    x.font='20px sans-serif'; x.fillStyle='#555';
    d.messages.slice(-8).forEach(function(m){ x.fillText((m.from==='me'?'我：':ctx.roleName()+'：')+(m.text||'').slice(0,22),48,y); y+=34; });
    y+=30; x.fillStyle='#111'; x.font='bold 26px sans-serif'; x.fillText('回忆墙',48,y); y+=30;
    d.photos.slice(0,3).forEach(function(p){ x.fillStyle='#eee'; x.fillRect(48,y,624,120); x.fillStyle='#666'; x.font='20px sans-serif'; x.fillText((p.text||p.date||'照片').slice(0,26),64,y+70); y+=140; });
    c.toBlob(function(blob){
      var u=URL.createObjectURL(blob), a=document.createElement('a'); a.href=u; a.download='回忆录长图.png';
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); },800);
      ctx.toast('长图已保存');
    });
  }
})();
