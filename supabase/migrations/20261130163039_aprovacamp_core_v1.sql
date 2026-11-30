begin;
create table public.tracks (
 id text primary key, title text not null, description text not null default ''
);
insert into public.tracks(id,title,description) values
('comum','Trilha compartilhada','Português geral, pedagogia, legislação e conteúdos variáveis'),
('ciencias','Ciências','Ciências da natureza e ensino de Ciências'),
('portugues','Português específico','Linguística, literatura e didática'),
('ingles','Inglês específico','Reading, grammar in use e didática');
create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(display_name) between 1 and 60),
 pathway text not null check(pathway in ('ciencias','linguagens')),
 daily_goal smallint not null default 10 check(daily_goal between 1 and 100),
 created_at timestamptz not null default now()
);
create table public.questions (
 id text primary key,
 track_id text not null references public.tracks(id),
 topic text not null,
 competency text not null,
 difficulty smallint not null check(difficulty between 1 and 5),
 prompt text not null,
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options)=5),
 correct_index smallint not null check(correct_index between 0 and 4),
 feedback jsonb not null check(jsonb_typeof(feedback)='array' and jsonb_array_length(feedback)=5),
 origin text not null default 'autoral' check(origin in ('autoral','historica','comparavel')),
 target_board text not null default 'FCC',
 source_ref text not null,
 source_url text,
 normative_status text not null default 'nao_aplicavel' check(normative_status in ('nao_aplicavel','vigente','revisar','superada','historica')),
 version integer not null default 1 check(version>0),
 reviewed_at date,
 published boolean not null default false
);
create index questions_track_idx on public.questions(track_id);
create table public.attempts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 question_id text not null references public.questions(id),
 question_version integer not null check(question_version>0),
 chosen_index smallint not null check(chosen_index between 0 and 4),
 confidence smallint check(confidence between 1 and 5),
 duration_ms integer check(duration_ms between 0 and 86400000),
 mode text not null check(mode in ('daily','review','errors','track','diagnostic','simulation')),
 created_at timestamptz not null default now()
);
create index attempts_user_time_idx on public.attempts(user_id,created_at);
create index attempts_question_idx on public.attempts(question_id);
alter table public.tracks enable row level security;
alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
revoke all on public.tracks,public.profiles,public.questions,public.attempts from public,anon,authenticated;
grant select on public.tracks,public.questions to authenticated;
grant select,insert on public.profiles to authenticated;
grant update(display_name,pathway,daily_goal) on public.profiles to authenticated;
grant select,insert on public.attempts to authenticated;
create policy tracks_read on public.tracks for select to authenticated using (true);
create policy profiles_read on public.profiles for select to authenticated using ((select auth.uid())=user_id);
create policy profiles_insert on public.profiles for insert to authenticated with check ((select auth.uid())=user_id);
create policy profiles_update on public.profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy questions_read on public.questions for select to authenticated using (published);
create policy attempts_read on public.attempts for select to authenticated using ((select auth.uid())=user_id);
create policy attempts_insert on public.attempts for insert to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.questions q where q.id=question_id and q.version=question_version and q.published));
commit;
