-- Only the RPC wrapper is callable. Project explicit fields, never whole member rows.
create index if not exists public_inventory_page on market.items(created desc,id) where state='Verfügbar';
create index if not exists review_target on market.reviews(target);
create index if not exists conversation_page on market.messages(deal,id desc);
create index if not exists alert_page on public.alerts(recipient,id desc);

create function market.snapshot(viewer uuid, skip_rows int, thread_id text)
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
   select * from market.deals where viewer in(a,b)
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
   where viewer in(z.a,z.b) and (thread_id is null or m.deal=nullif(thread_id,'')::uuid)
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

-- Preserve the existing action checks. Locking now happens once in execute_action.
create or replace function market.core_action(op text,p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,market as $$
declare
 u uuid:=auth.uid(); k uuid:=(p->>'id')::uuid; d deals; i items; other uuid; ids uuid[]; photos text[]; a_side boolean; s text; note text; result uuid; f record;
begin
 if op<>'read' then
 if u is null then raise exception 'Bitte anmelden'; end if;
 update members set active=now() where id=u;
 if not found then raise exception 'Profil fehlt';end if;
 if op='profile' then
 if (coalesce(p->>'avatar','')<>'' and not exists(select from storage.objects where bucket_id='photos' and name=p->>'avatar')) or length(p->>'bio')>400 or length(p->>'interests')>200 or length(p->>'town')>60 or (coalesce(p->>'avatar','')<>'' and split_part(p->>'avatar','/',1)<>u::text) then raise exception 'Profil prüfen';end if;
 update members set name=p->>'name',town=p->>'town',bio=p->>'bio',interests=p->>'interests',avatar=p->>'avatar' where id=u;
 elsif op='pref' and p->>'kind' in ('heart','block','search','draft') and length(p::text)<50000 then
 delete from prefs where owner=u and kind=p->>'kind' and key=p->>'key';
 if p?'val' and p->>'kind'='draft' and (jsonb_typeof(p->'val'->'pics') is distinct from 'array' or exists(select from jsonb_array_elements_text(p->'val'->'pics') h where split_part(h,'/',1)<>u::text)) then raise exception 'Fotos prüfen';end if;
 if p?'val' then insert into prefs values(u,p->>'kind',p->>'key',p->'val');end if;
 elsif op='seen' then update public.alerts set seen=true where recipient=u and (p->>'link' is null or link=p->>'link');
 elsif op='report' and length(trim(p->>'body')) between 1 and 500 then insert into reports values(u,left(p->>'subject',150),p->>'body',now());
 elsif op in ('save','pause','resume','delete','ask','question') then
 select * into i from items where id=k for update;
 if op in ('ask','question') then
 if i.state is distinct from 'Verfügbar' or i.owner=u or blocked(u,i.owner) or i.rev is distinct from (p->>'rev')::int then raise exception 'Kontakt nicht möglich. Angebot erneut prüfen.';end if;
 if op='ask' and not i.gift and not exists(select from items where owner=u and state='Verfügbar' and not gift) then raise exception 'Ersten Artikel einstellen'; end if;
 insert into deals(a,b,item,title,gift,state) values(u,i.owner,k,i.title,i.gift,case when op='question' then 'Rückfrage' else 'Offen' end) returning * into d;
 if op='question' then insert into messages(deal,author,body) values(d.id,u,p->>'body');end if;
 insert into history values(d.id,1,u,d.state,array[k],now());
 insert into public.alerts(recipient,link,body) values(i.owner,'/deal/'||d.id,(select name from members where id=u)||case when op='ask' then ' interessiert sich für ' else ' fragt nach ' end||i.title);
 result:=d.id;
 else
 if k is not null then
 if i.owner is distinct from u or i.state not in ('Verfügbar','Pausiert') or i.rev is distinct from (p->>'rev')::int then raise exception 'Änderung gesperrt. Prüfe deine Reservierung.'; end if;
 perform invalidate(array[k]);
 end if;
 if op='save' then
 photos:=array(select jsonb_array_elements_text(p->'pics'));
 if exists(select from unnest(photos) h where h is null or (not coalesce(h=any(i.pics),false) and (split_part(h,'/',1)<>u::text or not exists(select from storage.objects where bucket_id='photos' and name=h)))) then raise exception 'Foto fehlt'; end if;
 insert into items(id,owner,title,body,town,category,quality,gift,pics,wish,delivery) values(coalesce(k,gen_random_uuid()),u,p->>'title',p->>'body',p->>'town',p->>'category',p->>'quality',(p->>'gift')::boolean,photos,case when (p->>'gift')::boolean then '' else p->>'wish' end,p->>'delivery')
 on conflict(id) do update set title=excluded.title,body=excluded.body,town=excluded.town,category=excluded.category,quality=excluded.quality,gift=excluded.gift,pics=excluded.pics,wish=excluded.wish,delivery=excluded.delivery,rev=items.rev+1 returning * into i;
 result:=i.id;
 if k is null then
 for f in select owner,val,key from prefs where kind='search' and owner<>u and val->>'paused' is distinct from 'true' loop
 if position(lower(coalesce(f.val->>'q','')) in lower(i.title||' '||i.body))>0 and coalesce(f.val->>'cat','') in ('',i.category) and coalesce(f.val->>'quality','') in ('',i.quality) and coalesce(f.val->>'mode','') in ('',case when i.gift then 'Gratis' else 'Tauschen' end) and (coalesce(f.val->>'town','')='' or km(f.val->>'town',i.town)<=case when f.val->>'radius' in ('5','10','25','50') then (f.val->>'radius')::int else 0 end) then
 insert into public.alerts(recipient,link,body,dedup) values(f.owner,'/item/'||i.id,'Neuer Treffer · '||i.title,f.owner::text||i.id::text) on conflict do nothing; end if;
 end loop;end if;
 else
 update items set state=case op when 'pause' then 'Pausiert' when 'resume' then 'Verfügbar' else 'Gelöscht' end,rev=rev+1 where id=k;
 end if;
 end if;
 else
 select * into d from deals where id=k and u in (a,b) for update;
 if not found then raise exception 'Vorgang nicht gefunden';end if;
 a_side:=u=d.a; other:=case when a_side then d.b else d.a end;s:=d.state;
 if blocked(u,other) and op not in ('cancel','reject','withdraw','done') then raise exception 'Kontakt gesperrt';end if;
 if op='send' and s in ('Rückfrage','Match bestätigt','Übergabe ausstehend') then
 if (select count(*) from messages where author=u and stamp>now()-interval '10 seconds')>=8 then raise exception 'Kurz warten';end if;
 insert into messages(deal,author,body) values(k,u,p->>'body'); note:='Neue Nachricht';
 elsif op='review' and s='Abgeschlossen' then insert into reviews values(k,u,other,(p->>'stars')::int,p->>'body');note:='Neue Bewertung';
 else
 if d.v is distinct from (p->>'v')::int or s='Nicht mehr verfügbar' then raise exception '% · Paket geändert oder vergeben. Bitte Postfach prüfen.',d.title;end if;
 if op='offer' and not a_side and not d.gift and s in ('Offen','Änderung') then
 d.bundle:=array(select jsonb_array_elements_text(p->'bundle')::uuid);
 if cardinality(d.bundle)=0 or (select count(*) from items where id=any(d.bundle) and owner=d.a and not gift and state='Verfügbar' and rev=(p->'versions'->>id::text)::int)<>cardinality(d.bundle) then raise exception 'Auswahl prüfen';end if;
 s:='Vorschlag';
 elsif op='accept' and ((a_side and s='Vorschlag' and not d.gift) or (not a_side and s='Offen' and d.gift)) then
 ids:=array[d.item]||d.bundle;
 perform id from items where id=any(ids) order by id for update;
 if (select count(*) from items where id=any(ids) and state='Verfügbar' and ((id=d.item and owner=d.b and gift=d.gift) or (id<>d.item and owner=d.a and not gift)))<>cardinality(ids) then raise exception 'Paket nicht mehr verfügbar';end if;
 update items set state='Reserviert' where id=any(ids);
 perform invalidate(ids,k);s:='Match bestätigt';
 elsif op='change' and a_side and s='Vorschlag' then s:='Änderung';d.bundle:='{}';
 elsif s in ('Offen','Vorschlag','Änderung') and ((op='withdraw' and a_side) or (op='reject' and (not a_side or s='Vorschlag'))) then s:=case op when 'reject' then 'Abgelehnt' else 'Zurückgezogen' end;
 elsif op='cancel' and s='Match bestätigt' then
 update items set state='Verfügbar',rev=rev+1 where id=any(array[d.item]||d.bundle);s:='Storniert';
 elsif op='done' and s='Match bestätigt' then d.first_by:=u;s:='Übergabe ausstehend';
 elsif op='done' and s='Übergabe ausstehend' and d.first_by<>u then
 update items set state=case when gift then 'Verschenkt' else 'Getauscht' end where id=any(array[d.item]||d.bundle);s:='Abgeschlossen';
 elsif op='plan' and s='Match bestätigt' and length(trim(p->>'place')) between 2 and 120 and ((p->>'time')::timestamp at time zone 'Europe/Zurich')>now() then
 d.meet:=jsonb_build_object('by',u,'place',p->>'place','time',(p->>'time')::timestamp at time zone 'Europe/Zurich','ok',false);note:='Terminvorschlag';
 elsif op='agree' and s='Match bestätigt' and d.meet->>'by'=other::text and d.meet->>'ok'='false' and (d.meet->>'time')::timestamptz>now() then
 d.meet:=d.meet||'{"ok":true}';note:='Termin bestätigt';
 else raise exception 'Aktion nicht mehr möglich'; end if;
 update deals set state=s,v=v+1,bundle=d.bundle,meet=d.meet,first_by=d.first_by where id=k;
 insert into history values(k,d.v+1,u,op,array[d.item]||d.bundle,now());
 end if;
 update deals set changed=clock_timestamp() where id=k;
 insert into public.alerts(recipient,link,body) values(other,'/deal/'||k,coalesce(note,s)||' · '||d.title);
 end if;
 end if;
 if op='pref' and p->>'kind'='heart' and p->>'_compact'='true' then
   return jsonb_build_object('me',u,'heart',p->>'key','prefs',(
     select jsonb_agg(jsonb_build_object('key',key,'kind',kind,'val',val))
       from prefs where owner=u and kind='heart' and key=p->>'key'));
 end if;
 return jsonb_build_object('me',u,'result',result) ||
    market.snapshot(u,case when op='read' then greatest(0,(p->>'_offset')::int) else 0 end,p->>'_thread');
end $$;
revoke all on function market.core_action(text,jsonb) from public,anon,authenticated;

create or replace function market.execute_action(op text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); response jsonb; deadline timestamptz; cfg market.retention;
begin
 if p ? '_actor' and (p->>'_actor') is distinct from who::text then
    raise exception 'Anmeldung geändert. Bitte erneut versuchen.';
 end if;
 if who is not null then
   if op<>'read' then
     -- Maintenance still takes the exclusive lock. Online writers share it.
     perform pg_advisory_xact_lock_shared(8765321);
     -- Only package changes and edits that can invalidate other deals
     -- need to coordinate across inventories. Chat etc. use row locks.
     if op in ('pause','resume','delete','offer','accept','cancel','done')
        or (op='save' and p->>'id' is not null) then
       perform pg_advisory_xact_lock(8765322);
     end if;
     perform 1 from market.members where account_id=who for no key update;
   end if;
   if not exists(select from market.members where account_id=who) then
      raise exception 'Konto nicht verfügbar. Bitte abmelden.'; end if;
   if op='reactivate' or op='visit' then
     update market.members set active=now() where id=who;
   end if;
   if op<>'read' then perform market.cancel_warning(who); end if;
 elsif op in ('reactivate','visit') then raise exception 'Bitte anmelden';
 end if;
 if op='visit' and p->>'_compact'='true' then return jsonb_build_object('me',who); end if;
 response:=market.core_action(case when op in ('visit','reactivate') then 'read' else op end,p);
 if who is null then return response; end if;
 select * into cfg from market.retention;
 select due into deadline from market.warnings where member=who;
 return response||jsonb_build_object('inactivity',jsonb_build_object(
    'due',deadline,'enabled',cfg.approved_at is not null and cfg.approved_at<=now(),
    'days',cfg.inactive_days,'grace',cfg.grace_days));
end $$;
revoke all on function market.execute_action(text,jsonb) from public;
grant execute on function market.execute_action(text,jsonb) to anon,authenticated;

-- Hosted services
-- Limit avatar reads as well as the profile metadata. Keep the owner's
-- reference visible to the existing storage cleanup policy.
create or replace function market.visible(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from market.items i where path=any(i.pics) and (state='Verfügbar' or exists(
   select 1 from market.deals z where auth.uid() in(z.a,z.b)
    and z.state in ('Match bestätigt','Übergabe ausstehend','Abgeschlossen')
    and i.id=any(array[z.item]||z.bundle))))
 or exists(select 1 from market.members m where m.avatar=path and
   (m.id=auth.uid() or exists(select 1 from market.items i where i.owner=m.id and i.state='Verfügbar')
    or exists(select 1 from market.deals z where auth.uid() in(z.a,z.b) and m.id in(z.a,z.b))))
$$;
revoke all on function market.visible(text) from public;
grant execute on function market.visible(text) to anon,authenticated;
