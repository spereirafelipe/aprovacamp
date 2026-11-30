begin;
create table public.reward_catalog (
 id text primary key check(id ~ '^[a-z0-9_]{1,40}$'),
 title text not null, description text not null, rarity text not null check(rarity in ('base','uncommon','rare','epic','legendary')),
 glyph text not null check(glyph in ('compass','check','shield','flame','book','science','language','globe','crown','star')),
 metric text not null check(metric in ('distinct','correct','days','recovered','common_correct','science_correct','portuguese_correct','english_correct')),
 threshold integer not null check(threshold between 1 and 10000),
 pathway text not null default 'all' check(pathway in ('all','ciencias','linguagens')),
 sort_order integer not null unique
);
insert into public.reward_catalog(id,title,description,rarity,glyph,metric,threshold,pathway,sort_order) values
('first_step','Primeiro passo','Pratique 1 questão diferente.','base','compass','distinct',1,'all',1),
('first_correct','Primeiro acerto','Acerte 1 questão diferente.','base','check','correct',1,'all',2),
('explorer_10','Explorador','Pratique 10 questões diferentes.','uncommon','compass','distinct',10,'all',3),
('explorer_30','Cartógrafo','Pratique 30 questões diferentes.','rare','compass','distinct',30,'all',4),
('explorer_100','Horizontes','Pratique 100 questões diferentes.','legendary','crown','distinct',100,'all',5),
('rhythm_3','Ritmo','Estude em 3 dias distintos, não necessariamente seguidos.','base','flame','days',3,'all',6),
('rhythm_10','Constância','Estude em 10 dias distintos.','rare','flame','days',10,'all',7),
('rhythm_30','Jornada longa','Estude em 30 dias distintos.','epic','flame','days',30,'all',8),
('recovery_1','Virada de jogo','Acerte em outra data uma questão cuja tentativa anterior foi errada.','uncommon','shield','recovered',1,'all',9),
('recovery_3','Resiliência','Recupere 3 questões diferentes em outra data após um erro.','rare','shield','recovered',3,'all',10),
('common_5','Base sólida','Acerte 5 questões diferentes de conhecimentos comuns.','uncommon','book','common_correct',5,'all',11),
('science_5','Investigador','Acerte 5 questões diferentes de Ciências.','rare','science','science_correct',5,'ciencias',12),
('portuguese_5','Leitor crítico','Acerte 5 questões diferentes de Português específico.','rare','language','portuguese_correct',5,'linguagens',13),
('english_5','Beyond words','Acerte 5 questões diferentes de Inglês específico.','rare','globe','english_correct',5,'linguagens',14),
('correct_30','Repertório','Acerte 30 questões diferentes.','epic','star','correct',30,'all',15);
create table public.reward_awards (
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 reward_id text not null references public.reward_catalog(id),
 earned_at timestamptz not null default now(),
 primary key(user_id,reward_id)
);
create index reward_awards_reward_idx on public.reward_awards(reward_id);
create table public.reward_preferences (
 user_id uuid primary key references public.profiles(user_id) on delete cascade,
 theme text not null default 'midnight' check(theme in ('midnight','botanical','lavender')),
 sound boolean not null default false,
 celebrations boolean not null default true
);
alter table public.reward_catalog enable row level security;
alter table public.reward_awards enable row level security;
alter table public.reward_preferences enable row level security;
revoke all on public.reward_catalog,public.reward_awards,public.reward_preferences from public,anon,authenticated;
grant select on public.reward_catalog,public.reward_awards,public.reward_preferences to authenticated;
grant insert(user_id,reward_id) on public.reward_awards to authenticated;
grant insert(user_id,theme,sound,celebrations),update(theme,sound,celebrations) on public.reward_preferences to authenticated;
create policy reward_catalog_read on public.reward_catalog for select to authenticated using(exists(select 1 from public.profiles p where p.user_id=(select auth.uid())));
create policy reward_awards_read on public.reward_awards for select to authenticated using(user_id=(select auth.uid()));
create policy reward_prefs_read on public.reward_preferences for select to authenticated using(user_id=(select auth.uid()));
create policy reward_prefs_insert on public.reward_preferences for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.user_id=(select auth.uid())));
create policy reward_prefs_update on public.reward_preferences for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.ac_reward_progress_v101() returns table(reward_id text,progress integer) language sql stable security invoker set search_path='' as $$
 with history as (
 select a.question_id,q.track_id,(a.chosen_index=q.correct_index) as ok,
 (a.created_at at time zone 'America/Sao_Paulo')::date as study_day,
 lag(a.chosen_index=q.correct_index) over(partition by a.question_id,a.question_version order by a.created_at,a.id) as prev_ok,
 lag((a.created_at at time zone 'America/Sao_Paulo')::date) over(partition by a.question_id,a.question_version order by a.created_at,a.id) as prev_day
 from public.attempts a join public.questions q on q.id=a.question_id and q.version=a.question_version
 where a.user_id=(select auth.uid()) and a.mode<>'simulation' and a.created_at<=now()
 ), totals as (
 select count(distinct question_id)::integer as distinct_n,count(distinct question_id) filter(where ok)::integer as correct_n,
 count(distinct study_day)::integer as days_n,count(distinct question_id) filter(where ok and prev_ok=false and prev_day<study_day)::integer as recovered_n,
 count(distinct question_id) filter(where ok and track_id='comum')::integer as common_n,
 count(distinct question_id) filter(where ok and track_id='ciencias')::integer as science_n,
 count(distinct question_id) filter(where ok and track_id='portugues')::integer as portuguese_n,
 count(distinct question_id) filter(where ok and track_id='ingles')::integer as english_n from history
 )
 select c.id,case c.metric when 'distinct' then t.distinct_n when 'correct' then t.correct_n when 'days' then t.days_n when 'recovered' then t.recovered_n when 'common_correct' then t.common_n when 'science_correct' then t.science_n when 'portuguese_correct' then t.portuguese_n when 'english_correct' then t.english_n end
 from public.reward_catalog c cross join totals t join public.profiles p on p.user_id=(select auth.uid())
 where c.pathway in ('all',p.pathway)
 $$;
revoke all on function public.ac_reward_progress_v101() from public,anon,authenticated;
grant execute on function public.ac_reward_progress_v101() to authenticated;
create policy reward_awards_insert on public.reward_awards for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from public.ac_reward_progress_v101() r join public.reward_catalog c on c.id=r.reward_id where r.reward_id=reward_awards.reward_id and r.progress>=c.threshold)
);
create function public.ac_claim_rewards_v101() returns table(reward_id text) language sql volatile security invoker set search_path='' as $$
 insert into public.reward_awards(user_id,reward_id)
 select (select auth.uid()),r.reward_id from public.ac_reward_progress_v101() r join public.reward_catalog c on c.id=r.reward_id
 where r.progress>=c.threshold and not exists(select 1 from public.reward_awards a where a.user_id=(select auth.uid()) and a.reward_id=r.reward_id)
 on conflict (user_id,reward_id) do nothing returning reward_awards.reward_id
 $$;
revoke all on function public.ac_claim_rewards_v101() from public,anon,authenticated;
grant execute on function public.ac_claim_rewards_v101() to authenticated;
commit;
