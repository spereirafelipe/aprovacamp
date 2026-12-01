begin;
alter table public.questions add column study_enabled boolean not null default true;
comment on column public.questions.study_enabled is 'Independent editorial eligibility; false preserves publication and historical answers.';
create table editorial_private.retirements(
 question_id text primary key references public.questions(id),
 question_version integer not null,
 snapshot jsonb not null,
 reviewer_id text not null check(reviewer_id ~ '^[a-z0-9][a-z0-9_-]{2,59}$'),
 reason text not null check(length(btrim(reason))>=20),
 retired_at timestamptz not null default now(),
 retired_by name not null default current_user
);
alter table editorial_private.retirements enable row level security;
revoke all on editorial_private.retirements from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.ac_attempt_guard_v09()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'invalid owner'; end if;
 if not exists(select 1 from public.questions q where q.id=new.question_id and q.version=new.question_version and q.published and q.study_enabled and q.normative_status in ('vigente','nao_aplicavel')) then raise exception 'question not eligible'; end if;
 new.created_at:=now();
 return new;
end $function$;
CREATE OR REPLACE FUNCTION public.ac_coop_week_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.week_start<>date_trunc('week',now() at time zone 'America/Sao_Paulo')::date then raise exception 'invalid week';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'version',q.version) order by q.rank),'[]'::jsonb) into new.items from
 (select id,version,md5(new.pair_id::text||new.week_start::text||id) rank from public.questions where track_id='comum' and published and study_enabled and normative_status in ('vigente','nao_aplicavel') order by rank,id limit 5) q;
 if jsonb_array_length(new.items)<>5 then raise exception 'insufficient common questions';end if;
 new.created_at:=now();return new;
end $function$;
CREATE OR REPLACE FUNCTION public.ac_group_week_guard_v104()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.week_start<>date_trunc('week',now() at time zone 'America/Sao_Paulo')::date then raise exception 'invalid week';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'version',q.version) order by q.rank,q.id),'[]'::jsonb) into new.items
 from (select id,version,md5(new.group_id::text||new.week_start::text||id) rank from public.questions where track_id='comum' and published and study_enabled and normative_status in ('vigente','nao_aplicavel') order by rank,id limit 5) q;
 if jsonb_array_length(new.items)<>5 then raise exception 'insufficient common questions';end if;
 new.created_at:=now();return new;
end $function$;
CREATE OR REPLACE FUNCTION public.aprovacamp_sim_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 item jsonb; item_id text; item_version integer; choice integer;
 q public.questions%rowtype;
 pathway text; result jsonb:='[]'::jsonb; ids text[]:=array[]::text[];
 block_name text; n integer:=0; lang integer:=0; ped integer:=0; math integer:=0; info integer:=0; current_affairs integer:=0; specific integer:=0; common_count integer:=0;
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'invalid owner'; end if;
 select p.pathway into pathway from public.profiles p where p.user_id=new.user_id;
 if pathway is null or not ((pathway='ciencias' and new.target_track='ciencias') or (pathway='linguagens' and new.target_track in ('portugues','ingles'))) then raise exception 'invalid target'; end if;
 if new.preset not in ('quick','fcc2016','vunesp2022','vunesp2023') or jsonb_typeof(new.items)<>'array' or jsonb_array_length(new.items) not between 1 and 50 then raise exception 'invalid simulation'; end if;
 if new.preset='quick' and jsonb_array_length(new.items) not in (5,10,15) then raise exception 'invalid quick length'; end if;
 if new.preset<>'quick' and jsonb_array_length(new.items)<>50 then raise exception 'incomplete historical model'; end if;
 if new.started_at>now()+interval '5 minutes' then raise exception 'invalid start'; end if;
 for item in select value from jsonb_array_elements(new.items) loop
   if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'id') is distinct from 'string' or jsonb_typeof(item->'version') is distinct from 'number' or not (item ? 'choice') then raise exception 'invalid item'; end if;
   item_id:=item->>'id'; item_version:=(item->>'version')::integer;
   if item_id=any(ids) then raise exception 'duplicate item'; end if;
   ids:=array_append(ids,item_id);
   if item->'choice'='null'::jsonb then choice:=null;
   elsif jsonb_typeof(item->'choice')='number' and (item->>'choice') ~ '^[0-4]$' then choice:=(item->>'choice')::integer;
   else raise exception 'invalid choice'; end if;
   select * into q from public.questions where id=item_id and version=item_version and published and study_enabled and normative_status in ('vigente','nao_aplicavel');
   if not found or q.track_id not in ('comum',new.target_track) then raise exception 'unavailable question'; end if;
   if q.track_id=new.target_track then block_name:='specific'; specific:=specific+1;
   elsif q.competency in ('Interpretação','Coesão e coerência','Semântica e argumentação','Morfossintaxe e norma-padrão') then block_name:='language';lang:=lang+1;
   elsif q.competency in ('Matemática','Raciocínio lógico') then block_name:='math';math:=math+1;
   elsif q.competency='Informática' then block_name:='info';info:=info+1;
   elsif q.competency='Atualidades' then block_name:='current';current_affairs:=current_affairs+1;
   else block_name:='pedagogy';ped:=ped+1;
   end if;
   n:=n+1;
   if q.track_id='comum' then common_count:=common_count+1; end if;
   result:=result||jsonb_build_array(jsonb_build_object('id',q.id,'version',q.version,'choice',choice,'track',q.track_id,'competency',q.competency,'block',block_name,'prompt',q.prompt,'options',q.options,'correct',q.correct_index,'feedback',q.feedback,'source',q.source_ref));
 end loop;
 if new.preset='quick' and (common_count<>ceil(n/2.0) or specific<>floor(n/2.0)) then raise exception 'invalid quick distribution'; end if;
 if new.preset='fcc2016' and not (lang=10 and ped+current_affairs=15 and specific=25 and math=0 and info=0) then raise exception 'invalid FCC distribution'; end if;
 if new.preset='vunesp2022' and not (lang=10 and math=5 and ped=10 and specific=25 and info=0 and current_affairs=0) then raise exception 'invalid Vunesp 2022 distribution'; end if;
 if new.preset='vunesp2023' and not (lang=10 and math=4 and info=3 and current_affairs=3 and ped=10 and specific=20) then raise exception 'invalid Vunesp 2023 distribution'; end if;
 new.items:=result;
 new.created_at:=now();
 return new;
