create function leonida.restore_checkpoint(p_source text,p_backup text,p_result text) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare snap jsonb; t text;
begin
if p_source=p_backup or p_source=p_result or p_backup=p_result then raise exception 'Distinct checkpoint IDs required'; end if;
lock table leonida.campaign,leonida.characters,leonida.events,leonida.relationships,leonida.memories,leonida.character_knowledge,leonida.accounts,leonida.transactions,leonida.assets,leonida.obligations,leonida.checkpoints in access exclusive mode;
select snapshot into strict snap from leonida.checkpoints where id=p_source;
foreach t in array array['campaign','characters','events','relationships','memories','character_knowledge','accounts','transactions','assets','obligations'] loop
if jsonb_typeof(snap->t) is distinct from 'array' then raise exception 'Invalid snapshot table %',t; end if;
end loop;
perform leonida.capture_checkpoint(p_backup);
foreach t in array array['transactions','memories','character_knowledge','relationships','assets','obligations','accounts','events','characters','campaign'] loop
execute format('delete from leonida.%I',t);
end loop;
foreach t in array array['campaign','characters','events','relationships','accounts','assets','obligations','transactions','memories','character_knowledge'] loop
execute format('insert into leonida.%I select * from jsonb_populate_recordset(null::leonida.%I,$1)',t,t) using snap->t;
end loop;
if (select count(*) from leonida.campaign where id='main')<>1 or exists(select 1 from leonida.balances where balance<0) then raise exception 'Invalid restored state'; end if;
return leonida.capture_checkpoint(p_result);
end $$;
revoke all on function leonida.restore_checkpoint(text,text,text) from public,anon,authenticated;