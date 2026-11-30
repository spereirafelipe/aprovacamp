begin;
create table public.simulation_runs (
 id uuid primary key,
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 preset text not null check(preset in ('quick','fcc2016','vunesp2022','vunesp2023')),
 target_track text not null references public.tracks(id) check(target_track in ('ciencias','portugues','ingles')),
 started_at timestamptz not null,
 duration_seconds integer not null check(duration_seconds between 0 and 86400),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 50),
 created_at timestamptz not null default now()
);
alter table public.simulation_runs enable row level security;
revoke all on public.simulation_runs from public,anon,authenticated;
grant select,insert on public.simulation_runs to authenticated;
create index simulation_runs_owner_time_idx on public.simulation_runs(user_id,created_at desc);
create policy simulation_runs_read on public.simulation_runs for select to authenticated using ((select auth.uid())=user_id);
create policy simulation_runs_insert on public.simulation_runs for insert to authenticated with check ((select auth.uid())=user_id);
create function public.aprovacamp_sim_snapshot() returns trigger language plpgsql security invoker set search_path='' as $fn$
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
   select * into q from public.questions where id=item_id and version=item_version and published and normative_status in ('vigente','nao_aplicavel');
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
$fn$;
revoke all on function public.aprovacamp_sim_snapshot() from public,anon,authenticated;
create trigger simulation_runs_snapshot before insert on public.simulation_runs for each row execute function public.aprovacamp_sim_snapshot();
commit;
