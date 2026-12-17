create schema market;
revoke all on schema market from public, anon, authenticated;
set search_path=market,pg_catalog;
create table members(id uuid primary key references auth.users, name text not null check(length(trim(name)) between 1 and 45), town text default '', bio text default '', interests text default '', avatar text default '',terms text not null, accepted timestamptz default now(), active timestamptz default now());
create function market.joined() returns trigger language plpgsql security definer set search_path=market,pg_catalog as $$
begin
 if new.raw_user_meta_data->>'terms' is distinct from 'v1' then raise exception 'Bitte Bedingungen akzeptieren'; end if;
 insert into members(id,name,terms) values(new.id,coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'Mitglied'),'v1'); return new;
end $$;
create trigger sign_up after insert on auth.users for each row execute function market.joined();
create table items(id uuid primary key default gen_random_uuid(),owner uuid not null references members,title text not null check(length(trim(title)) between 2 and 80),body text not null check(length(trim(body)) between 5 and 1500),category text not null check(length(trim(category)) between 1 and 40),quality text not null check(length(trim(quality)) between 1 and 25),town text not null check(length(trim(town)) between 2 and 60),gift boolean not null,wish text default '' check(length(wish)<=250),delivery text default 'Treffen' check(length(delivery)<=60),pics text[] not null check(cardinality(pics) between 1 and 6),state text default 'Verfügbar',created timestamptz default now(),rev int default 1);
create index inventory on items(owner,state);
create index recent on items(state,created desc);
create index words on items using gin(to_tsvector('german',title||' '||body));
create table deals(id uuid primary key default gen_random_uuid(),a uuid not null references members,b uuid not null references members check(a<>b),item uuid not null references items,title text not null,gift boolean not null, bundle uuid[] default '{}',state text default 'Offen',v int default 1,first_by uuid references members,meet jsonb,changed timestamptz default now());
create unique index only_open on deals(a,item,(state='Rückfrage')) where state in ('Offen','Vorschlag','Änderung','Match bestätigt','Übergabe ausstehend','Rückfrage');
create index recipient on deals(b,changed);
create index initiator on deals(a,changed);
create table history(deal uuid references deals,version int,actor uuid references members,event text,package uuid[],stamp timestamptz default now(),primary key(deal,version));
create table messages(id bigint generated always as identity primary key,deal uuid references deals,author uuid references members,body text not null check(length(trim(body)) between 1 and 1200),stamp timestamptz default clock_timestamp());
create index thread on messages(deal,stamp);
create table reviews(deal uuid references deals,author uuid references members,target uuid references members,stars int not null check(stars between 1 and 5),body text check(length(body)<=300),primary key(deal,author));
create table prefs(owner uuid references members,kind text,key text,val jsonb,primary key(owner,kind,key));
create table reports(author uuid references members,subject text,reason text,stamp timestamptz default now());
create table public.alerts(id bigint generated always as identity primary key,recipient uuid references members,link text,body text,seen boolean default false,stamp timestamptz default now(),dedup text unique);
create index inbox on public.alerts(recipient,stamp);
alter table public.alerts enable row level security;
revoke all on public.alerts from public,anon,authenticated;
grant select on public.alerts to authenticated;
create policy mine on public.alerts for select to authenticated using(recipient=(select auth.uid()));
do $$ declare t text;begin foreach t in array array['members','items','deals','history','messages','reviews','prefs','reports'] loop execute format('alter table market.%I enable row level security',t); end loop; end $$;
create function blocked(x uuid,y uuid) returns boolean language sql stable as $$
 select exists(select from market.prefs where kind='block' and ((owner=x and key=y::text) or (owner=y and key=x::text))) $$;
create function invalidate(ids uuid[],winner uuid default null) returns void language sql as $$
 with lost as (update market.deals set state='Nicht mehr verfügbar',v=v+1,changed=now() where id is distinct from winner and state in ('Offen','Änderung','Vorschlag') and (item=any(ids) or bundle && ids) returning *)
 insert into public.alerts(recipient,link,body) select unnest(array[a,b]),'/deal/'||id,title||' · Angebot geändert oder vergeben' from lost $$;
