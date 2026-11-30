create function leonida.transfer_funds(p_id text,p_from text,p_to text,p_amount numeric,p_day integer) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare a text; b text; r text; s text;
begin
if p_from=p_to or p_amount is null or p_amount<=0 then raise exception 'Invalid transfer'; end if;
perform pg_advisory_xact_lock(hashtextextended('transfer:'||p_id,0));
select character_id into a from leonida.accounts where id=p_from;
select character_id into b from leonida.accounts where id=p_to;
if a is null or b is null or a<>b then raise exception 'Transfer requires same owner'; end if;
perform 1 from leonida.accounts where id in (p_from,p_to) order by id for update;
r:=leonida.post_transaction('transfer:'||p_id||':out',p_from,null,-p_amount,'Transfer to '||p_to,p_day);
s:=leonida.post_transaction('transfer:'||p_id||':in',p_to,null,p_amount,'Transfer from '||p_from,p_day);
if r<>s then raise exception 'Incomplete transfer replay'; end if;
return r;
end $$;
revoke all on function leonida.transfer_funds(text,text,text,numeric,integer) from public,anon,authenticated;