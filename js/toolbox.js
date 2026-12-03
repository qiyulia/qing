/* 聊天 · 工具箱（工具 / 游戏两个分类；懒加载，离开即卸载） */
(function(){
  'use strict';
  var M = window.CX_MODULES = window.CX_MODULES || {};
  var BACK = '<button class="bar-btn" data-back aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>';
  var TOOLS = [
    { id:'survey',    name:'问卷',   ic:'?', cls:'ic-white' },
    { id:'divine',    name:'占卜',   ic:'☾', cls:'ic-light' },
    { id:'redpacket', name:'红包',   ic:'¥', cls:'ic-dark' },
    { id:'check',     name:'查岗',   ic:'◎', cls:'ic-pale' },
    { id:'avatar',    name:'换头像', ic:'人', cls:'ic-mid' },
    { id:'pet',       name:'宠物',   ic:'●', cls:'ic-white' }
  ];
  var GAMES = [
    { id:'gobang',  name:'五子棋',   ic:'●', cls:'ic-dark' },
    { id:'go',      name:'围棋',     ic:'○', cls:'ic-light' },
    { id:'match',   name:'消消乐',   ic:'▦', cls:'ic-mid' },
    { id:'draw',    name:'你画我猜', ic:'✎', cls:'ic-pale' }
  ];
  var SURVEYS = [
    { q:'今天过得怎么样？', o:['还不错','一般般','有点累','不想说'] },
    { q:'周末想做什么？',   o:['出去走走','在家待着','看部电影','都行'] },
    { q:'现在最想要什么？', o:['一句晚安','一杯热的','安静一会儿','你别走'] }
  ];
  var FORTUNES = ['大吉 · 今天会有好消息','中吉 · 想做的事可以开始了','小吉 · 慢慢来会比较快','平 · 适合什么都不做','末吉 · 早点休息','大吉 · 有人正想着你'];
  var CHECKS = ['在干嘛呀？','刚看到消息没回，忙吗？','到哪儿了？','今天有没有好好吃饭？','现在方便说句话吗？'];
  var WORDS = ['一只猫','下雨天','自行车','月亮','一杯咖啡','旧书店','风筝','路灯'];
  var TONES = ['#0b0b0b','#3a3a3a','#767676','#b4b4b4','#e0e0e0'];

  var ui = { tab:'tool', panel:null, data:{} };

  function grid(list){
    return '<div class="tb-grid">' + list.map(function(x){
      return '<button class="tb-app" data-tool="' + x.id + '"><span class="tb-box ' + x.cls + '">' + x.ic + '</span><span class="tb-name">' + x.name + '</span></button>';
    }).join('') + '</div>';
  }
  function shell(title, desc, inner){
    return '<div class="tb-panel"><h3>' + title + '</h3><div class="tb-desc">' + desc + '</div>' + inner + '</div>';
  }
  function sendBtn(label){ return '<button class="tb-big" data-send>' + label + '</button>'; }

  function boardHTML(n, id){
    var h = '<div class="board" id="' + id + '" style="grid-template-columns:repeat(' + n + ',1fr)">';
    for(var i=0;i<n*n;i++) h += '<i data-cell="' + i + '"></i>';
    return h + '</div>';
  }

  function panelHTML(ctx, id){
    var d = ui.data;
    switch(id){
      case 'survey':
        return shell('问卷','挑一个问题，可以发给 ta，也可以自己先选一个答案。',
          SURVEYS.map(function(s,i){ return '<div class="tb-line"><b>Q'+(i+1)+'</b> '+s.q+'</div>'; }).join('') +
          '<div style="display:flex;gap:6px;margin-top:12px">' + SURVEYS.map(function(s,i){ return '<button class="tb-opt" style="flex:1;text-align:center" data-survey="'+i+'">发第 '+(i+1)+' 题</button>'; }).join('') + '</div>' +
          '<div class="tb-result" id="tbResult">选一个题号，会把问卷发进聊天。</div>' + sendBtn('把当前问卷发到聊天'));
      case 'divine':
        return shell('占卜','心里想着一件事，抽一签；结果可以发到聊天里。',
          '<button class="tb-big" data-draw>抽一签</button><div class="tb-result" id="tbResult">还没有抽。</div>' + '<button class="tb-opt" data-send>把结果发到聊天</button>');
      case 'redpacket':
        return shell('红包','选一个数额，发进聊天；对方那边的红包可以点开领取。',
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' + [1,8,18,66,88].map(function(v){ return '<button class="tb-opt" style="flex:1;min-width:52px;text-align:center" data-amount="'+v+'">'+v+'</button>'; }).join('') + '</div>' +
          '<div class="tb-result" id="tbResult">默认 8.00</div>' + sendBtn('发这个红包'));
      case 'check':
        return shell('查岗','随机来一句，不重样。', '<button class="tb-big" data-roll>换一句</button><div class="tb-result" id="tbResult">点上面换一句。</div>' + '<button class="tb-opt" data-send>把这句发到聊天</button>');
      case 'avatar':
        return shell('换头像','从本地相册选一张图，自动处理成黑白并同步到聊天、通讯录和朋友圈。',
          '<button class="tb-big" data-changeav>选择图片</button><div class="tb-result">图片只存在这台设备，不上传。</div>');
      case 'pet':
        return shell('宠物','一只不太好动的小东西。摸摸它，看它有没有反应。',
          '<div class="tb-pet" id="tbPet">●</div><div style="text-align:center;font-size:11px;color:#9a9a9a">已投喂 <b id="petCount">0</b> 次</div>' + sendBtn('摸一下'));
      case 'gobang':
        return shell('五子棋','9 路简化棋盘：你执黑，ta 执白，先连成五个就赢。',
          boardHTML(9,'tbBoard') + '<div class="tb-result" id="tbResult">轮到你落子。</div>' + '<button class="tb-opt" data-reset-board>重新开始</button>');
      case 'go':
        return shell('围棋','9 路简化版：黑白轮流落子，只记录手数，不含提子与数目规则。',
          boardHTML(9,'tbBoard') + '<div class="tb-result" id="tbResult">第 1 手 · 黑棋。</div>' + '<button class="tb-opt" data-reset-board>重新开始</button>');
      case 'match':
        return shell('消消乐','点一块，和它连在一起的同色块会一起消掉（至少 2 块）。',
          '<div class="match-grid" id="tbMatch"></div><div class="tb-result" id="tbResult">得分 0</div>' + '<button class="tb-opt" data-reset-board>重开一局</button>');
      case 'draw':
        return shell('你画我猜','照着词画一笔，画完可以直接作为图片发到聊天。',
          '<div class="tb-result" id="tbWord">题目：—</div><canvas class="draw-pad" id="tbCanvas"></canvas>' +
          '<div style="display:flex;gap:6px;margin-top:8px"><button class="tb-opt" data-newword style="flex:1">换个词</button><button class="tb-opt" data-clear style="flex:1">清空</button></div>' + sendBtn('把画发到聊天'));
      default: return '';
    }
  }

  function sendToChat(ctx, payload, label){
    ctx.pushMsg(payload);
    ctx.closeApp('toolboxView');
    ctx.openChat();
    ctx.refreshMounted();
    ctx.toast(label || '已发到聊天。');
  }

  /* ---------- 游戏逻辑 ---------- */
  function initBoard(ctx, el, mode){
    var board = el.querySelector('#tbBoard'); if(!board) return;
    dReset();
    function dReset(){ ui.data.board = { cells:{}, turn:'b', over:false, moves:0 }; }
    board.querySelectorAll('i').forEach(function(c){ c.className = ''; });
    board.onclick = function(e){
      var cell = e.target.closest('[data-cell]'); if(!cell) return;
      var i = +cell.getAttribute('data-cell'), b = ui.data.board;
      if(b.over || b.cells[i]) return;
      b.cells[i] = b.turn; cell.className = b.turn === 'b' ? 'b' : 'w';
      b.moves++;
      var res = el.querySelector('#tbResult');
      if(mode === 'gobang'){
        if(win(b.cells, i, 'b')){ b.over = true; res.textContent = '你赢了，五子连珠。'; return; }
        // ta 随机落一子
        var empty = [];
        for(var k=0;k<81;k++) if(!b.cells[k]) empty.push(k);
        if(empty.length){
          var j = ctx.pick(empty); b.cells[j] = 'w';
          board.querySelector('[data-cell="'+j+'"]').className = 'w';
          if(win(b.cells, j, 'w')){ b.over = true; res.textContent = 'ta 赢了，再来一局？'; return; }
        }
        res.textContent = '轮到你落子 · 第 ' + (Math.ceil(b.moves/2)+1) + ' 手';
      }else{
        b.turn = b.turn === 'b' ? 'w' : 'b';
        res.textContent = '第 ' + (b.moves+1) + ' 手 · ' + (b.turn === 'b' ? '黑棋' : '白棋');
      }
    };
    function win(cells, idx, side){
      var x = idx % 9, y = Math.floor(idx/9);
      var dirs = [[1,0],[0,1],[1,1],[1,-1]];
      for(var d=0;d<4;d++){
        var n = 1;
        [-1,1].forEach(function(s){
          var cx = x, cy = y;
          while(true){
            cx += dirs[d][0]*s; cy += dirs[d][1]*s;
            if(cx<0||cx>8||cy<0||cy>8||cells[cy*9+cx] !== side) break;
            n++;
          }
        });
        if(n >= 5) return true;
      }
      return false;
    }
  }
  function initMatch(ctx, el){
    var g = el.querySelector('#tbMatch'); if(!g) return;
    ui.data.match = { grid:[], score:0 };
    for(var i=0;i<36;i++) ui.data.match.grid.push(Math.floor(Math.random()*4));
    paint();
    function paint(){
      g.innerHTML = ui.data.match.grid.map(function(v,i){
        return '<i data-m="'+i+'"' + (v < 0 ? ' class="gone"' : ' style="background:'+TONES[v]+'"') + '></i>';
      }).join('');
      el.querySelector('#tbResult').textContent = '得分 ' + ui.data.match.score;
    }
    g.onclick = function(e){
      var c = e.target.closest('[data-m]'); if(!c) return;
      var start = +c.getAttribute('data-m'), arr = ui.data.match.grid;
      if(arr[start] < 0) return;
      var color = arr[start], seen = {}, stack = [start], group = [];
      while(stack.length){
        var k = stack.pop(); if(seen[k] || arr[k] !== color) continue;
        seen[k] = true; group.push(k);
        var x = k%6, y = Math.floor(k/6);
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
          var nx=x+d[0], ny=y+d[1];
          if(nx>=0&&nx<6&&ny>=0&&ny<6) stack.push(ny*6+nx);
        });
      }
      if(group.length < 2){ ctx.toast('至少连着两块才能消。'); return; }
      group.forEach(function(k){ arr[k] = -1; });
      ui.data.match.score += group.length * 10;
      paint();
      if(arr.every(function(v){ return v < 0; })) ctx.toast('全消完了，厉害。');
    };
  }
  function initDraw(ctx, el){
    var cv = el.querySelector('#tbCanvas'); if(!cv) return;
    var w = cv.clientWidth || 300, h = Math.round(w/1.15);
    cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0,0,w,h);
    g.strokeStyle = '#111'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
    ui.data.word = ctx.pick(WORDS);
    el.querySelector('#tbWord').textContent = '题目：' + ui.data.word;
    var drawing = false;
    function pos(e){
      var r = cv.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return [ (t.clientX-r.left) * (cv.width/r.width), (t.clientY-r.top) * (cv.height/r.height) ];
    }
    function down(e){ e.preventDefault(); drawing = true; var p = pos(e); g.beginPath(); g.moveTo(p[0],p[1]); }
    function move(e){ if(!drawing) return; e.preventDefault(); var p = pos(e); g.lineTo(p[0],p[1]); g.stroke(); }
    function up(){ drawing = false; }
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    cv._cleanup = function(){
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }

  M.toolboxView = {
    mount: function(ctx, el){
      ui = { tab:'tool', panel:null, data:{} };
      el.innerHTML =
        '<div class="app-bar">' + BACK +
          '<div class="bar-title"><span>工具箱</span><small id="tbSub">工具 · 6 项</small></div>' +
          '<span style="width:38px"></span></div>' +
        '<div class="tb-scroll" id="tbScroll">' +
          '<div class="tb-tabs"><button data-tab="tool" class="on">工具</button><button data-tab="game">游戏</button></div>' +
          '<div id="tbGrid"></div><div id="tbPanel"></div>' +
          '<div class="settings-foot">CHUANXUN · 工具箱</div>' +
        '</div>';
      function paint(){
        var list = ui.tab === 'tool' ? TOOLS : GAMES;
        el.querySelector('#tbSub').textContent = (ui.tab === 'tool' ? '工具' : '游戏') + ' · ' + list.length + ' 项';
        el.querySelector('#tbGrid').innerHTML = grid(list);
        el.querySelector('#tbPanel').innerHTML = ui.panel ? panelHTML(ctx, ui.panel) : '';
        el.querySelectorAll('.tb-tabs button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-tab') === ui.tab); });
        if(ui.panel === 'gobang' || ui.panel === 'go') initBoard(ctx, el, ui.panel);
        if(ui.panel === 'match') initMatch(ctx, el);
        if(ui.panel === 'draw') initDraw(ctx, el);
        el.querySelector('#tbScroll').scrollTop = 0;
      }
      function cleanup(){
        var cv = el.querySelector('#tbCanvas');
        if(cv && cv._cleanup) cv._cleanup();
      }
      function result(txt){ var r = el.querySelector('#tbResult'); if(r) r.textContent = txt; }
      function send(payload, label){ cleanup(); sendToChat(ctx, payload, label); }

      paint();
      el.onclick = function(e){
        if(e.target.closest('[data-back]')){ ctx.closeApp('toolboxView'); return; }
        var tab = e.target.closest('[data-tab]');
        if(tab){ cleanup(); ui.tab = tab.getAttribute('data-tab'); ui.panel = null; ui.data = {}; paint(); return; }
        var tool = e.target.closest('[data-tool]');
        if(tool){ cleanup(); ui.panel = tool.getAttribute('data-tool'); ui.data = {}; paint(); return; }
        if(e.target.closest('[data-reset-board]')){ ui.data = {}; paint(); return; }
        if(e.target.closest('[data-changeav]')){ ctx.pickAvatar(); return; }

        switch(ui.panel){
          case 'survey':
            var s = e.target.closest('[data-survey]');
            if(s){ ui.data.survey = SURVEYS[+s.getAttribute('data-survey')]; result('已选：' + ui.data.survey.q); return; }
            if(e.target.closest('[data-send]')){
              var q = ui.data.survey || SURVEYS[0];
              send({ from:'me', text:q.q, kind:'survey', opts:q.o.slice(), t:ctx.nowHM() }, '问卷已发到聊天。');
            }
            return;
          case 'divine':
            if(e.target.closest('[data-draw]')){ ui.data.fortune = ctx.pick(FORTUNES); result('抽到：' + ui.data.fortune); return; }
            if(e.target.closest('[data-send]')){
              send({ from:'me', text:ui.data.fortune || ctx.pick(FORTUNES), t:ctx.nowHM() }, '签文已发到聊天。');
            }
            return;
          case 'redpacket':
            var am = e.target.closest('[data-amount]');
            if(am){ ui.data.amount = +am.getAttribute('data-amount'); result('金额 ' + ui.data.amount + '.00'); return; }
            if(e.target.closest('[data-send]')){
              send({ from:'me', text:'[红包]', kind:'redpacket', amount:ui.data.amount || 8, t:ctx.nowHM() }, '红包已发到聊天。');
            }
            return;
          case 'check':
            if(e.target.closest('[data-roll]')){ ui.data.check = ctx.pick(CHECKS); result(ui.data.check); return; }
            if(e.target.closest('[data-send]')){ send({ from:'me', text:ui.data.check || ctx.pick(CHECKS), t:ctx.nowHM() }, '已发到聊天。'); }
            return;
          case 'pet':
            if(e.target.closest('[data-send]')){
              ui.data.pet = (ui.data.pet || 0) + 1;
              var pet = el.querySelector('#tbPet'); if(pet){ pet.classList.add('happy'); setTimeout(function(){ pet.classList.remove('happy'); }, 240); }
              el.querySelector('#petCount').textContent = ui.data.pet;
              result('它轻轻动了一下 · 第 ' + ui.data.pet + ' 次');
            }
            return;
          case 'draw':
            if(e.target.closest('[data-newword]')){ ui.data.word = ctx.pick(WORDS); el.querySelector('#tbWord').textContent = '题目：' + ui.data.word; return; }
            if(e.target.closest('[data-clear]')){
              var cv = el.querySelector('#tbCanvas'), g = cv.getContext('2d');
              g.fillStyle = '#fff'; g.fillRect(0,0,cv.width,cv.height); return;
            }
            if(e.target.closest('[data-send]')){
              var c2 = el.querySelector('#tbCanvas');
              send({ from:'me', text:'你画我猜 · ' + (ui.data.word || ''), kind:'image', image:c2.toDataURL('image/png'), t:ctx.nowHM() }, '画已发到聊天。');
            }
            return;
        }
      };
    },
    refresh: function(){},
    unmount: function(ctx, el){
      var cv = el.querySelector('#tbCanvas'); if(cv && cv._cleanup) cv._cleanup();
      el.onclick = null; el.innerHTML = '';
    }
  };
})();
