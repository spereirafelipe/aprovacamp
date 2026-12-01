begin;
create function editorial_portal.import_batch_v131(batch_code text, items jsonb, confirmed_hash text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); b editorial_portal.batches%rowtype; q public.questions%rowtype; item jsonb; digest text; summary jsonb; warnings jsonb:='[]'::jsonb; result jsonb; idx int:=0; preview boolean:=confirmed_hash is null;
begin
 if actor is null or not exists(select 1 from editorial_portal.roles r where r.user_id=actor and r.active and r.role='admin' for share) then raise exception 'editorial access denied' using errcode='42501';end if;
 if batch_code is null or batch_code !~ '^CF-[0-9]{3,6}$' then raise exception 'invalid batch code';end if;
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'expected JSON array';end if;
 if jsonb_array_length(items) not between 1 and 40 or octet_length(items::text)>262144 then raise exception 'batch size limit: 1-40 items, 256 KiB';end if;
 digest:=encode(sha256(convert_to(jsonb_build_array(batch_code,items)::text,'UTF8')),'hex');
 if not preview and confirmed_hash is distinct from digest then raise exception 'preview does not match submitted batch';end if;
 select * into b from editorial_portal.batches where id=batch_code for update;
 if not found or b.status<>'planning' then raise exception 'batch must exist in planning';end if;
 lock table public.questions in share row exclusive mode;
 if exists(select 1 from editorial_portal.revisions r where r.batch_id=batch_code) or exists(select 1 from public.questions x where x.content_meta->>'batch'=batch_code) then raise exception 'batch already contains questions';end if;
 begin
  for item in select value from jsonb_array_elements(items) loop
   idx:=idx+1;
   if jsonb_typeof(item) is distinct from 'object' then raise exception 'item must be object';end if;
   q:=jsonb_populate_record(null::public.questions,item);
   if to_jsonb(q) is distinct from item then raise exception 'exact question fields and JSON types required';end if;
   if q.published is distinct from false or q.study_enabled is distinct from true or q.reviewed_at is not null or q.content_meta->>'batch' is distinct from batch_code or q.content_meta->'editorial_schema' is distinct from '2'::jsonb then raise exception 'only exact unpublished v2 drafts in this batch';end if;
   if jsonb_typeof(q.content_meta) is distinct from 'object' or (q.content_meta - array['editorial_schema','catalog_revision','batch','family_id','author_id','cognitive','variant','format','review_status','skill','context_signature','solution','evidence_ids','distractor_tags','supersedes'])<>'{}'::jsonb then raise exception 'unexpected editorial metadata';end if;
   if q.content_meta->>'catalog_revision' is distinct from 'e04e0d55298a8ad498a6231ba2592641ad1fe0de' then raise exception 'catalog revision not supported';end if;
   if exists(select 1 from public.questions x where lower(regexp_replace(btrim(normalize(x.prompt,NFKC)),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(normalize(q.prompt,NFKC)),'[[:space:]]+',' ','g'))) then raise exception 'duplicate normalized prompt';end if;
   if (select count(distinct lower(regexp_replace(btrim(normalize(x,NFKC)),'[[:space:]]+',' ','g'))) from jsonb_array_elements_text(q.options)x)<>5 then raise exception 'duplicate normalized alternatives';end if;
   if exists(select 1 from public.questions x where x.content_meta->>'family_id'=q.content_meta->>'family_id' and lower(regexp_replace(btrim(normalize(x.content_meta->>'context_signature',NFKC)),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(normalize(q.content_meta->>'context_signature',NFKC)),'[[:space:]]+',' ','g'))) then raise exception 'duplicate normalized family context';end if;
   if exists(select 1 from public.questions x where x.content_meta->>'family_id'=q.content_meta->>'family_id' and x.content_meta->>'variant'=q.content_meta->>'variant') then warnings:=warnings||jsonb_build_array(q.id||': mesma variante de família; revisão semântica necessária');end if;
   if q.normative_status='revisar' then warnings:=warnings||jsonb_build_array(q.id||': pendência normativa');end if;
   -- Existing BEFORE trigger invokes editorial_private.validate_draft; existing constraints also apply.
   insert into public.questions select (q).*;
   insert into editorial_portal.revisions(batch_id,question_id,revision,snapshot,created_by)
    select batch_code,x.id,1,to_jsonb(x),actor from public.questions x where x.id=q.id;
  end loop;
  select coalesce(jsonb_object_agg(track_id,n),'{}'::jsonb) into summary from (select x.track_id,count(*) n from public.questions x join editorial_portal.revisions r on r.question_id=x.id where r.batch_id=batch_code group by x.track_id) z;
  result:=jsonb_build_object('batch',batch_code,'count',idx,'counts',summary,'warnings',warnings,'hash',digest,'imported',not preview);
  if preview then raise exception using errcode='P1310',message='preview rollback';end if;
  update editorial_portal.batches set status='imported' where id=batch_code;
  insert into editorial_portal.events(actor_id,event_type,entity_id,details) values(actor,'batch_imported',batch_code,jsonb_build_object('count',idx,'hash',digest));
 exception when sqlstate 'P1310' then
  if not preview then raise;end if;
 when others then
  raise exception 'item %: %',idx,SQLERRM using errcode=SQLSTATE;
 end;
 return result;
end $$;
revoke all on function editorial_portal.import_batch_v131(text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function editorial_portal.import_batch_v131(text,jsonb,text) to authenticated;
create function public.ac_editorial_import_v131(batch_code text,items jsonb,confirmed_hash text default null)
returns jsonb language sql security invoker set search_path='' as $$select editorial_portal.import_batch_v131(batch_code,items,confirmed_hash)$$;
revoke all on function public.ac_editorial_import_v131(text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_import_v131(text,jsonb,text) to authenticated;
create or replace function public.ac_editorial_overview_v130() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare r editorial_portal.roles%rowtype; b jsonb; e jsonb; n integer;
begin
 select * into r from editorial_portal.roles where user_id=auth.uid() and active;
 if not found then return jsonb_build_object('role','none');end if;
 if r.role='reviewer' then return jsonb_build_object('role','reviewer','tracks',to_jsonb(r.tracks));end if;
 select count(*)::int into n from editorial_portal.batches;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into b from (select id,title,status,created_at from editorial_portal.batches order by created_at desc,id limit 30) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into e from (select id,event_type,created_at,case when event_type in ('batch_created','batch_imported') then entity_id else null end as batch_id,case when event_type='batch_imported' then details->'count' else null end as item_count from editorial_portal.events order by created_at desc,id limit 20) x;
 return jsonb_build_object('role','admin','batch_count',n,'batches',b,'events',e);
end $$;
commit;
