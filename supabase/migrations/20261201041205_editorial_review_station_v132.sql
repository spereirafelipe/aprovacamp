begin;
alter table editorial_portal.reviews add column outcome text check(outcome in ('recommend','corrections')),
 add column evidence_checked jsonb,
 add column sources_rechecked boolean,
 add column non_isomorphic_confirmed boolean,
 add column normative_check date,
 add column independence_confirmed boolean not null default false;
create table editorial_portal.exposures(
 question_id text not null references public.questions(id),
 user_id uuid not null references public.profiles(user_id),
 reason text not null check(reason in ('importer','prior_admin','declared','resolved')),
 recorded_at timestamptz not null default now(),
 primary key(question_id,user_id)
);
alter table editorial_portal.exposures enable row level security;
revoke all on editorial_portal.exposures from public,anon,authenticated,service_role;
insert into editorial_portal.exposures(question_id,user_id,reason)
select distinct question_id,created_by,'importer' from editorial_portal.revisions on conflict do nothing;
insert into editorial_portal.exposures(question_id,user_id,reason)
select distinct v.question_id,r.user_id,'prior_admin' from editorial_portal.revisions v cross join editorial_portal.roles r where r.role='admin' on conflict do nothing;
create function editorial_portal.revision_current(v editorial_portal.revisions) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.questions q where q.id=v.question_id and not q.published and q.study_enabled and q.reviewed_at is null and to_jsonb(q)=v.snapshot)
 and not exists(select 1 from editorial_portal.revisions x where x.question_id=v.question_id and x.revision>v.revision)
