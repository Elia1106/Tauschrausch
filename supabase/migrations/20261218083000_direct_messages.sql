-- Direct conversations use the same participant checks, message limits,
-- alerts and retention as questions. No listing or exchange is created.
alter table market.deals alter column item drop not null;
alter table market.deals add constraint direct_conversation_kind
  check (item is not null or (state in ('Rückfrage','Nicht mehr verfügbar') and a<b));
create unique index one_direct_conversation on market.deals(a,b) where item is null;

create or replace function market.snapshot(viewer uuid, skip_rows int, thread_id text)
returns jsonb language sql stable set search_path='' as $$
 with listings as materialized (
   select i.* from market.items i
   where i.state='Verfügbar' or (viewer is not null and (
      (i.owner=viewer and i.state<>'Gelöscht') or exists(
       select 1 from market.deals z where viewer in(z.a,z.b)
       and z.state in ('Match bestätigt','Übergabe ausstehend','Abgeschlossen')
       and i.id=any(array[z.item]||z.bundle))))
   order by i.created desc,i.id limit 48 offset skip_rows
 ), trades as materialized (
   select t.*, (select max(msg.id) from market.messages msg where msg.deal=t.id) as last_message from market.deals t where viewer in(t.a,t.b)
   order by changed desc,id limit 48 offset skip_rows
 ), participants as (
   select owner as id from listings union select a from trades union select b from trades
   union select viewer where viewer is not null
 ), profiles as (
   select jsonb_build_object('id',m.id,'name',m.name,'avatar',m.avatar,
     'total',(select count(*) from market.deals z where z.state='Abgeschlossen' and m.id in(z.a,z.b)))
     || case when viewer is not null then
       jsonb_build_object('town',m.town,'bio',m.bio,'interests',m.interests)
     else '{}'::jsonb end as profile
   from participants join market.members m using(id)
 ), chat as materialized (
   select m.* from market.messages m join market.deals z on m.deal=z.id
   where viewer in(z.a,z.b) and (thread_id is null or exists (
     select 1 from market.deals requested
     where requested.id=nullif(thread_id,'')::uuid
       and requested.a=z.a and requested.b=z.b and requested.item is not distinct from z.item
   ))
   order by m.id desc limit 48 offset skip_rows
 ), settings as materialized (
   select kind,key,val from market.prefs where owner=viewer order by kind,key limit 48 offset skip_rows
 ), inbox as materialized (
   select id,link,body,seen,dedup from public.alerts where recipient=viewer order by id desc limit 48 offset skip_rows
 ), feedback as materialized (
   select md5(r.deal::text||r.author::text) as key,r.target,r.stars,r.body,
          case when r.author=viewer then r.deal end as own
   from market.reviews r
   where r.target=viewer or exists(select 1 from market.items i where i.owner=r.target and i.state='Verfügbar')
     or exists(select 1 from market.deals z where viewer in(z.a,z.b) and r.target in(z.a,z.b))
   order by r.deal,r.author limit 48 offset skip_rows
 )
 select jsonb_build_object(
   'people',(select jsonb_agg(profile) from profiles),
   'items',(select jsonb_agg(l order by created desc,id) from listings l),
   'deals',(select jsonb_agg(z order by changed desc,id) from trades z),
   'messages',(select jsonb_agg(m order by id) from chat m),
   'prefs',(select jsonb_agg(s) from settings s),
   'alerts',(select jsonb_agg(a order by id desc) from inbox a),
   'reviews',(select jsonb_agg(r) from feedback r),
   'fullPreferences',(select count(*) from settings)=48,
   'more',greatest((select count(*) from listings),(select count(*) from trades),
       (select count(*) from chat),(select count(*) from settings),(select count(*) from inbox),
       (select count(*) from feedback))=48
 )
$$;
revoke all on function market.snapshot(uuid,int,text) from public,anon,authenticated;

alter function market.core_action(text,jsonb) rename to listing_action;
create function market.core_action(op text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  conversation uuid;
begin
  if op is distinct from 'direct' then
    return market.listing_action(op,p);
  end if;
  recipient := (p->>'id')::uuid;
  if sender is null or recipient is null or recipient=sender
     or market.blocked(sender,recipient)
     or not exists(select 1 from market.members where id=recipient and account_id is not null)
  then raise exception 'Kontakt nicht möglich.'; end if;

  insert into market.deals(a,b,item,title,gift,state)
  values(least(sender,recipient),greatest(sender,recipient),null,'Direktchat',false,'Rückfrage')
  on conflict (a,b) where item is null do nothing;
  select id into strict conversation from market.deals
    where item is null and a=least(sender,recipient) and b=greatest(sender,recipient);
  return market.listing_action('send',p||jsonb_build_object('id',conversation))
         ||jsonb_build_object('result',conversation);
end $$;
revoke all on function market.core_action(text,jsonb) from public,anon,authenticated;
