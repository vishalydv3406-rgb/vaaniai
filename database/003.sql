-- Only payloads of editable records can change through the scoped gateway.
grant update (data) on public.records to anon;
create extension if not exists pg_cron;
create index if not exists vaani_task_pending on public.records(kind)
 where kind='task' and data->>'done'='false' and data->>'due' is not null;
-- A durable inbox. No external messaging or background browser required.
select cron.schedule('vaani-reminder-inbox','* * * * *',$job$
 update public.records
 set data=jsonb_set(data::jsonb,'{fired}',to_jsonb(extract(epoch from now())))::json
 where kind='task' and data->>'done'='false' and data->>'due' is not null
 and data->>'fired' is null and (data->>'due')::numeric <= extract(epoch from now());
$job$);
