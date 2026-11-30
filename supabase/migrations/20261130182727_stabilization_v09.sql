begin;
create index if not exists simulation_runs_target_track_idx on public.simulation_runs(target_track);
create index if not exists writing_topics_track_idx on public.writing_topics(track_id);
create index if not exists writing_versions_topic_idx on public.writing_versions(topic_id,topic_version);
create function public.ac_attempt_guard_v09() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'invalid owner'; end if;
 if not exists(select 1 from public.questions q where q.id=new.question_id and q.version=new.question_version and q.published and q.normative_status in ('vigente','nao_aplicavel')) then raise exception 'question not eligible'; end if;
 new.created_at:=now();
 return new;
end $fn$;
create trigger ac_attempt_guard_v09 before insert on public.attempts for each row execute function public.ac_attempt_guard_v09();
revoke all on function public.ac_attempt_guard_v09() from public,anon,authenticated;
create function public.ac_question_guard_v09() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if (old.id,old.version,old.track_id,old.competency,old.topic,old.prompt,old.options,old.correct_index,old.feedback) is distinct from (new.id,new.version,new.track_id,new.competency,new.topic,new.prompt,new.options,new.correct_index,new.feedback) and (old.published or exists(select 1 from public.attempts a where a.question_id=old.id)) then raise exception 'preserve historical item; create a new id'; end if;
 return new;
end $fn$;
create trigger ac_question_guard_v09 before update on public.questions for each row execute function public.ac_question_guard_v09();
revoke all on function public.ac_question_guard_v09() from public,anon,authenticated;
commit;
