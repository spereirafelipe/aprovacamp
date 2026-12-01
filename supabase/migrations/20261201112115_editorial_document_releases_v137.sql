begin;
create table editorial_portal.doc_releases(
 revision text primary key check(revision ~ '^[a-f0-9]{40}$'),
 parent_revision text references editorial_portal.doc_releases(revision),
 manifest_id uuid unique references editorial_portal.doc_manifests(id),
 digest text not null unique, created_by uuid references public.profiles(user_id),
 created_at timestamptz not null default now(),
 check((parent_revision is null and manifest_id is null and created_by is null) or (parent_revision is not null and manifest_id is not null and created_by is not null))
);
insert into editorial_portal.doc_releases(revision,digest) values('e04e0d55298a8ad498a6231ba2592641ad1fe0de','baseline:e04e0d55298a8ad498a6231ba2592641ad1fe0de');
create table editorial_portal.doc_release_pointer(singleton boolean primary key default true check(singleton),revision text not null references editorial_portal.doc_releases(revision));
insert into editorial_portal.doc_release_pointer values(true,'e04e0d55298a8ad498a6231ba2592641ad1fe0de');
create table editorial_portal.doc_release_sources(
 revision text not null references editorial_portal.doc_releases(revision), ref text not null,
 candidate_id uuid not null references editorial_portal.doc_candidates(id),
 primary key(revision,ref),unique(revision,candidate_id)
);
alter table editorial_portal.doc_releases enable row level security;
alter table editorial_portal.doc_release_pointer enable row level security;
alter table editorial_portal.doc_release_sources enable row level security;
revoke all on editorial_portal.doc_releases,editorial_portal.doc_release_pointer,editorial_portal.doc_release_sources from public,anon,authenticated,service_role;

create function editorial_portal.active_doc_revision_v137() returns text language sql stable security invoker set search_path='' as $$
 select revision from editorial_portal.doc_release_pointer where singleton
$$;
revoke all on function editorial_portal.active_doc_revision_v137() from public,anon,authenticated,service_role;

create function editorial_portal.doc_evidence_available_v137(rev text,eref text,tr text,co text) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from editorial_private.evidence e where e.revision=rev and e.ref=eref and e.track=tr and e.competency=co)
 and not exists(select 1 from editorial_portal.doc_release_sources s join editorial_portal.doc_candidates c on c.id=s.candidate_id
 cross join lateral (select editorial_portal.doc_snapshot_v136(c) as v) z
 where s.revision=rev and s.ref=eref and ((z.v->>'state') is distinct from 'recommend' or (z.v->>'conflicts')::int<>0))
$$;
revoke all on function editorial_portal.doc_evidence_available_v137(text,text,text,text) from public,anon,authenticated,service_role;