end;
$function$;
CREATE OR REPLACE FUNCTION editorial_private.guard_question()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if tg_op='DELETE' then
  if old.published then raise exception 'preserve published editorial item';end if;return old;
 end if;
 if tg_op='INSERT' then
  if new.published or not new.study_enabled then raise exception 'import as active draft first';end if;
  perform editorial_private.validate_draft(new);return new;
 end if;
 if old.published and not new.published then raise exception 'preserve historical publication';end if;
 if old.study_enabled is distinct from new.study_enabled then
  if not old.published or not old.study_enabled or new.study_enabled or not exists(select 1 from editorial_private.retirements r where r.question_id=old.id and r.question_version=old.version and r.snapshot=to_jsonb(old)) or (to_jsonb(old)-'study_enabled') is distinct from (to_jsonb(new)-'study_enabled') then raise exception 'controlled retirement required';end if;
  return new;
 end if;
 if old.content_meta->>'editorial_schema'='2' and old.published then
  if (to_jsonb(old)-'normative_status') is distinct from (to_jsonb(new)-'normative_status') or
    (old.normative_status is distinct from new.normative_status and new.normative_status not in ('revisar','superada','historica'))
  then raise exception 'published editorial item immutable; create successor';end if;
  return new;
 end if;
 if new.published and not old.published then
  if not exists(select 1 from editorial_private.approvals a where a.question_id=new.id and a.snapshot=to_jsonb(new)-'published') then raise exception 'human editorial approval required';end if;
 elsif not new.published then
  perform editorial_private.validate_draft(new);
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION editorial_private.validate_draft(q questions)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m jsonb:=q.content_meta; evidence_ref text; ev editorial_private.evidence%rowtype; first_ref boolean:=true; has_norm boolean:=false; tag jsonb; ix integer; n integer;
begin
 if q.id !~ '^ac[0-9]{2}-[a-z0-9-]{4,40}$' or q.version<>1 or q.origin<>'autoral' or q.target_board<>'FCC' or q.published or not q.study_enabled
 or coalesce(m->>'editorial_schema','')<>'2' or coalesce(m->>'catalog_revision','') !~ '^[a-f0-9]{40}$'
 or coalesce(m->>'batch','') !~ '^CF-[0-9]{3,6}$' or coalesce(m->>'family_id','') !~ '^[A-Z0-9][A-Z0-9_-]{3,59}$'
 or coalesce(m->>'author_id','') !~ '^[a-z0-9][a-z0-9_-]{2,59}$'
 or coalesce(m->>'cognitive','') not in ('recordar','compreender','aplicar','analisar','avaliar')
 or coalesce(m->>'variant','') not in ('reconhecimento','aplicacao','transferencia')
 or coalesce(m->>'format','') not in ('direta','caso','proposicoes','dados','texto')
 or coalesce(m->>'review_status','') not in ('rascunho','revisao_ia')
 or length(btrim(coalesce(m->>'skill','')))<5 or length(btrim(coalesce(m->>'context_signature','')))<12
 or length(btrim(coalesce(m->>'solution','')))<10 or length(btrim(q.prompt))<10 or length(btrim(q.topic))=0
 or q.normative_status not in ('vigente','nao_aplicavel','revisar') or q.reviewed_at is not null
 then raise exception 'editorial draft invalid'; end if;
 if jsonb_typeof(m->'evidence_ids') is distinct from 'array' or jsonb_typeof(m->'distractor_tags') is distinct from 'array' then raise exception 'editorial lists required'; end if;
 if jsonb_array_length(m->'evidence_ids') not between 1 and 8 or jsonb_array_length(m->'distractor_tags')<>5 then raise exception 'editorial list length';end if;
 if (select count(distinct x) from jsonb_array_elements_text(m->'evidence_ids') x)<>jsonb_array_length(m->'evidence_ids') then raise exception 'duplicate evidence';end if;
 for evidence_ref in select jsonb_array_elements_text(m->'evidence_ids') loop
  select * into ev from editorial_private.evidence e where e.revision=m->>'catalog_revision' and e.ref=evidence_ref and e.track=q.track_id and e.competency=q.competency;
  if not found then raise exception 'evidence not permitted: %',evidence_ref;end if;
  if first_ref and (q.source_url is distinct from ev.url or q.source_ref is distinct from ev.citation) then raise exception 'primary source mismatch';end if;
  first_ref:=false;has_norm:=has_norm or ev.normative;
 end loop;
 if has_norm and q.normative_status='nao_aplicavel' then raise exception 'normative evidence requires control';end if;
 if exists(select 1 from jsonb_array_elements(q.options) x where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}'))=0)
 or exists(select 1 from jsonb_array_elements(q.feedback) x where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}'))=0)
 or (select count(distinct lower(regexp_replace(btrim(x),'\s+',' ','g'))) from jsonb_array_elements_text(q.options)x)<>5 then raise exception 'invalid alternatives or feedback';end if;
 for ix in 0..4 loop
  tag:=m->'distractor_tags'->ix;
  if jsonb_typeof(tag) is distinct from 'string' or (ix=q.correct_index and tag#>>'{}'<>'correta') or
    (ix<>q.correct_index and tag#>>'{}' not in ('confusao_conceitual','leitura_parcial','inferencia_indevida','generalizacao','erro_procedimental','legislacao_desatualizada','confusao_metodologica','outro_justificado')) then raise exception 'invalid distractor tag';end if;
 end loop;
 if exists(select 1 from public.questions x where x.id<>q.id and lower(regexp_replace(btrim(x.prompt),'\s+',' ','g'))=lower(regexp_replace(btrim(q.prompt),'\s+',' ','g'))) then raise exception 'duplicate prompt';end if;
 if exists(select 1 from public.questions x where x.id<>q.id and x.content_meta->>'family_id'=m->>'family_id' and ((x.track_id,x.competency)<>(q.track_id,q.competency) or lower(regexp_replace(btrim(x.content_meta->>'context_signature'),'\s+',' ','g'))=lower(regexp_replace(btrim(m->>'context_signature'),'\s+',' ','g')))) then raise exception 'family conflict or duplicate context';end if;
 if m ? 'supersedes' and not exists(select 1 from public.questions x where x.id=m->>'supersedes' and x.id<>q.id and x.published and x.track_id=q.track_id and x.competency=q.competency) then raise exception 'invalid predecessor';end if;
end $function$;
create function editorial_private.retire_reviewed(qid text,expected jsonb,review jsonb) returns text
language plpgsql security invoker set search_path='' as $$
declare q public.questions%rowtype;
begin
 select * into q from public.questions where id=qid for update;
 if not found or not q.published or not q.study_enabled or expected is distinct from to_jsonb(q) then raise exception 'question missing, changed or already retired';end if;
 if review->'human_confirmed' is distinct from 'true'::jsonb or coalesce(review->>'reviewer_id','') !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or length(btrim(coalesce(review->>'reason','')))<20 then raise exception 'human retirement decision required';end if;
 insert into editorial_private.retirements(question_id,question_version,snapshot,reviewer_id,reason) values(q.id,q.version,to_jsonb(q),review->>'reviewer_id',review->>'reason');
 update public.questions set study_enabled=false where id=q.id;
 return q.id;
end $$;
revoke all on function editorial_private.retire_reviewed(text,jsonb,jsonb) from public,anon,authenticated,service_role;
alter policy attempts_insert on public.attempts with check ((select auth.uid())=user_id and exists(select 1 from public.questions q where q.id=attempts.question_id and q.version=attempts.question_version and q.published and q.study_enabled and q.normative_status in ('vigente','nao_aplicavel')));
commit;
