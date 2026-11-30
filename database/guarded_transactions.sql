create function leonida.post_transaction(p_id text,p_account text,p_event text,p_amount numeric,p_description text,p_day integer) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare existing leonida.transactions%rowtype; available numeric;
begin
perform pg_advisory_xact_lock(hashtextextended(p_id,0));
select * into existing from leonida.transactions where id=p_id;
if found then
 if (existing.account_id,existing.event_id,existing.amount,existing.description,existing.day) is not distinct from (p_account,p_event,p_amount,p_description,p_day) then return 'duplicate'; end if;
 raise exception 'Conflicting transaction ID';
end if;
if p_amount is null or p_amount=0 or p_amount<>round(p_amount,2) then raise exception 'Invalid amount'; end if;
perform 1 from leonida.accounts where id=p_account for update;
if not found then raise exception 'Unknown account'; end if;
select balance into available from leonida.balances where id=p_account;
if available+p_amount<0 then raise exception 'Insufficient funds'; end if;
insert into leonida.transactions(id,account_id,event_id,amount,description,day) values(p_id,p_account,p_event,p_amount,p_description,p_day);
return 'posted';
end $$;
revoke all on function leonida.post_transaction(text,text,text,numeric,text,integer) from public,anon,authenticated;