create function editorial_portal.doc_release_preview_v137(mid uuid, parent text) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare m editorial_portal.doc_manifests%rowtype; c editorial_portal.doc_candidates%rowtype; x jsonb; w jsonb; additions jsonb:='[]'; blockers jsonb:='[]'; ref0 text; dig text;
begin
 select * into m from editorial_portal.doc_manifests where id=mid;
 if not found then raise exception 'manifest unavailable';end if;
 if m.parent_revision<>parent then blockers:=blockers||jsonb_build_array('parent revision changed');end if;
 if exists(select 1 from editorial_portal.doc_releases r where r.manifest_id=mid) then blockers:=blockers||jsonb_build_array('manifest already activated');end if;
 for x in select value from jsonb_array_elements(m.snapshot->'items') order by value->>'id' loop
  select * into c from editorial_portal.doc_candidates where id=(x->>'id')::uuid;
  if not found then blockers:=blockers||jsonb_build_array('candidate missing');continue;end if;
  w:=editorial_portal.doc_snapshot_v136(c);
  if w->>'state' is distinct from 'recommend' or w->>'token' is distinct from x->>'token' or (w->>'conflicts')::int<>0 or w->>'conflicts' is distinct from x->>'conflicts' then blockers:=blockers||jsonb_build_array(c.id::text||': review expired, changed or conflicting');continue;end if;
  if exists(select 1 from editorial_portal.doc_release_sources s where s.revision=parent and s.candidate_id=c.id) then blockers:=blockers||jsonb_build_array(c.id::text||': already in parent');continue;end if;
  ref0:='DOC-'||replace(c.id::text,'-','')||':E1';
  if exists(select 1 from editorial_private.evidence e where e.revision=parent and e.ref=ref0) then blockers:=blockers||jsonb_build_array(c.id::text||': reference collision');continue;end if;
  additions:=additions||jsonb_build_array(jsonb_build_object('candidate_id',c.id,'ref',ref0,'track',c.track,'competency',c.competency,'url',c.payload->>'url','citation',ref0||' | '||c.payload->>'locator','claim',c.payload->>'claim','normative',c.payload->>'normative'<>'nao_aplicavel' or (c.track='comum' and c.competency in ('LDB','ECA','BNCC','Educação inclusiva','Direitos humanos e diversidade','EJA','Bases legais da SME')),'review_token',w->>'token','valid_until',w->'review'->>'valid_until'));
 end loop;
 if jsonb_array_length(additions)=0 then blockers:=blockers||jsonb_build_array('no eligible additions');end if;
 dig:=encode(sha256(convert_to(jsonb_build_array(parent,m.digest,additions)::text,'UTF8')),'hex');
 return jsonb_build_object('parent_revision',parent,'manifest_id',mid,'revision',left(dig,40),'digest',dig,'additions',additions,'blockers',blockers,'ready',jsonb_array_length(blockers)=0,'retained_associations',(select count(*) from editorial_private.evidence e where e.revision=parent));
end $$;
revoke all on function editorial_portal.doc_release_preview_v137(uuid,text) from public,anon,authenticated,service_role;

create function editorial_portal.release_v137(op text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); parent text; mid uuid; p jsonb; x jsonb; target text;
begin
 if actor is null or not exists(select 1 from editorial_portal.roles r where r.user_id=actor and r.active and r.role='admin' for share) then raise exception 'editorial access denied' using errcode='42501';end if;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>8192 then raise exception 'invalid payload';end if;
 if op='list' then
  parent:=editorial_portal.active_doc_revision_v137();
  return jsonb_build_object('protocol',1,'active_revision',parent,'releases',(select coalesce(jsonb_agg(to_jsonb(r) - 'created_by' order by r.created_at desc),'[]') from (select * from editorial_portal.doc_releases order by created_at desc limit 100) r),'manifests',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'parent_revision',m.parent_revision,'digest',m.digest,'created_at',m.created_at,'count',jsonb_array_length(m.snapshot->'items')) order by m.created_at desc),'[]') from (select * from editorial_portal.doc_manifests order by created_at desc limit 100)m),'available_associations',(select count(*) from editorial_private.evidence e where e.revision=parent and editorial_portal.doc_evidence_available_v137(e.revision,e.ref,e.track,e.competency)));
 end if;
 if op not in ('preview','activate') then raise exception 'unknown operation';end if;
 mid:=(payload->>'manifest_id')::uuid;
 if op='preview' then return editorial_portal.doc_release_preview_v137(mid,editorial_portal.active_doc_revision_v137());end if;
 if payload->'confirmed' is distinct from 'true'::jsonb or payload->>'protocol' is distinct from '1' then raise exception 'explicit activation confirmation and protocol required';end if;
 -- Serializes active revision and import; prevents candidate inserts and review changes during preflight.
 select revision into parent from editorial_portal.doc_release_pointer where singleton for update;
 lock table editorial_portal.doc_candidates in share row exclusive mode;
 lock table editorial_portal.doc_reviews in share row exclusive mode;
 p:=editorial_portal.doc_release_preview_v137(mid,parent);
 if p->'ready' is distinct from 'true'::jsonb or payload->>'digest' is distinct from p->>'digest' or payload->>'parent_revision' is distinct from parent then raise exception 'release preflight stale or blocked';end if;
 target:=p->>'revision';
 insert into editorial_portal.doc_releases(revision,parent_revision,manifest_id,digest,created_by) values(target,parent,mid,p->>'digest',actor);
 insert into editorial_private.evidence(revision,ref,track,competency,url,citation,normative)
 select target,e.ref,e.track,e.competency,e.url,e.citation,e.normative from editorial_private.evidence e where e.revision=parent;
 insert into editorial_portal.doc_release_sources(revision,ref,candidate_id)
 select target,s.ref,s.candidate_id from editorial_portal.doc_release_sources s where s.revision=parent;
 for x in select value from jsonb_array_elements(p->'additions') loop
  insert into editorial_private.evidence(revision,ref,track,competency,url,citation,normative) values(target,x->>'ref',x->>'track',x->>'competency',x->>'url',x->>'citation',(x->>'normative')::boolean);
  insert into editorial_portal.doc_release_sources(revision,ref,candidate_id) values(target,x->>'ref',(x->>'candidate_id')::uuid);
 end loop;
 update editorial_portal.doc_release_pointer set revision=target where singleton;
 return jsonb_build_object('activated',true,'revision',target,'parent_revision',parent,'added',jsonb_array_length(p->'additions'));
