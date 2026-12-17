-- The operator approved 180 inactive days and 30 days after the in-app warning.
-- Configure and activate separately after verification. No account deletion on install.
-- Inactivity is OFF until an operator explicitly approves both periods.
create table market.retention (
 singleton boolean primary key default true check(singleton),
 inactive_days integer check(inactive_days between 1 and 36500),
 grace_days integer check(grace_days between 1 and 36500),
 approved_at timestamptz,
 project_ref text check(project_ref ~ '^[a-z]{20}$'),
 check (approved_at is null or (inactive_days is not null and grace_days is not null and project_ref is not null))
);
insert into market.retention default values;
create table market.warnings(
 member uuid primary key references market.members,
 issued timestamptz not null, due timestamptz not null check(due>issued)
);
create table market.removal_queue(
 member uuid primary key references market.members,
 ticket uuid unique, sent_at timestamptz, attempts int not null default 0
);
alter table market.retention enable row level security;
alter table market.warnings enable row level security;
alter table market.removal_queue enable row level security;
revoke all on market.retention,market.warnings,market.removal_queue from public,anon,authenticated;
alter table market.reports add column resolved_at timestamptz;
create index open_subject on market.reports(subject) where resolved_at is null;
create index open_author on market.reports(author) where resolved_at is null;
create index member_activity on market.members(active) where terms <> 'removed';

-- Keep referential integrity for active accounts and a neutral record for past trades.
alter table market.members add column account_id uuid generated always as
 (case when terms <> 'removed' then id end) stored references auth.users(id);
alter table market.members drop constraint members_id_fkey;
create unique index member_account on market.members(account_id);

create function market.cancel_warning(who uuid) returns void language plpgsql set search_path='' as $$
begin
 delete from market.warnings where member=who;
 if found then delete from public.alerts where dedup='inactivity:'||who; end if;
end $$;

-- Changing the terms cannot shorten an existing grace period silently.
create function market.reset_retention() returns trigger language plpgsql set search_path='' as $$
begin
 if new.approved_at is not null and new.approved_at is not distinct from old.approved_at then
   raise exception 'Neue Freigabe erforderlich';
 end if;
 delete from public.alerts where dedup like 'inactivity:%';
 delete from market.warnings;
 return new;
end $$;
create trigger reset_periods before update on market.retention for each row execute function market.reset_retention();

create function market.protected_account(who uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from market.deals where who in (a,b)
    and state in ('Offen','Vorschlag','Änderung','Match bestätigt','Übergabe ausstehend'))
 or exists(select from market.items where owner=who and state='Reserviert')
 or exists(select from market.reports r where resolved_at is null and
    (r.author=who or r.subject=who::text
     or exists(select from market.items where owner=who and id::text=r.subject)
     or exists(select from market.deals where who in(a,b) and id::text=r.subject)))
$$;

-- Private, read-only preview. No writes or delivery, even for overdue accounts.
create function market.inactivity_preview(days_idle int, as_of timestamptz default now())
 returns table(member uuid,stage text) language sql stable set search_path='' as $$
 select m.id,case
  when days_idle is null or days_idle<1 then 'disabled'
  when greatest(m.active,u.last_sign_in_at) > as_of-make_interval(days=>days_idle) then 'active'
  when market.protected_account(m.id) then 'protected'
  when w.issued is null or greatest(m.active,u.last_sign_in_at)>=w.issued then 'warn'
  when w.due>as_of then 'grace' else 'due' end
 from market.members m join auth.users u on u.id=m.account_id
 left join market.warnings w on w.member=m.id
$$;

-- Preserve only neutral placeholders where trade history needs a reference.
create function market.retire(who uuid) returns void language plpgsql set search_path='' as $$
begin
 perform market.cancel_warning(who);
 delete from public.alerts where recipient=who
   or link in (select '/deal/'||id from market.deals where who in(a,b))
   or link in (select '/item/'||id from market.items where owner=who);
 delete from market.prefs where owner=who or key=who::text or key in
   (select id::text from market.items where owner=who);
 delete from market.messages where author=who or deal in
   (select id from market.deals where who in(a,b));
 update market.reviews set body=null where author=who or target=who;
 update market.reports set reason=null where resolved_at is not null and
   (author=who or subject=who::text or subject in (select id::text from market.items where owner=who)
    or subject in(select id::text from market.deals where who in(a,b)));
 update market.deals set meet=null,title=case when b=who then 'Entferntes Angebot' else title end,
   state=case when state='Rückfrage' then 'Nicht mehr verfügbar' else state end where who in(a,b);
 update market.items set state='Gelöscht',title='Entferntes Angebot',body='Entfernt',town='--',
    category='--',quality='--',delivery='',wish='',pics=array[''] where owner=who;
 update market.members set terms='removed',name='Gelöschtes Konto',avatar='',bio='',town='',interests='',
   active=null,accepted=null where id=who;
 insert into market.removal_queue(member) values(who);
end $$;

