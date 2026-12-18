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
       and ((requested.a=z.a and requested.b=z.b) or (requested.a=z.b and requested.b=z.a))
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
