begin;
CREATE OR REPLACE FUNCTION editorial_private.validate_draft(q public.questions)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m jsonb:=q.content_meta; evidence_ref text; ev editorial_private.evidence%rowtype; first_ref boolean:=true; has_norm boolean:=false; tag jsonb; ix integer; n integer;
begin
 if q.id !~ '^ac[0-9]{2}-[a-z0-9-]{4,40}$' or q.version<>1 or q.origin<>'autoral' or q.target_board<>'FCC' or q.published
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
  if not editorial_portal.doc_evidence_available_v137(m->>'catalog_revision',evidence_ref,q.track_id,q.competency) then raise exception 'evidence requires documentary revalidation: %',evidence_ref;end if;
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
end $function$
;

commit;