create function market.process_inactivity() returns integer language plpgsql set search_path='' as $$
declare cfg market.retention; rec record; deadline timestamptz; changed integer:=0;
begin
 select * into strict cfg from market.retention for share;
 if cfg.approved_at is null or cfg.approved_at>now() then return 0; end if;
 perform pg_advisory_xact_lock(8765321);
 for rec in select p.* from market.inactivity_preview(cfg.inactive_days) p
    left join market.warnings w on w.member=p.member
    where p.stage in ('warn','due') or (w.member is not null and p.stage in ('active','protected'))
    order by p.member limit 100
 loop
   perform 1 from auth.users where id=rec.member for update;
   if not found then continue; end if;
   if rec.stage is distinct from (select stage from market.inactivity_preview(cfg.inactive_days) where member=rec.member)
      then continue; end if;
   perform market.cancel_warning(rec.member);
   if rec.stage='warn' then
     deadline:=now()+make_interval(days=>cfg.grace_days);
     insert into market.warnings values(rec.member,now(),deadline);
     insert into public.alerts(recipient,link,body,dedup)
       values(rec.member,'/profile','Dein Konto ist inaktiv. Bitte vor dem '||
         to_char(deadline at time zone 'Europe/Zurich','DD.MM.YYYY HH24:MI')||
         ' Uhr reaktivieren, sonst wird es gelöscht.','inactivity:'||rec.member);
   elsif rec.stage='due' then
     perform market.retire(rec.member);
   end if;
   changed:=changed+1;
 end loop;
 return changed;
end $$;

-- The caller cannot choose another account or supply timestamps.
alter function market.execute_action(text,jsonb) rename to core_action;
revoke execute on function market.core_action(text,jsonb) from public,anon,authenticated;
create function market.execute_action(op text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); response jsonb; deadline timestamptz; cfg market.retention;
begin
 if who is not null then
   if op<>'read' then perform pg_advisory_xact_lock(8765321); end if;
   if not exists(select from market.members where account_id=who) then
      raise exception 'Konto nicht verfügbar. Bitte abmelden.'; end if;
   if op='reactivate' or op='visit' then
     update market.members set active=now() where id=who;
   end if;
   if op<>'read' then perform market.cancel_warning(who); end if;
 elsif op in ('reactivate','visit') then raise exception 'Bitte anmelden';
 end if;
 response:=market.core_action(case when op in ('visit','reactivate') then 'read' else op end,p);
 if who is null then return response; end if;
 select * into cfg from market.retention;
 select due into deadline from market.warnings where member=who;
 return response||jsonb_build_object('inactivity',jsonb_build_object(
    'due',deadline,'enabled',cfg.approved_at is not null and cfg.approved_at<=now(),
    'days',cfg.inactive_days,'grace',cfg.grace_days));
end $$;
create or replace function public.market_action(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select market.execute_action(op,p) $$;

revoke all on function market.cancel_warning(uuid),market.reset_retention(),market.protected_account(uuid),
 market.inactivity_preview(int,timestamptz),market.retire(uuid),market.process_inactivity(),market.execute_action(text,jsonb)
 from public,anon,authenticated;
grant execute on function market.execute_action(text,jsonb) to anon,authenticated;

-- A short-lived one-use ticket authorizes just one queued cleanup, never a caller-provided ID.
create function market.claim_removal(job uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid;
begin
 update market.removal_queue q set ticket=null where q.ticket=job and sent_at>now()-interval '5 minutes'
  and exists(select from market.members where id=q.member and terms='removed')
  returning member into who;
 if who is null then return null; end if;
 return jsonb_build_object('id',who,'paths',coalesce((select jsonb_agg(name) from storage.objects
   where bucket_id='photos' and split_part(name,'/',1)=who::text),'[]'::jsonb));
end $$;
create function market.finish_removal(who uuid) returns void language sql security definer set search_path='' as $$
 delete from market.removal_queue q where q.member=who and not exists(select from auth.users where id=who)
  and not exists(select from storage.objects where bucket_id='photos' and split_part(name,'/',1)=who::text)
$$;
revoke all on function market.claim_removal(uuid),market.finish_removal(uuid) from public,anon,authenticated;

-- Hosted services
-- Use private definer helpers so the worker gets no general market table access.
create function public.claim_removal(job uuid) returns jsonb language sql security invoker set search_path='' as $$
 select market.claim_removal(job) $$;
create function public.finish_removal(who uuid) returns void language sql security invoker set search_path='' as $$
 select market.finish_removal(who) $$;
revoke all on function public.claim_removal(uuid),public.finish_removal(uuid) from public,anon,authenticated;
grant usage on schema market to service_role;
grant execute on function public.claim_removal(uuid),public.finish_removal(uuid),market.claim_removal(uuid),market.finish_removal(uuid) to service_role;

create function market.can_upload() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from market.members where account_id=auth.uid()) $$;
revoke all on function market.can_upload() from public,anon;
grant execute on function market.can_upload() to authenticated;
alter policy upload on storage.objects with check(bucket_id='photos' and split_part(name,'/',1)=auth.uid()::text and (select market.can_upload()));

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create function market.daily_retention() returns void language plpgsql set search_path='' as $$
declare project text; task record; gateway_jwt text;
begin
 select project_ref into project from market.retention where approved_at<=now() for share;
 if project is null then return; end if;
 -- The gateway requires a signed project JWT in addition to the one-use ticket.
 -- Only the public anon JWT belongs here, never an admin key.
 select decrypted_secret into gateway_jwt from vault.decrypted_secrets where name='retention_anon_jwt';
 if gateway_jwt is null or gateway_jwt !~ '^[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$'
 then raise exception 'Gateway für Kontobereinigung nicht konfiguriert'; end if;
 perform market.process_inactivity();
 for task in update market.removal_queue set ticket=gen_random_uuid(),sent_at=now(),attempts=attempts+1
    where sent_at is null or sent_at<now()-interval '1 hour' returning ticket
 loop
  perform net.http_post(url:='https://'||project||'.supabase.co/functions/v1/account-cleanup',
       headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||gateway_jwt),
       body:=jsonb_build_object('job',task.ticket),timeout_milliseconds:=55000);
 end loop;
end $$;
revoke all on function market.daily_retention() from public,anon,authenticated;
select cron.schedule('tauschrausch-inactivity','15 3 * * *','select market.daily_retention()');
