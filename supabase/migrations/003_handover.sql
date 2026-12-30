-- Each approval owns one append-only archive. Access to one release grants no rights on a draft.
create table public.br_releases (
 id uuid primary key, project uuid not null references public.projects on delete cascade,
 owner uuid not null references auth.users on delete cascade, num integer not null check(num>0),
 payload jsonb not null, created timestamptz not null default now(), unique(project,num)
);
create table public.br_grants (
 release_id uuid references public.br_releases on delete cascade,
 recipient uuid references auth.users on delete cascade,primary key(release_id,recipient)
);
create table public.br_activity (
 id uuid primary key, release_id uuid not null references public.br_releases on delete cascade,
 body jsonb not null, seq bigint generated always as identity
);
create index br_recipient on public.br_grants(recipient);
create index br_thread on public.br_activity(release_id,seq);
alter table public.br_releases enable row level security;
alter table public.br_grants enable row level security;
alter table public.br_activity enable row level security;
revoke all on public.br_releases, public.br_grants, public.br_activity from public, anon, authenticated;
create function public.br_can_read(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.br_releases r where path=r.owner::text||'/'||r.id::text||'.zip'
 and (r.owner=auth.uid() or exists(select from public.br_grants g where g.release_id=r.id and g.recipient=auth.uid())));
$$;
revoke all on function public.br_can_read(text) from public;
grant execute on function public.br_can_read(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('br-releases','br-releases',false,52428800,array['application/zip']);
create policy add_release_file on storage.objects for insert to authenticated with check (
 bucket_id='br-releases' and (storage.foldername(name))[1]=auth.uid()::text
);
create policy read_release_file on storage.objects for select to authenticated using (
 bucket_id='br-releases' and public.br_can_read(name)
);

create function public.br_handover(cmd jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); op text:=cmd->>'action'; rid uuid:=(cmd->>'id')::uuid;
 s jsonb:=cmd->'snapshot'; e jsonb:=cmd->'entry'; rec public.br_releases;
 dest uuid; member text; mine boolean; result jsonb;
begin
 if u is null then raise exception 'Sign in again'; end if;
 select coalesce(nullif(raw_user_meta_data->>'name',''),'Client') into member from auth.users where id=u;
 if op='list' then
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',r.id,'project',r.project,'version',r.num,'name',r.payload->>'name','date',r.payload->'date',
 'summary',r.payload->>'summary','revision',r.payload->'revision','author',r.payload->>'author','mine',r.owner=u,
 'status',coalesce((select case a.body->>'kind' when 'Accept' then 'Accepted' when 'Decline' then 'Declined' else a.body->>'text' end from public.br_activity a where a.release_id=r.id and a.body->>'uid'=u::text and a.body->>'kind' in ('Progress','Accept','Decline') order by seq desc limit 1),'Invited')
 ) order by r.created desc),'[]'::jsonb) into result from public.br_releases r where r.owner=u or exists(select from public.br_grants g where g.release_id=r.id and g.recipient=u);
 return result;
 end if;
 if op='approve' then
 rid:=(s->>'id')::uuid;
 if exists(select from public.br_releases where id=rid and owner=u and payload=s) then return to_jsonb(rid); end if;
 perform 1 from public.projects where id=(s->>'project')::uuid and owner=u and revision=(s->>'revision')::int for update;
 if not found or member is distinct from s->>'author' or jsonb_array_length(s->'sections') is distinct from 37 or
 (select count(*)+1 from public.br_releases where project=(s->>'project')::uuid)<>(s->>'version')::int or
 not exists(select from storage.objects where bucket_id='br-releases' and name=u::text||'/'||rid::text||'.zip')
 then raise exception 'Check the project revision and uploaded package.'; end if;
 insert into public.br_releases(id,owner,project,num,payload) values(rid,u,(s->>'project')::uuid,(s->>'version')::int,s);
 return to_jsonb(rid);
 end if;
 select * into rec from public.br_releases where id=rid and (owner=u or exists(select from public.br_grants where release_id=rid and recipient=u));
 if not found then raise exception 'Handover unavailable or access revoked.'; end if;
 mine:=rec.owner=u;
 if op='read' then
 return jsonb_build_object('snapshot',rec.payload,'mine',mine,'user',u,'storageOwner',rec.owner,
 'entries',coalesce((select jsonb_agg(body order by seq) from public.br_activity where release_id=rid),'[]'::jsonb),
 'grants',case when mine then coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'email',a.email,'name',coalesce(a.raw_user_meta_data->>'name','Developer'))) from public.br_grants g join auth.users a on a.id=g.recipient where g.release_id=rid),'[]'::jsonb) else '[]'::jsonb end);
 elsif op='invite' and mine then
 select id into dest from auth.users where lower(email)=lower(cmd->>'email') and id<>u and email_confirmed_at is not null;
 if dest is null then raise exception 'Use another registered, verified account.'; end if;
 insert into public.br_grants values(rid,dest) on conflict do nothing;
 elsif op='revoke' and mine then
 delete from public.br_grants where release_id=rid and recipient=(cmd->>'recipient')::uuid;
 elsif op='post' then
 if coalesce(e->>'kind','') not in ('Question','Asset request','Change','Message','Reply','Resolve','Reopen','Progress','Estimate','Accept','Decline','Complete','Undo completion')
 or coalesce(length(e->>'text'),0) not between 1 and 3000 or length(e::text)>12000
 or jsonb_typeof(e->'text') is distinct from 'string'
 or (e->>'kind'='Progress' and e->>'text' not in ('In Progress','Blocked','In Review','Completed'))
 or (e?'priority' and e->>'priority' not in ('High','Medium','Low'))
 or coalesce(e->>'due','') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$'
 or (mine and e->>'kind' in ('Accept','Decline'))
 or (e->>'kind' in ('Reply','Resolve','Reopen') and not exists(select from public.br_activity where release_id=rid and id::text=e->>'target'))
 or (e->>'kind' in ('Complete','Undo completion') and not exists(select from jsonb_array_elements(rec.payload->'tasks') k where k->>'id'=e->>'target'))
 then raise exception 'Invalid activity.'; end if;
 insert into public.br_activity(id,release_id,body) values((e->>'id')::uuid,rid,e||jsonb_build_object('uid',u,'author',member,'time',floor(extract(epoch from clock_timestamp())*1000))) on conflict do nothing;
 else raise exception 'Action unavailable.'; end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.br_handover(jsonb) from public;
grant execute on function public.br_handover(jsonb) to authenticated;
