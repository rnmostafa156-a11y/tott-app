/* ============================================================================
   db-supabase.js — نفس واجهة DB بالظبط، بس متوصّلة بـSupabase
   ----------------------------------------------------------------------------
   • مش متحمّل في index.html دلوقتي. التطبيق شغال على data.js المحلي.
   • عشان تفعّله: assets/db-config.js فيه { url, anonKey }، وبعدين بدّل سكربت
     data.js في index.html بـdb-supabase.js (شوف supabase/README.md).
   • مفيش أي مكتبة: كل النداءات fetch على REST وAuth بتاعة سوبابيز.
   • مفيش أي مفتاح في الملف: المفاتيح من db-config.js بس (anon key، مش service).
   • الشاشات مش هتتغير: نفس أسماء الدوال ونفس شكل النتائج اللي data.js بيرجّعها.
   ========================================================================== */
(function (global) {
  'use strict';

  var CFG = global.DB_CONFIG || {};
  var URL = CFG.url, KEY = CFG.anonKey;
  var SESSION_KEY = 'tott.sb.session';

  if (!URL || !KEY) {
    console.error('db-supabase: مفيش DB_CONFIG (url / anonKey) — التطبيق مش هيشتغل على السيرفر.');
  }

  /* ------------------------------------------------------------- الجلسة --- */
  var session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { session = null; }

  function saveSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  function token() { return session && session.access_token; }
  function uid() { return session && session.user && session.user.id; }

  function refreshIfNeeded() {
    if (!session || !session.refresh_token) return Promise.resolve();
    var exp = (session.expires_at || 0) * 1000;
    if (exp - Date.now() > 60000) return Promise.resolve();
    return fetch(URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d.access_token) saveSession(d);
    }).catch(function () {});
  }

  /* --------------------------------------------------------------- REST ---- */
  function rest(path, opts) {
    opts = opts || {};
    return refreshIfNeeded().then(function () {
      var headers = { apikey: KEY, 'Content-Type': 'application/json' };
      headers.Authorization = 'Bearer ' + (token() || KEY);
      if (opts.prefer) headers.Prefer = opts.prefer;
      return fetch(URL + '/rest/v1/' + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = t; }
        if (!r.ok) {
          var msg = (data && (data.message || data.error_description || data.hint)) || ('HTTP ' + r.status);
          throw new Error(msg);
        }
        return data;
      });
    });
  }

  function rpc(fn, args) {
    return rest('rpc/' + fn, { method: 'POST', body: args || {} });
  }

  var emit = function () {};   // الشاشات بتعمل re-render بنفسها بعد كل نداء
  var state = { profile: null, progress: {}, opened: {}, mutes: {}, online: true, chat: { msgs: [], reply: null, attach: null } };

  var clone = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };

  /* ================================================================= DB ==== */
  var DB = {
    /* ---------------------------------------------------------- الحسابات --- */
    auth: {
      me: function () { return state.profile; },

      /* تسجيل جديد: auth.signUp ثم صف في profiles */
      signUp: function (username, password, display) {
        var u = String(username || '').trim();
        if (u.length < 2) return Promise.reject(new Error('الاسم قصير جدًا'));
        if (String(password || '').length < 6) return Promise.reject(new Error('الباسورد قصير — ٦ حروف على الأقل'));
        var email = u.replace(/[^a-zA-Z0-9._-]/g, '') + '@users.tott.app';
        return fetch(URL + '/auth/v1/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: KEY },
          body: JSON.stringify({ email: email, password: password })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d.error || d.msg) throw new Error(d.error_description || d.msg || 'مش قادر أسجّل');
          if (d.access_token) saveSession(d);
          return rest('profiles', {
            method: 'POST',
            prefer: 'return=representation',
            body: { id: (d.user && d.user.id) || uid(), username: u, display: display || u }
          });
        }).then(function (rows) {
          state.profile = rows && rows[0];
          return state.profile;
        });
      },

      /* دخول باسم المستخدم + باسورد */
      signIn: function (username, password) {
        var u = String(username || '').trim();
        var email = u.replace(/[^a-zA-Z0-9._-]/g, '') + '@users.tott.app';
        return fetch(URL + '/auth/v1/token?grant_type=password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: KEY },
          body: JSON.stringify({ email: email, password: password })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (!d.access_token) throw new Error('الاسم أو الباسورد غلط');
          saveSession(d);
          return rest('profiles?id=eq.' + d.user.id + '&select=*');
        }).then(function (rows) {
          state.profile = rows && rows[0];
          if (!state.profile) throw new Error('مفيش ملف شخصي للحساب ده');
          return state.profile;
        });
      },

      signOut: function () {
        state.profile = null;
        saveSession(null);
        return Promise.resolve(true);
      },
      isAdmin: function () { return !!(state.profile && state.profile.role === 'admin'); },
      isIn: function () { return !!state.profile; },

      /* استرجاع الجلسة عند فتح التطبيق */
      restore: function () {
        if (!session) return Promise.resolve(null);
        return rest('profiles?id=eq.' + uid() + '&select=*').then(function (rows) {
          state.profile = rows && rows[0];
          return state.profile;
        }).catch(function () { return null; });
      }
    },

    /* ------------------------------------------------------------- المحتوى --- */
    subjects: {
      list: function () {
        return Promise.all([
          rest('subjects?select=*&order=sort.asc'),
          rest('lessons?select=id,subject_id'),
          rest('files?select=id,subject_id'),
          rest('questions?select=id,lesson_id')
        ]).then(function (r) {
          var subjects = r[0] || [], lessons = r[1] || [], files = r[2] || [], qs = r[3] || [];
          return subjects.map(function (s) {
            var ls = lessons.filter(function (l) { return l.subject_id === s.id; });
            var ids = ls.map(function (l) { return l.id; });
            return {
              id: s.id, name: s.name, short: s.short, icon: s.icon,
              lessons: ls.length,
              files: files.filter(function (f) { return f.subject_id === s.id; }).length,
              questions: qs.filter(function (q) { return ids.indexOf(q.lesson_id) > -1; }).length
            };
          });
        });
      },
      get: function (id) {
        return rest('subjects?id=eq.' + encodeURIComponent(id) + '&select=*').then(function (rows) {
          return rows && rows[0] ? rows[0] : null;
        });
      }
    },

    lessons: {
      list: function (subjectId) {
        return rest('lessons?subject_id=eq.' + encodeURIComponent(subjectId) + '&select=*&order=sort.asc');
      },
      get: function (id) {
        return rest('lessons?id=eq.' + encodeURIComponent(id) + '&select=*').then(function (rows) {
          return rows && rows[0] ? rows[0] : null;
        });
      }
    },

    questions: {
      list: function (lessonId) {
        return rest('questions?lesson_id=eq.' + encodeURIComponent(lessonId) + '&select=id,q,options&order=sort.asc')
          .then(function (rows) {
            return rows.map(function (q) {
              var pr = state.progress['q:' + q.id];
              return { id: q.id, q: q.q, o: q.options, answered: pr ? pr.pick : null, correct: pr ? !!pr.ok : null };
            });
          });
      },
      /* التصحيح على السيرفر — النقاط مش بتتحسب من المتصفح */
      answer: function (questionId, pick) {
        return rpc('submit_answer', { p_question: questionId, p_pick: pick }).then(function (rows) {
          var r = (rows && rows[0]) || {};
          state.progress['q:' + questionId] = { pick: pick, ok: !!r.ok };
          if (state.profile && typeof r.points === 'number') state.profile.points = r.points;
          return { ok: !!r.ok, correct: r.correct, explanation: r.explanation };
        });
      }
    },

    files: {
      list: function (subjectId) {
        var q = 'files?select=*' + (subjectId ? '&subject_id=eq.' + encodeURIComponent(subjectId) : '');
        return rest(q).then(function (rows) {
          return (rows || []).map(function (f) {
            return Object.assign({}, f, { size: f.size_label, opened: !!state.opened['file:' + f.id] });
          });
        });
      },
      get: function (id) {
        return rest('files?id=eq.' + encodeURIComponent(id) + '&select=*').then(function (rows) {
          return rows && rows[0] ? rows[0] : null;
        });
      },
      /* رابط تحميل موقّع (الملف محمي مش عام) */
      open: function (id) {
        state.opened['file:' + id] = new Date().toISOString();
        return DB.files.get(id).then(function (f) {
          if (!f || !f.storage_path) return null;
          return fetch(URL + '/storage/v1/object/sign/files/' + encodeURIComponent(f.storage_path), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + (token() || KEY) },
            body: JSON.stringify({ expiresIn: 600 })
          }).then(function (r) { return r.json(); }).then(function (d) {
            return d && d.signedURL ? URL + '/storage/v1' + d.signedURL : null;
          });
        });
      }
    },

    /* ---------------------------------------------------------------- الشات --- */
    chat: {
      list: function () {
        return rest('messages?select=*&order=created_at.asc&limit=200').then(function (rows) {
          return (rows || []).map(function (m) {
            return {
              id: m.id, user: m.name, uid: m.user_id, text: m.body, ts: m.created_at,
              reply: m.reply_to || null, att: m.attachment ? { path: m.attachment, name: m.att_name } : null,
              status: m.status, mine: m.user_id === uid()
            };
          });
        });
      },
      send: function (text, replyTo, att) {
        if (!state.profile) return Promise.reject(new Error('سجّل دخول الأول'));
        return rest('messages', {
          method: 'POST', prefer: 'return=representation',
          body: {
            user_id: uid(), name: state.profile.display || state.profile.username,
            body: text || null, reply_to: replyTo || null,
            attachment: att ? att.path : null, att_name: att ? att.name : null
          }
        }).then(function (rows) { return rows && rows[0]; });
      },
      remove: function (id) {
        return rest('messages?id=eq.' + id, { method: 'PATCH', body: { status: 'deleted', body: null } });
      },
      mute: function (userId) {
        return rest('mutes', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { user_id: userId, muted_by: uid() } });
      },
      unmute: function (userId) {
        return rest('mutes?user_id=eq.' + userId, { method: 'DELETE' });
      },
      isMuted: function (name) { return !!state.mutes[name]; }
    },

    /* ------------------------------------------------------------ لوحة الشرف --- */
    honor: {
      top: function () {
        return rest('leaderboard?select=*&order=rank.asc&limit=50').then(function (rows) {
          return (rows || []).map(function (r) {
            return {
              user: r.name, points: r.points, streak: r.streak, rank: Number(r.rank),
              me: !!(state.profile && r.id === state.profile.id)
            };
          });
        });
      }
    },

    /* ---------------------------------------------------------------- التقدّم --- */
    progress: {
      summary: function () {
        return Promise.all([
          rest('progress?select=question_id,ok'),
          rest('lesson_progress?select=lesson_id,done'),
          rest('file_opens?select=file_id')
        ]).then(function (r) {
          var p = r[0] || [], l = r[1] || [], f = r[2] || [];
          return {
            answered: p.length,
            correct: p.filter(function (x) { return x.ok; }).length,
            lessonsDone: l.filter(function (x) { return x.done; }).length,
            opened: f.length,
            points: (state.profile && state.profile.points) || 0
          };
        });
      }
    },

    /* ------------------------------------------------------------------ البحث --- */
    search: {
      query: function (term) {
        var t = String(term || '').trim();
        if (!t) return Promise.resolve([]);
        var like = encodeURIComponent('%' + t + '%');
        return Promise.all([
          rest('lessons?select=id,title,subject_id&title=ilike.' + like + '&limit=8'),
          rest('questions?select=id,q,lesson_id&q=ilike.' + like + '&limit=8'),
          rest('files?select=id,title,subject_id&title=ilike.' + like + '&limit=8')
        ]).then(function (r) {
          var out = [];
          (r[0] || []).forEach(function (x) { out.push({ kind: 'lesson', id: x.id, title: x.title, sub: x.subject_id }); });
          (r[1] || []).forEach(function (x) { out.push({ kind: 'question', id: x.id, title: x.q, sub: x.lesson_id }); });
          (r[2] || []).forEach(function (x) { out.push({ kind: 'file', id: x.id, title: x.title, sub: x.subject_id }); });
          return out;
        });
      }
    },

    /* ------------------------------------------------------------------ الأدمن --- */
    admin: {
      stats: function () {
        var head = { method: 'HEAD', prefer: 'count=exact' };
        return Promise.all([
          rest('subjects?select=id', head), rest('lessons?select=id', head),
          rest('questions?select=id', head), rest('files?select=id', head),
          rest('messages?select=id', head), rest('profiles?select=id&role=eq.student', head),
          rest('mutes?select=user_id')
        ]).then(function (r) {
          var n = function (i) { return (r[i] && r[i].count) || 0; };
          return {
            subjects: n(0), lessons: n(1), questions: n(2), files: n(3),
            messages: n(4), students: n(5), mutes: (r[6] || []).length
          };
        });
      },
      users: function () {
        return rest('profiles?select=id,display,points&role=eq.student&order=points.desc').then(function (rows) {
          return (rows || []).map(function (p) {
            return { id: p.id, name: p.display, points: p.points, muted: !!state.mutes[p.display] };
          });
        });
      }
    },

    /* ------------------------------------------------------------------ المزامنة --- */
    sync: {
      state: function () {
        return Promise.resolve({ online: navigator.onLine, pending: 0 });
      },
      flush: function () { return Promise.resolve(0); }
    },

    /* داخلية */
    _state: state,
    _setState: function (s) { Object.assign(state, s || {}); }
  };

  global.DB = DB;
})(typeof window !== 'undefined' ? window : globalThis);
