begin;
create table if not exists public.records (
 id varchar primary key, owner varchar not null, kind varchar not null,
 created double precision not null, data json not null
);
create index if not exists owner_kind_time on public.records(owner,kind,created desc);
alter table public.records enable row level security;
alter table public.records force row level security;
revoke all on public.records from public,anon,authenticated;
create policy owner_access on public.records for all using
(owner=current_setting('app.owner',true)) with check (owner=current_setting('app.owner',true));
-- Grant select, insert, update, delete separately to a dedicated non-owner runtime role without BYPASSRLS.
commit;
