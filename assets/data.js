/* ============================================================================
   data.js — طبقة البيانات (Data Layer) الوحيدة في التطبيق
   ----------------------------------------------------------------------------
   كل الشاشات بتكلّم DB بس. مفيش أي شاشة بتعرف حاجة عن التخزين ولا عن السيرفر.
   النسخة الحالية: بيانات محلية (IndexedDB) — بتشتغل أوفلاين بالكامل.
   الخطوة الجاية: نستبدل جسم الدوال دي بنداءات Supabase، من غير ما نلمس الشاشات.
   كل دالة مكتوب فوقها النداء اللي هيتحول له في Supabase.
   ========================================================================== */
(function (global) {
  'use strict';

  var DB_NAME = 'tott', DB_VER = 1;
  var idb = null;

  /* ------------------------------ أدوات داخلية ------------------------------ */
  function openIdb() {
    return new Promise(function (resolve) {
      if (!global.indexedDB) return resolve(null);
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var d = req.result;
        ['kv', 'chat', 'queue'].forEach(function (name) {
          if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath: 'k' });
        });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
    });
  }

  function tx(store, mode) {
    if (!idb) return null;
    return idb.transaction(store, mode || 'readonly').objectStore(store);
  }

  function get(store, key) {
    return new Promise(function (resolve) {
      var s = tx(store);
      if (!s) return resolve(null);
      var r = s.get(key);
      r.onsuccess = function () { resolve(r.result ? r.result.v : null); };
      r.onerror = function () { resolve(null); };
    });
  }

  function put(store, key, v) {
    return new Promise(function (resolve) {
      var s = tx(store, 'readwrite');
      if (!s) return resolve(false);
      var r = s.put({ k: key, v: v });
      r.onsuccess = function () { resolve(true); };
      r.onerror = function () { resolve(false); };
    });
  }

  function del(store, key) {
    return new Promise(function (resolve) {
      var s = tx(store, 'readwrite');
      if (!s) return resolve(false);
      var r = s.delete(key);
      r.onsuccess = function () { resolve(true); };
      r.onerror = function () { resolve(false); };
    });
  }

  function all(store) {
    return new Promise(function (resolve) {
      var s = tx(store);
      if (!s) return resolve([]);
      var r = s.getAll();
      r.onsuccess = function () { resolve((r.result || []).map(function (x) { return x.v; })); };
      r.onerror = function () { resolve([]); };
    });
  }

  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function nowISO() { return new Date().toISOString(); }

  /* ================================ بيانات المحتوى ============================
     المحتوى التجريبي للعرض. في النسخة النهائية بييجي من السيرفر (Supabase).
     ========================================================================== */
  var SUBJECTS = [
    { id: 'adult', name: 'تمريض بالغين نظري', short: 'بالغين', icon: '🫁', color: '#e6b866',
      desc: 'التنفسي والقلب والغدد والأورام — زيتونة وأسئلة لكل يونت.' },
    { id: 'it', name: 'تكنولوجيا المعلومات', short: 'IT', icon: '💻', color: '#7aa2f7',
      desc: 'NUR317 — ٦ محاضرات، تعاريف وأسئلة صح/غلط.' },
    { id: 'comm', name: 'التواصل', short: 'التواصل', icon: '🗣️', color: '#69c9a5',
      desc: 'NUR215 — مهارات الاتصال العلاجي والاستماع.' }
  ];

  var LESSONS = [
    { id: 'adult-resp', subject: 'adult', title: 'الجهاز التنفسي', kind: 'زيتونة + أسئلة', mins: 12,
      body: [
        'الوظيفة الأساسية للجهاز التنفسي هي تبادل الغازات: الأكسجين يدخل والثاني أكسيد الكربون يخرج.',
        'المجرى الهوائي العلوي: الأنف والبلعوم والحنجرة. السفلي: القصبة والشعب والحويصلات.',
        'الحويصلات الهوائية هي مكان تبادل الغازات، وجدارها رقيق جدًا وبها شعيرات دموية كتيرة.',
        'الحجاب الحاجز هو العضلة الأساسية في الشهيق، وبيتحرك لتحت ويزود حجم الصدر.',
        'الممرضة بتراقب معدل التنفس الطبيعي للبالغ: من ١٢ لـ ٢٠ نفس في الدقيقة.',
        'أي تغيّر في لون الشفايف أو الارتباك ممكن يكون أول علامة على نقص الأكسجين.'
      ] },
    { id: 'adult-cardiac', subject: 'adult', title: 'القلب والأوعية', kind: 'زيتونة + أسئلة', mins: 10,
      body: [
        'القلب أربع حجرات: أذينان وبطينان، ووظيفته ضخ الدم لكل الجسم.',
        'الصمام الميترالي بين الأذين الأيسر والبطين الأيسر، والصمام ثلاثي الشرفات في الناحية اليمين.',
        'النبض الطبيعي للبالغ من ٦٠ لـ ١٠٠ نبضة في الدقيقة.',
        'الذبحة الصدرية ألم في الصدر بيزيد مع المجهود وبيقل بالراحة.',
        'قياس ضغط الدم: الانقباضي فوق الانبساطي، والطبيعي حوالي ١٢٠/٨٠.'
      ] },
    { id: 'it-intro', subject: 'it', title: 'مقدمة في الحاسوب', kind: 'زيتونة + أسئلة', mins: 8,
      body: [
        'الحاسوب نظام بيتكوّن من Hardware (المكونات المادية) و Software (البرامج).',
        'وحدة المعالجة المركزية (CPU) هي عقل الجهاز، وبتحوّل الأوامر لعمليات.',
        'الذاكرة العشوائية RAM مؤقتة وبتتمسح لما الجهاز يقفل، أما التخزين فبيفضل.',
        'نظام التشغيل برنامج بيدير المكونات ويشغّل باقي البرامج.',
        'البت أصغر وحدة بيانات، و٨ بت = بايت واحد.'
      ] },
    { id: 'it-net', subject: 'it', title: 'الشبكات والإنترنت', kind: 'زيتونة + أسئلة', mins: 9,
      body: [
        'الشبكة هي اتصال بين جهازين أو أكتر لتبادل البيانات.',
        'الـ IP Address عنوان رقمي بيميّز كل جهاز على الشبكة.',
        'الـ DNS بيحوّل اسم الموقع لحاجة الجهاز يفهمها (عنوان IP).',
        'الـ HTTP بروتوكول نقل صفحات الويب، والـ HTTPS نسخة مشفّرة منه.',
        'الراوتر بيوصّل الشبكة المحلية بالإنترنت.'
      ] },
    { id: 'comm-thera', subject: 'comm', title: 'الاتصال العلاجي', kind: 'زيتونة + أسئلة', mins: 11,
      body: [
        'الاتصال العلاجي هدفه مصلحة المريض، مش مجرد كلام.',
        'الاستماع النشط معناه تركيز كامل مع المريض وإشارات لفظية وغير لفظية إنك متابع.',
        'الأسئلة المفتوحة بتشجّع المريض يتكلم، والمغلقة بتحدد إجابة قصيرة.',
        'التعاطف (Empathy) إنك تفهم إحساس المريض، مش إنك تحكي له تجربتك.',
        'احترام الخصوصية والسرية أساس الثقة بين المريض والممرضة.'
      ] },
    { id: 'comm-listen', subject: 'comm', title: 'مهارات الاستماع', kind: 'زيتونة + أسئلة', mins: 7,
      body: [
        'الاستماع مهارة بتتحسّن بالتدريب، مش حاجة بنتولد بيها.',
        'من عوائق الاستماع: المقاطعة، والتسرّع في الحكم، والانشغال بحاجة تانية.',
        'إعادة صياغة كلام المريض بتأكد له إنك فهمته صح.',
        'لغة الجسد (نظرة العين، وضع الجسم) بتأثر في الرسالة أكتر من الكلام نفسه.',
        'الصمت المناسب في وقته بيدي المريض مساحة يفكر ويعبّر.'
      ] }
  ];

  var QUESTIONS = [
    { id: 'q1', lesson: 'adult-resp', q: 'فين بيحصل تبادل الغازات في الجهاز التنفسي؟',
      o: ['القصبة الهوائية', 'الحويصلات الهوائية', 'الحنجرة', 'الأنف'], a: 1,
      e: 'الحويصلات الهوائية جدارها رقيق وبها شعيرات دموية، ودي مكان تبادل الغازات.' },
    { id: 'q2', lesson: 'adult-resp', q: 'إيه العضلة الأساسية في عملية الشهيق؟',
      o: ['عضلات البطن', 'الحجاب الحاجز', 'عضلات الرقبة', 'عضلة القلب'], a: 1,
      e: 'الحجاب الحاجز بيتحرك لتحت ويزود حجم الصدر في الشهيق.' },
    { id: 'q3', lesson: 'adult-resp', q: 'معدل التنفس الطبيعي للبالغ في الدقيقة؟',
      o: ['٦ لـ ١٠', '١٢ لـ ٢٠', '٢٥ لـ ٣٠', '٣٥ لـ ٤٠'], a: 1,
      e: 'المعدل الطبيعي من ١٢ لـ ٢٠ نفس في الدقيقة.' },
    { id: 'q4', lesson: 'adult-resp', q: 'أول علامة ممكن تلاحظها الممرضة على نقص الأكسجين؟',
      o: ['ارتفاع درجة الحرارة', 'تغيّر لون الشفايف والارتباك', 'زيادة الوزن', 'جفاف الجلد'], a: 1,
      e: 'تغيّر لون الشفايف (زرقة) والارتباك من أوائل علامات نقص الأكسجين.' },
    { id: 'q5', lesson: 'adult-resp', q: 'المجرى الهوائي السفلي بيشمل:',
      o: ['الأنف والبلعوم', 'القصبة والشعب والحويصلات', 'الحنجرة بس', 'البلعوم بس'], a: 1,
      e: 'العلوي: أنف وبلعوم وحنجرة. السفلي: قصبة وشعب وحويصلات.' },
    { id: 'q6', lesson: 'adult-resp', q: 'وظيفة الجهاز التنفسي الأساسية؟',
      o: ['هضم الطعام', 'تبادل الغازات', 'تنقية الدم من السموم', 'إنتاج الهرمونات'], a: 1,
      e: 'الأكسجين يدخل والثاني أكسيد الكربون يخرج — تبادل الغازات.' },

    { id: 'q7', lesson: 'adult-cardiac', q: 'الصمام الميترالي بيفصل بين إيه؟',
      o: ['الأذين الأيمن والبطين الأيمن', 'الأذين الأيسر والبطين الأيسر', 'الأذينين', 'البطينين'], a: 1,
      e: 'الميترالي في الناحية اليسرى بين الأذين والبطين. الثلاثي الشرفات في اليمين.' },
    { id: 'q8', lesson: 'adult-cardiac', q: 'النبض الطبيعي للبالغ؟',
      o: ['٣٠ لـ ٥٠', '٦٠ لـ ١٠٠', '١١٠ لـ ١٤٠', '١٥٠ لـ ١٨٠'], a: 1,
      e: 'من ٦٠ لـ ١٠٠ نبضة في الدقيقة.' },
    { id: 'q9', lesson: 'adult-cardiac', q: 'ألم الذبحة الصدرية بيزيد إمتى؟',
      o: ['بالراحة', 'بالمجهود', 'بالنوم', 'بالصيام'], a: 1,
      e: 'بيزيد مع المجهود وبيقل بالراحة.' },
    { id: 'q10', lesson: 'adult-cardiac', q: 'عدد حجرات القلب؟',
      o: ['حجرتين', 'ثلاثة', 'أربعة', 'خمسة'], a: 2,
      e: 'أذينان وبطينان = أربع حجرات.' },
    { id: 'q11', lesson: 'adult-cardiac', q: 'الضغط الطبيعي تقريبًا؟',
      o: ['٨٠/٥٠', '١٢٠/٨٠', '١٦٠/١٠٠', '١٤٠/٩٥'], a: 1,
      e: 'حوالي ١٢٠/٨٠ للبالغ.' },

    { id: 'q12', lesson: 'it-intro', q: 'إيه اللي بيتكوّن منه الحاسوب؟',
      o: ['Hardware بس', 'Software بس', 'Hardware و Software', 'شاشة وكيبورد بس'], a: 2,
      e: 'نظام كامل = مكونات مادية + برامج.' },
    { id: 'q13', lesson: 'it-intro', q: 'الذاكرة اللي بتتمسح لما الجهاز يقفل؟',
      o: ['Hard Disk', 'RAM', 'Flash', 'CD'], a: 1,
      e: 'RAM مؤقتة. التخزين بيفضل.' },
    { id: 'q14', lesson: 'it-intro', q: '٨ بت = كام بايت؟',
      o: ['١', '٢', '٨', '١٦'], a: 0,
      e: '٨ بت = بايت واحد.' },
    { id: 'q15', lesson: 'it-intro', q: 'مين بيدير مكونات الجهاز ويشغّل البرامج؟',
      o: ['نظام التشغيل', 'المعالج', 'الرام', 'الشاشة'], a: 0,
      e: 'نظام التشغيل هو الوسيط بين المستخدم والمكونات.' },
    { id: 'q16', lesson: 'it-intro', q: 'وحدة المعالجة المركزية بتنفّذ إيه؟',
      o: ['تخزين دائم', 'تحويل الأوامر لعمليات', 'عرض الصور', 'الاتصال بالإنترنت'], a: 1,
      e: 'CPU عقل الجهاز وبيتنفّذ فيها الأوامر.' },

    { id: 'q17', lesson: 'it-net', q: 'الـ DNS بيعمل إيه؟',
      o: ['بيشفّر البيانات', 'بيحوّل اسم الموقع لعنوان IP', 'بيوصل الراوتر بالكهربا', 'بيمنع الفيروسات'], a: 1,
      e: 'DNS = دفتر العناوين: اسم الموقع ← IP.' },
    { id: 'q18', lesson: 'it-net', q: 'الفرق الأساسي بين HTTP و HTTPS؟',
      o: ['مفيش فرق', 'HTTPS مشفّر', 'HTTPS أسرع بس', 'HTTP للصور بس'], a: 1,
      e: 'HTTPS نسخة مشفّرة من HTTP.' },
    { id: 'q19', lesson: 'it-net', q: 'الـ IP Address بيعمل إيه؟',
      o: ['بيميّز الجهاز على الشبكة', 'بيحفظ الملفات', 'بيشحن البطارية', 'بيطبع'], a: 0,
      e: 'عنوان رقمي لكل جهاز على الشبكة.' },
    { id: 'q20', lesson: 'it-net', q: 'الراوتر وظيفته؟',
      o: ['تخزين الملفات', 'توصيل الشبكة المحلية بالإنترنت', 'تصوير الشاشة', 'شحن الموبايل'], a: 1,
      e: 'بيربط شبكتك بالإنترنت ويوزّع الاتصال.' },
    { id: 'q21', lesson: 'it-net', q: 'الشبكة هي:',
      o: ['برنامج', 'اتصال بين جهازين أو أكتر لتبادل البيانات', 'نوع شاشة', 'كابل كهرباء'], a: 1,
      e: 'أي اتصال بين أجهزة لتبادل البيانات = شبكة.' },

    { id: 'q22', lesson: 'comm-thera', q: 'الاستماع النشط معناه؟',
      o: ['تسمع وتعمل حاجة تانية', 'تركيز كامل مع المريض ومتابعة كلامه', 'تكتب كل كلمة', 'تسأل أسئلة مغلقة بس'], a: 1,
      e: 'تركيز كامل + إشارات لفظية وغير لفظية إنك متابع.' },
    { id: 'q23', lesson: 'comm-thera', q: 'السؤال المفتوح بيفيد إمتى؟',
      o: ['لما عايز إجابة قصيرة', 'لما عايز المريض يتكلم ويشرح', 'لما مستعجل', 'لما بتقيس الضغط'], a: 1,
      e: 'المفتوح بيشجّع الكلام، والمغلق بيحدد إجابة قصيرة.' },
    { id: 'q24', lesson: 'comm-thera', q: 'التعاطف (Empathy) معناه؟',
      o: ['تحكي له تجربتك', 'تفهم إحساسه وتعبّر عن ده', 'توعده إنه هيخف', 'تغيّر الموضوع'], a: 1,
      e: 'تفهم إحساس المريض، مش تحكي تجربتك.' },
    { id: 'q25', lesson: 'comm-thera', q: 'السرية في الاتصال العلاجي:',
      o: ['اختيارية', 'أساس الثقة', 'مش مهمة', 'للأطباء بس'], a: 1,
      e: 'احترام الخصوصية والسرية أساس ثقة المريض.' },
    { id: 'q26', lesson: 'comm-thera', q: 'هدف الاتصال العلاجي؟',
      o: ['قضاء الوقت', 'مصلحة المريض', 'تسجيل بيانات بس', 'إنهاء الشغل بسرعة'], a: 1,
      e: 'الهدف مصلحة المريض مش مجرد كلام.' },

    { id: 'q27', lesson: 'comm-listen', q: 'الاستماع مهارة:',
      o: ['بنتولد بيها', 'بتتحسّن بالتدريب', 'مش مهمة', 'للأطباء بس'], a: 1,
      e: 'مهارة بتتحسّن بالتدريب.' },
    { id: 'q28', lesson: 'comm-listen', q: 'من عوائق الاستماع:',
      o: ['المقاطعة والتسرّع في الحكم', 'السؤال المفتوح', 'الصمت المناسب', 'إعادة الصياغة'], a: 0,
      e: 'المقاطعة والحكم السريع والانشغال بيمنعوا الاستماع.' },
    { id: 'q29', lesson: 'comm-listen', q: 'إعادة صياغة كلام المريض بتفيد إنها:',
      o: ['بتطوّل الوقت', 'بتأكد له إنك فهمته صح', 'بتغيّر الموضوع', 'بتلغيه'], a: 1,
      e: 'بتأكد للمريض إنك فهمت.' },
    { id: 'q30', lesson: 'comm-listen', q: 'الصمت المناسب في وقته:',
      o: ['غلط دايمًا', 'بيدي المريض مساحة يفكر', 'بيضايق المريض', 'ممنوع'], a: 1,
      e: 'بيدي مساحة للتفكير والتعبير.' }
  ];

  var FILES = [
    { id: 'f1', subject: 'adult', title: 'زيتونة الجهاز التنفسي', type: 'ملزمة', size: '١٢ صفحة',
      body: 'ملزمة مختصرة للجهاز التنفسي: الوظيفة، المجرى العلوي والسفلي، الحويصلات، ومعدلات التنفس. (محتوى تجريبي للمرحلة ١)' },
    { id: 'f2', subject: 'it', title: 'تكنولوجيا المعلومات — محاضرة ١', type: 'ملزمة', size: '٨ صفحات',
      body: 'تعريف الحاسوب ومكوناته، وحدات الإدخال والإخراج، والفرق بين RAM والتخزين. (محتوى تجريبي للمرحلة ١)' },
    { id: 'f3', subject: 'comm', title: 'مهارات التواصل — ملخص', type: 'ملزمة', size: '١٠ صفحات',
      body: 'الاتصال العلاجي، أنواع الأسئلة، عوائق الاستماع، ولغة الجسد. (محتوى تجريبي للمرحلة ١)' }
  ];

  var SEED_CHAT = [
    { id: 'c1', user: 'مريم', text: 'حد عنده زتونة القلب؟', ts: '2026-12-21T20:10:00Z', status: 'sent' },
    { id: 'c2', user: 'يوسف', text: 'موجودة في قسم بالغين، الدرس التاني', ts: '2026-12-21T20:12:00Z', status: 'sent', replyTo: 'c1' },
    { id: 'c3', user: 'مصطفى', text: 'أسئلة التواصل الجديدة اتنزلت، جربوها وقولولي رأيكم.', ts: '2026-12-21T21:05:00Z', status: 'sent', admin: true },
    { id: 'c4', user: 'أحمد', text: 'تمام يا هندسة، جربتها كلها صح', ts: '2026-12-21T21:20:00Z', status: 'sent', replyTo: 'c3' }
  ];

  var SEED_HONOR = [
    { user: 'مريم', points: 940, streak: 12 },
    { user: 'أحمد', points: 870, streak: 9 },
    { user: 'يوسف', points: 815, streak: 7 },
    { user: 'سلمى', points: 690, streak: 5 },
    { user: 'كريم', points: 640, streak: 4 },
    { user: 'نور', points: 560, streak: 3 },
    { user: 'زياد', points: 480, streak: 2 },
    { user: 'هبة', points: 410, streak: 1 }
  ];

  /* ================================ حالة داخلية ============================== */
  var state = { profile: null, progress: {}, opened: {}, mutes: {}, online: true };
  var listeners = [];

  function emit(evt) { for (var i = 0; i < listeners.length; i++) { try { listeners[i](evt); } catch (e) {} } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* بحث عربي مبسّط: بيشيل التشكيل ويوحّد الألف والياء والتاء المربوطة */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .toLowerCase().trim();
  }

  /* ================================== DB ==================================== */
  var DB = {
    version: '1.0.0-phase1',
    on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },

    /* ---------------------------------------------------------------- init --- */
    /* Supabase: db.auth.getSession() + تحميل الكاش المحلي */
    init: function () {
      if (DB.ready) return DB.ready;
      DB.ready = openIdb().then(function (d) {
        idb = d;
        return Promise.all([
          get('kv', 'profile'), get('kv', 'progress'), get('kv', 'opened'), get('kv', 'mutes')
        ]);
      }).then(function (r) {
        state.profile = r[0] || null;
        state.progress = r[1] || {};
        state.opened = r[2] || {};
        state.mutes = r[3] || {};
        state.online = global.navigator ? global.navigator.onLine !== false : true;
        return all('chat');
      }).then(function (msgs) {
        if (!msgs.length) {
          return Promise.all(SEED_CHAT.map(function (m) { return put('chat', m.id, m); }));
        }
        return null;
      }).then(function () {
        if (global.addEventListener) {
          global.addEventListener('online', function () { state.online = true; DB.sync.flush(); emit('net'); });
          global.addEventListener('offline', function () { state.online = false; emit('net'); });
        }
        return true;
      });
      return DB.ready;
    },

    /* ---------------------------------------------------------------- auth --- */
    auth: {
      /* Supabase: supabase.auth.getUser() */
      me: function () { return state.profile; },
      /* Supabase: supabase.auth.signInWithPassword({email, password}) */
      signIn: function (name, pass) {
        var n = String(name || '').trim();
        if (n.length < 2) return Promise.reject(new Error('الاسم قصير جدًا'));
        var p = { id: 'u-' + norm(n).replace(/\s+/g, '-'), name: n, admin: false, joined: nowISO(), points: 0 };
        if (state.profile && state.profile.id === p.id) p.points = state.profile.points || 0;
        state.profile = p;
        return put('kv', 'profile', p).then(function () { emit('auth'); return p; });
      },
      /* دخول أدمن للتجربة: Supabase: role = 'admin' في جدول الملف الشخصي */
      signInAdmin: function () {
        var p = { id: 'u-admin', name: 'مصطفى', admin: true, joined: nowISO(), points: 0 };
        state.profile = p;
        return put('kv', 'profile', p).then(function () { emit('auth'); return p; });
      },
      signOut: function () {
        state.profile = null;
        return del('kv', 'profile').then(function () { emit('auth'); return true; });
      },
      isAdmin: function () { return !!(state.profile && state.profile.admin); },
      isIn: function () { return !!state.profile; }
    },

    /* ------------------------------------------------------------- content --- */
    subjects: {
      /* Supabase: supabase.from('subjects').select() */
      list: function () {
        return Promise.resolve(SUBJECTS.map(function (s) {
          var ls = LESSONS.filter(function (l) { return l.subject === s.id; });
          return Object.assign({}, s, {
            lessons: ls.length,
            files: FILES.filter(function (f) { return f.subject === s.id; }).length,
            questions: QUESTIONS.filter(function (q) {
              var l = LESSONS.filter(function (x) { return x.id === q.lesson; })[0];
              return l && l.subject === s.id;
            }).length
          });
        }));
      },
      get: function (id) { return Promise.resolve(SUBJECTS.filter(function (s) { return s.id === id; })[0] || null); }
    },

    lessons: {
      /* Supabase: supabase.from('lessons').select().eq('subject_id', id) */
      list: function (subjectId) {
        return Promise.resolve(LESSONS.filter(function (l) { return l.subject === subjectId; }).map(function (l) {
          var pr = state.progress[l.id] || {};
          return Object.assign({}, l, {
            questions: QUESTIONS.filter(function (q) { return q.lesson === l.id; }).length,
            answered: pr.answered || 0,
            done: !!pr.done
          });
        }));
      },
      get: function (id) {
        var l = LESSONS.filter(function (x) { return x.id === id; })[0];
        return Promise.resolve(l ? clone(l) : null);
      },
      /* فتح الدرس = بيتحفظ في الكاش المحلي فيفضل متاح أوفلاين */
      open: function (id) {
        state.opened['lesson:' + id] = nowISO();
        return put('kv', 'opened', state.opened);
      }
    },

    questions: {
      /* Supabase: supabase.from('questions').select().eq('lesson_id', id) */
      list: function (lessonId) {
        return Promise.resolve(QUESTIONS.filter(function (q) { return q.lesson === lessonId; }).map(function (q) {
          var pr = state.progress['q:' + q.id];
          return { id: q.id, q: q.q, o: q.o.slice(), answered: pr ? pr.pick : null, correct: pr ? !!pr.ok : null };
        }));
      },
      /* تصحيح محلي؛ Supabase: RPC submit_answer (التصحيح على السيرفر) */
      answer: function (questionId, pick) {
        var q = QUESTIONS.filter(function (x) { return x.id === questionId; })[0];
        if (!q) return Promise.reject(new Error('سؤال غير موجود'));
        var ok = pick === q.a;
        var first = !state.progress['q:' + questionId];
        state.progress['q:' + questionId] = { pick: pick, ok: ok, at: nowISO() };
        var lp = state.progress[q.lesson] || { answered: 0, correct: 0 };
        if (first) { lp.answered = (lp.answered || 0) + 1; lp.correct = (lp.correct || 0) + (ok ? 1 : 0); }
        var total = QUESTIONS.filter(function (x) { return x.lesson === q.lesson; }).length;
        lp.done = lp.answered >= total;
        lp.lastAt = nowISO();
        state.progress[q.lesson] = lp;
        if (first && ok && state.profile) state.profile.points = (state.profile.points || 0) + 10;
        return Promise.all([
          put('kv', 'progress', state.progress),
          state.profile ? put('kv', 'profile', state.profile) : null
        ]).then(function () {
          emit('progress');
          return { ok: ok, correct: q.a, explanation: q.e };
        });
      }
    },

    files: {
      /* Supabase: supabase.from('files').select().eq('subject_id', id) */
      list: function (subjectId) {
        return Promise.resolve(FILES.filter(function (f) { return !subjectId || f.subject === subjectId; }).map(function (f) {
          return Object.assign({}, f, { opened: !!state.opened['file:' + f.id] });
        }));
      },
      get: function (id) { return Promise.resolve(clone(FILES.filter(function (f) { return f.id === id; })[0] || null)); },
      open: function (id) {
        state.opened['file:' + id] = nowISO();
        return put('kv', 'opened', state.opened);
      }
    },

    /* ---------------------------------------------------------------- chat --- */
    chat: {
      /* Supabase: supabase.from('messages').select() + realtime subscribe */
      list: function () {
        return all('chat').then(function (msgs) {
          return msgs.sort(function (a, b) { return String(a.ts) < String(b.ts) ? -1 : 1; });
        });
      },
      /* Supabase: supabase.from('messages').insert() — لو أوفلاين بيدخل الطابور */
      send: function (payload) {
        if (!state.profile) return Promise.reject(new Error('لازم تدخل الأول'));
        var m = {
          id: uid('m'),
          user: state.profile.name,
          admin: !!state.profile.admin,
          text: String(payload.text || '').slice(0, 2000),
          replyTo: payload.replyTo || null,
          attachment: payload.attachment || null,
          ts: nowISO(),
          status: state.online ? 'sent' : 'pending'
        };
        if (!m.text && !m.attachment) return Promise.reject(new Error('الرسالة فاضية'));
        return put('chat', m.id, m).then(function () {
          if (!state.online) return put('queue', m.id, { id: m.id, at: m.ts });
          return null;
        }).then(function () { emit('chat'); return m; });
      },
      /* أدمن فقط — Supabase: RLS policy على role = admin */
      remove: function (id) {
        if (!DB.auth.isAdmin()) return Promise.reject(new Error('للأدمن بس'));
        return del('chat', id).then(function () { emit('chat'); return true; });
      },
      mute: function (user, on) {
        if (!DB.auth.isAdmin()) return Promise.reject(new Error('للأدمن بس'));
        if (on) state.mutes[user] = true; else delete state.mutes[user];
        return put('kv', 'mutes', state.mutes).then(function () { emit('chat'); return state.mutes; });
      },
      isMuted: function (user) { return !!state.mutes[user]; }
    },

    /* --------------------------------------------------------------- honor --- */
    honor: {
      /* Supabase: view leaderboard (نقاط مجمّعة) */
      top: function () {
        var list = SEED_HONOR.map(function (x) { return Object.assign({}, x); });
        if (state.profile && !state.profile.admin) {
          var me = list.filter(function (x) { return x.user === state.profile.name; })[0];
          if (!me) list.push({ user: state.profile.name, points: state.profile.points || 0, streak: 0 });
        }
        list.sort(function (a, b) { return b.points - a.points; });
        return Promise.resolve(list.map(function (x, i) {
          return Object.assign({}, x, { rank: i + 1, me: !!(state.profile && x.user === state.profile.name) });
        }));
      }
    },

    /* ------------------------------------------------------------ progress --- */
    progress: {
      summary: function () {
        var keys = Object.keys(state.progress).filter(function (k) { return k.indexOf('q:') === 0; });
        var correct = keys.filter(function (k) { return state.progress[k].ok; }).length;
        var lessonsDone = Object.keys(state.progress).filter(function (k) {
          return k.indexOf('q:') !== 0 && state.progress[k].done;
        }).length;
        return Promise.resolve({
          answered: keys.length, correct: correct, lessonsDone: lessonsDone,
          points: (state.profile && state.profile.points) || 0,
          opened: Object.keys(state.opened).length
        });
      }
    },

    /* --------------------------------------------------------------- search --- */
    search: {
      /* بحث فوري محلي. Supabase: full-text search على جدول lessons/questions */
      query: function (term) {
        var q = norm(term);
        if (q.length < 2) return Promise.resolve([]);
        var out = [];
        SUBJECTS.forEach(function (s) {
          if (norm(s.name + ' ' + s.short + ' ' + s.desc).indexOf(q) > -1) {
            out.push({ type: 'مادة', title: s.name, sub: s.desc, route: '#/subject/' + s.id });
          }
        });
        LESSONS.forEach(function (l) {
          var hay = norm(l.title + ' ' + l.body.join(' '));
          if (hay.indexOf(q) > -1) {
            var subj = SUBJECTS.filter(function (s) { return s.id === l.subject; })[0];
            out.push({ type: 'درس', title: l.title, sub: subj ? subj.name : '', route: '#/lesson/' + l.id });
          }
        });
        QUESTIONS.forEach(function (x) {
          if (norm(x.q + ' ' + x.o.join(' ') + ' ' + x.e).indexOf(q) > -1) {
            var l = LESSONS.filter(function (y) { return y.id === x.lesson; })[0];
            out.push({ type: 'سؤال', title: x.q, sub: l ? l.title : '', route: '#/quiz/' + x.lesson });
          }
        });
        FILES.forEach(function (f) {
          if (norm(f.title + ' ' + f.body).indexOf(q) > -1) {
            out.push({ type: 'ملزمة', title: f.title, sub: f.size, route: '#/file/' + f.id });
          }
        });
        return Promise.resolve(out.slice(0, 24));
      }
    },

    /* ---------------------------------------------------------------- admin --- */
    admin: {
      /* Supabase: استعلامات إحصائية (count) + إدارة المستخدمين */
      stats: function () {
        return all('chat').then(function (msgs) {
          return {
            subjects: SUBJECTS.length,
            lessons: LESSONS.length,
            questions: QUESTIONS.length,
            files: FILES.length,
            messages: msgs.length,
            pending: msgs.filter(function (m) { return m.status === 'pending'; }).length,
            students: SEED_HONOR.length,
            mutes: Object.keys(state.mutes).length
          };
        });
      },
      users: function () {
        return Promise.resolve(SEED_HONOR.map(function (x) {
          return { name: x.user, points: x.points, muted: !!state.mutes[x.user] };
        }));
      }
    },

    /* ----------------------------------------------------------------- sync --- */
    sync: {
      state: function () {
        return all('queue').then(function (q) {
          return { online: state.online, pending: q.length };
        });
      },
      /* لما النت يرجع: بنبعت اللي في الطابور. Supabase: upsert للرسائل pending */
      flush: function () {
        return all('queue').then(function (q) {
          if (!q.length) { emit('sync'); return 0; }
          return Promise.all(q.map(function (item) {
            return get('chat', item.id).then(function (m) {
              if (!m) return del('queue', item.id);
              m.status = 'sent';
              return put('chat', m.id, m).then(function () { return del('queue', item.id); });
            });
          })).then(function () { emit('sync'); emit('chat'); return q.length; });
        });
      }
    }
  };

  global.DB = DB;
})(typeof window !== 'undefined' ? window : globalThis);
