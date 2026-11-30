begin;
create table public.writing_topics(
 id text not null, version integer not null check(version>0), track_id text not null references public.tracks(id), kind text not null check(kind in ('essay','disc')), title text not null, prompt text not null, min_words integer not null check(min_words>0), max_words integer not null check(max_words>=min_words), rubric_id text not null, rubric jsonb not null check(jsonb_typeof(rubric)='array' and jsonb_array_length(rubric) between 1 and 12), source text not null, published boolean not null default true, primary key(id,version)
);
create table public.writing_versions(
 id uuid primary key, user_id uuid not null references public.profiles(user_id) on delete cascade, topic_id text not null, topic_version integer not null, parent_id uuid references public.writing_versions(id), body text not null check(char_length(btrim(body)) between 1 and 20000), self_note text not null default '' check(char_length(self_note)<=2000), snapshot jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), foreign key(topic_id,topic_version) references public.writing_topics(id,version)
);
create table public.writing_reviews(
 id uuid primary key, user_id uuid not null references public.profiles(user_id) on delete cascade, writing_id uuid not null references public.writing_versions(id) on delete cascade, origin text not null check(origin in ('external_ai','self')), payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=80000), created_at timestamptz not null default now()
);
create index writing_versions_owner_idx on public.writing_versions(user_id,created_at desc);
create index writing_versions_parent_idx on public.writing_versions(parent_id);
create index writing_reviews_owner_idx on public.writing_reviews(user_id,created_at desc);
create index writing_reviews_writing_idx on public.writing_reviews(writing_id);
alter table public.writing_topics enable row level security;
alter table public.writing_versions enable row level security;
alter table public.writing_reviews enable row level security;
revoke all on public.writing_topics,public.writing_versions,public.writing_reviews from public,anon,authenticated;
grant select on public.writing_topics to authenticated;
grant select,insert on public.writing_versions,public.writing_reviews to authenticated;
create policy writing_topics_read on public.writing_topics for select to authenticated using (published and exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and (track_id='comum' or p.pathway='ciencias' and track_id='ciencias' or p.pathway='linguagens' and track_id in ('portugues','ingles'))));
create policy writing_versions_read on public.writing_versions for select to authenticated using ((select auth.uid())=user_id);
create policy writing_versions_insert on public.writing_versions for insert to authenticated with check ((select auth.uid())=user_id);
create policy writing_reviews_read on public.writing_reviews for select to authenticated using ((select auth.uid())=user_id);
create policy writing_reviews_insert on public.writing_reviews for insert to authenticated with check ((select auth.uid())=user_id);
create function public.ac_writing_snapshot() returns trigger language plpgsql security invoker set search_path='' as $fn$
declare t public.writing_topics%rowtype; prior public.writing_versions%rowtype;
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'invalid owner'; end if;
 if new.parent_id is not null then
  select * into prior from public.writing_versions where id=new.parent_id and user_id=new.user_id;
  if not found or prior.topic_id<>new.topic_id or prior.topic_version<>new.topic_version or prior.body=new.body then raise exception 'invalid revision'; end if;
  new.snapshot:=prior.snapshot;
 else
  select * into t from public.writing_topics where id=new.topic_id and version=new.topic_version and published;
  if not found then raise exception 'topic unavailable'; end if;
  new.snapshot:=to_jsonb(t);
 end if;
 new.created_at:=now();return new;
end $fn$;
create function public.ac_writing_review_validate() returns trigger language plpgsql security invoker set search_path='' as $fn$
declare w public.writing_versions%rowtype; c jsonb; x jsonb; n integer; total numeric:=0; clean jsonb:='[]'::jsonb;
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'invalid owner'; end if;
 select * into w from public.writing_versions where id=new.writing_id and user_id=new.user_id;
 if not found then raise exception 'writing unavailable'; end if;
 if new.payload->>'schema' is distinct from 'aprovacamp-writing-review-v1' or new.payload->>'writing_id' is distinct from w.id::text or new.payload->>'rubric_id' is distinct from w.snapshot->>'rubric_id' or new.payload->>'topic_version' is distinct from w.topic_version::text or jsonb_typeof(new.payload->'criteria') is distinct from 'array' or jsonb_typeof(new.payload->'summary') is distinct from 'string' or char_length(btrim(new.payload->>'summary')) not between 1 and 4000 then raise exception 'invalid review envelope'; end if;
 if jsonb_array_length(new.payload->'criteria')<>jsonb_array_length(w.snapshot->'rubric') then raise exception 'invalid criteria count'; end if;
 for c in select value from jsonb_array_elements(w.snapshot->'rubric') loop
  select count(*) into n from jsonb_array_elements(new.payload->'criteria') a where a->>'id'=c->>'id';
  if n<>1 then raise exception 'invalid criterion'; end if;
  select a into x from jsonb_array_elements(new.payload->'criteria') a where a->>'id'=c->>'id';
  if jsonb_typeof(x->'score') is distinct from 'number' or (x->>'score')::numeric<0 or (x->>'score')::numeric>(c->>'max')::numeric or jsonb_typeof(x->'comment') is distinct from 'string' or char_length(btrim(x->>'comment')) not between 1 and 3000 then raise exception 'invalid score or comment'; end if;
  total:=total+(x->>'score')::numeric;
  clean:=clean||jsonb_build_array(jsonb_build_object('id',c->>'id','score',(x->>'score')::numeric,'comment',x->>'comment'));
 end loop;
 new.payload:=jsonb_build_object('schema','aprovacamp-writing-review-v1','writing_id',w.id,'rubric_id',w.snapshot->>'rubric_id','topic_version',w.topic_version,'criteria',clean,'summary',new.payload->>'summary','total',total);
 new.created_at:=now();return new;
