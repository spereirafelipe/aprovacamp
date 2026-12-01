begin;
create function editorial_portal.planner_v134() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare inventory jsonb; sources jsonb; batches jsonb; actor uuid:=auth.uid();
begin
 if actor is null or not exists(select 1 from editorial_portal.roles r where r.user_id=actor and r.active and r.role='admin') then raise exception 'editorial access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'track',q.track_id,'competency',q.competency,'difficulty',q.difficulty,'cognitive',q.content_meta->>'cognitive','family_id',q.content_meta->>'family_id','variant',q.content_meta->>'variant','evidence_ids',q.content_meta->'evidence_ids','state',case when q.published and q.study_enabled and q.normative_status in ('vigente','nao_aplicavel') then 'active' when not q.published and q.study_enabled and q.normative_status in ('vigente','nao_aplicavel') then 'draft' when not q.published then 'held_draft' else 'inactive' end) order by q.id),'[]'::jsonb) into inventory from public.questions q;
 select coalesce(jsonb_agg(jsonb_build_object('ref',e.ref,'track',e.track,'competency',e.competency,'citation',e.citation,'url',e.url,'normative',e.normative) order by e.ref,e.track,e.competency),'[]'::jsonb) into sources from editorial_private.evidence e where e.revision='e04e0d55298a8ad498a6231ba2592641ad1fe0de';
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'status',b.status) order by b.id),'[]'::jsonb) into batches from editorial_portal.batches b;
 return jsonb_build_object('catalog_revision','e04e0d55298a8ad498a6231ba2592641ad1fe0de','inventory',inventory,'sources',sources,'batches',batches,'as_of',now());
end $$;
revoke all on function editorial_portal.planner_v134() from public,anon,authenticated,service_role;
grant execute on function editorial_portal.planner_v134() to authenticated;
create function public.ac_editorial_planner_v134() returns jsonb language sql stable security invoker set search_path='' as $$select editorial_portal.planner_v134()$$;
revoke all on function public.ac_editorial_planner_v134() from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_planner_v134() to authenticated;
commit;
