/* ============================================================================
   app.js — واجهة التطبيق: الراوتر + الشاشات
   كل الشاشات بتقرأ وتكتب عن طريق DB بس (assets/data.js).
   ========================================================================== */
(function () {
  'use strict';

  var view = document.getElementById('view');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var AR = function (v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };


  /* ------------------------------ أيقونات SVG ------------------------------ */
  var SVG = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/>',
    chat: '<path d="M4 5.5h16v10H9l-5 4z"/>',
    trophy: '<path d="M8 4h8v4a4 4 0 0 1-8 0z"/><path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3"/><path d="M12 12v4M9 20h6"/>',
    user: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    search: '<circle cx="11" cy="11" r="6.2"/><path d="M16 16l4.2 4.2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    back: '<path d="M9 5l7 7-7 7"/>',
    next: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M4 12 20 5l-7 15-2.2-5.8z"/>',
    attach: '<path d="M20 11.5 12.5 19a4.5 4.5 0 0 1-6.4-6.4l7.4-7.4a3 3 0 0 1 4.3 4.3l-7.3 7.3a1.5 1.5 0 0 1-2.2-2.1l6.6-6.6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    pulse: '<path d="M2 12h4l2-5 3.5 10L15 9l2 3h5"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
    speech: '<path d="M4 5h16v9H10l-6 5z"/><path d="M8 9h8"/>',
    flame: '<path d="M12 3s5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 1.5.8 2.5 1.8 2.5C12 10 12 6 12 3z"/>',
    medal: '<circle cx="12" cy="14" r="6"/><path d="M8 3l2.5 5M16 3l-2.5 5"/>',
    check: '<path d="M5 12.5 10 17l9-10"/>',
    bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>'
  };
  function ic(name, size) {
    var s = size || 20;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block">' +
      (SVG[name] || '') + '</svg>';
  }
  function subjIcon(key, size) {
    var map = { adult: 'pulse', it: 'monitor', comm: 'speech' };
    return ic(map[key] || 'book', size || 22);
  }

  var state = {
    route: { name: 'home', arg: null },
    theme: 'dark',
    search: { open: false, q: '', res: [], busy: false },
    quiz: null,
    chat: { reply: null, attach: null, msgs: [] },
    toastTimer: null,
    counters: null,
    online: navigator.onLine !== false
  };

  /* ------------------------------- الثيم ------------------------------- */
  function applyTheme(t) {
    state.theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'light' ? '#f2eee4' : '#050a17');
    try { localStorage.setItem('tott.theme', state.theme); } catch (e) {}
  }

  function loadTheme() {
    var t = 'dark';
    try { t = localStorage.getItem('tott.theme') || 'dark'; } catch (e) {}
    applyTheme(t);
  }

  /* ------------------------------- التوست ------------------------------- */
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.innerHTML = '<span>' + esc(msg) + '</span>';
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.innerHTML = ''; }, 2200);
  }

  /* ------------------------- الحركة والأرقام الحية ------------------------ */
  var reduceMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  function runCounters() {
    var els = $$('[data-count]', view);
    if (!els.length) return;
    els.forEach(function (el) {
      var to = Number(el.getAttribute('data-count')) || 0;
      if (reduceMotion()) { el.textContent = AR(to); return; }
      var t0 = 0;
      var step = function (t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - p, 3);
        el.textContent = AR(Math.round(to * e));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function decorate() {
    var kids = [];
    Array.prototype.slice.call(view.children).forEach(function (el) {
      if (el.classList.contains('home-col')) kids = kids.concat(Array.prototype.slice.call(el.children));
      else kids.push(el);
    });
    for (var i = 0; i < kids.length; i++) {
      kids[i].style.setProperty('--d', Math.min(i, 8) * 42 + 'ms');
    }
    view.classList.remove('screen-in');
    if (!reduceMotion()) { void view.offsetWidth; view.classList.add('screen-in'); }
    requestAnimationFrame(function () {
      $$('.bar > i', view).forEach(function (b) {
        var w = b.getAttribute('data-w');
        if (w != null) b.style.width = w + '%';
      });
    });
    var key = state.route.name + '/' + (state.route.arg || '');
    if (state.counters !== key) { state.counters = key; runCounters(); }
  }

  /* ------------------------------- الراوتر ------------------------------ */
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home', arg: null };
    return { name: parts[0], arg: parts[1] || null };
  }

  function go(path) {
    if (location.hash === '#' + path) render();
    else location.hash = path;
  }

  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return AR(n) + ' ' + few;
    return AR(n) + ' ' + many;
  }
  function relTime(iso) {
    var d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return 'الآن';
    if (diff < 3600) { var m = Math.round(diff / 60); return 'من ' + plural(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'); }
    if (diff < 86400) { var h = Math.round(diff / 3600); return 'من ' + plural(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'); }
    if (diff < 172800) return 'امبارح';
    var dd = Math.round(diff / 86400);
    return 'من ' + plural(dd, 'يوم', 'يومين', 'أيام', 'يوم');
  }

  /* -------------------------------- الهيكل ------------------------------ */
  var NAV = [
    { id: 'home', icon: 'home', label: 'الرئيسية' },
    { id: 'subjects', icon: 'book', label: 'المواد' },
    { id: 'chat', icon: 'chat', label: 'الشات' },
    { id: 'honor', icon: 'trophy', label: 'الشرف' },
    { id: 'account', icon: 'user', label: 'حسابي' }
  ];

  function header() {
    var me = DB.auth.me();
    return '' +
      '<div class="topbar">' +
        '<img class="logo" src="assets/logo.jpg" alt="لوجو معاً إلى القمة" width="38" height="38">' +
        '<div class="grow"><div class="brand">معاً إلى القمة' +
          '<small>' + (me ? (me.admin ? 'لوحة الأدمن' : 'أهلاً ' + esc(me.name)) : 'مكانك هنا يا بطل') + '</small></div></div>' +
        '<button class="iconbtn" data-act="search" aria-label="بحث">' + ic('search', 18) + '</button>' +
        '<button class="iconbtn" data-act="theme" aria-label="الوضع">' + ic(state.theme === 'dark' ? 'sun' : 'moon', 18) + '</button>' +
      '</div>';
  }

  function navBar() {
    var cur = state.route.name;
    if (cur === 'subject' || cur === 'lesson' || cur === 'quiz' || cur === 'file') cur = 'subjects';
    return '<nav class="nav"><div class="nav-in">' + NAV.map(function (n) {
      return '<a href="#/' + n.id + '" class="' + (cur === n.id ? 'on' : '') + '">' + ic(n.icon, 21) + '<span>' + n.label + '</span></a>';
    }).join('') + '</div></nav>';
  }

  function offlineBar() {
    if (state.online) return '';
    return '<div class="offline">' + ic('bolt', 14) + 'أوفلاين — المحتوى اللي فتحته شغال، والرسايل هتتبعت لما النت يرجع</div>';
  }

  /* -------------------------------- الدخول ------------------------------ */
  function screenLogin() {
    return '' +
      '<div class="login">' +
        '<div class="hero">' +
          '<img src="assets/logo.jpg" alt="لوجو التطبيق" width="78" height="78">' +
          '<h1>معاً إلى القمة</h1>' +
          '<div class="tag">كلنا بنحلم بالقمة، الفرق إننا قررنا نطلعها سوا.</div>' +
        '</div>' +
        '<div class="card pad col">' +
          '<div><h2>اكتب اسمك وادخل</h2>' +
          '<div class="small muted">الاسم ده هو اللي هيظهر في لوحة الشرف.</div></div>' +
          '<label class="field"><span>الاسم</span>' +
            '<input class="input" id="in-name" type="text" autocomplete="name" placeholder="اسمك" maxlength="30"></label>' +
          '<label class="field"><span>كلمة السر</span>' +
            '<input class="input" id="in-pass" type="password" autocomplete="current-password" placeholder="••••••" maxlength="40"></label>' +
          '<button class="btn btn-primary" data-act="login">ادخل التطبيق</button>' +
          '<button class="btn btn-ghost" data-act="login-admin">دخول كأدمن (تجريبي)</button>' +
          '<div class="tiny dim" style="text-align:center">النسخة دي بياناتها محلية على جهازك — مفيش سيرفر ولا بيانات طلبة حقيقية.</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- الرئيسية ---------------------------- */
  async function screenHome() {
    var me = DB.auth.me();
    var subs = await DB.subjects.list();
    var pr = await DB.progress.summary();
    var honor = await DB.honor.top();
    var totalQ = subs.reduce(function (a, s) { return a + s.questions; }, 0);
    var totalL = subs.reduce(function (a, s) { return a + s.lessons; }, 0);
    var top3 = honor.slice(0, 3);
    var firstLessons = await DB.lessons.list(subs[0].id);
    var next = firstLessons.filter(function (l) { return !l.done; })[0] || firstLessons[0];

    var hero =
      '<div class="card hero-card glow-wrap">' +
        '<div class="glow"></div>' +
        '<h1>أهلاً بيك يا ' + esc(me ? me.name : 'بطل') + '</h1>' +
        '<div class="tagline">صلّ على النبي — وابدأ من حيث ما وقفت.</div>' +
        '<div class="row" style="margin-top:16px">' +
          '<div class="stat"><b data-count="' + pr.answered + '">' + AR(pr.answered) + '</b><span>سؤال اتحل</span></div>' +
          '<div class="divider-v"></div>' +
          '<div class="stat"><b data-count="' + pr.points + '">' + AR(pr.points) + '</b><span>نقطة</span></div>' +
          '<div class="divider-v"></div>' +
          '<div class="stat"><b data-count="' + pr.opened + '">' + AR(pr.opened) + '</b><span>متاح أوفلاين</span></div>' +
        '</div>' +
      '</div>';

    var subjectsCard =
      '<div class="card pad subjects-card">' +
        '<div class="between"><h2>المواد</h2>' +
          '<a href="#/subjects" class="chip gold" style="text-decoration:none">الكل' + ic('next', 13) + '</a></div>' +
        '<div class="row" style="margin-top:12px;gap:10px">' +
          subs.slice(0, 3).map(function (s) {
            return '<div class="card pad grow" style="padding:12px 8px;text-align:center" data-act="go" data-href="#/subject/' + s.id + '">' +
              '<div class="subj-ico">' + subjIcon(s.id, 24) + '</div>' +
              '<div class="small" style="font-weight:700;margin-top:4px">' + esc(s.short) + '</div>' +
              '<div class="tiny dim">' + AR(s.lessons) + ' درس</div></div>';
          }).join('') +
        '</div>' +
        '<div class="row tiny dim" style="margin-top:12px;justify-content:space-between">' +
          '<span>' + AR(totalL) + ' درس</span><span>' + AR(totalQ) + ' سؤال</span>' +
          '<span>' + AR(subs.reduce(function (a, s) { return a + s.files; }, 0)) + ' ملزمة</span></div>' +
      '</div>';

    var continueCard = next
      ? '<div class="card pad glow-wrap continue-card">' +
          '<div class="tiny muted" style="margin-bottom:2px">كمّل من هنا</div>' +
          '<h3 style="font-size:1.05rem">' + esc(next.title) + '</h3>' +
          '<div class="tiny dim" style="margin-bottom:10px">' + AR(next.questions) + ' سؤال · ' + AR(next.mins) + ' دقيقة</div>' +
          '<button class="btn btn-primary" data-act="go" data-href="#/lesson/' + next.id + '">افتح الدرس</button>' +
        '</div>'
      : '';

    var honorCard =
      '<div class="card honor-card">' +
        '<div class="between pad" style="padding-bottom:10px"><h2>لوحة الشرف</h2>' +
          '<a href="#/honor" class="chip" style="text-decoration:none">الأول ' + AR(3) + ic('next', 13) + '</a></div>' +
        top3.map(function (u, i) {
          return '<div class="rank"><div class="medal r' + (i + 1) + '">' + AR(i + 1) + '</div>' +
            '<div class="grow small" style="font-weight:700">' + esc(u.user) + '</div>' +
            '<div class="small gold">' + AR(u.points) + '</div></div>';
        }).join('') +
      '</div>';

    var note =
      '<div class="card pad note-card">' +
        '<h3 style="margin-bottom:4px">إعلان</h3>' +
        '<div class="small muted">الأسئلة والملازم في النسخة دي تجريبية للعرض. المحتوى الحقيقي والاشتراك هيتوصلوا مع السيرفر في المرحلة الجاية.</div>' +
      '</div>';

    var allFiles = await DB.files.list();
    var filesCard = allFiles.length
      ? '<div class="card files-card">' +
          '<div class="between pad" style="padding-bottom:10px"><h2>الملازم</h2>' +
            '<span class="chip">' + AR(allFiles.length) + ' ملف</span></div>' +
          allFiles.slice(0, 3).map(function (f) {
            var sb = subs.filter(function (x) { return x.id === f.subject; })[0];
            return '<div class="listrow" data-act="go" data-href="#/file/' + f.id + '">' +
              '<div class="ico">' + ic('doc', 19) + '</div>' +
              '<div class="grow"><div class="small" style="font-weight:700">' + esc(f.title) + '</div>' +
              '<div class="tiny muted">' + esc(sb ? sb.short : '') + ' · ' + esc(f.size) + '</div></div>' +
              '<div class="dim">' + ic('next', 15) + '</div></div>';
          }).join('') +
        '</div>'
      : '';

    return '<div class="home-col main">' + hero + continueCard + subjectsCard + filesCard + '</div>' +
           '<div class="home-col side">' + honorCard + note + '</div>';
  }

  /* --------------------------------- المواد ------------------------------ */
  async function screenSubjects() {
    var subs = await DB.subjects.list();
    var files = await DB.files.list();
    var pr = await DB.progress.summary();
    var totalL = subs.reduce(function (a, s) { return a + s.lessons; }, 0);
    var totalQ = subs.reduce(function (a, s) { return a + s.questions; }, 0);

    var tiles =
      '<div class="card pad">' +
        '<div class="tiles">' +
          '<div><b data-count="' + subs.length + '">' + AR(subs.length) + '</b><span>مادة</span></div>' +
          '<div><b data-count="' + totalL + '">' + AR(totalL) + '</b><span>درس</span></div>' +
          '<div><b data-count="' + totalQ + '">' + AR(totalQ) + '</b><span>سؤال</span></div>' +
          '<div><b data-count="' + files.length + '">' + AR(files.length) + '</b><span>ملزمة</span></div>' +
        '</div>' +
        (pr.answered ? '<div class="tiny muted" style="margin-top:10px">جاوبت ' + AR(pr.answered) +
          ' سؤال · ' + AR(pr.points) + ' نقطة</div>' : '') +
      '</div>';

    var grid =
      '<div class="subj-grid">' + subs.map(function (s) {
        return '<div class="card subj" data-act="go" data-href="#/subject/' + s.id + '">' +
          '<div class="ico">' + subjIcon(s.id, 22) + '</div>' +
          '<div class="grow"><div class="nm">' + esc(s.name) + '</div>' +
            '<div class="mt">' + AR(s.lessons) + ' درس · ' + AR(s.questions) + ' سؤال · ' + AR(s.files) + ' ملزمة</div></div>' +
          '<div class="dim">' + ic('next', 16) + '</div></div>';
      }).join('') + '</div>';

    var filesCard = files.length
      ? '<div class="card">' +
          '<div class="between pad" style="padding-bottom:10px"><h2>الملازم</h2>' +
            '<span class="chip">' + AR(files.length) + ' ملف</span></div>' +
          files.map(function (f) {
            var sb = subs.filter(function (x) { return x.id === f.subject; })[0];
            return '<div class="listrow" data-act="go" data-href="#/file/' + f.id + '">' +
              '<div class="ico">' + ic('doc', 19) + '</div>' +
              '<div class="grow"><div class="small" style="font-weight:700">' + esc(f.title) + '</div>' +
              '<div class="tiny muted">' + esc(sb ? sb.short : '') + ' · ' + esc(f.size) + '</div></div>' +
              '<div class="dim">' + ic('next', 15) + '</div></div>';
          }).join('') +
        '</div>'
      : '';

    var pctQ = totalQ ? Math.round(pr.answered / totalQ * 100) : 0;
    var pctL = totalL ? Math.round(pr.lessonsDone / totalL * 100) : 0;
    var progCard =
      '<div class="card pad" style="margin-top:12px">' +
        '<div class="between"><h2>تقدّمك</h2>' +
          '<span class="chip gold">' + AR(pctQ) + '٪ أسئلة</span></div>' +
        '<div class="tiny muted" style="margin:10px 0 6px">جاوبت ' + AR(pr.answered) + ' من ' + AR(totalQ) + ' سؤال</div>' +
        '<div class="bar"><i style="width:0" data-w="' + pctQ + '"></i></div>' +
        '<div class="tiny muted" style="margin:12px 0 6px">خلصت ' + AR(pr.lessonsDone) + ' من ' + AR(totalL) + ' درس</div>' +
        '<div class="bar"><i style="width:0" data-w="' + pctL + '"></i></div>' +
        (pr.points ? '<div class="tiny gold" style="margin-top:10px">' + AR(pr.points) + ' نقطة حتى الآن</div>' : '') +
      '</div>';

    return '<h1 style="margin:6px 0 12px">المواد</h1>' + tiles + grid + filesCard + progCard +
      '<div class="tiny dim" style="text-align:center;margin:14px 0 4px">المحتوى في النسخة دي تجريبي للعرض.</div>';
  }

  async function screenSubject(id) {
    var s = await DB.subjects.get(id);
    if (!s) return emptyScreen('المادة مش موجودة');
    var lessons = await DB.lessons.list(id);
    var files = await DB.files.list(id);
    var done = lessons.filter(function (l) { return l.done; }).length;
    var pct = lessons.length ? Math.round(done / lessons.length * 100) : 0;
    var qCount = lessons.reduce(function (a, l) { return a + (l.questions || 0); }, 0);
    return '' +
      '<div class="row" style="margin:2px 0 10px"><button class="iconbtn" data-act="back">›</button>' +
        '<div class="grow"><h1 style="font-size:1.1rem">' + esc(s.name) + '</h1>' +
        '<div class="tiny muted">' + AR(lessons.length) + ' درس · ' + AR(qCount) + ' سؤال · ' + AR(files.length) + ' ملزمة</div></div></div>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<div class="between small"><span class="muted">خلصت ' + AR(done) + ' من ' + AR(lessons.length) + '</span>' +
        '<span class="gold">' + AR(pct) + '٪</span></div>' +
        '<div class="bar" style="margin-top:7px"><i style="width:0" data-w="' + pct + '"></i></div>' +
      '</div>' +
      '<h2 style="margin:0 2px 8px">الدروس</h2>' +
      '<div class="card" style="margin-bottom:14px">' + lessons.map(function (l) {
        return '<div class="listrow" data-act="go" data-href="#/lesson/' + l.id + '">' +
          '<div class="dot" style="background:' + (l.done ? 'var(--ok)' : 'var(--gold)') + '"></div>' +
          '<div class="grow"><div class="small" style="font-weight:700">' + esc(l.title) + '</div>' +
            '<div class="tiny muted">' + AR(l.questions) + ' سؤال · ' + AR(l.mins) + ' دقيقة' +
            (l.answered ? ' · اتحل ' + AR(l.answered) : '') + '</div></div>' +
          '<div class="dim">' + ic('next', 16) + '</div></div>';
      }).join('') + '</div>' +
      '<h2 style="margin:0 2px 8px">الملازم</h2>' +
      '<div class="card">' + files.map(function (f) {
        return '<div class="listrow" data-act="go" data-href="#/file/' + f.id + '">' +
          '<div class="ico">' + ic('doc', 19) + '</div>' +
          '<div class="grow"><div class="small" style="font-weight:700">' + esc(f.title) + '</div>' +
            '<div class="tiny muted">' + esc(f.size) + (f.opened ? ' · متاح أوفلاين' : '') + '</div></div>' +
          '<div class="dim">' + ic('next', 16) + '</div></div>';
      }).join('') + '</div>';
  }

  /* --------------------------------- الدرس ------------------------------- */
  async function screenLesson(id) {
    var l = await DB.lessons.get(id);
    if (!l) return emptyScreen('الدرس مش موجود');
    var s = await DB.subjects.get(l.subject);
    await DB.lessons.open(id);
    var qs = await DB.questions.list(id);
    return '' +
      '<div class="row" style="margin:2px 0 10px"><button class="iconbtn" data-act="back">›</button>' +
        '<div class="grow"><h1 style="font-size:1.1rem">' + esc(l.title) + '</h1>' +
        '<div class="tiny muted">' + esc(s ? s.name : '') + ' · ' + esc(l.kind) + '</div></div></div>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<div class="row" style="gap:6px;margin-bottom:8px"><span class="chip gold">زيتونة</span>' +
        '<span class="chip">محتوى تجريبي</span><span class="chip">' + AR(l.mins) + ' دقيقة</span></div>' +
        l.body.map(function (p) {
          return '<p style="font-size:.9rem;margin-bottom:9px">' + esc(p) + '</p>';
        }).join('') +
        '<div class="tiny dim">الدرس محفوظ على جهازك، هيفتح من غير نت.</div>' +
      '</div>' +
      '<button class="btn btn-primary" data-act="go" data-href="#/quiz/' + l.id + '">ابدأ الأسئلة (' + AR(qs.length) + ')</button>' +
      '<div class="card pad" style="margin-top:12px">' +
        '<div class="between" style="margin-bottom:6px"><h2>أسئلة الدرس</h2>' +
          '<span class="chip">' + AR(qs.length) + ' سؤال</span></div>' +
        qs.slice(0, 4).map(function (q, i) {
          return '<div class="mini-q"><div class="n">' + AR(i + 1) + '</div>' +
            '<div class="small grow">' + esc(q.q) + '</div></div>';
        }).join('') +
        (qs.length > 4 ? '<div class="tiny dim" style="padding-top:8px">و' + AR(qs.length - 4) + ' سؤال كمان</div>' : '') +
      '</div>';
  }

  /* -------------------------------- الملزمة ------------------------------ */
  async function screenFile(id) {
    var f = await DB.files.get(id);
    if (!f) return emptyScreen('الملزمة مش موجودة');
    await DB.files.open(id);
    var s = await DB.subjects.get(f.subject);
    var allF = await DB.files.list();
    var others = allF.filter(function (x) { return x.id !== id; });
    return '' +
      '<div class="row" style="margin:2px 0 10px"><button class="iconbtn" data-act="back">›</button>' +
        '<div class="grow"><h1 style="font-size:1.05rem">' + esc(f.title) + '</h1>' +
        '<div class="tiny muted">' + esc(s ? s.name : '') + ' · ' + esc(f.size) + '</div></div></div>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<div class="row" style="gap:6px;margin-bottom:10px"><span class="chip gold">ملزمة</span>' +
        '<span class="chip ok">متاح أوفلاين</span></div>' +
        '<p style="font-size:.9rem">' + esc(f.body) + '</p>' +
      '</div>' +
      '<div class="card pad tiny muted">في النسخة النهائية هنا بيفتح ملف الـ PDF الأصلي، وبيتحفظ على الجهاز أول ما يفتح مرة.</div>';
  }

  /* --------------------------------- الأسئلة ----------------------------- */
  async function loadQuiz(lessonId) {
    var qs = await DB.questions.list(lessonId);
    state.quiz = { lessonId: lessonId, qs: qs, i: 0, pick: null, res: null, correct: 0, answered: 0 };
  }

  function screenQuiz() {
    var q = state.quiz;
    if (!q) return emptyScreen('مفيش أسئلة');
    if (q.i >= q.qs.length) {
      var pct = q.qs.length ? Math.round(q.correct / q.qs.length * 100) : 0;
      return '<div class="card pad" style="margin-top:14px;text-align:center">' +
          '<div style="display:flex;justify-content:center;color:var(--gold);margin-bottom:4px">' + ic(pct >= 70 ? 'trophy' : 'check', 40) + '</div>' +
          '<h1 style="margin:6px 0">خلصت الأسئلة</h1>' +
          '<div class="muted small">جاوبت صح ' + AR(q.correct) + ' من ' + AR(q.qs.length) + '</div>' +
          '<div class="bar" style="margin:12px 0"><i style="width:0" data-w="' + pct + '"></i></div>' +
          '<div class="gold" style="font-weight:700">' + AR(pct) + '٪</div>' +
        '</div>' +
        '<div class="col" style="margin-top:12px">' +
          '<button class="btn btn-primary" data-act="quiz-restart">أعد الأسئلة</button>' +
          '<button class="btn btn-ghost" data-act="go" data-href="#/subjects">رجوع للمواد</button>' +
        '</div>';
    }
    var item = q.qs[q.i];
    var answered = item.answered !== null && item.answered !== undefined;
    var res = q.res;
    return '' +
      '<div class="qhead"><button class="iconbtn" data-act="back">›</button>' +
        '<div class="small muted">سؤال ' + AR(q.i + 1) + ' من ' + AR(q.qs.length) + '</div>' +
        '<div class="chip gold">' + AR(q.correct) + ' صح</div></div>' +
      '<div class="bar" style="margin-bottom:12px"><i style="width:0" data-w="' + Math.round(q.i / q.qs.length * 100) + '"></i></div>' +
      '<div class="card pad" style="margin-bottom:12px"><h2 style="font-size:.98rem;line-height:1.6">' + esc(item.q) + '</h2></div>' +
      item.o.map(function (o, i) {
        var cls = 'opt';
        if (res) {
          if (i === res.correct) cls += ' ok';
          else if (i === res.pick) cls += ' bad';
        } else if (answered && item.answered === i) cls += ' sel';
        return '<button class="' + cls + '" data-act="pick" data-i="' + i + '"' + (res ? ' disabled' : '') + '>' +
          '<span class="k">' + ['أ', 'ب', 'ج', 'د'][i] + '</span><span class="grow">' + esc(o) + '</span></button>';
      }).join('') +
      (res ? '<div class="explain"><b class="gold">الشرح: </b>' + esc(res.explanation) + '</div>' +
        '<button class="btn btn-primary" style="margin-top:12px" data-act="quiz-next">السؤال اللي بعده ›</button>' : '');
  }

  /* ---------------------------------- الشات ------------------------------ */
  async function screenChat() {
    var msgs = await DB.chat.list();
    state.chat.msgs = msgs;
    var sync = await DB.sync.state();
    var byId = {};
    msgs.forEach(function (m) { byId[m.id] = m; });
    return '<div class="between" style="margin:4px 0 10px"><h1>الشات</h1>' +
        '<span class="chip ' + (sync.online ? 'ok' : 'bad') + '">' + (sync.online ? 'متصل' : 'أوفلاين') + '</span></div>' +
      (sync.pending ? '<div class="tiny muted" style="margin-bottom:8px">فيه ' + AR(sync.pending) + ' رسالة مستنية النت.</div>' : '') +
      '<div class="chatwrap">' + (msgs.length ? msgs.map(function (m) {
        var me = DB.auth.me();
        var mine = me && m.user === me.name;
        var q = m.replyTo && byId[m.replyTo] ? byId[m.replyTo] : null;
        if (DB.chat.isMuted(m.user)) {
          return '<div class="msg"><div class="av">' + esc(m.user.slice(0, 1)) + '</div>' +
            '<div class="bub"><div class="nm">' + esc(m.user) + '</div>' +
            '<div class="tiny dim">رسالة مخفية — المستخدم مكتوم</div></div></div>';
        }
        return '<div class="msg' + (mine ? ' mine' : '') + '">' +
          '<div class="av">' + esc(m.user.slice(0, 1)) + '</div>' +
          '<div class="bub">' +
            '<div class="nm">' + esc(m.user) + (m.admin ? '<span class="badge-admin">أدمن</span>' : '') + '</div>' +
            (q ? '<div class="quote">' + esc(q.user) + ': ' + esc((q.text || '').slice(0, 60)) + '</div>' : '') +
            (m.text ? '<div>' + esc(m.text) + '</div>' : '') +
            (m.attachment && m.attachment.data && /^image/.test(m.attachment.type || '')
              ? '<img class="att" src="' + m.attachment.data + '" alt="صورة">' : '') +
            (m.attachment && (!m.attachment.data || !/^image/.test(m.attachment.type || ''))
              ? '<div class="fileatt">📎 ' + esc(m.attachment.name) + '</div>' : '') +
            '<div class="tm">' + relTime(m.ts) + (m.status === 'pending' ? ' · هتتبعت لما النت يرجع' : '') + '</div>' +
            '<div class="acts">' +
              '<button data-act="chat-reply" data-id="' + m.id + '">رد</button>' +
              (DB.auth.isAdmin() ? '<button data-act="chat-del" data-id="' + m.id + '">حذف</button>' : '') +
              (DB.auth.isAdmin() ? '<button data-act="chat-mute" data-user="' + esc(m.user) + '">' +
                (DB.chat.isMuted(m.user) ? 'فك الكتم' : 'كتم') + '</button>' : '') +
            '</div>' +
          '</div></div>';
      }).join('') : '<div class="empty"><span class="ic">' + ic('chat', 34) + '</span>مفيش رسايل لسه</div>') + '</div>' +
      '<div class="composer">' +
        (state.chat.reply ? '<div class="replybar">رد على: ' + esc(state.chat.reply.user) +
          '<button data-act="chat-cancel-reply">' + ic('close', 15) + '</button></div>' : '') +
        (state.chat.attach ? '<div class="replybar">' + ic('attach', 14) + esc(state.chat.attach.name) + '<button data-act="chat-cancel-attach">' + ic('close', 15) + '</button></div>' : '') +
        '<button class="iconbtn" data-act="chat-attach" aria-label="مرفق">' + ic('attach', 18) + '</button>' +
        '<textarea class="input grow" id="chat-in" rows="1" placeholder="اكتب رسالة…" maxlength="1000"></textarea>' +
        '<button class="iconbtn send" data-act="chat-send" aria-label="إرسال">' + ic('send', 18) + '</button>' +
      '</div>' +
      '<input type="file" id="chat-file" accept="image/*,.pdf,.txt,.doc,.docx" hidden>';
  }

  /* -------------------------------- لوحة الشرف --------------------------- */
  async function screenHonor() {
    var list = await DB.honor.top();
    var top = list.slice(0, 3);
    var mine = list.filter(function (u) { return u.me; })[0];
    var mePoints = mine ? mine.points : 0;
    var myRank = mine ? mine.rank : 0;
    var third = top[2] ? top[2].points : 0;
    var toTop3 = Math.max(0, third - mePoints + 1);
    var goal = third > 0 ? third : 1;
    var nextPct = Math.max(4, Math.min(100, Math.round(mePoints / goal * 100)));
    var order = [1, 0, 2];
    return '<h1 style="margin:4px 0 10px">لوحة الشرف</h1>' +
      '<div class="card pad" style="margin-bottom:12px"><div class="podium">' +
        order.map(function (idx) {
          var u = top[idx];
          if (!u) return '';
          return '<div class="p' + (idx === 0 ? ' first' : '') + '">' +
            '<div class="medal r' + (idx + 1) + '">' + AR(idx + 1) + '</div>' +
            '<div class="nm">' + esc(u.user) + '</div>' +
            '<div class="pt"><span data-count="' + u.points + '">' + AR(u.points) + '</span> نقطة</div></div>';
        }).join('') + '</div></div>' +
      '<div class="card">' + list.map(function (u) {
        return '<div class="rank' + (u.me ? ' me' : '') + '">' +
          '<div class="n">' + AR(u.rank) + '</div>' +
          '<div class="grow small" style="font-weight:700">' + esc(u.user) + (u.me ? ' (إنت)' : '') + '</div>' +
          '<div class="tiny dim row" style="gap:3px">' + ic('flame', 13) + AR(u.streak) + '</div>' +
          '<div class="small gold">' + AR(u.points) + '</div></div>';
      }).join('') + '</div>' +
      (myRank
        ? '<div class="card pad youcard" style="margin-top:12px">' +
            '<div class="between" style="align-items:flex-start">' +
              '<div><div class="tiny muted">نقاطك</div>' +
                '<div class="big" style="color:var(--gold2)" data-count="' + mePoints + '">' + AR(mePoints) +
                  '<span class="tiny muted" style="font-size:13px;margin-inline-start:6px">نقطة</span></div></div>' +
              '<div style="text-align:end"><div class="tiny muted">ترتيبك</div>' +
                '<div class="big">' + AR(myRank) + '</div></div>' +
            '</div>' +
            '<div class="bar" style="margin:12px 0 8px"><i style="width:0" data-w="' + nextPct + '"></i></div>' +
            '<div class="small ' + (toTop3 > 0 ? 'muted' : 'gold') + '">' + (toTop3 > 0
              ? 'فاضلك ' + AR(toTop3) + ' نقطة تدخل التوب ' + AR(3)
              : 'إنت في التوب ' + AR(3) + ' — كمّل كده') + '</div>' +
          '</div>'
        : '<div class="card pad youcard" style="margin-top:12px">' +
            '<div class="between" style="align-items:flex-start">' +
              '<div><div class="tiny muted">نقاطك</div>' +
                '<div class="big" style="color:var(--gold2)" data-count="' + mePoints + '">' + AR(mePoints) +
                  '<span class="tiny muted" style="font-size:13px;margin-inline-start:6px">نقطة</span></div></div>' +
              '<div class="chip gold" style="align-self:center">لسه مش في اللوحة</div>' +
            '</div>' +
            '<div class="bar" style="margin:12px 0 8px"><i style="width:0" data-w="' + nextPct + '"></i></div>' +
            '<div class="small muted">جاوب أسئلة باسمك وهتظهر في اللوحة — التوب ' + AR(3) +
              ' محتاج ' + AR(third) + ' نقطة.</div>' +
          '</div>') +
      '<div class="card pad" style="margin-top:12px">' +
        '<h3 style="margin-bottom:8px">النقاط بتتحسب إزاي؟</h3>' +
        '<div class="mini-q"><div class="n">١٠</div><div class="small grow">نقطة لكل سؤال تجاوبه صح أول مرة</div></div>' +
        '<div class="mini-q"><div class="n">٣</div><div class="small grow">مراكز أولى في اللوحة بياخدوا ميدالية</div></div>' +
        '<div class="mini-q"><div class="n">🔥</div><div class="small grow">أيام متتابعة بتزود الاستمرارية على اسمك</div></div>' +
      '</div>' +
      '<div class="tiny dim" style="text-align:center;margin-top:12px">أسماء وأرقام تجريبية للعرض.</div>';
  }

  /* ---------------------------------- حسابي ------------------------------ */
  async function screenAccount() {
    var me = DB.auth.me();
    var pr = await DB.progress.summary();
    var sync = await DB.sync.state();
    return '<h1 style="margin:4px 0 10px">حسابي</h1>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<div class="row"><div class="av" style="width:46px;height:46px;border-radius:15px;display:grid;place-items:center;' +
          'background:var(--gold-soft);color:var(--gold);font-weight:700;font-size:1.1rem;border:1px solid var(--line-strong)">' +
          esc((me ? me.name : '؟').slice(0, 1)) + '</div>' +
          '<div class="grow"><div style="font-weight:700">' + esc(me ? me.name : '') + (me && me.admin ? '<span class="badge-admin">أدمن</span>' : '') + '</div>' +
          '<div class="tiny muted">' + AR(pr.points) + ' نقطة · ' + AR(pr.answered) + ' سؤال اتحل</div></div></div>' +
      '</div>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<div class="tiles">' +
          '<div><b data-count="' + pr.points + '">' + AR(pr.points) + '</b><span>نقطة</span></div>' +
          '<div><b data-count="' + pr.answered + '">' + AR(pr.answered) + '</b><span>سؤال</span></div>' +
          '<div><b data-count="' + pr.correct + '">' + AR(pr.correct) + '</b><span>صح</span></div>' +
          '<div><b data-count="' + pr.lessonsDone + '">' + AR(pr.lessonsDone) + '</b><span>درس كامل</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:12px">' +
        '<div class="listrow"><div class="grow small">الوضع الليلي</div>' +
          '<button class="btn btn-ghost btn-sm" data-act="theme">' + (state.theme === 'dark' ? 'مفعّل' : 'مقفول') + '</button></div>' +
        '<div class="listrow"><div class="grow small">محتوى متاح أوفلاين</div>' +
          '<div class="small gold">' + AR(pr.opened) + '</div></div>' +
        '<div class="listrow"><div class="grow small">حالة التزامن</div>' +
          '<div class="small ' + (sync.online ? 'gold' : '') + '">' + (sync.online ? 'متصل' : 'أوفلاين') +
          (sync.pending ? ' · ' + AR(sync.pending) + ' مستني' : '') + '</div></div>' +
        '<div class="listrow"><div class="grow small">إصدار البيانات</div><div class="tiny dim">' + DB.version + '</div></div>' +
      '</div>' +
      '<div class="card pad" style="margin-bottom:12px">' +
        '<h3 style="margin-bottom:4px">الاشتراك</h3>' +
        '<div class="small muted">الاشتراك والدفع والتفعيل هيشتغلوا مع السيرفر في المرحلة الجاية.</div></div>' +
      (me && me.admin ? '<button class="btn btn-ghost" style="margin-bottom:10px" data-act="go" data-href="#/admin">لوحة الأدمن</button>' : '') +
      '<button class="btn btn-ghost" data-act="logout">خروج</button>';
  }

  /* --------------------------------- الأدمن ------------------------------ */
  async function screenAdmin() {
    if (!DB.auth.isAdmin()) return emptyScreen('الصفحة دي للأدمن بس');
    var st = await DB.admin.stats();
    var users = await DB.admin.users();
    var cells = [
      ['المواد', st.subjects], ['الدروس', st.lessons], ['الأسئلة', st.questions], ['الملازم', st.files],
      ['الطلبة', st.students], ['رسايل الشات', st.messages]
    ];
    return '<h1 style="margin:4px 0 10px">لوحة الأدمن</h1>' +
      '<div class="card pad" style="margin-bottom:12px"><div class="row" style="flex-wrap:wrap;gap:8px">' +
        cells.map(function (c) {
          return '<div style="width:calc(33.33% - 6px);text-align:center;padding:10px 4px;border-radius:13px;' +
            'border:1px solid var(--line);background:rgba(255,255,255,.04)">' +
            '<div style="font-weight:700;color:var(--gold2);font-size:1.1rem" data-count="' + c[1] + '">' + AR(c[1]) + '</div>' +
            '<div class="tiny muted">' + c[0] + '</div></div>';
        }).join('') +
      '</div></div>' +
      (st.pending ? '<div class="card pad" style="margin-bottom:12px"><div class="small">فيه ' + AR(st.pending) +
        ' رسالة في طابور الإرسال.</div></div>' : '') +
      '<div class="between" style="margin:0 2px 8px"><h2>الطلبة</h2><span class="chip">' + AR(st.mutes) + ' مكتوم</span></div>' +
      '<div class="card" style="margin-bottom:12px">' + users.map(function (u) {
        return '<div class="listrow"><div class="grow"><div class="small" style="font-weight:700">' + esc(u.name) + '</div>' +
          '<div class="tiny muted">' + AR(u.points) + ' نقطة</div></div>' +
          '<button class="btn btn-ghost btn-sm" data-act="admin-mute" data-user="' + esc(u.name) + '">' +
          (u.muted ? 'فك الكتم' : 'كتم') + '</button></div>';
      }).join('') + '</div>' +
      '<div class="card pad tiny muted">النسخة دي محلية: الحذف والكتم بيتم هنا على جهازك. مع السيرفر هتتنفذ على كل الأجهزة وتحت حماية صلاحيات الأدمن.</div>';
  }

  function emptyScreen(msg) {
    return '<div class="empty"><span class="ic">' + ic('search', 32) + '</span>' + esc(msg) + '</div>' +
      '<button class="btn btn-ghost" data-act="go" data-href="#/home">رجوع للرئيسية</button>';
  }

  /* --------------------------------- البحث ------------------------------- */
  function searchSheet() {
    if (!state.search.open) return '';
    var res = state.search.res;
    return '<div class="sheet" data-act="search-close-bg"><div class="sheet-in" data-stop="1">' +
      '<div class="between" style="margin-bottom:10px"><h2 style="margin:0">بحث</h2>' +
        '<button class="iconbtn" data-act="search-close">' + ic('close', 18) + '</button></div>' +
      '<div class="searchbox"><span class="dim">' + ic('search', 18) + '</span>' +
        '<input id="search-input" type="search" placeholder="دوّر على مادة، درس، سؤال، ملزمة…" autocomplete="off"></div>' +
      '<div style="margin-top:10px">' + (state.search.q.length < 2
        ? '<div class="tiny dim" style="text-align:center;padding:14px">اكتب حرفين على الأقل</div>'
        : (res.length ? res.map(function (r) {
            return '<div class="res" data-act="go" data-href="' + r.route + '" data-act-close="1">' +
              '<span class="chip gold">' + r.type + '</span>' +
              '<div class="grow"><div class="t">' + esc(r.title) + '</div>' +
              '<div class="s">' + esc(r.sub || '') + '</div></div><div class="dim">›</div></div>';
          }).join('') : '<div class="empty"><span class="ic">' + ic('search', 32) + '</span>مفيش نتايج</div>')) + '</div>' +
    '</div></div>';
  }

  /* -------------------------------- الرندر ------------------------------- */
  async function render() {
    var r = parseHash();
    state.route = r;
    if (!DB.auth.isIn() && r.name !== 'login') { location.replace('#/login'); return; }
    if (DB.auth.isIn() && r.name === 'login') { location.replace('#/home'); return; }

    var body = '';
    try {
      switch (r.name) {
        case 'login': body = screenLogin(); break;
        case 'home': body = await screenHome(); break;
        case 'subjects': body = await screenSubjects(); break;
        case 'subject': body = await screenSubject(r.arg); break;
        case 'lesson': body = await screenLesson(r.arg); break;
        case 'file': body = await screenFile(r.arg); break;
        case 'quiz':
          if (!state.quiz || state.quiz.lessonId !== r.arg) await loadQuiz(r.arg);
          body = screenQuiz(); break;
        case 'chat': body = await screenChat(); break;
        case 'honor': body = await screenHonor(); break;
        case 'account': body = await screenAccount(); break;
        case 'admin': body = await screenAdmin(); break;
        default: body = emptyScreen('الصفحة مش موجودة');
      }
    } catch (e) {
      body = emptyScreen('حصل خطأ: ' + (e && e.message ? e.message : ''));
    }

    var isLogin = r.name === 'login';
    view.setAttribute('data-screen', isLogin ? 'login' : r.name);
    var topbar = document.getElementById('topbar');
    if (topbar) topbar.innerHTML = isLogin ? '' : header();
    var FOOT = '<div class="page-foot tiny dim">معاً إلى القمة · صنع بواسطة مصطفى ياسر</div>';
    view.innerHTML = (isLogin ? '' : offlineBar()) + body + (isLogin ? '' : FOOT);
    var chrome = document.getElementById('chrome');
    if (chrome) chrome.innerHTML = (isLogin ? '' : navBar()) + searchSheet();
    document.title = isLogin ? 'معاً إلى القمة' : 'معاً إلى القمة — ' + (NAV.filter(function (n) { return n.id === r.name; })[0] || { label: '' }).label;

    var scroller = document.getElementById('view');
    if (r.name === 'chat') {
      var inEl = $('#chat-in');
      if (inEl) { inEl.focus({ preventScroll: true }); }
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    } else if (scroller) {
      scroller.scrollTop = 0;
    }
    decorate();
    if (state.search.open) {
      var si = $('#search-input');
      if (si) { si.value = state.search.q; si.focus({ preventScroll: true }); }
    }
  }

  /* -------------------------------- الأحداث ------------------------------ */
  var searchTimer = null;

  document.addEventListener('click', async function (ev) {
    var t = ev.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');

    if (act === 'search-close-bg' && ev.target.closest('[data-stop]')) return;

    if (act === 'theme') {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      render();
      return;
    }
    if (act === 'search') { state.search.open = true; render(); return; }
    if (act === 'search-close') { state.search.open = false; state.search.q = ''; state.search.res = []; render(); return; }
    if (act === 'search-close-bg') { state.search.open = false; state.search.q = ''; state.search.res = []; render(); return; }
    if (act === 'go') {
      if (state.search.open) { state.search.open = false; }
      go(t.getAttribute('data-href').replace(/^#/, ''));
      return;
    }
    if (act === 'back') { history.back(); return; }

    if (act === 'login' || act === 'login-admin') {
      try {
        if (act === 'login-admin') await DB.auth.signInAdmin();
        else {
          var nm = $('#in-name') ? $('#in-name').value : '';
          var ps = $('#in-pass') ? $('#in-pass').value : '';
          if (!String(nm).trim()) { toast('اكتب اسمك الأول'); return; }
          if (!String(ps).trim()) { toast('اكتب كلمة السر'); return; }
          await DB.auth.signIn(nm, ps);
        }
        location.replace('#/home');
        render();
      } catch (e) { toast(e.message || 'مش عارف أدخل'); }
      return;
    }
    if (act === 'logout') {
      await DB.auth.signOut();
      location.replace('#/login');
      render();
      return;
    }

    if (act === 'pick') {
      var i = Number(t.getAttribute('data-i'));
      var q = state.quiz;
      if (!q || q.res) return;
      var item = q.qs[q.i];
      var res = await DB.questions.answer(item.id, i);
      q.res = { pick: i, correct: res.correct, explanation: res.explanation };
      if (res.ok) q.correct++;
      q.answered++;
      if (navigator.vibrate) { try { navigator.vibrate(res.ok ? 12 : [8, 34, 8]); } catch (e) {} }
      render();
      var nx = document.querySelector('[data-act="quiz-next"]');
      if (nx) {
        var navEl = document.querySelector('.nav');
        var navH = navEl ? navEl.getBoundingClientRect().height : 70;
        var gap = 14;
        var r = nx.getBoundingClientRect();
        var sc = document.getElementById('view');
        var box = sc ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        var delta = r.bottom - (box.bottom - gap);
        if (delta > 0 && sc) {
          try { sc.scrollBy({ top: delta + 6, behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (e) {}
        }
      }
      return;
    }
    if (act === 'quiz-next') {
      if (state.quiz) { state.quiz.i++; state.quiz.res = null; }
      render();
      return;
    }
    if (act === 'quiz-restart') {
      await loadQuiz(state.quiz.lessonId);
      render();
      return;
    }

    if (act === 'chat-reply') {
      var id = t.getAttribute('data-id');
      var m = state.chat.msgs.filter(function (x) { return x.id === id; })[0];
      state.chat.reply = m ? { id: m.id, user: m.user } : null;
      render();
      return;
    }
    if (act === 'chat-cancel-reply') { state.chat.reply = null; render(); return; }
    if (act === 'chat-cancel-attach') { state.chat.attach = null; render(); return; }
    if (act === 'chat-del') {
      try { await DB.chat.remove(t.getAttribute('data-id')); toast('اتحذفت'); render(); }
      catch (e) { toast(e.message); }
      return;
    }
    if (act === 'chat-mute' || act === 'admin-mute') {
      var user = t.getAttribute('data-user');
      try {
        var nowMuted = DB.chat.isMuted(user);
        await DB.chat.mute(user, !nowMuted);
        toast(!nowMuted ? 'اتكتم ' + user : 'اتفك الكتم عن ' + user);
        render();
      } catch (e) { toast(e.message); }
      return;
    }
    if (act === 'chat-attach') {
      var f = $('#chat-file');
      if (f) f.click();
      return;
    }
    if (act === 'chat-send') {
      var inp = $('#chat-in');
      var text = inp ? inp.value.trim() : '';
      if (!text && !state.chat.attach) { toast('اكتب حاجة الأول'); return; }
      try {
        await DB.chat.send({
          text: text,
          replyTo: state.chat.reply ? state.chat.reply.id : null,
          attachment: state.chat.attach
        });
        state.chat.reply = null; state.chat.attach = null;
        render();
      } catch (e) { toast(e.message); }
      return;
    }
  });

  document.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'search-input') {
      var v = ev.target.value;
      state.search.q = v;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async function () {
        state.search.res = await DB.search.query(state.search.q);
        var list = $('.sheet-in');
        if (list && state.search.open) {
          var cur = $('#search-input');
          var pos = cur ? cur.selectionStart : 0;
          render().then(function () {
            var el = $('#search-input');
            if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} }
          });
        }
      }, 90);
      return;
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      if (ev.target && ev.target.id === 'chat-in') { ev.preventDefault(); var b = document.querySelector('[data-act="chat-send"]'); if (b) b.click(); }
      if (ev.target && (ev.target.id === 'in-name' || ev.target.id === 'in-pass')) {
        ev.preventDefault(); var l = document.querySelector('[data-act="login"]'); if (l) l.click();
      }
    }
    if (ev.key === 'Escape' && state.search.open) { state.search.open = false; render(); }
  });

  document.addEventListener('change', function (ev) {
    if (ev.target && ev.target.id === 'chat-file') {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      if (file.size > 400 * 1024) { toast('الملف كبير — أقصى حجم ٤٠٠ كيلوبايت'); return; }
      var fr = new FileReader();
      fr.onload = function () {
        state.chat.attach = { name: file.name, type: file.type, size: file.size, data: fr.result };
        render();
      };
      fr.readAsDataURL(file);
    }
  });

  window.addEventListener('hashchange', function () { render(); });

  /* بارالاكس خفيف: متغير واحد للسكرول، rAF واحد، مفيش حسابات تقيلة */
  (function () {
    var root = document.documentElement, ticking = false, lastY = -1;
    function apply() {
      ticking = false;
      var sc = document.getElementById('view');
      var y = (sc ? sc.scrollTop : 0) || window.scrollY || 0;
      if (y === lastY) return;
      lastY = y;
      root.style.setProperty('--scrollY', String(Math.round(y)));
    }
    var scroller = document.getElementById('view');
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(apply); }
    }
    if (scroller) scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    apply();
  })();

  /* --------------------------------- التشغيل ----------------------------- */
  async function boot() {
    loadTheme();
    await DB.init();
    state.online = navigator.onLine !== false;
    window.addEventListener('online', async function () {
      state.online = true;
      try { await DB.sync.flush(); } catch (e) {}
      render();
    });
    window.addEventListener('offline', function () { state.online = false; render(); });
    if (navigator.onLine !== false) { try { await DB.sync.flush(); } catch (e) {} }
    DB.on(function () { /* الشاشات بتقرأ من DB عند كل رندر */ });
    if (!location.hash) location.replace(DB.auth.isIn() ? '#/home' : '#/login');
    await render();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  boot();
})();
