/* 变配电运行值班员题库 · 刷题小程序 */
(function () {
  'use strict';

  var DATA = window.BPQ || { meta: {}, list: [] };
  var QS = DATA.list || [];
  var BY_ID = {};
  QS.forEach(function (q) { BY_ID[q.id] = q; });

  var TYPE_NAME = ['单选题', '多选题', '判断题', '填空题', '简答题'];
  var TYPE_SHORT = ['单选', '多选', '判断', '填空', '简答'];
  var TYPE_COLOR = ['#e0f2fe;color:#0369a1', '#fef3c7;color:#b45309', '#dcfce7;color:#15803d', '#ede9fe;color:#6d28d9', '#fce7f3;color:#be185d'];
  var KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var TEXT_TYPES = [3, 4];   // 填空 / 简答：无选项，看答案自评

  var LS = { prog: 'bpq_prog_v1', log: 'bpq_log_v1', set: 'bpq_set_v1' };

  var progress = read(LS.prog, {});   // id -> {r, n, c, f}
  var dayLog = read(LS.log, {});      // 'YYYY-MM-DD' -> {n, c}
  var settings = Object.assign({ theme: 'auto', font: 18, instant: true, autoNext: false }, read(LS.set, {}));

  function read(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; }
    catch (e) { return def; }
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function saveAll() { save(LS.prog, progress); save(LS.log, dayLog); save(LS.set, settings); }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1600);
  }

  /* ---------------- 主题 ---------------- */
  function applyTheme() {
    var mode = settings.theme;
    var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.style.setProperty('--qfont', settings.font + 'px');
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (settings.theme === 'auto') applyTheme(); });

  /* ---------------- 视图切换 ---------------- */
  var currentView = 'home';
  var viewStack = [];
  function show(id, push) {
    $$('.view').forEach(function (v) { v.classList.remove('active'); });
    var v = $('#view-' + id);
    if (v) v.classList.add('active');
    if (push !== false && currentView !== id) viewStack.push(currentView);
    currentView = id;
    window.scrollTo(0, 0);
  }
  function back() {
    var prev = viewStack.pop() || 'home';
    if (prev === 'taking' || prev === 'practice') prev = 'home';
    show(prev, false);
  }
  $$('[data-back]').forEach(function (b) { b.addEventListener('click', back); });

  /* ---------------- 进度记录 ---------------- */
  function rec(id) {
    if (!progress[id]) progress[id] = { r: 0, n: 0, c: 0, f: 0 };
    return progress[id];
  }
  function markAnswer(q, ok) {
    var p = rec(q.id);
    p.n++; p.r = ok ? 1 : -1;
    if (ok) p.c++;
    var d = today();
    if (!dayLog[d]) dayLog[d] = { n: 0, c: 0 };
    dayLog[d].n++; if (ok) dayLog[d].c++;
    saveAll();
  }
  function isWrong(q) { var p = progress[q.id]; return !!p && p.r === -1; }
  function isFav(q) { var p = progress[q.id]; return !!p && p.f === 1; }
  function isDone(q) { var p = progress[q.id]; return !!p && p.n > 0; }

  function counts() {
    var done = 0, att = 0, cor = 0, wrong = 0, fav = 0;
    QS.forEach(function (q) {
      var p = progress[q.id];
      if (p && p.n > 0) { done++; att += p.n; cor += p.c; }
      if (p && p.r === -1) wrong++;
      if (p && p.f) fav++;
    });
    return { done: done, att: att, cor: cor, wrong: wrong, fav: fav, total: QS.length };
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var c = counts();
    $('#stat-total').textContent = c.total;
    $('#stat-done').textContent = c.done;
    $('#stat-rate').textContent = c.att ? Math.round(c.cor / c.att * 100) + '%' : '—';
    $('#stat-wrong').textContent = c.wrong;
    $('#wrong-badge').textContent = c.wrong;
    $('#fav-count').textContent = c.fav;
    $('#foot-total').textContent = c.total;
    $('#set-total').textContent = c.total;

    var tl = $('#type-list');
    tl.innerHTML = '';
    [0, 1, 2, 3, 4].forEach(function (t) {
      var list = QS.filter(function (q) { return q.s === t; });
      if (!list.length) return;
      var doneN = list.filter(isDone).length;
      var okN = list.filter(function (q) { var p = progress[q.id]; return p && p.r === 1; }).length;
      var pct = list.length ? Math.round(doneN / list.length * 100) : 0;
      var row = el('button', 'type-row');
      row.innerHTML =
        '<span class="dot" style="background:' + TYPE_COLOR[t] + '">' +
        TYPE_SHORT[t] + '</span>' +
        '<span><span class="t-name">' + TYPE_NAME[t] + '</span><br>' +
        '<span class="t-sub">' + list.length + ' 题 · 已做 ' + doneN + ' · 对 ' + okN + '</span></span>' +
        '<span class="t-right">' + pct + '%<span class="mini-bar"><i style="width:' + pct + '%"></i></span></span>';
      row.addEventListener('click', function () { openList({ type: t, title: TYPE_NAME[t] }); });
      tl.appendChild(row);
    });
  }

  /* ---------------- 练习 ---------------- */
  var P = { ids: [], i: 0, picks: {}, mode: 'seq', instant: true };

  function startPractice(ids, mode, title) {
    if (!ids.length) { toast('没有可练习的题目'); return; }
    P = { ids: ids.slice(), i: 0, picks: {}, mode: mode || 'seq', instant: settings.instant };
    $('#p-title').textContent = title || (mode === 'wrong' ? '错题重练' : mode === 'fav' ? '收藏练习' : '练习');
    show('practice');
    renderPractice();
  }

  function renderPractice() {
    var q = BY_ID[P.ids[P.i]];
    if (!q) return;
    $('#p-type').textContent = TYPE_SHORT[q.s];
    $('#p-type').style.display = '';
    $('#p-no').textContent = '第 ' + (P.i + 1) + ' / ' + P.ids.length + ' 题';
    $('#p-page').textContent = q.sc || '';
    $('#p-stem').textContent = q.q;
    $('#p-sub').textContent = TYPE_NAME[q.s] + ' · 题库第 ' + q.no + ' 题';
    $('#p-progress').style.width = ((P.i + (P.picks[P.ids[P.i]] ? 1 : 0)) / P.ids.length * 100) + '%';
    $('#p-fav').textContent = isFav(q) ? '★' : '☆';
    $('#p-fav').style.color = isFav(q) ? 'var(--accent)' : '';

    var opts = $('#p-opts');
    opts.innerHTML = '';
    var picked = P.picks[q.id] || [];
    var revealed = !!P.picks[q.id] && P.picks[q.id].done;
    var isText = TEXT_TYPES.indexOf(q.s) > -1;

    if (isText) {
      var box = el('div', 'text-card');
      box.innerHTML = '<div class="text-label">参考答案</div>' +
        '<div class="text-answer' + (revealed ? '' : ' blur') + '" id="acc-answer">' + esc(q.aText || '') + '</div>';
      opts.appendChild(box);
    } else {
      q.o.forEach(function (text, idx) {
        var b = el('button', 'opt');
        b.innerHTML = '<span class="k">' + KEYS[idx] + '</span><span>' + esc(text) + '</span>';
        if (picked.indexOf(idx) > -1) b.classList.add('sel');
        if (revealed) {
          b.disabled = true;
          var right = q.a.indexOf(idx) > -1;
          var pick = picked.indexOf(idx) > -1;
          if (right) b.classList.add('ok');
          if (pick && !right) { b.classList.remove('sel'); b.classList.add('bad'); }
          if (!right && !pick) b.classList.add('dim');
        }
        b.addEventListener('click', function () { onPick(q, idx); });
        opts.appendChild(b);
      });
    }

    var vb = $('#p-verdict');
    if (revealed) {
      if (isText) {
        vb.hidden = false;
        vb.innerHTML =
          '<div class="verdict-line"><span class="' + (picked.self ? 'good' : 'bad') + '">' +
          (picked.self ? '✓ 已记住' : '✗ 没记住，已进错题本') + '</span></div>' +
          '<div class="verdict-note">' + (q.sc ? q.sc + ' · ' : '') + '题库第 ' + q.no + ' 题</div>';
      } else {
        renderVerdict(q, picked);
      }
    } else if (isText) {
      vb.hidden = false;
      vb.innerHTML = '';
      var showBtn = el('button', 'nav-btn primary');
      showBtn.style.height = '44px';
      showBtn.textContent = '显示答案';
      showBtn.addEventListener('click', function () {
        var a = $('#acc-answer');
        if (a) a.classList.remove('blur');
        vb.innerHTML = '';
        var okB = el('button', 'nav-btn primary');
        okB.style.height = '44px';
        okB.style.marginRight = '10px';
        okB.textContent = '✓ 记住了';
        okB.addEventListener('click', function () { selfRate(q, true); });
        var noB = el('button', 'nav-btn');
        noB.style.height = '44px';
        noB.textContent = '✗ 没记住';
        noB.addEventListener('click', function () { selfRate(q, false); });
        vb.appendChild(okB);
        vb.appendChild(noB);
      });
      vb.appendChild(showBtn);
    } else if (q.s === 1 || !P.instant) {
      vb.hidden = false;
      vb.innerHTML = '';
      var btn = el('button', 'nav-btn primary');
      btn.style.height = '44px';
      btn.textContent = '提交答案';
      btn.addEventListener('click', function () { submitAnswer(q); });
      vb.appendChild(btn);
    } else {
      vb.hidden = true;
      vb.innerHTML = '';
    }
    $('#p-prev').disabled = P.i === 0;
    $('#p-next').disabled = P.i >= P.ids.length - 1;
  }

  function selfRate(q, ok) {
    var picked = P.picks[q.id] || [];
    picked.done = true;
    picked.self = ok ? 1 : 0;
    P.picks[q.id] = picked;
    markAnswer(q, ok);
    renderPractice();
    if (ok && settings.autoNext) setTimeout(nextQuestion, 420);
  }

  function renderVerdict(q, picked) {
    var vb = $('#p-verdict');
    vb.hidden = false;
    var ok = picked.slice().sort().join(',') === q.a.slice().sort().join(',');
    var ansText = q.s === 2 ? (q.a[0] === 0 ? '正确' : '错误') : q.a.map(function (i) { return KEYS[i]; }).join('');
    vb.innerHTML =
      '<div class="verdict-line"><span id="p-result" class="' + (ok ? 'good' : 'bad') + '">' +
      (ok ? '✓ 回答正确' : '✗ 回答错误') + '</span>' +
      '<span class="ans">正确答案：' + ansText + '</span></div>' +
      '<div class="verdict-note">' + (q.sc ? q.sc + ' · ' : '') + '本题已记录</div>';
  }

  function onPick(q, idx) {
    var picked = P.picks[q.id];
    if (picked && picked.done) return;
    if (q.s === 1) {
      var arr = picked ? picked.slice() : [];
      var k = arr.indexOf(idx);
      if (k > -1) arr.splice(k, 1); else arr.push(idx);
      P.picks[q.id] = arr;
      renderPractice();
      return;
    }
    P.picks[q.id] = [idx];
    if (!P.instant) { renderPractice(); return; }
    P.picks[q.id].done = true;
    var ok = q.a.length === 1 && q.a[0] === idx;
    markAnswer(q, ok);
    renderPractice();
    if (ok && settings.autoNext) setTimeout(nextQuestion, 420);
  }

  function submitAnswer(q) {
    var picked = P.picks[q.id] || [];
    if (!picked.length) { toast('请先选择答案'); return; }
    picked.done = true;
    var ok = picked.slice().sort().join(',') === q.a.slice().sort().join(',');
    markAnswer(q, ok);
    renderPractice();
  }

  function nextQuestion() {
    if (P.i < P.ids.length - 1) { P.i++; renderPractice(); }
    else toast('已经是最后一题了');
  }
  function prevQuestion() {
    if (P.i > 0) { P.i--; renderPractice(); }
  }

  $('#p-next').addEventListener('click', nextQuestion);
  $('#p-prev').addEventListener('click', prevQuestion);
  $('#p-fav').addEventListener('click', function () {
    var q = BY_ID[P.ids[P.i]];
    var p = rec(q.id);
    p.f = p.f ? 0 : 1;
    saveAll();
    $('#p-fav').textContent = p.f ? '★' : '☆';
    $('#p-fav').style.color = p.f ? 'var(--accent)' : '';
    toast(p.f ? '已加入收藏' : '已取消收藏');
  });
  $('#p-sheet').addEventListener('click', function () { openSheet('practice'); });

  /* ---------------- 答题卡 ---------------- */
  function openSheet(kind) {
    var ids = kind === 'exam' ? E.ids : P.ids;
    var cur = kind === 'exam' ? E.i : P.i;
    var grid = $('#sheet-grid');
    grid.innerHTML = '';
    $('#sheet-title').textContent = kind === 'exam' ? '答题卡' : '题目列表';
    $('#sheet-legend').textContent = '共 ' + ids.length + ' 题';
    ids.forEach(function (id, n) {
      var q = BY_ID[id];
      var s = el('button', 'sg', String(n + 1));
      var answered = kind === 'exam' ? !!E.picks[id] && E.picks[id].length : !!(P.picks[id] && P.picks[id].done);
      if (answered) s.classList.add(kind === 'exam' ? 'ans' : 'done');
      if (n === cur) s.classList.add('cur');
      if (kind === 'practice' && P.picks[id] && P.picks[id].done) {
        var ok = P.picks[id].slice().sort().join(',') === q.a.slice().sort().join(',');
        if (ok) s.classList.add('done'); else { s.classList.remove('done'); s.classList.add('wrong'); }
      }
      s.addEventListener('click', function () {
        if (kind === 'exam') { E.i = n; renderExam(); } else { P.i = n; renderPractice(); }
        closeSheet();
      });
      grid.appendChild(s);
    });
    $('#sheet-mask').hidden = false;
  }
  function closeSheet() { $('#sheet-mask').hidden = true; }
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#sheet-mask').addEventListener('click', function (e) { if (e.target.id === 'sheet-mask') closeSheet(); });

  /* ---------------- 列表（错题/收藏/题型） ---------------- */
  var L = { ids: [], filter: 'all', conf: {} };
  function openList(conf) {
    L.conf = conf;
    L.filter = conf.filter || 'all';
    L.ids = QS.filter(function (q) {
      if (conf.type != null && q.s !== conf.type) return false;
      if (conf.wrongOnly && !isWrong(q)) return false;
      return true;
    }).map(function (q) { return q.id; });
    $('#l-title').textContent = conf.title || '题目列表';
    $$('#l-tools .chip').forEach(function (c) { c.classList.toggle('active', c.dataset.filter === L.filter); });
    renderList();
    show('list');
  }
  function filteredList() {
    return L.ids.filter(function (id) {
      var q = BY_ID[id];
      if (L.filter === 'wrong') return isWrong(q);
      if (L.filter === 'unseen') return !isDone(q);
      if (L.filter === 'fav') return isFav(q);
      return true;
    });
  }
  function renderList() {
    var ids = filteredList();
    $('#l-sub').textContent = '共 ' + ids.length + ' 题';
    var box = $('#l-items');
    box.innerHTML = '';
    if (!ids.length) {
      box.appendChild(el('p', 'hint', '这里还没有题目。'));
      $('#l-end').hidden = true;
      updateListTools(0);
      return;
    }
    ids.slice(0, 300).forEach(function (id) {
      var q = BY_ID[id];
      var item = el('button', 'list-item');
      item.innerHTML =
        '<div class="li-top"><span class="tag">' + TYPE_SHORT[q.s] + '</span>' +
        '<span class="q-no" style="font-size:11px;color:var(--text-3)">第 ' + q.no + ' 题</span>' +
        (isWrong(q) ? '<span class="tag" style="background:var(--bad-soft);color:var(--bad)">错题</span>' : '') +
        (isFav(q) ? '<span style="margin-left:auto;color:var(--accent)">★</span>' : '') + '</div>' +
        '<div class="li-stem">' + esc(q.q) + '</div>' +
        '<div class="li-meta"><span>' + q.o.length + ' 个选项</span>' + (q.sc ? '<span>' + q.sc + '</span>' : '') + '</div>';
      item.addEventListener('click', function () {
        startPractice(ids, 'seq', L.conf.title || '练习');
        P.i = ids.indexOf(id);
        renderPractice();
      });
      box.appendChild(item);
    });
    $('#l-end').hidden = ids.length <= 300;
    updateListTools(ids.length);
  }
  function updateListTools(n) {
    var old = $('#l-start');
    if (old) old.remove();
    if (!n) return;
    var b = el('button', 'big-btn', '开始练习这 ' + n + ' 题');
    b.id = 'l-start';
    b.style.marginTop = '16px';
    b.addEventListener('click', function () {
      startPractice(filteredList(), 'seq', L.conf.title || '练习');
    });
    $('#view-list main').appendChild(b);
  }
  $$('#l-tools .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      L.filter = c.dataset.filter;
      $$('#l-tools .chip').forEach(function (x) { x.classList.toggle('active', x === c); });
      renderList();
    });
  });

  /* ---------------- 模拟考试 ---------------- */
  var E = { ids: [], i: 0, picks: {}, start: 0, dur: 60, timer: null, submitted: false };

  function sample(arr, n) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, Math.min(n, a.length));
  }
  $$('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.preset.split(',');
      $('#cfg-single').value = v[0]; $('#cfg-multi').value = v[1];
      $('#cfg-judge').value = v[2]; $('#cfg-min').value = v[3];
    });
  });
  $('#btn-start-exam').addEventListener('click', function () {
    var ns = +$('#cfg-single').value || 0, nm = +$('#cfg-multi').value || 0, nj = +$('#cfg-judge').value || 0;
    var dur = Math.max(5, +$('#cfg-min').value || 60);
    var ids = [].concat(
      sample(QS.filter(function (q) { return q.s === 0; }).map(function (q) { return q.id; }), ns),
      sample(QS.filter(function (q) { return q.s === 1; }).map(function (q) { return q.id; }), nm),
      sample(QS.filter(function (q) { return q.s === 2; }).map(function (q) { return q.id; }), nj)
    );
    if (!ids.length) { toast('请至少设置一种题型'); return; }
    E = { ids: ids, i: 0, picks: {}, start: Date.now(), dur: dur, timer: null, submitted: false };
    show('taking');
    renderExam();
    startTimer();
  });

  function startTimer() {
    clearInterval(E.timer);
    E.timer = setInterval(function () {
      var left = E.dur * 60 - Math.floor((Date.now() - E.start) / 1000);
      if (left <= 0) { clearInterval(E.timer); finishExam(true); return; }
      paintClock(left);
    }, 500);
    paintClock(E.dur * 60);
  }
  function paintClock(left) {
    var m = Math.floor(left / 60), s = left % 60;
    var t = $('#t-clock');
    t.textContent = m + ':' + String(s).padStart(2, '0');
    t.classList.toggle('warn', left <= 60);
  }

  function renderExam() {
    var q = BY_ID[E.ids[E.i]];
    if (!q) return;
    $('#t-type').textContent = TYPE_SHORT[q.s];
    $('#t-no').textContent = '第 ' + (E.i + 1) + ' / ' + E.ids.length + ' 题';
    $('#t-page').textContent = q.sc || '';
    $('#t-stem').textContent = q.q;
    var answered = E.ids.filter(function (id) { return E.picks[id] && E.picks[id].length; }).length;
    $('#t-count').textContent = '已答 ' + answered + '/' + E.ids.length;
    $('#t-progress').style.width = (answered / E.ids.length * 100) + '%';
    var box = $('#t-opts');
    box.innerHTML = '';
    var picked = E.picks[q.id] || [];
    q.o.forEach(function (text, idx) {
      var b = el('button', 'opt' + (picked.indexOf(idx) > -1 ? ' sel' : ''));
      b.innerHTML = '<span class="k">' + KEYS[idx] + '</span><span>' + esc(text) + '</span>';
      b.addEventListener('click', function () {
        if (q.s === 1) {
          var arr = (E.picks[q.id] || []).slice();
          var k = arr.indexOf(idx);
          if (k > -1) arr.splice(k, 1); else arr.push(idx);
          E.picks[q.id] = arr;
        } else {
          E.picks[q.id] = [idx];
          if (E.i < E.ids.length - 1) setTimeout(function () { E.i++; renderExam(); }, 180);
        }
        renderExam();
      });
      box.appendChild(b);
    });
    $('#t-prev').disabled = E.i === 0;
    $('#t-next').disabled = E.i >= E.ids.length - 1;
  }
  $('#t-prev').addEventListener('click', function () { if (E.i > 0) { E.i--; renderExam(); } });
  $('#t-next').addEventListener('click', function () { if (E.i < E.ids.length - 1) { E.i++; renderExam(); } });
  $('#t-sheet').addEventListener('click', function () { openSheet('exam'); });
  $('#t-quit').addEventListener('click', function () {
    if (confirm('确定退出本次考试吗？已答内容不会保存。')) {
      clearInterval(E.timer); E.submitted = true; show('home');
    }
  });
  var submitBtn = el('button', 'nav-btn', '交卷');
  submitBtn.id = 't-submit';
  submitBtn.style.maxWidth = '96px';
  submitBtn.addEventListener('click', function () { finishExam(false); });
  $('#view-taking .actionbar').insertBefore(submitBtn, $('#t-next'));

  function finishExam(auto) {
    if (E.submitted) return;
    E.submitted = true;
    clearInterval(E.timer);
    var total = E.ids.length;
    var right = 0, wrongIds = [];
    E.ids.forEach(function (id) {
      var q = BY_ID[id];
      var picked = E.picks[id] || [];
      var ok = picked.length > 0 && picked.slice().sort().join(',') === q.a.slice().sort().join(',');
      if (ok) right++;
      markAnswer(q, ok);
      if (!ok) wrongIds.push(id);
    });
    var score = Math.round(right / total * 100);
    var used = Math.min(E.dur * 60, Math.floor((Date.now() - E.start) / 1000));
    renderResult(score, right, total, used, wrongIds, auto);
    show('result');
  }

  function renderResult(score, right, total, used, wrongIds, auto) {
    $('#r-score').textContent = score;
    var ring = $('#r-ring');
    ring.style.setProperty('--p', score + '%');
    var mm = Math.floor(used / 60), ss = used % 60;
    $('#r-meta').innerHTML =
      (auto ? '<b>时间到，已自动交卷</b><br>' : '') +
      '答对 <b>' + right + '</b> / ' + total + ' 题<br>' +
      '用时 ' + mm + ' 分 ' + ss + ' 秒<br>' +
      (score >= 90 ? '很稳，继续保持！' : score >= 70 ? '及格线以上，错题再过一遍。' : '基础还需加强，先刷错题本。');
    var bd = $('#r-breakdown');
    bd.innerHTML = '<h3 class="card-title">各题型得分</h3>';
    [0, 1, 2, 3, 4].forEach(function (t) {
      var ids = E.ids.filter(function (id) { return BY_ID[id].s === t; });
      if (!ids.length) return;
      var ok = ids.filter(function (id) {
        var q = BY_ID[id], p = E.picks[id] || [];
        return p.length && p.slice().sort().join(',') === q.a.slice().sort().join(',');
      }).length;
      var pct = Math.round(ok / ids.length * 100);
      bd.appendChild(el('div', 'bd-row', '<span>' + TYPE_SHORT[t] + '</span>' +
        '<span class="bar"><i class="' + (pct < 60 ? 'low' : '') + '" style="width:' + pct + '%"></i></span>' +
        '<span style="width:64px;text-align:right">' + ok + '/' + ids.length + '</span>'));
    });

    var list = $('#r-list');
    list.innerHTML = '';
    if (wrongIds.length) {
      list.appendChild(el('h3', 'card-title', '错题回顾（' + wrongIds.length + '）'));
      wrongIds.slice(0, 200).forEach(function (id) {
        var q = BY_ID[id];
        var picked = E.picks[id] || [];
        var ansText = q.s === 2 ? (q.a[0] === 0 ? '正确' : '错误') : q.a.map(function (i) { return KEYS[i]; }).join('');
        var mine = picked.length ? (q.s === 2 ? (picked[0] === 0 ? '正确' : '错误') : picked.map(function (i) { return KEYS[i]; }).join('')) : '未答';
        var card = el('div', 'list-item');
        card.innerHTML = '<div class="li-top"><span class="tag">' + TYPE_SHORT[q.s] + '</span>' +
          '<span class="q-no" style="font-size:11px;color:var(--text-3)">第 ' + q.no + ' 题</span></div>' +
          '<div class="li-stem" style="-webkit-line-clamp:3">' + esc(q.q) + '</div>' +
          '<div class="li-meta"><span style="color:var(--bad)">你选：' + mine + '</span><span style="color:var(--ok)">正确：' + ansText + '</span></div>';
        list.appendChild(card);
      });
    }
    $('#r-review').onclick = function () { startPractice(wrongIds, 'seq', '本次错题'); };
    $('#r-again').onclick = function () { show('exam'); };
  }
  $('#r-back').addEventListener('click', function () { show('home'); });

  /* ---------------- 统计 ---------------- */
  function renderStats() {
    var c = counts();
    var pct = c.total ? Math.round(c.done / c.total * 100) : 0;
    $('#s-ring').parentNode.style.setProperty('--p', pct + '%');
    $('#s-ring').innerHTML = '<b>' + pct + '%</b><span>题库完成度</span>';
    $('#s-lines').innerHTML =
      '<div><b>' + c.done + '</b><span>已练题数</span></div>' +
      '<div><b>' + (c.att ? Math.round(c.cor / c.att * 100) + '%' : '—') + '</b><span>累计正确率</span></div>' +
      '<div><b>' + c.cor + '</b><span>答对次数</span></div>' +
      '<div><b>' + c.wrong + '</b><span>待攻克错题</span></div>';

    var box = $('#s-types');
    box.innerHTML = '';
    [0, 1, 2, 3, 4].forEach(function (t) {
      var list = QS.filter(function (q) { return q.s === t; });
      var ok = list.filter(function (q) { var p = progress[q.id]; return p && p.r === 1; }).length;
      var p = list.length ? Math.round(ok / list.length * 100) : 0;
      box.appendChild(el('div', 'bd-row', '<span>' + TYPE_SHORT[t] + '</span>' +
        '<span class="bar"><i class="' + (p < 60 ? 'low' : '') + '" style="width:' + p + '%"></i></span>' +
        '<span style="width:70px;text-align:right">' + p + '%</span>'));
    });

    var bars = $('#s-bars');
    bars.innerHTML = '';
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      days.push({ key: key, n: (dayLog[key] && dayLog[key].n) || 0, label: (d.getMonth() + 1) + '/' + d.getDate() });
    }
    var max = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
    days.forEach(function (d) {
      var col = el('div', 'bar-col');
      col.innerHTML = '<i style="height:' + Math.max(3, d.n / max * 78) + 'px"></i><span>' + d.label + '</span>';
      col.title = d.n + ' 题';
      bars.appendChild(col);
    });
  }

  /* ---------------- 设置 ---------------- */
  function renderSettings() {
    $$('#seg-theme button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.theme === settings.theme);
    });
    $('#font-range').value = settings.font;
    $('#font-val').textContent = settings.font;
    $('#set-instant').checked = !!settings.instant;
    $('#set-auto').checked = !!settings.autoNext;
  }
  $$('#seg-theme button').forEach(function (b) {
    b.addEventListener('click', function () {
      settings.theme = b.dataset.theme; saveAll(); applyTheme(); renderSettings();
    });
  });
  $('#font-range').addEventListener('input', function () {
    settings.font = +this.value; $('#font-val').textContent = this.value;
    document.documentElement.style.setProperty('--qfont', settings.font + 'px'); saveAll();
  });
  $('#set-instant').addEventListener('change', function () { settings.instant = this.checked; saveAll(); });
  $('#set-auto').addEventListener('change', function () { settings.autoNext = this.checked; saveAll(); });
  $('#btn-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify({ progress: progress, log: dayLog, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '变配电答题进度.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });
  $('#btn-reset').addEventListener('click', function () {
    if (!confirm('确定清空所有练习记录？此操作不可恢复。')) return;
    progress = {}; dayLog = {};
    saveAll(); renderHome(); toast('已清空练习记录');
  });

  /* ---------------- 首页入口 ---------------- */
  $$('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () {
      var go = b.dataset.go;
      if (go === 'seq') startPractice(QS.map(function (q) { return q.id; }), 'seq', '顺序练习');
      else if (go === 'rand') startPractice(sample(QS.map(function (q) { return q.id; }), 100), 'rand', '随机练习 · 100题');
      else if (go === 'exam') { show('exam'); }
      else if (go === 'wrong') {
        var ids = QS.filter(isWrong).map(function (q) { return q.id; });
        if (!ids.length) { toast('错题本是空的，继续保持'); return; }
        openList({ wrongOnly: true, filter: 'all', title: '错题本' });
      }
      else if (go === 'fav') {
        var f = QS.filter(isFav).map(function (q) { return q.id; });
        if (!f.length) { toast('还没有收藏的题目'); return; }
        openList({ filter: 'fav', title: '收藏夹' });
      }
      else if (go === 'stats') { renderStats(); show('stats'); }
      else if (go === 'settings') { renderSettings(); show('settings'); }
    });
  });
  $('#btn-theme').addEventListener('click', function () {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    settings.theme = dark ? 'light' : 'dark';
    saveAll(); applyTheme();
    toast(dark ? '已切换到浅色' : '已切换到深色');
  });

  /* ---------------- 键盘快捷键 ---------------- */
  document.addEventListener('keydown', function (e) {
    var onPractice = currentView === 'practice';
    var onExam = currentView === 'taking';
    if (!onPractice && !onExam) return;
    var q = onPractice ? BY_ID[P.ids[P.i]] : BY_ID[E.ids[E.i]];
    if (!q) return;
    var k = e.key.toUpperCase();
    var idx = KEYS.indexOf(k);
    if (idx > -1 && idx < q.o.length) {
      if (onPractice) onPick(q, idx);
      else {
        var arr = (E.picks[q.id] || []).slice();
        if (q.s === 1) { var j = arr.indexOf(idx); if (j > -1) arr.splice(j, 1); else arr.push(idx); }
        else arr = [idx];
        E.picks[q.id] = arr; renderExam();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      if (onPractice) nextQuestion(); else if (E.i < E.ids.length - 1) { E.i++; renderExam(); }
    } else if (e.key === 'ArrowLeft') {
      if (onPractice) prevQuestion(); else if (E.i > 0) { E.i--; renderExam(); }
    }
  });

  /* ---------------- 启动 ---------------- */
  applyTheme();
  var booting = document.getElementById('booting');
  if (booting) booting.parentNode.removeChild(booting);
  if (!QS.length) {
    // 题库脚本没加载成功（网慢/被拦）：给出可重试的提示，别只显示 0 题
    var box = document.createElement('div');
    box.id = 'loadfail';
    box.innerHTML = '<h2>题库还没加载下来</h2>' +
      '<p>网络较慢或加载被中断。<br>题库 1.1MB，弱网下可能要点几次。</p>' +
      '<button id="reload-btn">重新加载题库</button>';
    document.body.appendChild(box);
    document.getElementById('reload-btn').addEventListener('click', function () { location.reload(); });
    return;
  }
  renderHome();
  show('home', false);
})();
