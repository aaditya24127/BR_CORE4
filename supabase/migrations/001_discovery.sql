create table public.projects (
 id uuid primary key, owner uuid not null default auth.uid() references auth.users on delete cascade,
 payload jsonb not null, revision integer not null default 1,
 check (payload->>'id'=id::text and length(payload->>'request') between 1 and 8000 and payload ?& array['request','id','items'])
);
create table public.project_history (
 project_id uuid references public.projects on delete cascade, revision integer, payload jsonb not null,
 saved_at timestamptz default now(), primary key(project_id,revision)
);
create index project_owner on public.projects(owner);
alter table public.projects enable row level security;
alter table public.project_history enable row level security;
revoke all on public.projects, public.project_history from anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select on public.project_history to authenticated;
create policy owner_projects on public.projects for all to authenticated
using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy owner_history on public.project_history for select to authenticated
using (exists(select 1 from public.projects where projects.id=project_id));
create function public.save_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if new.id<>old.id or new.owner<>old.owner or new.payload->>'request' is distinct from old.payload->>'request' or new.revision<>old.revision+1 then
     raise exception 'Invalid revision';
   end if;
 elsif new.revision<>1 then raise exception 'Invalid initial revision';
 end if;
 if exists(select 1 from jsonb_array_elements(new.payload->'items') i where
   (coalesce(i->>'quote','')<>'' and strpos(new.payload->>'request',i->>'quote')=0)
   or (i->>'status'='Confirmed' and not coalesce((i->>'approval'='Approved' or (i->>'approval'='Evidence' and i->>'source'='Request' and length(i->>'quote')>0 and i->>'quote'=i->>'detail')),false))) then
   raise exception 'Invalid evidence';
 end if;
 return new;
end $$;
create trigger check_project before insert or update on public.projects for each row execute function public.save_revision();
create function public.log_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.project_history(project_id,revision,payload) values(new.id,new.revision,new.payload);
 return new;
end $$;
create trigger log_project after insert or update on public.projects for each row execute function public.log_revision();
