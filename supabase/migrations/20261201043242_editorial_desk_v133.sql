begin;
create function editorial_portal.desk_summary_v133(v editorial_portal.revisions) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare j jsonb; total int; pending int; problems int; approved int; stale int; day0 date:=(now() at time zone 'America/Sao_Paulo')::date; st text;
begin
 select count(*) filter(where a.status<>'cancelled'),count(*) filter(where a.status in ('assigned','resolved')),count(*) filter(where a.status='reviewed' and w.outcome='corrections'),
 count(*) filter(where a.status='reviewed' and w.outcome='recommend'),
 count(*) filter(where a.status='reviewed' and w.outcome='recommend' and (w.reviewed_at is null or (w.reviewed_at at time zone 'America/Sao_Paulo')::date not between day0-30 and day0 or not coalesce(w.independence_confirmed,false) or not coalesce(w.sources_rechecked,false) or not coalesce(w.non_isomorphic_confirmed,false) or w.independent_answer is distinct from (v.snapshot->>'correct_index')::int or not coalesce(r.active and r.role='reviewer' and (v.snapshot->>'track_id'=any(r.tracks)),false) or (v.snapshot->>'normative_status'='vigente' and w.normative_check is distinct from (w.reviewed_at at time zone 'America/Sao_Paulo')::date))),
 coalesce(jsonb_agg(jsonb_build_object('assignment_id',a.id,'reviewer_id',a.reviewer_id,'status',a.status,'outcome',w.outcome,'reviewed_at',w.reviewed_at,'rubric',w.rubric,'notes',w.notes,'independent_answer',w.independent_answer,'sources_rechecked',w.sources_rechecked,'non_isomorphic_confirmed',w.non_isomorphic_confirmed,'normative_check',w.normative_check,'active',r.active,'role',r.role,'tracks',r.tracks) order by a.id),'[]'::jsonb)
 into total,pending,problems,approved,stale,j from editorial_portal.assignments a left join editorial_portal.reviews w on w.assignment_id=a.id left join editorial_portal.roles r on r.user_id=a.reviewer_id where a.revision_id=v.id;
 st:=case when not editorial_portal.revision_current(v) then 'not_current'
 when problems>0 then 'corrections'
 when pending>0 then 'pending'
 when total=0 then 'awaiting'
 when stale>0 or v.snapshot->>'normative_status'='revisar' then 'hold'
 when approved=total and approved>0 then 'ready'
 else 'hold' end;
 return jsonb_build_object('revision_id',v.id,'batch',v.batch_id,'question_id',v.question_id,'revision',v.revision,'track',v.snapshot->>'track_id','competency',v.snapshot->>'competency','status',st,'pending',pending,'corrections',problems,'recommendations',approved,'stale',stale,'reviews',j,'token',encode(sha256(convert_to(jsonb_build_array(v.id,v.snapshot,j,st)::text,'UTF8')),'hex'));
