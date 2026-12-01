-- migrate:up

-- The sign-in functions below run as this owner and must bypass row-level security. Only the
-- role's own rolsuper or rolbypassrls counts: BYPASSRLS inherited through membership (such as
-- Neon's neon_superuser) does not. Stop here rather than ship functions that see no rows.
do $$
begin
  if not exists (
    select 1 from pg_roles where rolname = current_user and (rolsuper or rolbypassrls)
  ) then
    raise exception 'migration owner % must have BYPASSRLS on its own role', current_user;
  end if;
end
$$;

-- Identity (Tenant plan, door 1). Nullable so existing tenants (the hello-world's demo tenant)
-- stay valid; they can never sign in. The tenant is found only by google_subject, never by e-mail.
-- email is the current Google address, refreshed at each sign-in, for contact only (AD-001).
alter table tenants
  add column google_subject text unique,
  add column email text;

-- Who may become a tenant. Read and written only through the functions below.
create table invitations (
  id uuid primary key,
  email text not null unique check (email = lower(email) and position('@' in email) > 1),
  tenant_id uuid unique references tenants (id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check ((tenant_id is null) = (accepted_at is null))
);

alter table invitations enable row level security;
alter table invitations force row level security;
create policy tenant_isolation on invitations
  using (tenant_id = app_tenant_id())
  with check (tenant_id = app_tenant_id());

-- A signed-in device (door 2). Only the SHA-256 of the cookie's token is stored, as lowercase
-- hex: drizzle-kit pull can't read bytea.
create table sessions (
  id uuid primary key,
  tenant_id uuid not null references tenants (id),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (tenant_id, id)
);

create index sessions_tenant_id on sessions (tenant_id);

alter table sessions enable row level security;
alter table sessions force row level security;
create policy tenant_isolation on sessions
  using (tenant_id = app_tenant_id())
  with check (tenant_id = app_tenant_id());

grant select, update (email) on tenants to fairy_app;
grant select, insert, update, delete on sessions to fairy_app;

-- Work done before a tenant is known (D2, door 3): three narrow functions. They run as the
-- migration owner, which bypasses row-level security (superuser locally and in CI; Neon's
-- console-made owner has BYPASSRLS), so each one touches only the rows its arguments name.
-- Every security definer function lists pg_temp last in its search_path: left out, Postgres
-- searches the caller's temporary tables first, and a temporary `invitations` would stand in for
-- the real one. The app roles can't create temporary tables at all (below).

-- Find a session: the tenant of a live session, or null. An expired session is deleted. A live
-- one is renewed to 30 days at most once a day, so most requests write nothing.
create function session_tenant(p_token_hash text) returns uuid
  language plpgsql
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$
declare
  v_tenant uuid;
  v_expires timestamptz;
begin
  select tenant_id, expires_at into v_tenant, v_expires
    from sessions where token_hash = p_token_hash;
  if not found then
    return null;
  end if;
  if v_expires <= now() then
    delete from sessions where token_hash = p_token_hash;
    return null;
  end if;
  if v_expires < now() + interval '29 days' then
    update sessions set expires_at = now() + interval '30 days' where token_hash = p_token_hash;
  end if;
  return v_tenant;
end
$$;

-- Find a subject: the tenant bound to a Google subject, or null.
create function tenant_for_subject(p_subject text) returns uuid
  language sql
  stable
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$ select id from tenants where google_subject = p_subject $$;

-- Accept one pending invitation: creates the tenant (with the id the app generated) and binds the
-- invitation, atomically. Returns the tenant, or a refusal: not_invited, invitation_taken.
-- The caller has already checked that Google is authoritative for the address.
create function accept_invitation(p_email text, p_subject text, p_new_tenant uuid)
  returns table (tenant_id uuid, refusal text)
  language plpgsql
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$
declare
  v_invitation invitations%rowtype;
  v_tenant uuid;
begin
  select t.id into v_tenant from tenants t where t.google_subject = p_subject;
  if found then
    return query select v_tenant, null::text;
    return;
  end if;

  -- Locks the invitation: a concurrent first sign-in waits here, then sees it accepted.
  select * into v_invitation from invitations i where i.email = lower(p_email) for update;
  if not found then
    return query select null::uuid, 'not_invited'::text;
    return;
  end if;

  if v_invitation.tenant_id is not null then
    if exists (select 1 from tenants t
               where t.id = v_invitation.tenant_id and t.google_subject = p_subject) then
      return query select v_invitation.tenant_id, null::text;
    else
      return query select null::uuid, 'invitation_taken'::text;
    end if;
    return;
  end if;

  begin
    insert into tenants (id, google_subject, email) values (p_new_tenant, p_subject, p_email);
  exception when unique_violation then
    -- The same subject accepted another invitation at the same moment: it already has a tenant.
    select t.id into v_tenant from tenants t where t.google_subject = p_subject;
    return query select v_tenant, null::text;
    return;
  end;

  update invitations i set tenant_id = p_new_tenant, accepted_at = now()
    where i.id = v_invitation.id;
  return query select p_new_tenant, null::text;
end
$$;

-- The owner's admin command (fairy_admin): invitations only, through these functions.
create function admin_invite(p_id uuid, p_email text) returns boolean
  language plpgsql
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$
begin
  insert into invitations (id, email) values (p_id, lower(p_email))
    on conflict (email) do nothing;
  return found;
end
$$;

create function admin_withdraw(p_email text) returns boolean
  language plpgsql
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$
begin
  delete from invitations where email = lower(p_email) and tenant_id is null;
  return found;
end
$$;

create function admin_list() returns table (email text, accepted boolean, created_at timestamptz)
  language sql
  stable
  security definer
  set search_path = pg_catalog, public, pg_temp
  as $$
    select i.email, i.tenant_id is not null, i.created_at
    from invitations i order by i.created_at, i.id
  $$;

-- Functions are executable by PUBLIC by default: grant each one to its single caller.
revoke all on function session_tenant(text), tenant_for_subject(text),
  accept_invitation(text, text, uuid), admin_invite(uuid, text), admin_withdraw(text),
  admin_list() from public;
grant execute on function session_tenant(text), tenant_for_subject(text),
  accept_invitation(text, text, uuid) to fairy_app;
grant execute on function admin_invite(uuid, text), admin_withdraw(text), admin_list()
  to fairy_admin;

-- No temporary tables for anyone but the owner: a second guard for the search_path above.
do $$
begin
  execute format('revoke temporary on database %I from public', current_database());
end
$$;

-- migrate:down
