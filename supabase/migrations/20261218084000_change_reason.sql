-- Only the pending revision carries a reason. Clear it when the deal moves on.
alter table market.deals add column change_reason text check (length(change_reason)<=500);
create function market.clear_change_reason() returns trigger
language plpgsql set search_path='' as $$
begin
  new.change_reason := null;
  return new;
end $$;
revoke all on function market.clear_change_reason() from public,anon,authenticated;
create trigger clear_change_reason before update of state on market.deals
for each row when (old.state='Änderung') execute function market.clear_change_reason();

create or replace function market.core_action(op text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  conversation uuid;
begin
  if op='change' then
    -- Same transaction as listing_action. Its version, block and state checks
    -- roll back the note on any rejected request.
    if length(trim(p->>'reason'))>500 then
      raise exception 'Bitte höchstens 500 Zeichen eingeben.';
    end if;
    update market.deals set change_reason=nullif(trim(p->>'reason'),'')
      where id=(p->>'id')::uuid and a=sender and state='Vorschlag' and v=(p->>'v')::int;
  end if;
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
