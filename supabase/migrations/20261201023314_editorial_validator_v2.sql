begin;
create schema editorial_private;
revoke all on schema editorial_private from public,anon,authenticated,service_role;
create table editorial_private.evidence (
 revision text not null, ref text not null, track text not null, competency text not null,
 url text not null, citation text not null, normative boolean not null,
 primary key(revision,ref,track,competency)
);
create table editorial_private.approvals (
 question_id text primary key references public.questions(id),
 snapshot jsonb not null, review jsonb not null, approved_at timestamptz not null default now(),
 approved_by name not null default current_user
);
alter table editorial_private.evidence enable row level security;
alter table editorial_private.approvals enable row level security;
revoke all on all tables in schema editorial_private from public,anon,authenticated,service_role;
insert into editorial_private.evidence(revision,ref,track,competency,url,citation,normative) values
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E1','comum','Diretrizes curriculares municipais','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E1 | pp. 16–17 impressas; PDF pp. 16–17 (1-based)',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E1','comum','Currículo e PPP','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E1 | pp. 16–17 impressas; PDF pp. 16–17 (1-based)',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E2','portugues','Gêneros discursivos','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E2 | p. 123 impressa / PDF p. 123; quadro de gêneros discursivos',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E2','portugues','Multiletramentos','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E2 | p. 123 impressa / PDF p. 123; quadro de gêneros discursivos',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E3','ingles','Reading','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E3 | cap. 17, pp. 141–143 impressas / PDF pp. 141–143',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-DIRETRIZES-AF-2015:E3','ingles','Interculturality and ELF','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/11%20Diretrizes%20Curriculares%20da%20Educa%C3%A7%C3%A3o%20B%C3%A1sica%20para%20o%20Ensino%20Fundamental%20Anos%20Finais%20(2%C2%AA%20Ed.).pdf','SME-DIRETRIZES-AF-2015:E3 | cap. 17, pp. 141–143 impressas / PDF pp. 141–143',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-QUADROS-AF-2013:E1','comum','Diretrizes curriculares municipais','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/07_quadros_anos_finais.pdf','SME-QUADROS-AF-2013:E1 | p. 11 impressa; PDF p. 12',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-QUADROS-AF-2013:E1','comum','Planejamento e trabalho docente','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/07_quadros_anos_finais.pdf','SME-QUADROS-AF-2013:E1 | p. 11 impressa; PDF p. 12',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SME-QUADROS-AF-2013:E2','ciencias','Investigação científica','https://educa.campinas.sp.gov.br/sites/educa.campinas.sp.gov.br/files/2021-11/07_quadros_anos_finais.pdf','SME-QUADROS-AF-2013:E2 | p. 31 impressa; PDF p. 32; Ciências, Ciclo III, 6º ano',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E1','comum','LDB','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E1 | art. 12, I e XII; art. 13, I–IV',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E1','comum','Currículo e PPP','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E1 | art. 12, I e XII; art. 13, I–IV',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E1','comum','Planejamento e trabalho docente','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E1 | art. 12, I e XII; art. 13, I–IV',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E2','comum','LDB','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E2 | art. 14, caput e incisos I–II; redação Lei 14.644/2023',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E2','comum','Gestão democrática','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E2 | art. 14, caput e incisos I–II; redação Lei 14.644/2023',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E3','comum','LDB','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E3 | art. 14-A; Lei 15.001/2024',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LDB:E4','comum','LDB','https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm','FED-LDB:E4 | art. 12, VIII, alíneas a–b; Lei 15.231/2025',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-ECA:E1','comum','ECA','https://www.planalto.gov.br/ccivil_03/leis/l8069compilado.htm','FED-ECA:E1 | art. 53, I–V e parágrafo único',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','FED-LBI:E1','comum','Educação inclusiva','https://planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm','FED-LBI:E1 | arts. 27 e 28, I',true),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-OPENSTAX-GEN:E1','ciencias','Genética','https://openstax.org/books/biology-2e/pages/12-1-mendels-experiments-and-the-laws-of-probability','SCI-OPENSTAX-GEN:E1 | §12.1; Learning Objectives e descrição dos cruzamentos F1/F2',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-OPENSTAX-EVOL:E1','ciencias','Evolução','https://openstax.org/books/biology-2e/pages/19-1-population-evolution','SCI-OPENSTAX-EVOL:E1 | §19.1; equilíbrio de Hardy-Weinberg, fig. 19.2',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-OPENSTAX-EVOL:E1','ciencias','Genética','https://openstax.org/books/biology-2e/pages/19-1-population-evolution','SCI-OPENSTAX-EVOL:E1 | §19.1; equilíbrio de Hardy-Weinberg, fig. 19.2',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-OPENSTAX-QUIM:E1','ciencias','Química','https://openstax.org/books/chemistry-2e/pages/4-3-reaction-stoichiometry','SCI-OPENSTAX-QUIM:E1 | §4.3; equação de síntese de amônia e fatores estequiométricos',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-SASSERON-2015:E1','ciencias','Investigação científica','https://www.scielo.br/j/epec/a/K556Lc5V7Lnh8QcckBTTMcq/?lang=pt','SCI-SASSERON-2015:E1 | introdução e resumo; HTML',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','SCI-SASSERON-2015:E1','ciencias','Didática de Ciências e BNCC','https://www.scielo.br/j/epec/a/K556Lc5V7Lnh8QcckBTTMcq/?lang=pt','SCI-SASSERON-2015:E1 | introdução e resumo; HTML',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','ING-BC-ASSESSMENT:E1','ingles','Assessment and literacy','https://www.teachingenglish.org.uk/professional-development/teachers/assessing-learning/different-ways-assess-learning','ING-BC-ASSESSMENT:E1 | While viewing 1 e 2; transcrição 14:23–19:36',false),
('e04e0d55298a8ad498a6231ba2592641ad1fe0de','ING-BC-ASSESSMENT:E1','comum','Avaliação formativa','https://www.teachingenglish.org.uk/professional-development/teachers/assessing-learning/different-ways-assess-learning','ING-BC-ASSESSMENT:E1 | While viewing 1 e 2; transcrição 14:23–19:36',false);
create function editorial_private.validate_draft(q public.questions) returns void
language plpgsql security invoker set search_path='' as $$
declare m jsonb:=q.content_meta; ref text; ev editorial_private.evidence%rowtype; first_ref boolean:=true; has_norm boolean:=false; tag jsonb; ix integer; n integer;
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
 for ref in select jsonb_array_elements_text(m->'evidence_ids') loop
  select * into ev from editorial_private.evidence e where e.revision=m->>'catalog_revision' and e.ref=ref and e.track=q.track_id and e.competency=q.competency;
  if not found then raise exception 'evidence not permitted: %',ref;end if;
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
end $$;
create function editorial_private.guard_question() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' then
  if old.content_meta->>'editorial_schema'='2' and old.published then raise exception 'preserve published editorial item';end if;return old;
 end if;
 if tg_op='INSERT' then
  if new.published then raise exception 'import as draft first';end if;
  perform editorial_private.validate_draft(new);return new;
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
end $$;
create trigger ac_editorial_guard_v2 before insert or update or delete on public.questions for each row execute function editorial_private.guard_question();
create function editorial_private.publish_reviewed(qid text, expected jsonb, review jsonb) returns text
language plpgsql security invoker set search_path='' as $$
declare q public.questions%rowtype; rubric jsonb:=review->'rubric'; k text; n integer; total integer:=0; d date; today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 lock table public.questions in share row exclusive mode;
 select * into q from public.questions where id=qid for update;
 if not found or q.published or expected is distinct from to_jsonb(q) then raise exception 'draft missing, changed or already published';end if;
 perform editorial_private.validate_draft(q);
 if q.normative_status='revisar' then raise exception 'normative hold';end if;
 if jsonb_typeof(review) is distinct from 'object' or review->'human_confirmed' is distinct from 'true'::jsonb or review->'sources_rechecked' is distinct from 'true'::jsonb or review->'non_isomorphic_confirmed' is distinct from 'true'::jsonb or
  coalesce(review->>'reviewer_id','') !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or review->>'reviewer_id'=q.content_meta->>'author_id' or
  review->'independent_answer' is distinct from to_jsonb(q.correct_index) or length(btrim(coalesce(review->>'notes','')))<20 or
  coalesce(review->>'review_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(rubric) is distinct from 'object'
 then raise exception 'independent human review required';end if;
 d:=(review->>'review_date')::date;
 if d>today or d<today-30 then raise exception 'review date expired or future';end if;
 if q.normative_status='vigente' and (review->>'normative_check') is distinct from (review->>'review_date') then raise exception 'normative recheck required on review date';end if;
 foreach k in array array['alignment','accuracy','cognitive_demand','distractors','feedback','traceability'] loop
  if jsonb_typeof(rubric->k) is distinct from 'number' or coalesce(rubric->>k,'') not in ('1','2') then raise exception 'rubric incomplete or zero';end if;
  n:=(rubric->>k)::int; if k in ('accuracy','traceability') and n<>2 then raise exception 'accuracy and traceability must be 2';end if;total:=total+n;
 end loop;
 if total<10 then raise exception 'rubric below 10';end if;
 q.published:=true;q.reviewed_at:=d;
 q.content_meta:=q.content_meta||jsonb_build_object('review_status','revisao_humana','review_date',d::text,'normative_check',case when q.normative_status='vigente' then d::text else null end);
 insert into editorial_private.approvals(question_id,snapshot,review) values(q.id,to_jsonb(q)-'published',review);
 update public.questions set published=true,reviewed_at=q.reviewed_at,content_meta=q.content_meta where id=q.id;
 return q.id;
end $$;
revoke all on all functions in schema editorial_private from public,anon,authenticated,service_role;
commit;

