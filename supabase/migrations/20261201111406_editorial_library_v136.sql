begin;
create table editorial_portal.doc_competencies(track text not null,competency text not null,primary key(track,competency));
insert into editorial_portal.doc_competencies values ('comum','Interpretação'),
('comum','Coesão e coerência'),
('comum','Semântica e argumentação'),
('comum','Morfossintaxe e norma-padrão'),
('comum','Gestão democrática'),
('comum','Avaliação formativa'),
('comum','Currículo e PPP'),
('comum','Tendências pedagógicas'),
('comum','Aprendizagem e desenvolvimento'),
('comum','Planejamento e trabalho docente'),
('comum','Alfabetização e letramento'),
('comum','LDB'),
('comum','ECA'),
('comum','BNCC'),
('comum','Educação inclusiva'),
('comum','Direitos humanos e diversidade'),
('comum','EJA'),
('comum','Diretrizes curriculares municipais'),
('comum','Avaliação na rede'),
('comum','Bases legais da SME'),
('comum','Cadernos temáticos'),
('comum','Matemática'),
('comum','Raciocínio lógico'),
('comum','Informática'),
('comum','Atualidades'),
('ciencias','Evolução'),
('ciencias','Ecologia'),
('ciencias','Genética'),
('ciencias','Fisiologia humana'),
('ciencias','Saúde e microbiologia'),
('ciencias','Reprodução e sexualidade'),
('ciencias','Diversidade dos seres vivos'),
('ciencias','Química'),
('ciencias','Termologia'),
('ciencias','Mecânica'),
('ciencias','Eletricidade e óptica'),
('ciencias','Astronomia'),
('ciencias','Geociências e clima'),
('ciencias','Investigação científica'),
('ciencias','Ciência, tecnologia e sociedade'),
('ciencias','Didática de Ciências e BNCC'),
('portugues','Gêneros discursivos'),
('portugues','Coesão'),
('portugues','Semântica e argumentação'),
('portugues','Intertextualidade'),
('portugues','Leitura e produção textual'),
('portugues','Variação linguística'),
('portugues','Morfossintaxe'),
('portugues','Oralidade e escrita'),
('portugues','Norma-padrão e ortografia'),
('portugues','Formação do leitor'),
('portugues','Literatura'),
('portugues','Ensino de Português'),
('portugues','Multiletramentos'),
('ingles','Reading'),
('ingles','Vocabulary in context'),
('ingles','Grammar in use'),
('ingles','Cohesion and discourse'),
('ingles','Phonology'),
('ingles','Communicative approach'),
('ingles','Task-based learning'),
('ingles','Interculturality and ELF'),
('ingles','Teaching children and adolescents'),
('ingles','Assessment and literacy');
create table editorial_portal.doc_candidates(
 id uuid primary key default gen_random_uuid(), track text not null, competency text not null,
 payload jsonb not null, fingerprint text not null unique, location_key text not null,
 submitted_by uuid not null references public.profiles(user_id), created_at timestamptz not null default now(),
 foreign key(track,competency) references editorial_portal.doc_competencies(track,competency)
);
create index doc_candidate_location_idx on editorial_portal.doc_candidates(location_key);
create table editorial_portal.doc_reviews(
 id uuid primary key default gen_random_uuid(),candidate_id uuid not null references editorial_portal.doc_candidates(id),
 reviewer_id uuid not null references public.profiles(user_id), decision text not null check(decision in ('recommend','hold','reject')),
 notes text not null check(length(btrim(notes)) between 20 and 2000), source_reopened boolean not null, normative_rechecked boolean not null,
 reviewed_at timestamptz not null default now(), valid_until date,
 check(decision<>'recommend' or (source_reopened and valid_until is not null))
);
create index doc_reviews_candidate_idx on editorial_portal.doc_reviews(candidate_id,reviewed_at desc,id);
create table editorial_portal.doc_manifests(
 id uuid primary key default gen_random_uuid(), parent_revision text not null,
 snapshot jsonb not null, digest text not null unique, created_by uuid not null references public.profiles(user_id),
 created_at timestamptz not null default now()
);
alter table editorial_portal.doc_competencies enable row level security;
alter table editorial_portal.doc_candidates enable row level security;
alter table editorial_portal.doc_reviews enable row level security;
alter table editorial_portal.doc_manifests enable row level security;
revoke all on editorial_portal.doc_competencies,editorial_portal.doc_candidates,editorial_portal.doc_reviews,editorial_portal.doc_manifests from public,anon,authenticated,service_role;

create function editorial_portal.doc_snapshot_v136(c editorial_portal.doc_candidates) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',c.id,'track',c.track,'competency',c.competency,'candidate',c.payload,'created_at',c.created_at,
 'review',case when w.id is null then null else jsonb_build_object('id',w.id,'decision',w.decision,'notes',w.notes,'source_reopened',w.source_reopened,'normative_rechecked',w.normative_rechecked,'reviewed_at',w.reviewed_at,'valid_until',w.valid_until) end,
 'state',case when w.id is null then 'pending' when w.decision='recommend' and (w.valid_until<(now() at time zone 'America/Sao_Paulo')::date or not coalesce(r.active and r.role='admin',false)) then 'stale' else w.decision end,
 'conflicts',(select count(*) from editorial_portal.doc_candidates d where d.location_key=c.location_key and d.id<>c.id and lower(btrim(coalesce(d.payload->>'claim',''))) is distinct from lower(btrim(coalesce(c.payload->>'claim','')))),
 'existing_source',(select count(*) from editorial_private.evidence e where e.url=c.payload->>'url' and e.track=c.track and e.competency=c.competency),
 'token',encode(sha256(convert_to(jsonb_build_array(c.id,c.payload,w.id)::text,'UTF8')),'hex'))
 from (select 1) z left join lateral (select * from editorial_portal.doc_reviews x where x.candidate_id=c.id order by x.reviewed_at desc,x.id desc limit 1) w on true left join editorial_portal.roles r on r.user_id=w.reviewer_id
$$;
revoke all on function editorial_portal.doc_snapshot_v136(editorial_portal.doc_candidates) from public,anon,authenticated,service_role;
create function editorial_portal.library_v136(op text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c editorial_portal.doc_candidates%rowtype; w jsonb; x jsonb; arr jsonb; t jsonb; tr text; co text; lk text; fp text; total int:=0; day0 date:=(now() at time zone 'America/Sao_Paulo')::date; until0 date; decision0 text; norm boolean; source boolean; n int; mid uuid; dig text; parent constant text:='e04e0d55298a8ad498a6231ba2592641ad1fe0de';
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
   if c.payload->>'access'<>'lido' or not source or (c.payload->>'normative'<>'nao_aplicavel' and not norm) then raise exception 'reopen source and verify normative status';end if;
   if (w->>'conflicts')::int>0 and payload->'conflicts_checked' is distinct from 'true'::jsonb then raise exception 'resolve conflicting reports';end if;
   until0:=day0+case when c.payload->>'normative'='nao_aplicavel' then 180 else 30 end;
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
   if w->>'state' is distinct from 'recommend' or w->>'token' is distinct from x->>'token' or exists(select 1 from jsonb_array_elements(arr) a where a->>'id'=w->>'id') then raise exception 'candidate not current, recommended or unique';end if;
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
revoke all on function editorial_portal.library_v136(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function editorial_portal.library_v136(text,jsonb) to authenticated;
create function public.ac_editorial_library_v136(op text,payload jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select editorial_portal.library_v136(op,payload)$$;
revoke all on function public.ac_editorial_library_v136(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ac_editorial_library_v136(text,jsonb) to authenticated;
commit;