end $$;
revoke all on function editorial_portal.desk_summary_v133(editorial_portal.revisions) from public,anon,authenticated,service_role;
create function editorial_portal.desk_v133(op text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); v editorial_portal.revisions%rowtype; q public.questions%rowtype; w editorial_portal.reviews%rowtype; a editorial_portal.assignments%rowtype; j jsonb; x jsonb; next_id uuid; reason text; d date; z record; current_day date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if actor is null or not exists(select 1 from editorial_portal.roles r where r.user_id=actor and r.active and r.role='admin' for share) then raise exception 'editorial access denied' using errcode='42501';end if;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>65536 then raise exception 'invalid desk payload';end if;
 if op='list' then
  select coalesce(jsonb_agg(editorial_portal.desk_summary_v133(t) order by t.batch_id,t.question_id),'[]'::jsonb) into j from (select v0.* from editorial_portal.revisions v0 join editorial_portal.batches b on b.id=v0.batch_id where b.status in ('imported','reviewing','closed') and not exists(select 1 from editorial_portal.revisions n where n.question_id=v0.question_id and n.revision>v0.revision) order by v0.batch_id,v0.question_id limit 200)t;
  return jsonb_build_object('items',j);
 end if;
 if op not in ('open','correct','publish') then raise exception 'unknown operation';end if;
 if op<>'open' then lock table public.questions in share row exclusive mode;end if;
 select * into v from editorial_portal.revisions where id=(payload->>'revision_id')::uuid for update;
 if not found then raise exception 'revision unavailable';end if;
 -- Same order as station: lock assignments before question row.
 perform 1 from editorial_portal.assignments s where s.revision_id=v.id order by s.id for update;
 perform 1 from editorial_portal.roles r where r.user_id in(select reviewer_id from editorial_portal.assignments s where s.revision_id=v.id) order by r.user_id for share;
 perform 1 from public.questions k where k.id=v.question_id for update;
 j:=editorial_portal.desk_summary_v133(v);
 if op='open' then
  if not editorial_portal.revision_current(v) then raise exception 'snapshot no longer current';end if;
  return j||jsonb_build_object('snapshot',v.snapshot,'history',(select coalesce(jsonb_agg(jsonb_build_object('revision',n.revision,'created_at',n.created_at,'summary',editorial_portal.desk_summary_v133(n)) order by n.revision),'[]'::jsonb) from editorial_portal.revisions n where n.question_id=v.question_id and n.revision<v.revision));
 end if;
 reason:=btrim(coalesce(payload->>'reason',''));
 if payload->'confirmed' is distinct from 'true'::jsonb or length(reason) not between 20 and 4000 or payload->>'token' is distinct from j->>'token' or not editorial_portal.revision_current(v) then raise exception 'explicit confirmation, current snapshot and reason required';end if;
 if op='correct' then
  if j->>'status'<>'corrections' then raise exception 'correction request required';end if;
  x:=payload->'draft';
  if jsonb_typeof(x) is distinct from 'object' then raise exception 'draft object required';end if;
  q:=jsonb_populate_record(null::public.questions,x);
  if to_jsonb(q) is distinct from x or q.published is distinct from false or q.study_enabled is distinct from true or q.reviewed_at is not null or q.version<>1 or x=v.snapshot
    or (x->'id',x->'track_id',x->'competency',x->'origin',x->'target_board',x->'version',x->'content_meta'->'batch',x->'content_meta'->'author_id',x->'content_meta'->'catalog_revision',x->'content_meta'->'supersedes') is distinct from (v.snapshot->'id',v.snapshot->'track_id',v.snapshot->'competency',v.snapshot->'origin',v.snapshot->'target_board',v.snapshot->'version',v.snapshot->'content_meta'->'batch',v.snapshot->'content_meta'->'author_id',v.snapshot->'content_meta'->'catalog_revision',v.snapshot->'content_meta'->'supersedes')
    or q.content_meta->'editorial_schema' is distinct from '2'::jsonb
    or (q.content_meta-array['editorial_schema','catalog_revision','batch','family_id','author_id','cognitive','variant','format','review_status','skill','context_signature','solution','evidence_ids','distractor_tags','supersedes'])<>'{}'::jsonb then raise exception 'invalid replacement or immutable field changed';end if;
  perform editorial_private.validate_draft(q);
  if exists(select 1 from public.questions k where k.id<>q.id and lower(regexp_replace(btrim(normalize(k.prompt,NFKC)),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(normalize(q.prompt,NFKC)),'[[:space:]]+',' ','g'))) or (select count(distinct lower(regexp_replace(btrim(normalize(y,NFKC)),'[[:space:]]+',' ','g'))) from jsonb_array_elements_text(q.options)y)<>5 or exists(select 1 from public.questions k where k.id<>q.id and k.content_meta->>'family_id'=q.content_meta->>'family_id' and lower(regexp_replace(btrim(normalize(k.content_meta->>'context_signature',NFKC)),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(normalize(q.content_meta->>'context_signature',NFKC)),'[[:space:]]+',' ','g'))) then raise exception 'duplicate normalized content';end if;
  update public.questions set topic=q.topic,difficulty=q.difficulty,prompt=q.prompt,options=q.options,correct_index=q.correct_index,feedback=q.feedback,source_ref=q.source_ref,source_url=q.source_url,normative_status=q.normative_status,content_meta=q.content_meta where id=q.id and not published;
  insert into editorial_portal.revisions(batch_id,question_id,revision,snapshot,created_by) select v.batch_id,k.id,v.revision+1,to_jsonb(k),actor from public.questions k where k.id=q.id returning id into next_id;
  -- Resolved and reviewed records remain immutable; old snapshots are no longer current.
  update editorial_portal.assignments set status='cancelled' where revision_id=v.id and status='assigned';
  insert into editorial_portal.exposures(question_id,user_id,reason) values(q.id,actor,'prior_admin') on conflict do nothing;
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(actor,'revision_corrected',q.id,jsonb_build_object('old_revision',v.id,'new_revision',next_id,'reason',reason));
  return jsonb_build_object('ok',true,'revision_id',next_id,'revision',v.revision+1);
 end if;
 if j->>'status'<>'ready' then raise exception 'all current reviews must recommend publication';end if;
 -- Reconstruct approval exclusively from persisted human review records, not browser assertions.
 select s.* into a from editorial_portal.assignments s join editorial_portal.reviews t on t.assignment_id=s.id where s.revision_id=v.id and s.status='reviewed' and t.outcome='recommend' order by t.reviewed_at desc,s.id limit 1;
 select * into w from editorial_portal.reviews where assignment_id=a.id;
 d:=(w.reviewed_at at time zone 'America/Sao_Paulo')::date;
 x:=jsonb_build_object('human_confirmed',w.independence_confirmed,'sources_rechecked',w.sources_rechecked,'non_isomorphic_confirmed',w.non_isomorphic_confirmed,'reviewer_id',a.reviewer_id::text,'independent_answer',w.independent_answer,'review_date',d::text,'normative_check',w.normative_check,'notes',w.notes,'rubric',w.rubric,'portal_revision_id',v.id,'portal_assignments',(select jsonb_agg(s.id order by s.id) from editorial_portal.assignments s where s.revision_id=v.id and s.status='reviewed'),'administrative_actor',actor,'administrative_reason',reason);
 perform editorial_private.publish_reviewed(v.question_id,v.snapshot,x);
 insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(actor,'question_published',v.question_id,jsonb_build_object('revision_id',v.id,'reason',reason,'review_count',j->'recommendations'));
 return jsonb_build_object('ok',true,'question_id',v.question_id);
end $$;
revoke all on function editorial_portal.desk_v133(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function editorial_portal.desk_v133(text,jsonb) to authenticated;
create function public.ac_editorial_desk_v133(op text,payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select editorial_portal.desk_v133(op,payload)$$;
revoke all on function public.ac_editorial_desk_v133(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_desk_v133(text,jsonb) to authenticated;
commit;