end $fn$;
revoke all on function public.ac_writing_snapshot(),public.ac_writing_review_validate() from public,anon,authenticated;
create trigger writing_version_snapshot before insert on public.writing_versions for each row execute function public.ac_writing_snapshot();
create trigger writing_review_validate before insert on public.writing_reviews for each row execute function public.ac_writing_review_validate();
insert into public.writing_topics(id,version,track_id,kind,title,prompt,min_words,max_words,rubric_id,rubric,source) values
('essay-school',1,'comum','essay','Gestão democrática e participação','Uma escola pretende ampliar a participação da comunidade nas decisões sobre o projeto pedagógico. Escreva um texto dissertativo-argumentativo sobre os desafios de tornar essa participação efetiva, defendendo uma tese e discutindo ações viáveis e seus limites.',180,350,'essay-v1','[{"id":"theme","label":"Tema e tese","max":30,"description":"Atende ao recorte e sustenta tese pertinente."},{"id":"argument","label":"Argumentação","max":30,"description":"Mobiliza evidências, desenvolve razões e evita generalizações."},{"id":"structure","label":"Estrutura e coesão","max":20,"description":"Organiza progressão e relações entre ideias."},{"id":"language","label":"Expressão escrita","max":20,"description":"Clareza, registro, sintaxe e convenções da escrita."}]'::jsonb,'Tema autoral pré-edital; referência de estudo: LDB, gestão democrática e PPP.'),
('essay-tech',1,'comum','essay','Tecnologia e equidade na educação','A adoção de recursos digitais pode ampliar oportunidades de aprendizagem, mas também evidenciar desigualdades. Redija um texto dissertativo-argumentativo que examine essa tensão e defenda critérios para uma integração pedagógica responsável.',180,350,'essay-v1','[{"id":"theme","label":"Tema e tese","max":30,"description":"Atende ao recorte e sustenta tese pertinente."},{"id":"argument","label":"Argumentação","max":30,"description":"Mobiliza evidências, desenvolve razões e evita generalizações."},{"id":"structure","label":"Estrutura e coesão","max":20,"description":"Organiza progressão e relações entre ideias."},{"id":"language","label":"Expressão escrita","max":20,"description":"Clareza, registro, sintaxe e convenções da escrita."}]'::jsonb,'Tema autoral pré-edital; currículo, cultura digital e equidade.'),
('disc-science',1,'ciencias','disc','Investigação e seleção natural','Uma turma interpreta o aumento de bactérias resistentes após exposição a antibiótico como transformação intencional de cada bactéria. Explique o mecanismo evolutivo envolvido e descreva uma atividade didática que permita distinguir a explicação por seleção natural da ideia de adaptação dirigida.',100,220,'disc-v1','[{"id":"concept","label":"Precisão conceitual","max":40,"description":"Mobiliza conceitos corretos e distingue mecanismos."},{"id":"reason","label":"Justificativa","max":30,"description":"Relaciona evidências e explica o raciocínio solicitado."},{"id":"scope","label":"Atendimento ao comando","max":20,"description":"Responde a todos os componentes do comando."},{"id":"language","label":"Clareza e organização","max":10,"description":"Usa linguagem precisa e organização legível."}]'::jsonb,'Tema autoral; evolução e ensino por investigação.'),
('disc-port',1,'portugues','disc','Variação linguística e ensino','Uma turma compara duas variedades linguísticas utilizadas em contextos sociais distintos. Explique como desenvolver uma atividade que reconheça a variação sem excluir o ensino da norma-padrão, justificando as escolhas didáticas.',100,220,'disc-v1','[{"id":"concept","label":"Precisão conceitual","max":40,"description":"Mobiliza conceitos corretos e distingue mecanismos."},{"id":"reason","label":"Justificativa","max":30,"description":"Relaciona evidências e explica o raciocínio solicitado."},{"id":"scope","label":"Atendimento ao comando","max":20,"description":"Responde a todos os componentes do comando."},{"id":"language","label":"Clareza e organização","max":10,"description":"Usa linguagem precisa e organização legível."}]'::jsonb,'Tema autoral; sociolinguística e análise linguística.'),
('disc-eng',1,'ingles','disc','Meaningful interaction and feedback','A class can complete grammar exercises accurately but struggles to exchange information in pairs. In English, propose a communicative task and explain how targeted feedback can support both meaningful interaction and linguistic accuracy.',100,220,'disc-v1','[{"id":"concept","label":"Precisão conceitual","max":40,"description":"Mobiliza conceitos corretos e distingue mecanismos."},{"id":"reason","label":"Justificativa","max":30,"description":"Relaciona evidências e explica o raciocínio solicitado."},{"id":"scope","label":"Atendimento ao comando","max":20,"description":"Responde a todos os componentes do comando."},{"id":"language","label":"Clareza e organização","max":10,"description":"Usa linguagem precisa e organização legível."}]'::jsonb,'Tema autoral; communicative language teaching.');
commit;
