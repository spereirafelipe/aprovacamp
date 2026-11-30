begin;
create table public.coop_pairs(
 id uuid primary key default gen_random_uuid(),
 inviter uuid not null references public.profiles(user_id) on delete cascade,
 invitee uuid not null references public.profiles(user_id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','active','closed')),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 check(inviter<>invitee)
);
create unique index coop_pair_live_unique on public.coop_pairs(least(inviter,invitee),greatest(inviter,invitee)) where status<>'closed';
create index coop_pairs_inviter_idx on public.coop_pairs(inviter);
create index coop_pairs_invitee_idx on public.coop_pairs(invitee);
create table public.coop_weeks(
 pair_id uuid not null references public.coop_pairs(id) on delete cascade,
 week_start date not null,
 items jsonb not null default '[]'::jsonb check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 5),
 created_at timestamptz not null default now(),
 primary key(pair_id,week_start)
);
create table public.coop_shares(
 pair_id uuid not null,
 week_start date not null,
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 share_days boolean not null default false,
 share_practice boolean not null default false,
 share_challenge boolean not null default false,
 days_count integer check(days_count between 0 and 7),
 practice_count integer check(practice_count>=0),
 challenge_count integer check(challenge_count between 0 and 5),
 updated_at timestamptz not null default now(),
 primary key(pair_id,week_start,user_id),
 foreign key(pair_id,week_start) references public.coop_weeks(pair_id,week_start) on delete cascade,
 check(share_days or share_practice or share_challenge)
);
create index coop_shares_owner_idx on public.coop_shares(user_id);
alter table public.coop_pairs enable row level security;
alter table public.coop_weeks enable row level security;
alter table public.coop_shares enable row level security;
revoke all on public.coop_pairs,public.coop_weeks,public.coop_shares from public,anon,authenticated;
grant select,insert on public.coop_pairs,public.coop_weeks,public.coop_shares to authenticated;
grant update(status) on public.coop_pairs to authenticated;
grant update(share_days,share_practice,share_challenge) on public.coop_shares to authenticated;
grant delete on public.coop_shares to authenticated;
create policy coop_pairs_read on public.coop_pairs for select to authenticated using ((select auth.uid()) in (inviter,invitee));
create policy coop_pairs_insert on public.coop_pairs for insert to authenticated with check ((select auth.uid())=inviter and status='pending');
create policy coop_pairs_update on public.coop_pairs for update to authenticated using ((select auth.uid()) in (inviter,invitee)) with check ((select auth.uid()) in (inviter,invitee));
create policy coop_weeks_read on public.coop_weeks for select to authenticated using (exists(select 1 from public.coop_pairs p where p.id=pair_id and p.status='active' and (select auth.uid()) in (p.inviter,p.invitee)));
create policy coop_weeks_insert on public.coop_weeks for insert to authenticated with check (exists(select 1 from public.coop_pairs p where p.id=pair_id and p.status='active' and (select auth.uid()) in (p.inviter,p.invitee)));
create policy coop_shares_read on public.coop_shares for select to authenticated using (user_id=(select auth.uid()) or (week_start=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date and exists(select 1 from public.coop_pairs p where p.id=pair_id and p.status='active' and (select auth.uid()) in (p.inviter,p.invitee) and user_id in (p.inviter,p.invitee))));
create policy coop_shares_insert on public.coop_shares for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.coop_pairs p where p.id=pair_id and p.status='active' and user_id in (p.inviter,p.invitee)));
create policy coop_shares_update on public.coop_shares for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and exists(select 1 from public.coop_pairs p where p.id=pair_id and p.status='active' and user_id in (p.inviter,p.invitee)));
create policy coop_shares_delete on public.coop_shares for delete to authenticated using (user_id=(select auth.uid()));
create function public.ac_coop_pair_guard() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if tg_op='INSERT' then
  if new.inviter is distinct from (select auth.uid()) or new.status<>'pending' then raise exception 'invalid invite'; end if;
  new.created_at:=now();new.accepted_at:=null;
 else
  if old.status='closed' or new.status=old.status or not ((old.status='pending' and new.status='active' and old.invitee=(select auth.uid())) or (new.status='closed' and (select auth.uid()) in (old.inviter,old.invitee))) then raise exception 'invalid transition';end if;
  if new.status='active' then new.accepted_at:=now();end if;
 end if;
 return new;
end $fn$;
create function public.ac_coop_week_guard() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if new.week_start<>date_trunc('week',now() at time zone 'America/Sao_Paulo')::date then raise exception 'invalid week';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'version',q.version) order by q.rank),'[]'::jsonb) into new.items from
 (select id,version,md5(new.pair_id::text||new.week_start::text||id) rank from public.questions where track_id='comum' and published and normative_status in ('vigente','nao_aplicavel') order by rank,id limit 5) q;
 if jsonb_array_length(new.items)<>5 then raise exception 'insufficient common questions';end if;
 new.created_at:=now();return new;
end $fn$;
create function public.ac_coop_share_guard() returns trigger language plpgsql security invoker set search_path='' as $fn$
declare mission public.coop_weeks%rowtype; n_days integer; n_practice integer; n_challenge integer;
begin
 if new.user_id is distinct from (select auth.uid()) or new.week_start<>date_trunc('week',now() at time zone 'America/Sao_Paulo')::date then raise exception 'invalid share';end if;
 select * into mission from public.coop_weeks where pair_id=new.pair_id and week_start=new.week_start;
 if not found then raise exception 'mission unavailable';end if;
 select count(distinct (a.created_at at time zone 'America/Sao_Paulo')::date),count(distinct ((a.created_at at time zone 'America/Sao_Paulo')::date,a.question_id)) into n_days,n_practice from public.attempts a where a.user_id=new.user_id and (a.created_at at time zone 'America/Sao_Paulo')::date>=new.week_start and a.created_at<=now() and a.mode<>'simulation';
 select count(distinct a.question_id) into n_challenge from public.attempts a join jsonb_array_elements(mission.items) i on a.question_id=i->>'id' and a.question_version=(i->>'version')::int where a.user_id=new.user_id and a.created_at>=mission.created_at and a.created_at<=now() and a.mode<>'simulation';
 new.days_count:=case when new.share_days then n_days else null end;
 new.practice_count:=case when new.share_practice then n_practice else null end;
 new.challenge_count:=case when new.share_challenge then n_challenge else null end;
 new.updated_at:=now();return new;
end $fn$;
revoke all on function public.ac_coop_pair_guard(),public.ac_coop_week_guard(),public.ac_coop_share_guard() from public,anon,authenticated;
create trigger coop_pair_guard before insert or update on public.coop_pairs for each row execute function public.ac_coop_pair_guard();
create trigger coop_week_guard before insert on public.coop_weeks for each row execute function public.ac_coop_week_guard();
create trigger coop_share_guard before insert or update on public.coop_shares for each row execute function public.ac_coop_share_guard();
commit;
