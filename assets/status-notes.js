/* ============================================================================
   status-notes.js — طبقة توضيح مستقلة (ملف جديد)
   هدفها حاجة واحدة: أي حاجة في الواجهة لسه بيانات تجريبية أو مش موصولة
   بخدمة حقيقية، تبان واضحة ومكتوب عليها. مفيش أي تعديل على منطق التطبيق،
   ولا على الطريقة اللي الشاشات بترسم بيها — بس نصوص توضيحية بتتحط فوق.
   ========================================================================== */
(function () {
  'use strict';

  var NOTES = {
    honor: {
      kind: 'demo',
      html: '<b>بيانات تجريبية.</b> الأسماء والنقاط والترتيب في اللوحة محاكاة للعرض ' +
            '— مش نتايج طلبة حقيقيين، ولسه مفيش سيرفر بيربط النقاط بحساب حقيقي.'
    },
    chat: {
      kind: 'local',
      html: '<b>الشات لسه مش موصول بسيرفر.</b> الرسائل بتتخزن على الجهاز ده بس ' +
            'ومش بتوصل لباقي الطلبة، والمرفقات مش مرفوعة على أي تخزين.'
    },
    admin: {
      kind: 'local',
      html: '<b>لوحة الأدمن شغالة على النسخة المحلية بس.</b> الحذف والكتم مش بيأثروا ' +
            'على حسابات الطلبة الحقيقية ولا على التطبيق القديم.'
    }
  };

  var FLAGGED_NAV = { chat: 1, honor: 1 };

  var STATUS_OK = [
    'تسجيل الدخول بحساب محلي على الجهاز',
    'الرئيسية والمواد والدروس والملازم',
    'الأسئلة والتصحيح والنقاط على الجهاز',
    'البحث الفوري في المحتوى',
    'الوضع النهاري والليلي محفوظ',
    'الأوفلاين مع طابور للمزامنة'
  ];

  var STATUS_NO = [
    '<b>الشات المشترك</b> — مش موصول بسيرفر، الرسائل محلية بس',
    '<b>لوحة الشرف والنقاط</b> — الأسماء والدرجات بيانات تجريبية',
    '<b>لوحة الأدمن</b> — بتتحكم في النسخة المحلية بس',
    '<b>رفع الصور والملفات</b> — مفيش تخزين حقيقي لسه',
    '<b>حسابات الطلبة الحقيقية</b> — مفيش قاعدة بيانات موصولة لسه'
  ];

  var cardBuilt = false;

  function noteEl(kind, html) {
    var d = document.createElement('div');
    d.className = 'vs-note ' + kind;
    d.setAttribute('data-vs', '1');
    d.innerHTML = '<span class="vs-dot" aria-hidden="true"></span><span>' + html + '</span>';
    return d;
  }

  function statusCard() {
    var d = document.createElement('div');
    d.className = 'card pad vs-card';
    d.setAttribute('data-vs', '1');
    var ok = STATUS_OK.map(function (t) {
      return '<div class="vs-line ok"><span class="vs-mark">✓</span><span class="vs-txt">' + t + '</span></div>';
    }).join('');
    var no = STATUS_NO.map(function (t) {
      return '<div class="vs-line no"><span class="vs-mark">!</span><span class="vs-txt">' + t + '</span></div>';
    }).join('');
    d.innerHTML =
      '<h2>حالة النسخة</h2>' +
      '<div class="vs-sub">نسخة تجريبية للعرض — إيه اللي شغال فعلاً وإيه اللي لسه مش موصول.</div>' +
      '<div class="small gold" style="margin:2px 0 4px">شغال فعلاً</div>' + ok +
      '<div class="small gold" style="margin:10px 0 4px">لسه مش موصول بخدمة حقيقية</div>' + no;
    return d;
  }

  var lastScreen = null;
  var lastMsgCount = -1;

  function decorate() {
    var view = document.getElementById('view');
    var chrome = document.getElementById('chrome');
    if (!view) return;

    // 0) أي شاشة جديدة تفتح من أولها، والشات يفتح على آخر رسالة
    var scr = view.getAttribute('data-screen') || '';
    if (scr !== lastScreen) {
      lastScreen = scr;
      lastMsgCount = -1;
      if (scr !== 'chat') {
        view.scrollTop = 0;
      } else {
        var toBottom = function () {
          if ((view.getAttribute('data-screen') || '') !== 'chat') return;
          var w = view.querySelector('.chatwrap');
          if (w) w.scrollTop = w.scrollHeight;
        };
        toBottom();
        setTimeout(toBottom, 120);
        setTimeout(toBottom, 400);
      }
    }
    if (scr === 'chat') {
      var wrap = view.querySelector('.chatwrap');
      var count = view.querySelectorAll('.msg').length;
      if (wrap) {
        var nearBottom = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 300;
        if (count !== lastMsgCount && (lastMsgCount === -1 || nearBottom)) {
          var toEnd = function () {
            var w = view.querySelector('.chatwrap');
            if (w) w.scrollTop = w.scrollHeight;
          };
          toEnd();
          setTimeout(toEnd, 80);
          setTimeout(toEnd, 260);
        }
      }
      lastMsgCount = count;
    }

    // 1) تنبيه أعلى الشاشة
    var screen = view.getAttribute('data-screen') || '';
    var conf = NOTES[screen];
    var existing = view.querySelector(':scope > .vs-note');
    if (conf) {
      if (!existing || existing.getAttribute('data-vs-kind') !== screen) {
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
        var el = noteEl(conf.kind, conf.html);
        el.setAttribute('data-vs-kind', screen);
        view.insertBefore(el, view.firstChild);
      }
    } else if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    // 2) كارت حالة النسخة في شاشة «حسابي»
    var card = view.querySelector(':scope > .vs-card');
    if (screen === 'account') {
      if (!card) {
        var c = statusCard();
        var first = view.querySelector(':scope > .card');
        if (first && first.parentNode) first.parentNode.insertBefore(c, first.nextSibling);
        else view.appendChild(c);
      }
    } else if (card && card.parentNode) {
      card.parentNode.removeChild(card);
    }

    // 3) توضيح إن «متصل» في الشات معناها إن النت شغال، مش إن الشات موصول بسيرفر
    if (screen === 'chat') {
      var chips = view.querySelectorAll('.chip');
      for (var j = 0; j < chips.length; j++) {
        if (chips[j].textContent.trim() === 'متصل' && !chips[j].getAttribute('data-vs-txt')) {
          chips[j].setAttribute('data-vs-txt', '1');
          chips[j].textContent = 'متصل بالإنترنت';
        }
      }
    }

    // 4) نقطة على عناصر الشريط السفلي اللي لسه مش موصولة
    if (chrome) {
      var links = chrome.querySelectorAll('.nav a[href]');
      for (var i = 0; i < links.length; i++) {
        var id = (links[i].getAttribute('href') || '').replace(/^#\//, '');
        var flagged = !!FLAGGED_NAV[id];
        if (flagged && !links[i].classList.contains('vs-flag')) {
          links[i].classList.add('vs-flag');
          links[i].setAttribute('title', 'لسه مش موصول بخدمة حقيقية');
        } else if (!flagged && links[i].classList.contains('vs-flag')) {
          links[i].classList.remove('vs-flag');
          links[i].removeAttribute('title');
        }
      }
    }
    cardBuilt = true;
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    var run = function () { queued = false; try { decorate(); } catch (e) {} };
    if (window.requestAnimationFrame) requestAnimationFrame(run); else setTimeout(run, 16);
  }

  function start() {
    var app = document.getElementById('app');
    if (!app || !window.MutationObserver) { schedule(); return; }
    new MutationObserver(schedule).observe(app, { childList: true, subtree: true });
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