create function km(x text,y text) returns float language sql immutable as $$
 with places(t,lat,lon) as (values ('6003 Luzern',47.05,8.31),('6010 Kriens',47.034,8.281),('6030 Ebikon',47.081,8.34),('6020 Emmenbrücke',47.075,8.28),('6048 Horw',47.018,8.31),('6210 Sursee',47.17,8.108))
 select sqrt(((a.lat-b.lat)*111)^2+((a.lon-b.lon)*76)^2) from places a, places b where a.t=x and b.t=y $$;
create function market.execute_action(op text,p jsonb) returns jsonb language plpgsql security definer set search_path=market,pg_catalog as $$
declare
 u uuid:=auth.uid(); k uuid:=(p->>'id')::uuid; d deals; i items; other uuid; ids uuid[]; photos text[]; a_side boolean; s text; note text; result uuid; f record;
begin
 if op<>'read' then
 if u is null then raise exception 'Bitte anmelden'; end if;
 perform pg_advisory_xact_lock(8765321);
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
 return jsonb_build_object('me',u,'result',result,
 'people',(select jsonb_agg(to_jsonb(m)-'terms'-'accepted'-'active'||jsonb_build_object('total',(select count(*) from deals where state='Abgeschlossen' and m.id in (a,b)))) from members m),
 'items',(select jsonb_agg(i2 order by created desc) from items i2 where state='Verfügbar' or (owner=u and state<>'Gelöscht') or exists(select from deals z where u in(z.a,z.b) and z.state in ('Match bestätigt','Übergabe ausstehend','Abgeschlossen') and i2.id=any(array[z.item]||z.bundle))),
 'deals',(select jsonb_agg(z order by changed desc) from deals z where u in(a,b)),
 'messages',(select jsonb_agg(m order by m.id) from messages m join deals z on z.id=m.deal where u in(z.a,z.b)),
 'prefs',(select jsonb_agg(r) from prefs r where owner=u),
 'alerts',(select jsonb_agg(r order by id desc) from public.alerts r where recipient=u),
 'reviews',(select jsonb_agg(jsonb_build_object('key',md5(deal::text||author::text),'target',target,'stars',stars,'body',body,'own',case when author=u then deal end)) from reviews));
end $$;
reset search_path;
revoke all on all functions in schema market from public,anon,authenticated;
grant usage on schema market to anon,authenticated;
grant execute on function market.execute_action to anon,authenticated;
create function public.market_action(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$ select market.execute_action(op,p) $$;
revoke all on function public.market_action from public;
grant execute on function public.market_action to anon,authenticated;
-- Supabase services
alter publication supabase_realtime add table public.alerts;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('photos','photos',false,2097152,array['image/webp']);
create function market.visible(path text) returns boolean language sql stable security definer set search_path=market,pg_catalog as $$
 select exists(select from items i where path=any(i.pics) and (state='Verfügbar' or exists(select from deals z where auth.uid() in(z.a,z.b) and z.state in ('Match bestätigt','Übergabe ausstehend','Abgeschlossen') and i.id=any(array[z.item]||z.bundle)))) or exists(select from members where avatar=path) $$;
revoke all on function market.visible from public;
grant execute on function market.visible to anon,authenticated;
create policy upload on storage.objects for insert to authenticated with check(bucket_id='photos' and split_part(name,'/',1)=auth.uid()::text);
create policy view_photo on storage.objects for select to anon,authenticated using(bucket_id='photos' and (split_part(name,'/',1)=auth.uid()::text or market.visible(name)));
create policy cleanup on storage.objects for delete to authenticated using(bucket_id='photos' and split_part(name,'/',1)=auth.uid()::text and not market.visible(name));

