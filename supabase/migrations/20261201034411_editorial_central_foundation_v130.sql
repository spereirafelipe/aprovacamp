begin;
create schema editorial_portal;
revoke all on schema editorial_portal from public,anon,authenticated,service_role;
grant usage on schema editorial_portal to authenticated;
create table editorial_portal.roles(
 user_id uuid primary key references public.profiles(user_id),
 role text not null check(role in ('admin','reviewer')),
 tracks text[] not null default '{}'::text[],
 active boolean not null default true,
 created_at timestamptz not null default now(),
 check(array_position(tracks,null) is null and tracks <@ array['comum','ciencias','portugues','ingles']::text[] and ((role='admin' and cardinality(tracks)=0) or (role='reviewer' and cardinality(tracks) between 1 and 4)))
);
create table editorial_portal.batches(
 id text primary key check(id ~ '^CF-[0-9]{3,6}$'),
 title text not null check(length(btrim(title)) between 3 and 100),
 created_by uuid not null references public.profiles(user_id),
 created_at timestamptz not null default now(),
 status text not null default 'planning' check(status in ('planning','imported','reviewing','closed'))
);
create table editorial_portal.revisions(
 id uuid primary key default gen_random_uuid(),
 batch_id text not null references editorial_portal.batches(id),
 question_id text not null references public.questions(id),
 revision integer not null check(revision>0),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 created_by uuid not null references public.profiles(user_id),
 created_at timestamptz not null default now(),
 unique(question_id,revision)
);
create table editorial_portal.assignments(
 id uuid primary key default gen_random_uuid(),
 revision_id uuid not null references editorial_portal.revisions(id),
 reviewer_id uuid not null references public.profiles(user_id),
 assigned_by uuid not null references public.profiles(user_id),
 assigned_at timestamptz not null default now(),
 status text not null default 'assigned' check(status in ('assigned','resolved','reviewed','cancelled')),
 unique(revision_id,reviewer_id),
 check(reviewer_id<>assigned_by)
);
create table editorial_portal.reviews(
 assignment_id uuid primary key references editorial_portal.assignments(id),
 independent_answer integer not null check(independent_answer between 0 and 4),
 reasoning text not null check(length(btrim(reasoning)) between 10 and 4000),
 resolved_at timestamptz not null default now(),
 rubric jsonb,
 notes text,
 reviewed_at timestamptz,
 check((reviewed_at is null and rubric is null) or (reviewed_at>=resolved_at and jsonb_typeof(rubric)='object'))
);
create table editorial_portal.events(
 id uuid primary key default gen_random_uuid(),
 actor_id uuid,
 event_type text not null,
 entity_id text not null,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index editorial_portal_revisions_batch_idx on editorial_portal.revisions(batch_id);
create index editorial_portal_assignments_reviewer_idx on editorial_portal.assignments(reviewer_id);
create index editorial_portal_events_created_idx on editorial_portal.events(created_at desc);
alter table editorial_portal.roles enable row level security;
alter table editorial_portal.batches enable row level security;
alter table editorial_portal.revisions enable row level security;
alter table editorial_portal.assignments enable row level security;
alter table editorial_portal.reviews enable row level security;
alter table editorial_portal.events enable row level security;
revoke all on all tables in schema editorial_portal from public,anon,authenticated,service_role;
grant select on editorial_portal.roles to authenticated;
grant select on editorial_portal.batches to authenticated;
grant insert(id,title,created_by) on editorial_portal.batches to authenticated;
grant select on editorial_portal.events to authenticated;
create policy editorial_role_self on editorial_portal.roles for select to authenticated using(user_id=(select auth.uid()));
create policy editorial_batch_read on editorial_portal.batches for select to authenticated using(exists(select 1 from editorial_portal.roles r where r.user_id=(select auth.uid()) and r.active and r.role='admin'));
create policy editorial_batch_create on editorial_portal.batches for insert to authenticated with check(created_by=(select auth.uid()) and status='planning' and exists(select 1 from editorial_portal.roles r where r.user_id=(select auth.uid()) and r.active and r.role='admin'));
create policy editorial_event_read on editorial_portal.events for select to authenticated using(exists(select 1 from editorial_portal.roles r where r.user_id=(select auth.uid()) and r.active and r.role='admin'));
create function editorial_portal.audit_role_batch() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_schema<>'editorial_portal' then raise exception 'invalid audit source';end if;
 if tg_table_name='roles' then
  if tg_op='DELETE' then
   insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(auth.uid(),'role_removed',old.user_id::text,jsonb_build_object('role',old.role,'active',old.active,'tracks',old.tracks));
   return old;
  end if;
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(auth.uid(),case when tg_op='INSERT' then 'role_granted' else 'role_changed' end,new.user_id::text,jsonb_build_object('role',new.role,'active',new.active,'tracks',new.tracks));
 elsif tg_table_name='batches' and tg_op='INSERT' then
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(auth.uid(),'batch_created',new.id,jsonb_build_object('title',new.title));
 else raise exception 'invalid audit event';end if;
 return new;
end $$;
revoke all on function editorial_portal.audit_role_batch() from public,anon,authenticated,service_role;
create trigger editorial_role_audit after insert or update or delete on editorial_portal.roles for each row execute function editorial_portal.audit_role_batch();
create trigger editorial_batch_audit after insert on editorial_portal.batches for each row execute function editorial_portal.audit_role_batch();
create function public.ac_editorial_overview_v130() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare r editorial_portal.roles%rowtype; b jsonb; e jsonb; n integer;
begin
 select * into r from editorial_portal.roles where user_id=auth.uid() and active;
 if not found then return jsonb_build_object('role','none');end if;
 if r.role='reviewer' then return jsonb_build_object('role','reviewer','tracks',to_jsonb(r.tracks));end if;
 select count(*)::int into n from editorial_portal.batches;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into b from (select id,title,status,created_at from editorial_portal.batches order by created_at desc,id limit 30) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into e from (select id,event_type,created_at,case when event_type='batch_created' then entity_id else null end as batch_id from editorial_portal.events order by created_at desc,id limit 20) x;
 return jsonb_build_object('role','admin','batch_count',n,'batches',b,'events',e);
end $$;
create function public.ac_editorial_batch_create_v130(batch_id text,batch_title text) returns text language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from editorial_portal.roles r where r.user_id=auth.uid() and r.active and r.role='admin') then raise exception 'editorial access denied';end if;
 insert into editorial_portal.batches(id,title,created_by) values(batch_id,btrim(batch_title),auth.uid());
 return batch_id;
end $$;
revoke all on function public.ac_editorial_overview_v130() from public,anon,authenticated,service_role;
revoke all on function public.ac_editorial_batch_create_v130(text,text) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_overview_v130(),public.ac_editorial_batch_create_v130(text,text) to authenticated;
commit;