end $$;
revoke all on function editorial_portal.release_v137(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function editorial_portal.release_v137(text,jsonb) to authenticated;
create function public.ac_editorial_release_v137(op text,payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select editorial_portal.release_v137(op,payload)$$;
revoke all on function public.ac_editorial_release_v137(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_release_v137(text,jsonb) to authenticated;

create function editorial_portal.planner_v137() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a jsonb; rev text; s jsonb;
begin
 -- Existing RPC verifies current administrative role before accessing any data.
 a:=editorial_portal.planner_v134();
 rev:=editorial_portal.active_doc_revision_v137();
 select coalesce(jsonb_agg(jsonb_build_object('ref',e.ref,'track',e.track,'competency',e.competency,'citation',e.citation,'url',e.url,'normative',e.normative,'claim',c.payload->>'claim','candidate_id',c.id) order by e.ref,e.track,e.competency),'[]') into s
 from editorial_private.evidence e left join editorial_portal.doc_release_sources x on x.revision=e.revision and x.ref=e.ref left join editorial_portal.doc_candidates c on c.id=x.candidate_id where e.revision=rev and editorial_portal.doc_evidence_available_v137(e.revision,e.ref,e.track,e.competency);
 return a||jsonb_build_object('catalog_revision',rev,'sources',s,'release_protocol',1);
end $$;
revoke all on function editorial_portal.planner_v137() from public,anon,authenticated,service_role;
grant execute on function editorial_portal.planner_v137() to authenticated;
create function public.ac_editorial_planner_v137() returns jsonb language sql stable security invoker set search_path='' as $$select editorial_portal.planner_v137()$$;
revoke all on function public.ac_editorial_planner_v137() from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_planner_v137() to authenticated;
create or replace function editorial_portal.import_batch_v131(batch_code text, items jsonb, confirmed_hash text default null)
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
 perform 1 from editorial_portal.doc_release_pointer where singleton for share;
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
   if q.content_meta->>'catalog_revision' is distinct from editorial_portal.active_doc_revision_v137() then raise exception 'catalog revision not active; refresh planner';end if;
   if exists(select 1 from jsonb_array_elements_text(q.content_meta->'evidence_ids') e(ref) where not editorial_portal.doc_evidence_available_v137(q.content_meta->>'catalog_revision',e.ref,q.track_id,q.competency)) then raise exception 'evidence not currently available';end if;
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

create or replace function editorial_portal.library_v136(op text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c editorial_portal.doc_candidates%rowtype; w jsonb; x jsonb; arr jsonb; t jsonb; tr text; co text; lk text; fp text; total int:=0; day0 date:=(now() at time zone 'America/Sao_Paulo')::date; until0 date; decision0 text; norm boolean; source boolean; n int; mid uuid; dig text; parent constant text:=editorial_portal.active_doc_revision_v137();
begin
 if actor is null or not exists(select 1 from editorial_portal.roles r where r.user_id=actor and r.active and r.role='admin' for share) then raise exception 'editorial access denied' using errcode='42501';end if;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>262144 then raise exception 'invalid payload';end if;
 if op='list' then
  select coalesce(jsonb_agg(editorial_portal.doc_snapshot_v136(v) order by v.created_at desc,v.id),'[]'::jsonb) into arr from (select * from editorial_portal.doc_candidates order by created_at desc,id limit 200)v;
  return jsonb_build_object('items',arr,'total',(select count(*) from editorial_portal.doc_candidates),'manifests',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'digest',m.digest,'created_at',m.created_at,'count',jsonb_array_length(m.snapshot->'items')) order by m.created_at desc),'[]'::jsonb) from (select * from editorial_portal.doc_manifests order by created_at desc limit 30)m),'catalog_revision',parent);
 elsif op='save' then
  if payload->>'catalog_revision' is distinct from parent or payload->>'schema' is distinct from 'ac-document-candidates-v1' or jsonb_typeof(payload->'candidates') is distinct from 'array' or jsonb_array_length(payload->'candidates') not between 1 and 36 then raise exception 'invalid candidate batch';end if;
  for x in select value from jsonb_array_elements(payload->'candidates') loop
   if jsonb_typeof(x) is distinct from 'object' or (select count(*) from jsonb_object_keys(x))<>12 or not x ?& array['task_id','title','issuer','edition','url','access','checked_at','locator','claim','limitations','normative','status'] or x->>'status' is distinct from 'candidato' or x->>'access' not in ('lido','pendente') or x->>'normative' not in ('nao_aplicavel','pendente','conferencia_reportada') then raise exception 'invalid candidate';end if;
   if exists(select 1 from jsonb_each(x) e where e.key in ('task_id','title','issuer','edition','url','access','limitations','normative','status') and jsonb_typeof(e.value) is distinct from 'string') or length(x->>'title') not between 3 and 300 or length(x->>'issuer') not between 2 and 300 or length(x->>'edition') not between 2 and 100 or length(x->>'limitations') not between 5 and 1500 or length(x->>'url')>2048 or x->>'url' !~ '^https://[A-Za-z0-9.-]+(/[[:graph:]]*|[?#][[:graph:]]*)?$' or x->>'url' ~ '[[:space:]<>"]' then raise exception 'invalid source fields';end if;
   t:=(x->>'task_id')::jsonb;
   if jsonb_typeof(t) is distinct from 'array' or jsonb_array_length(t)<>2 or not exists(select 1 from editorial_portal.doc_competencies m where m.track=t->>0 and m.competency=t->>1) then raise exception 'unknown competency';end if;
   tr:=t->>0;co:=t->>1;
   if x->>'access'='lido' then
    if jsonb_typeof(x->'checked_at') is distinct from 'string' or (x->>'checked_at') !~ '^\d{4}-\d{2}-\d{2}$' or (x->>'checked_at')::date>day0 or jsonb_typeof(x->'locator') is distinct from 'string' or length(x->>'locator') not between 3 and 300 or jsonb_typeof(x->'claim') is distinct from 'string' or length(x->>'claim') not between 15 and 1500 then raise exception 'invalid reading report';end if;
   elsif x->'checked_at' is distinct from 'null'::jsonb or x->'locator' is distinct from 'null'::jsonb or x->'claim' is distinct from 'null'::jsonb or x->>'normative'='conferencia_reportada' then raise exception 'unread source has purported evidence';end if;
   lk:=encode(sha256(convert_to(jsonb_build_array(regexp_replace(x->>'url','[#].*$',''),lower(btrim(coalesce(x->>'locator',''))))::text,'UTF8')),'hex');
   fp:=encode(sha256(convert_to(jsonb_build_array(tr,co,lk,lower(btrim(coalesce(x->>'claim',''))))::text,'UTF8')),'hex');
   insert into editorial_portal.doc_candidates(track,competency,payload,fingerprint,location_key,submitted_by) values(tr,co,x,fp,lk,actor) on conflict(fingerprint) do nothing;
   get diagnostics n=row_count;total:=total+n;
  end loop;
  return jsonb_build_object('saved',total,'duplicates',jsonb_array_length(payload->'candidates')-total);
 elsif op='review' then
  select * into c from editorial_portal.doc_candidates where id=(payload->>'id')::uuid for update;
  if not found then raise exception 'candidate unavailable';end if;
  w:=editorial_portal.doc_snapshot_v136(c);
  if payload->>'token' is distinct from w->>'token' or payload->'confirmed' is distinct from 'true'::jsonb then raise exception 'explicit confirmation and fresh snapshot required';end if;
  decision0:=payload->>'decision';source:=payload->'source_reopened' is not distinct from 'true'::jsonb;norm:=payload->'normative_rechecked' is not distinct from 'true'::jsonb;
  if decision0 not in ('recommend','hold','reject') or length(btrim(coalesce(payload->>'notes',''))) not between 20 and 2000 then raise exception 'invalid review';end if;
  until0:=null;
  if decision0='recommend' then
   if c.payload->>'access'<>'lido' or not source or ((c.payload->>'normative'<>'nao_aplicavel' or c.track='comum' and c.competency in ('LDB','ECA','BNCC','Educação inclusiva','Direitos humanos e diversidade','EJA','Bases legais da SME')) and not norm) then raise exception 'reopen source and verify normative status';end if;
   if (w->>'conflicts')::int>0 and payload->'conflicts_checked' is distinct from 'true'::jsonb then raise exception 'resolve conflicting reports';end if;
   until0:=day0+case when c.payload->>'normative'='nao_aplicavel' and not (c.track='comum' and c.competency in ('LDB','ECA','BNCC','Educação inclusiva','Direitos humanos e diversidade','EJA','Bases legais da SME')) then 180 else 30 end;
  end if;
  insert into editorial_portal.doc_reviews(candidate_id,reviewer_id,decision,notes,source_reopened,normative_rechecked,valid_until) values(c.id,actor,decision0,btrim(payload->>'notes'),source,norm,until0);
  return jsonb_build_object('ok',true,'state',decision0);
 elsif op='stage' then
  if payload->'confirmed' is distinct from 'true'::jsonb or jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') not between 1 and 36 then raise exception 'explicit staging confirmation required';end if;
  arr:='[]'::jsonb;
  for x in select value from jsonb_array_elements(payload->'items') order by value->>'id' loop
   select * into c from editorial_portal.doc_candidates where id=(x->>'id')::uuid for update;
   if not found then raise exception 'candidate unavailable';end if;
   w:=editorial_portal.doc_snapshot_v136(c);
   if w->>'state' is distinct from 'recommend' or (w->>'conflicts')::int>0 or w->>'token' is distinct from x->>'token' or exists(select 1 from jsonb_array_elements(arr) a where a->>'id'=w->>'id') then raise exception 'candidate not current, recommended or unique';end if;
   arr:=arr||jsonb_build_array(w);
  end loop;
  w:=jsonb_build_object('schema','ac-library-proposal-v1','parent_revision',parent,'status','staged_not_active','items',arr);
  dig:=encode(sha256(convert_to(w::text,'UTF8')),'hex');
  insert into editorial_portal.doc_manifests(parent_revision,snapshot,digest,created_by) values(parent,w,dig,actor) on conflict(digest) do nothing returning id into mid;
  if mid is null then select id into mid from editorial_portal.doc_manifests where digest=dig;end if;
  return jsonb_build_object('id',mid,'digest',dig,'status','staged_not_active','snapshot',w);
 elsif op='manifest' then
  select snapshot into w from editorial_portal.doc_manifests where id=(payload->>'id')::uuid;
  if not found then raise exception 'manifest unavailable';end if;
  total:=0;
  for x in select value from jsonb_array_elements(w->'items') loop
   select * into c from editorial_portal.doc_candidates where id=(x->>'id')::uuid;
   if not found then total:=total+1;continue;end if;
   t:=editorial_portal.doc_snapshot_v136(c);
   if t->>'token' is distinct from x->>'token' or t->>'state' is distinct from 'recommend' or t->>'conflicts' is distinct from x->>'conflicts' then total:=total+1;end if;
  end loop;
  return jsonb_build_object('snapshot',w,'stale_items',total,'status','staged_not_active');
 end if;
 raise exception 'unknown operation';
end $$;

commit;