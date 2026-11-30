-- Apply to each dedicated database, then bind it to its channel as owner.
begin;
create role leonida_publication_reader nologin;
create role leonida_publication_approver nologin;
create schema leonida_publication;
revoke all on schema leonida_publication from public, anon, authenticated, service_role;

create table leonida_publication.channel (
  singleton boolean primary key default true check (singleton),
  environment text not null check (environment in ('canonical', 'sandbox'))
);
create table leonida_publication.approvals (
  sequence bigint generated always as identity primary key,
  request_id uuid not null unique,
  source_event_id text,
  projection jsonb not null check (jsonb_typeof(projection) = 'object'),
  launch boolean not null,
  approved_at timestamptz not null default clock_timestamp(),
  reviewed_sha256 text not null check (
    reviewed_sha256 = encode(sha256(convert_to(projection::text, 'UTF8')), 'hex')
  )
);
create table leonida_publication.held_approvals (
  sequence bigint primary key references leonida_publication.approvals,
  reason text not null check (length(trim(reason)) > 0)
);
create view leonida_publication.approved_queue as
select a.sequence, c.environment, a.projection, a.launch, a.approved_at
from leonida_publication.approvals a cross join leonida_publication.channel c
where not exists (select 1 from leonida_publication.held_approvals h where h.sequence = a.sequence);
grant usage on schema leonida_publication to leonida_publication_reader, leonida_publication_approver;
grant select on leonida_publication.channel to leonida_publication_reader, leonida_publication_approver;
grant select on leonida_publication.approved_queue to leonida_publication_reader;

create function leonida_publication.approve(
  p_environment text, p_request_id uuid, p_source_event_id text, p_projection jsonb, p_launch boolean
) returns bigint
language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_environment text;
  v_prior leonida_publication.approvals%rowtype;
  v_sequence bigint;
begin
  -- Serialize approval commits so a reader cannot skip a late low sequence.
  select environment into strict v_environment from leonida_publication.channel for update;
  if v_environment is distinct from p_environment then
    raise exception 'Publication environment does not match';
  end if;
  select * into v_prior from leonida_publication.approvals where request_id = p_request_id;
  if found then
    if (v_prior.source_event_id, v_prior.projection, v_prior.launch)
      is distinct from (p_source_event_id, p_projection, p_launch) then
      raise exception 'Conflicting approval request';
    end if;
    return v_prior.sequence;
  end if;
  if p_source_event_id is null then
    if p_launch or p_projection->'campaign'->>'status' is distinct from 'prelaunch'
      or exists (select 1 from leonida_publication.approvals where source_event_id is not null) then
      raise exception 'A persisted source event is required';
    end if;
  elsif not exists (select 1 from leonida.events where id = p_source_event_id) then
    raise exception 'Source event is missing';
  end if;
  insert into leonida_publication.approvals (request_id, source_event_id, projection, launch, reviewed_sha256)
  values (p_request_id, p_source_event_id, p_projection, p_launch,
    encode(sha256(convert_to(p_projection::text, 'UTF8')), 'hex'))
  returning sequence into v_sequence;
  return v_sequence;
end;
$$;
revoke all on function leonida_publication.approve(text, uuid, text, jsonb, boolean) from public, anon, authenticated, service_role;
grant execute on function leonida_publication.approve(text, uuid, text, jsonb, boolean) to leonida_publication_approver;
commit;
