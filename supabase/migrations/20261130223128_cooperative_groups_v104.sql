begin;
create table public.study_groups(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(user_id) on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 60),
 target_members integer not null check(target_members in (2,3)),
 closed boolean not null default false,created_at timestamptz not null default now(),unique(id,owner_id)
);
create index study_groups_owner_idx on public.study_groups(owner_id);
create table public.study_group_invites(
 group_id uuid not null,owner_id uuid not null,user_id uuid not null references public.profiles(user_id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','active','closed')),
 primary key(group_id,user_id),foreign key(group_id,owner_id) references public.study_groups(id,owner_id) on delete cascade,
 check(owner_id<>user_id)
);
create index study_group_invites_user_idx on public.study_group_invites(user_id);
create table public.study_group_weeks(
 group_id uuid not null references public.study_groups(id) on delete cascade,week_start date not null,
 items jsonb not null default '[]'::jsonb check(jsonb_typeof(items)='array' and jsonb_array_length(items)=5),
 created_at timestamptz not null default now(),primary key(group_id,week_start)
);
create table public.study_group_receipts(
 group_id uuid not null,week_start date not null,user_id uuid not null references public.profiles(user_id) on delete cascade,
 primary key(group_id,week_start,user_id),foreign key(group_id,week_start) references public.study_group_weeks(group_id,week_start) on delete cascade
);
create index study_group_receipts_user_idx on public.study_group_receipts(user_id);
create table public.study_group_trophies(
 group_id uuid not null,week_start date not null,earned_at timestamptz not null default now(),
 primary key(group_id,week_start),foreign key(group_id,week_start) references public.study_group_weeks(group_id,week_start) on delete cascade
);
alter table public.study_groups enable row level security;
alter table public.study_group_invites enable row level security;
alter table public.study_group_weeks enable row level security;
alter table public.study_group_receipts enable row level security;
alter table public.study_group_trophies enable row level security;
revoke all on public.study_groups,public.study_group_invites,public.study_group_weeks,public.study_group_receipts,public.study_group_trophies from public,anon,authenticated;
grant select on public.study_groups,public.study_group_invites,public.study_group_weeks,public.study_group_receipts,public.study_group_trophies to authenticated;
grant insert(owner_id,title,target_members) on public.study_groups to authenticated;
grant update(closed) on public.study_groups to authenticated;
grant insert(group_id,owner_id,user_id) on public.study_group_invites to authenticated;
grant update(status) on public.study_group_invites to authenticated;
grant insert(group_id,week_start) on public.study_group_weeks,public.study_group_trophies to authenticated;
grant insert(group_id,week_start,user_id),delete on public.study_group_receipts to authenticated;
create policy sg_read on public.study_groups for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.study_group_invites i where i.group_id=id and i.user_id=(select auth.uid()) and i.status in ('pending','active')));
create policy sg_create on public.study_groups for insert to authenticated with check(owner_id=(select auth.uid()) and not closed and exists(select 1 from public.profiles p where p.user_id=(select auth.uid())));
create policy sg_close on public.study_groups for update to authenticated using(owner_id=(select auth.uid()) and not closed) with check(owner_id=(select auth.uid()) and closed);
create policy sgi_read on public.study_group_invites for select to authenticated using(user_id=(select auth.uid()) or owner_id=(select auth.uid()));
create policy sgi_invite on public.study_group_invites for insert to authenticated with check(owner_id=(select auth.uid()) and status='pending' and exists(select 1 from public.study_groups g where g.id=group_id and g.owner_id=(select auth.uid()) and not g.closed));
create policy sgi_change on public.study_group_invites for update to authenticated using(user_id=(select auth.uid()) or owner_id=(select auth.uid())) with check(user_id=(select auth.uid()) or owner_id=(select auth.uid()));
create function public.ac_group_active_v104(gid uuid) returns boolean language sql stable security invoker set search_path='' as $$
select exists(select 1 from public.study_groups g where g.id=gid and not g.closed and (g.owner_id=(select auth.uid()) or exists(select 1 from public.study_group_invites i where i.group_id=g.id and i.user_id=(select auth.uid()) and i.status='active')))
$$;
revoke all on function public.ac_group_active_v104(uuid) from public,anon,authenticated;
grant execute on function public.ac_group_active_v104(uuid) to authenticated;
create policy sgw_read on public.study_group_weeks for select to authenticated using(public.ac_group_active_v104(group_id));
create policy sgw_create on public.study_group_weeks for insert to authenticated with check(public.ac_group_active_v104(group_id));
create policy sgr_read on public.study_group_receipts for select to authenticated using(user_id=(select auth.uid()) or (week_start=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date and public.ac_group_active_v104(group_id)));
create policy sgr_revoke on public.study_group_receipts for delete to authenticated using(user_id=(select auth.uid()));
create function public.ac_group_own_progress_v104(gid uuid) returns integer language sql stable security invoker set search_path='' as $$
select count(distinct a.question_id)::int from public.study_group_weeks w
cross join lateral jsonb_array_elements(w.items) i
join public.attempts a on a.question_id=i->>'id' and a.question_version=(i->>'version')::int
where w.group_id=gid and w.week_start=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date
and a.user_id=(select auth.uid()) and a.mode<>'simulation' and a.created_at>=w.created_at and a.created_at<=now()
$$;
revoke all on function public.ac_group_own_progress_v104(uuid) from public,anon,authenticated;
grant execute on function public.ac_group_own_progress_v104(uuid) to authenticated;
create policy sgr_publish on public.study_group_receipts for insert to authenticated with check(user_id=(select auth.uid()) and public.ac_group_active_v104(group_id) and week_start=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date and public.ac_group_own_progress_v104(group_id)=5);
create policy sgt_read on public.study_group_trophies for select to authenticated using(public.ac_group_active_v104(group_id));
create policy sgt_claim on public.study_group_trophies for insert to authenticated with check(
 public.ac_group_active_v104(group_id) and week_start=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date
 and (select count(*) from public.study_group_receipts r where r.group_id=study_group_trophies.group_id and r.week_start=study_group_trophies.week_start)>=(select g.target_members from public.study_groups g where g.id=group_id)
);
create function public.ac_group_invite_guard_v104() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not ((old.status='pending' and new.status='active' and old.user_id=(select auth.uid()) and exists(select 1 from public.study_groups g where g.id=old.group_id and not g.closed))
 or (old.status='pending' and new.status='closed' and (select auth.uid()) in (old.user_id,old.owner_id))
 or (old.status='active' and new.status='closed' and old.user_id=(select auth.uid()))) then raise exception 'invalid invitation transition';end if;
 if new.status='closed' and old.user_id=(select auth.uid()) then delete from public.study_group_receipts where group_id=old.group_id and user_id=old.user_id;end if;
 return new;
end $$;
create trigger sg_invite_guard before update on public.study_group_invites for each row execute function public.ac_group_invite_guard_v104();
create function public.ac_group_week_guard_v104() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.week_start<>date_trunc('week',now() at time zone 'America/Sao_Paulo')::date then raise exception 'invalid week';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'version',q.version) order by q.rank,q.id),'[]'::jsonb) into new.items
 from (select id,version,md5(new.group_id::text||new.week_start::text||id) rank from public.questions where track_id='comum' and published and normative_status in ('vigente','nao_aplicavel') order by rank,id limit 5) q;
 if jsonb_array_length(new.items)<>5 then raise exception 'insufficient common questions';end if;
 new.created_at:=now();return new;
end $$;
create trigger sg_week_guard before insert on public.study_group_weeks for each row execute function public.ac_group_week_guard_v104();
revoke all on function public.ac_group_invite_guard_v104(),public.ac_group_week_guard_v104() from public,anon,authenticated;
commit;
