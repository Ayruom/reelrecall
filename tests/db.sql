create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
\i supabase/migrations/001.sql
insert into auth.users values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222');
grant usage on schema auth to service_role,authenticated; grant select on auth.users to service_role;
set role service_role;
insert into content_items(user_id,id,body) select id,gen_random_uuid(),'{"canonical":"post","category":"Recipes","tags":["a"],"collection":"B","until":100}' from auth.users;
set role authenticated;
set test.uid='11111111-1111-1111-1111-111111111111';
do $$ begin
assert (select count(*)=1 from content_items);
assert (select count(*)=1 from collection_items);
assert (select count(*)=1 from reminders);
assert (select count(*)=1 from content_tags);
assert not exists(select from content_items where user_id='22222222-2222-2222-2222-222222222222');
end $$;
