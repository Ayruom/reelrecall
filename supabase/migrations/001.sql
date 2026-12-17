create table profiles(user_id uuid primary key references auth.users on delete cascade, created_at timestamptz default now());
create table categories(name text primary key);
insert into categories values ('Recipes'),('Travel'),('Restaurants'),('Fitness'),('Education'),('Business'),('Finance'),('Fashion'),('Technology'),('Home and lifestyle'),('Other');
alter table categories enable row level security;
create policy catalog on categories for select using(true);
create table content_items(user_id uuid references auth.users on delete cascade,id uuid,body jsonb not null,canonical text generated always as (body->>'canonical') stored not null,category text generated always as (body->>'category') stored references categories, primary key(user_id,id),unique(user_id,canonical));
create table user_preferences(user_id uuid primary key references auth.users on delete cascade,body jsonb not null);
create table tags(user_id uuid references auth.users on delete cascade,name text,primary key(user_id,name));
create table collections(user_id uuid references auth.users on delete cascade,name text,primary key(user_id,name));
create table content_tags(user_id uuid,id uuid,name text,primary key(user_id,id,name),foreign key(user_id,id) references content_items on delete cascade,foreign key(user_id,name) references tags on delete cascade);
create table collection_items(user_id uuid,id uuid,name text,primary key(user_id,id,name),foreign key(user_id,id) references content_items on delete cascade,foreign key(user_id,name) references collections on delete cascade);
create table reminders(user_id uuid,id uuid,due_at timestamptz,primary key(user_id,id),foreign key(user_id,id) references content_items on delete cascade);
create table activity_events(user_id uuid references auth.users on delete cascade,id uuid,event text,at timestamptz default now());
create table processing_jobs(user_id uuid,id uuid,state text,primary key(user_id,id),foreign key(user_id,id) references content_items on delete cascade);
do $$ declare t text; begin
foreach t in array array['profiles','content_items','user_preferences','tags','collections','content_tags','collection_items','reminders','activity_events','processing_jobs'] loop
execute format('alter table %I enable row level security',t);
execute format('create policy own on %I for select to authenticated using (auth.uid()=user_id)',t);
execute format('grant select on %I to authenticated',t);
execute format('grant all on %I to service_role',t);
end loop;end $$;
create function index_item() returns trigger language plpgsql as $$
declare n text;
begin
insert into profiles values(new.user_id) on conflict do nothing;
insert into activity_events(user_id,id,event) values(new.user_id,new.id,new.body->>'status');
delete from content_tags where user_id=new.user_id and id=new.id;
for n in select jsonb_array_elements_text(new.body->'tags') loop
insert into tags values(new.user_id,n) on conflict do nothing;
insert into content_tags values(new.user_id,new.id,n) on conflict do nothing;
end loop;
delete from collection_items where user_id=new.user_id and id=new.id;
n:=new.body->>'collection';
if n<>'' then
insert into collections values(new.user_id,n) on conflict do nothing;
insert into collection_items values(new.user_id,new.id,n);
end if;
insert into processing_jobs values(new.user_id,new.id,new.body->>'processing') on conflict(user_id,id) do update set state=excluded.state;
delete from reminders where user_id=new.user_id and id=new.id;
if (new.body->>'until')::numeric>0 then
insert into reminders values(new.user_id,new.id,to_timestamp((new.body->>'until')::numeric/1000));
end if;
return new;
end $$;
create trigger sync_item after insert or update on content_items for each row execute function index_item();
