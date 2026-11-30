create function leonida.capture_checkpoint(p_id text) returns text language plpgsql security invoker set search_path=pg_catalog,leonida as $$
declare snap jsonb:='{}'; t text; rows jsonb; d integer;
begin
lock table leonida.campaign,leonida.characters,leonida.events,leonida.relationships,leonida.memories,leonida.character_knowledge,leonida.accounts,leonida.transactions,leonida.assets,leonida.obligations in share mode;
foreach t in array array['campaign','characters','events','relationships','memories','character_knowledge','accounts','transactions','assets','obligations'] loop
execute format('select coalesce(jsonb_agg(to_jsonb(x) order by id),''[]''::jsonb) from leonida.%I x',t) into rows;
snap:=snap||jsonb_build_object(t,rows);
end loop;
select day into strict d from leonida.campaign where id='main';
insert into leonida.checkpoints(id,day,snapshot) values(p_id,d,snap);
return p_id;
end $$;
revoke all on function leonida.capture_checkpoint(text) from public,anon,authenticated;