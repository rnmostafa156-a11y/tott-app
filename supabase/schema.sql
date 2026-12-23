-- ============================================================================
--  schema.sql — سكيما التطبيق الجديد «معاً إلى القمة» (المرحلة ٢)
--  مشروع سوبابيز جديد ومنفصل تمامًا عن مشروع التطبيق القديم.
--  التنفيذ: SQL Editor في مشروع سوبابيز الجديد → الصق الملف كله → Run.
--  ملاحظة: مفيش أي مفتاح ولا رابط في الملف. المفاتيح بتتحط في assets/db-config.js
--          (anon key بس — الـservice key ممنوع يدخل التطبيق).
-- ============================================================================

-- ---------------------------------------------------------------- الحسابات ---
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text unique not null check (char_length(username) between 2 and 40),
  display     text not null,
  role        text not null default 'student' check (role in ('student', 'admin')),
  points      int  not null default 0,
  streak      int  not null default 0,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);

-- --------------------------------------------------------------- المحتوى -----
create table if not exists public.subjects (
  id          text primary key,
  name        text not null,
  short       text,
  icon        text,
  sort        int  not null default 0,
  published   boolean not null default true
);

create table if not exists public.lessons (
  id          text primary key,
  subject_id  text not null references public.subjects (id) on delete cascade,
  title       text not null,
  body        text,
  minutes     int,
  sort        int  not null default 0,
  published   boolean not null default true
);
create index if not exists lessons_subject_idx on public.lessons (subject_id, sort);

create table if not exists public.questions (
  id          text primary key,
  lesson_id   text not null references public.lessons (id) on delete cascade,
  q           text not null,
  options     jsonb not null,            -- ["اختيار ١", "اختيار ٢", …]
  answer      int  not null,             -- فهرس الاختيار الصح
  explanation text,
  sort        int  not null default 0
);
create index if not exists questions_lesson_idx on public.questions (lesson_id, sort);

create table if not exists public.files (
  id          text primary key,
  subject_id  text not null references public.subjects (id) on delete cascade,
  title       text not null,
  size_label  text,
  storage_path text,                     -- مسار الملف في Supabase Storage
  published   boolean not null default true
);

-- ---------------------------------------------------------------- التقدّم ----
create table if not exists public.progress (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  question_id text not null references public.questions (id) on delete cascade,
  pick        int  not null,
  ok          boolean not null,
  first_ok    boolean not null default false,   -- أول إجابة صح = النقاط مرة واحدة
  at          timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.lesson_progress (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  lesson_id  text not null references public.lessons (id) on delete cascade,
  done       boolean not null default false,
  last_at    timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists public.file_opens (
  user_id   uuid not null references public.profiles (id) on delete cascade,
  file_id   text not null references public.files (id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (user_id, file_id)
);

-- ------------------------------------------------------------------ الشات ----
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  name        text not null,
  body        text,
  reply_to    uuid references public.messages (id) on delete set null,
  attachment  text,                      -- مسار المرفق في Storage
  att_name    text,
  status      text not null default 'sent' check (status in ('sent', 'deleted')),
  created_at  timestamptz not null default now()
);
create index if not exists messages_created_idx on public.messages (created_at desc);

create table if not exists public.mutes (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  muted_by   uuid references public.profiles (id) on delete set null,
  muted_at   timestamptz not null default now()
);

-- ------------------------------------------------------------- لوحة الشرف ----
create or replace view public.leaderboard as
  select p.id, p.display as name, p.points, p.streak,
         rank() over (order by p.points desc, p.created_at asc) as rank
  from public.profiles p
  where p.role = 'student';

-- ============================================================================
--  الصلاحيات (RLS) — كل طالب يشوف ويكتب بياناته هو بس
-- ============================================================================
alter table public.profiles        enable row level security;
alter table public.subjects        enable row level security;
alter table public.lessons         enable row level security;
alter table public.questions       enable row level security;
alter table public.files           enable row level security;
alter table public.progress        enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.file_opens      enable row level security;
alter table public.messages        enable row level security;
alter table public.mutes           enable row level security;

-- دالة مساعدة: هل المستخدم الحالي أدمن؟
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- الملف الشخصي
drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid() and role = 'student');

drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles
  for insert with check (id = auth.uid());

-- المحتوى: مقروء للكل، والكتابة للأدمن بس
do $$
declare t text;
begin
  foreach t in array array['subjects', 'lessons', 'questions', 'files'] loop
    execute format('drop policy if exists %I_read on public.%I', t, t);
    execute format('create policy %I_read on public.%I for select using (true)', t, t);
    execute format('drop policy if exists %I_write on public.%I', t, t);
    execute format('create policy %I_write on public.%I for all using (public.is_admin()) with check (public.is_admin())', t, t);
  end loop;
end $$;

-- تقدّم الطالب: بتاعه هو بس
do $$
declare t text;
begin
  foreach t in array array['progress', 'lesson_progress', 'file_opens'] loop
    execute format('drop policy if exists %I_own on public.%I', t, t);
    execute format('create policy %I_own on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
  end loop;
end $$;

-- الشات: الكل يقرأ، ويكتب باسمه هو، والأدمن يحذف/يكتم
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select using (true);

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages
  for insert with check (user_id = auth.uid() and not exists (
    select 1 from public.mutes m where m.user_id = auth.uid()
  ));

drop policy if exists messages_admin on public.messages;
create policy messages_admin on public.messages for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists mutes_read on public.mutes;
create policy mutes_read on public.mutes for select using (true);

drop policy if exists mutes_admin on public.mutes;
create policy mutes_admin on public.mutes for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
--  تصحيح الإجابة على السيرفر (عشان النقاط ما تتلعبش من المتصفح)
-- ============================================================================
create or replace function public.submit_answer(p_question text, p_pick int)
returns table (ok boolean, correct int, explanation text, points int)
language plpgsql security definer set search_path = public as $$
declare
  q public.questions;
  already boolean;
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select * into q from public.questions where id = p_question;
  if q.id is null then raise exception 'question not found'; end if;

  select exists (select 1 from public.progress p where p.user_id = uid and p.question_id = p_question) into already;

  insert into public.progress (user_id, question_id, pick, ok, first_ok)
  values (uid, p_question, p_pick, p_pick = q.answer, (not already) and p_pick = q.answer)
  on conflict (user_id, question_id) do update
    set pick = excluded.pick, ok = excluded.ok, at = now();

  if (not already) and p_pick = q.answer then
    update public.profiles set points = points + 10 where id = uid;
  end if;

  return query select (p_pick = q.answer), q.answer, q.explanation,
    (select pr.points from public.profiles pr where pr.id = uid);
end $$;

revoke all on function public.submit_answer(text, int) from public;
grant execute on function public.submit_answer(text, int) to authenticated;

-- ============================================================================
--  بذر البيانات: المواد والدروس والملازم (بدون أي بيانات طلبة حقيقية)
-- ============================================================================
insert into public.subjects (id, name, short, icon, sort) values
  ('adult', 'تمريض بالغين نظري', 'بالغين', 'stethoscope', 1),
  ('it',    'تكنولوجيا المعلومات', 'IT', 'monitor', 2),
  ('comm',  'التواصل', 'التواصل', 'chat', 3)
on conflict (id) do nothing;

-- الدروس والأسئلة والملازم بتترفع من لوحة الأدمن أو من ملف بذر منفصل،
-- عشان ما يبقاش فيه محتوى وهمي متسجل هنا كأنه حقيقي.
