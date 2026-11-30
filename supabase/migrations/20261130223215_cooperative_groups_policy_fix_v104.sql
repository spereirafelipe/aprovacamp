begin;
alter policy sgi_invite on public.study_group_invites with check(owner_id=(select auth.uid()) and status='pending');
create function public.ac_group_invite_insert_v104() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.study_groups g where g.id=new.group_id and g.owner_id=(select auth.uid()) and not g.closed) then raise exception 'invalid group'; end if;
 return new;
end $$;
create trigger sg_invite_insert_guard before insert on public.study_group_invites for each row execute function public.ac_group_invite_insert_v104();
revoke all on function public.ac_group_invite_insert_v104() from public,anon,authenticated;
commit;
