create extension if not exists vector with schema extensions;
create schema if not exists vaani_private;
revoke all on schema vaani_private from public, anon, authenticated;
create table vaani_private.gateway (digest text primary key);
create function vaani_private.request_owner() returns text
language sql stable security definer set search_path = '' as $$
 select h->>'x-vaani-owner' from
 (select current_setting('request.headers',true)::jsonb as h) req
 where length(h->>'x-vaani-access') >= 48 and exists (
 select 1 from vaani_private.gateway
 where digest=encode(sha256(convert_to(h->>'x-vaani-access','UTF8')),'hex'))
$$;
revoke execute on function vaani_private.request_owner() from public;
grant usage on schema vaani_private to anon;
grant execute on function vaani_private.request_owner() to anon;
grant select,insert,delete on public.records to anon;
create policy gateway_access on public.records for all to anon
using (owner=(select vaani_private.request_owner()))
with check (owner=(select vaani_private.request_owner()));