$$;
create function editorial_portal.blind_eligible(v editorial_portal.revisions, reviewer uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select reviewer<>v.created_by and v.snapshot->'content_meta'->>'author_id' is distinct from reviewer::text
 and exists(select 1 from editorial_portal.roles r where r.user_id=reviewer and r.active and r.role='reviewer' and v.snapshot->>'track_id'=any(r.tracks))
 and not exists(select 1 from editorial_portal.exposures e where e.question_id=v.question_id and e.user_id=reviewer)
 and not exists(select 1 from editorial_portal.events e where e.entity_id=reviewer::text and e.event_type in ('role_granted','role_changed','role_removed') and e.details->>'role'='admin')
 and not exists(select 1 from editorial_portal.revisions x where x.question_id=v.question_id and x.created_by=reviewer)
$$;
revoke all on function editorial_portal.revision_current(editorial_portal.revisions),editorial_portal.blind_eligible(editorial_portal.revisions,uuid) from public,anon,authenticated,service_role;
create function editorial_portal.station_v132(op text, payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r editorial_portal.roles%rowtype; target editorial_portal.roles%rowtype; a editorial_portal.assignments%rowtype; v editorial_portal.revisions%rowtype; w editorial_portal.reviews%rowtype; j jsonb; rid uuid; aid uuid; who uuid; k text; score int:=0; n int; ok boolean; current_day date:=(now() at time zone 'America/Sao_Paulo')::date; ev jsonb; checked jsonb; rubric jsonb; notes text; decision text; answer int;
begin
 select * into r from editorial_portal.roles where user_id=actor and active for share;
 if not found or actor is null then raise exception 'editorial access denied' using errcode='42501';end if;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>32768 then raise exception 'invalid station payload';end if;
 if op='list' then
  if r.role='admin' then
   select coalesce(jsonb_agg(to_jsonb(x) order by x.batch,x.question_id),'[]') into j from (
    select v0.id as revision_id,v0.batch_id as batch,v0.question_id,v0.revision,v0.snapshot->>'track_id' track,v0.snapshot->>'competency' competency,
    editorial_portal.revision_current(v0) as current,
    (select coalesce(jsonb_agg(jsonb_build_object('id',rr.user_id,'name',p.display_name) order by p.display_name),'[]') from editorial_portal.roles rr join public.profiles p on p.user_id=rr.user_id where editorial_portal.blind_eligible(v0,rr.user_id) and not exists(select 1 from editorial_portal.assignments ax where ax.revision_id=v0.id and ax.reviewer_id=rr.user_id)) candidates,
    (select coalesce(jsonb_agg(jsonb_build_object('id',ax.id,'reviewer',p.display_name,'status',ax.status,'outcome',rw.outcome,'notes',case when ax.status='reviewed' then rw.notes else null end) order by ax.assigned_at),'[]') from editorial_portal.assignments ax join public.profiles p on p.user_id=ax.reviewer_id left join editorial_portal.reviews rw on rw.assignment_id=ax.id where ax.revision_id=v0.id) assignments
    from editorial_portal.revisions v0 join editorial_portal.batches b on b.id=v0.batch_id where b.status in ('imported','reviewing') and not exists(select 1 from editorial_portal.revisions nx where nx.question_id=v0.question_id and nx.revision>v0.revision) order by v0.batch_id,v0.question_id limit 200
   ) x;
   return jsonb_build_object('role','admin','items',j);
  else
   select coalesce(jsonb_agg(to_jsonb(x) order by x.batch,x.question_id),'[]') into j from (
    select ax.id as assignment_id,v0.batch_id as batch,v0.question_id,v0.revision,v0.snapshot->>'track_id' track,v0.snapshot->>'competency' competency,ax.status,rw.outcome,editorial_portal.revision_current(v0) as current
    from editorial_portal.assignments ax join editorial_portal.revisions v0 on v0.id=ax.revision_id left join editorial_portal.reviews rw on rw.assignment_id=ax.id where ax.reviewer_id=actor and v0.snapshot->>'track_id'=any(r.tracks) order by v0.batch_id,v0.question_id limit 200
   ) x;
   return jsonb_build_object('role','reviewer','items',j);
  end if;
 end if;
 if op='assign' then
  if r.role<>'admin' then raise exception 'admin required' using errcode='42501';end if;
  rid:=(payload->>'revision_id')::uuid;who:=(payload->>'reviewer_id')::uuid;
  select * into target from editorial_portal.roles where user_id=who and active and role='reviewer' for share;
  if not found then raise exception 'reviewer unavailable';end if;
  select * into v from editorial_portal.revisions where id=rid for update;
  if not found then raise exception 'revision unavailable';end if;
  perform 1 from public.questions q where q.id=v.question_id for share;
  if not editorial_portal.revision_current(v) or not editorial_portal.blind_eligible(v,who) or not exists(select 1 from editorial_portal.batches b where b.id=v.batch_id and b.status in ('imported','reviewing')) then raise exception 'revision or reviewer unavailable';end if;
  insert into editorial_portal.assignments(revision_id,reviewer_id,assigned_by) values(v.id,who,actor) returning id into aid;
  update editorial_portal.batches set status='reviewing' where id=v.batch_id and status='imported';
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(actor,'assignment_created',aid::text,jsonb_build_object('revision_id',v.id,'batch',v.batch_id,'reviewer_id',who));
  return jsonb_build_object('ok',true);
 end if;
 aid:=(payload->>'assignment_id')::uuid;
 select * into a from editorial_portal.assignments where id=aid for update;
 if not found then raise exception 'assignment unavailable' using errcode='42501';end if;
 if op='cancel' then
  if r.role<>'admin' or a.status<>'assigned' then raise exception 'cannot cancel assignment' using errcode='42501';end if;
  update editorial_portal.assignments set status='cancelled' where id=a.id;
  insert into editorial_portal.events(actor_id,event_type,entity_id) values(actor,'assignment_cancelled',a.id::text);
  return jsonb_build_object('ok',true);
 end if;
 if r.role<>'reviewer' or a.reviewer_id<>actor or a.status='cancelled' then raise exception 'assignment unavailable' using errcode='42501';end if;
 select * into v from editorial_portal.revisions where id=a.revision_id;
 if not found or not (v.snapshot->>'track_id'=any(r.tracks)) then raise exception 'assignment unavailable' using errcode='42501';end if;
 perform 1 from public.questions q where q.id=v.question_id for share;
 if not editorial_portal.revision_current(v) then raise exception 'snapshot no longer current';end if;
 if a.status='assigned' and not editorial_portal.blind_eligible(v,actor) then raise exception 'independence unavailable';end if;
 if op='exposed' then
  if a.status<>'assigned' then raise exception 'resolution already recorded';end if;
  insert into editorial_portal.exposures(question_id,user_id,reason) values(v.question_id,actor,'declared') on conflict do nothing;
  update editorial_portal.assignments set status='cancelled' where id=a.id;
  insert into editorial_portal.events(actor_id,event_type,entity_id) values(actor,'exposure_declared',a.id::text);
  return jsonb_build_object('ok',true);
 elsif op='resolve' then
  if a.status<>'assigned' or payload->'independent' is distinct from 'true'::jsonb or jsonb_typeof(payload->'answer') is distinct from 'number' or coalesce(payload->>'answer','') not in ('0','1','2','3','4') or jsonb_typeof(payload->'reasoning') is distinct from 'string' or length(btrim(coalesce(payload->>'reasoning',''))) not between 10 and 4000 then raise exception 'independent resolution required';end if;
  insert into editorial_portal.reviews(assignment_id,independent_answer,reasoning,independence_confirmed) values(a.id,(payload->>'answer')::int,btrim(payload->>'reasoning'),true);
  insert into editorial_portal.exposures(question_id,user_id,reason) values(v.question_id,actor,'resolved');
  update editorial_portal.assignments set status='resolved' where id=a.id;
  insert into editorial_portal.events(actor_id,event_type,entity_id) values(actor,'blind_resolution_recorded',a.id::text);
  return jsonb_build_object('ok',true);
 elsif op='open' then
  j:=jsonb_build_object('assignment_id',a.id,'status',a.status,'question_id',v.question_id,'revision',v.revision,'batch',v.batch_id,'track',v.snapshot->>'track_id','competency',v.snapshot->>'competency','prompt',v.snapshot->'prompt','options',v.snapshot->'options');
  if a.status='assigned' then return j;end if;
  select * into w from editorial_portal.reviews where assignment_id=a.id;
  if not found or not w.independence_confirmed then raise exception 'resolution required';end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',e.ref,'citation',e.citation,'url',e.url,'normative',e.normative) order by e.ref),'[]') into ev from editorial_private.evidence e where e.revision=v.snapshot->'content_meta'->>'catalog_revision' and e.track=v.snapshot->>'track_id' and e.competency=v.snapshot->>'competency' and e.ref in (select jsonb_array_elements_text(v.snapshot->'content_meta'->'evidence_ids'));
  return j||jsonb_build_object('correct_index',v.snapshot->'correct_index','feedback',v.snapshot->'feedback','solution',v.snapshot->'content_meta'->'solution','normative_status',v.snapshot->>'normative_status','evidence',ev,'independent_answer',w.independent_answer,'reasoning',w.reasoning,'outcome',w.outcome,'rubric',w.rubric,'notes',w.notes,'evidence_checked',w.evidence_checked);
 elsif op='review' then
  if a.status<>'resolved' then raise exception 'resolution required or review already recorded';end if;
  select * into w from editorial_portal.reviews where assignment_id=a.id for update;
  if not found or not w.independence_confirmed or w.reviewed_at is not null then raise exception 'review unavailable';end if;
  rubric:=payload->'rubric';checked:=payload->'evidence_checked';notes:=btrim(coalesce(payload->>'notes',''));decision:=payload->>'outcome';
  if jsonb_typeof(rubric) is distinct from 'object' or (select count(*) from jsonb_object_keys(rubric))<>6 or jsonb_typeof(checked) is distinct from 'array' or jsonb_typeof(payload->'notes') is distinct from 'string' or length(notes) not between 20 and 4000 or coalesce(decision,'') not in ('recommend','corrections') or jsonb_typeof(payload->'non_isomorphic') is distinct from 'boolean' or jsonb_typeof(payload->'normative_rechecked') is distinct from 'boolean' or payload->'human_confirmed' is distinct from 'true'::jsonb then raise exception 'complete human review required';end if;
  ev:=v.snapshot->'content_meta'->'evidence_ids';
  if not ev @> checked or (select count(distinct x) from jsonb_array_elements_text(checked)x)<>jsonb_array_length(checked) then raise exception 'invalid evidence checklist';end if;
  -- Recheck the actual stored source mapping, not a client-supplied URL.
  if exists(select 1 from jsonb_array_elements_text(checked) x where not exists(select 1 from editorial_private.evidence e where e.ref=x and e.revision=v.snapshot->'content_meta'->>'catalog_revision' and e.track=v.snapshot->>'track_id' and e.competency=v.snapshot->>'competency')) then raise exception 'evidence no longer available';end if;
  foreach k in array array['alignment','accuracy','cognitive_demand','distractors','feedback','traceability'] loop
   if jsonb_typeof(rubric->k) is distinct from 'number' or coalesce(rubric->>k,'') not in ('0','1','2') then raise exception 'invalid rubric';end if;
   n:=(rubric->>k)::int;score:=score+n;
  end loop;
  ok:=checked @> ev and jsonb_array_length(checked)=jsonb_array_length(ev);
  if decision='recommend' and (not ok or payload->'non_isomorphic' is distinct from 'true'::jsonb or v.snapshot->>'normative_status'='revisar' or (v.snapshot->>'normative_status'='vigente' and payload->'normative_rechecked' is distinct from 'true'::jsonb) or w.independent_answer<>(v.snapshot->>'correct_index')::int or score<10 or rubric->>'accuracy'<>'2' or rubric->>'traceability'<>'2' or exists(select 1 from jsonb_each_text(rubric) z where z.value='0')) then raise exception 'recommendation blocked; request corrections';end if;
  update editorial_portal.reviews set rubric=station_v132.rubric,notes=station_v132.notes,reviewed_at=clock_timestamp(),outcome=decision,evidence_checked=checked,sources_rechecked=ok,non_isomorphic_confirmed=(payload->>'non_isomorphic')::boolean,normative_check=case when v.snapshot->>'normative_status'='vigente' and payload->'normative_rechecked'='true'::jsonb then current_day else null end where assignment_id=a.id;
  update editorial_portal.assignments set status='reviewed' where id=a.id;
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(actor,'review_recorded',a.id::text,jsonb_build_object('outcome',decision,'score',score));
  return jsonb_build_object('ok',true,'outcome',decision);
 end if;
 raise exception 'unknown operation';
end $$;
revoke all on function editorial_portal.station_v132(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function editorial_portal.station_v132(text,jsonb) to authenticated;
create function public.ac_editorial_station_v132(op text,payload jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select editorial_portal.station_v132(op,payload)$$;
revoke all on function public.ac_editorial_station_v132(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_station_v132(text,jsonb) to authenticated;
commit;
