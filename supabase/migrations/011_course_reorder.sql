-- 011: Swap two courses' positions in one statement, so a reorder is all or nothing.
-- p_a is the course that should end up first. If both share a position, p_b moves one step after.
create or replace function public.swap_course_order(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  oa int;
  ob int;
begin
  select sort_order into oa from public.courses where id = p_a;
  select sort_order into ob from public.courses where id = p_b;
  if oa is null or ob is null then
    raise exception 'course not found';
  end if;
  if oa = ob then
    update public.courses set sort_order = case when id = p_a then ob else oa + 1 end
    where id in (p_a, p_b);
    return;
  end if;
  update public.courses set sort_order = case when id = p_a then ob else oa end
  where id in (p_a, p_b);
end;
$$;

revoke all on function public.swap_course_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.swap_course_order(uuid, uuid) to service_role;
