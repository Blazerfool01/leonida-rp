create function leonida.borrow_funds(p_id text,p_account text,p_amount numeric,p_day integer,p_description text) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare owner_id text; vis text; r text;
begin
if p_amount is null or p_amount<=0 then raise exception 'Invalid loan'; end if;
select character_id,visibility into owner_id,vis from leonida.accounts where id=p_account;
r:=leonida.post_transaction('loan:'||p_id,p_account,null,p_amount,p_description,p_day);
if r='posted' then insert into leonida.obligations(id,character_id,description,amount,status,visibility) values ('loan:'||p_id,owner_id,p_description,p_amount,'outstanding',vis); end if;
return r;
end $$;
create function leonida.pay_obligation(p_id text,p_obligation text,p_account text,p_day integer) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare o leonida.obligations%rowtype; r text;
begin
select * into o from leonida.obligations where id=p_obligation for update;
if not found or o.amount is null or o.amount<=0 then raise exception 'Invalid obligation'; end if;
if not exists(select 1 from leonida.accounts where id=p_account and character_id=o.character_id) then raise exception 'Wrong account owner'; end if;
if o.status='paid' then
if exists(select 1 from leonida.transactions where id='obligation:'||p_id and account_id=p_account and amount=-o.amount and description='Pay '||p_obligation and day=p_day) then return 'duplicate'; end if;
raise exception 'Already paid'; end if;
if o.status not in ('due','outstanding') then raise exception 'Not payable'; end if;
r:=leonida.post_transaction('obligation:'||p_id,p_account,null,-o.amount,'Pay '||p_obligation,p_day);
update leonida.obligations set status='paid' where id=p_obligation;
return r;
end $$;
revoke all on function leonida.borrow_funds(text,text,numeric,integer,text),leonida.pay_obligation(text,text,text,integer) from public,anon,authenticated;