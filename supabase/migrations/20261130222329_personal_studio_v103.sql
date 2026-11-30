begin;
create table public.studio_catalog(
 item_id text primary key check(item_id ~ '^[a-z0-9_]{1,40}$'),
 title text not null, description text not null, kind text not null check(kind in ('decor','accessory')),
 metric text not null check(metric in ('distinct','days','all_tracks','xp','recovered','reward')),
 threshold integer not null check(threshold>0), reward_id text references public.reward_catalog(id),
 sort_order integer not null unique,
 check((metric='reward')=(reward_id is not null))
);
insert into public.studio_catalog values
('lamp','Luminária','1 questão praticada','decor','distinct',1,null,1),
('plant','Jardim de mesa','2 dias de estudo','decor','days',2,null,2),
('books','Estante de referências','10 questões diferentes','decor','distinct',10,null,3),
('frame','Mapa de exploração','Pratique todas as suas trilhas','decor','all_tracks',1,null,4),
('specialty','Coleção da especialidade','100 XP acumulados','decor','xp',100,null,5),
('trophy','Troféu da retomada','3 recuperações com XP de revisão','decor','recovered',3,null,6),
('window','Janela para novos horizontes','10 dias de estudo','decor','days',10,null,7),
('star','Estrela da jornada','500 XP acumulados','decor','xp',500,null,8),
('scarf','Lenço lavanda','Medalha Primeiro passo','accessory','reward',1,'first_step',9),
('glasses','Óculos de leitura','Medalha Primeiro acerto','accessory','reward',1,'first_correct',10),
('backpack','Mochila exploradora','Medalha Explorador','accessory','reward',1,'explorer_10',11),
('hat','Chapéu de aventura','Medalha Constância','accessory','reward',1,'rhythm_10',12);
create index studio_catalog_reward_idx on public.studio_catalog(reward_id);
create table public.studio_inventory(
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 item_id text not null references public.studio_catalog(item_id),
 earned_at timestamptz not null default now(),
 equipped boolean not null default false,
 primary key(user_id,item_id)
);
create index studio_inventory_item_idx on public.studio_inventory(item_id);
alter table public.studio_catalog enable row level security;
alter table public.studio_inventory enable row level security;
revoke all on public.studio_catalog,public.studio_inventory from public,anon,authenticated;
grant select on public.studio_catalog,public.studio_inventory to authenticated;
grant insert(user_id,item_id),update(equipped) on public.studio_inventory to authenticated;
create policy studio_catalog_read on public.studio_catalog for select to authenticated using(exists(select 1 from public.profiles p where p.user_id=(select auth.uid())));
create policy studio_inventory_read on public.studio_inventory for select to authenticated using(user_id=(select auth.uid()));
create policy studio_inventory_update on public.studio_inventory for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.ac_studio_progress_v103() returns table(item_id text,progress integer,target integer)
language sql stable security invoker set search_path='' as $$
with recursive h as (
 select a.question_id,a.id,a.created_at,q.track_id,q.normative_status,
 (a.chosen_index=q.correct_index) ok,(a.created_at at time zone 'America/Sao_Paulo')::date study_day,
 row_number() over(partition by a.question_id order by a.created_at,a.id) rn,
 count(*) filter(where a.chosen_index=q.correct_index) over(partition by a.question_id,(a.created_at at time zone 'America/Sao_Paulo')::date order by a.created_at,a.id rows unbounded preceding) correct_today
 from public.attempts a join public.questions q on q.id=a.question_id and q.version=a.question_version
 where a.user_id=(select auth.uid()) and a.mode<>'simulation' and a.created_at<=now()
), replay as (
 select h.*,case when ok then 1 else 0 end stage,created_at+interval '24 hours' due,case when ok then 5 else 0 end xp
 from h where rn=1
 union all
 select n.*,s.stage,
 case when n.ok and p.ok and n.created_at<p.due then p.due
 else n.created_at+ interval '24 hours' * (case when not n.ok then 1 when s.stage=1 then 1 when s.stage=2 then 3 when s.stage=3 then 7 else 14 end) end,
 case when n.ok and n.correct_today=1 then case when not p.ok then 15 when p.due<=n.created_at then 10 else 5 end else 0 end
 from replay p join h n on n.question_id=p.question_id and n.rn=p.rn+1
 cross join lateral(select case when not n.ok then 0 when not p.ok then 1 else p.stage+case when p.study_day<>n.study_day and n.created_at>=p.due then 1 else 0 end end stage)s
), totals as (
 select count(distinct question_id)::integer distinct_n,count(distinct study_day)::integer days_n,
 coalesce(sum(xp),0)::integer xp_n,count(*) filter(where xp=15)::integer recovered_n,
 count(distinct track_id) filter(where normative_status in ('vigente','nao_aplicavel'))::integer covered_n from replay
)
select c.item_id,case c.metric when 'distinct' then t.distinct_n when 'days' then t.days_n when 'xp' then t.xp_n when 'recovered' then t.recovered_n
 when 'all_tracks' then case when t.covered_n>=case when p.pathway='ciencias' then 2 else 3 end then 1 else 0 end
 when 'reward' then case when exists(select 1 from public.reward_awards a where a.user_id=p.user_id and a.reward_id=c.reward_id) then 1 else 0 end end,c.threshold
from public.studio_catalog c cross join totals t join public.profiles p on p.user_id=(select auth.uid())
$$;
revoke all on function public.ac_studio_progress_v103() from public,anon,authenticated;
grant execute on function public.ac_studio_progress_v103() to authenticated;
create policy studio_inventory_insert on public.studio_inventory for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from public.ac_studio_progress_v103() p where p.item_id=studio_inventory.item_id and p.progress>=p.target)
);
create function public.ac_studio_default_v103() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.equipped:=exists(select 1 from public.studio_catalog c where c.item_id=new.item_id and c.kind='decor');
 new.earned_at:=now();return new;
end $$;
create trigger ac_studio_default_v103 before insert on public.studio_inventory for each row execute function public.ac_studio_default_v103();
revoke all on function public.ac_studio_default_v103() from public,anon,authenticated;
create function public.ac_claim_studio_v103() returns table(item_id text) language sql volatile security invoker set search_path='' as $$
 insert into public.studio_inventory(user_id,item_id)
 select (select auth.uid()),p.item_id from public.ac_studio_progress_v103() p
 where p.progress>=p.target and not exists(select 1 from public.studio_inventory i where i.user_id=(select auth.uid()) and i.item_id=p.item_id)
 on conflict(user_id,item_id) do nothing returning studio_inventory.item_id
$$;
revoke all on function public.ac_claim_studio_v103() from public,anon,authenticated;
grant execute on function public.ac_claim_studio_v103() to authenticated;
commit;
