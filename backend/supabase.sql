-- CronoActiv · servidor del QR vivo (Postgres 15 o posterior; pensado para Supabase)
--
-- Qué guarda: solo texto cifrado. La clave nunca llega aquí: viaja en el fragmento del
-- enlace (#v=id.clave), que el navegador no envía al servidor.
-- Quién entra: nadie lee ni escribe las tablas directamente (RLS sin políticas). Todo pasa
-- por cuatro funciones que validan un token comparando su SHA-256.
--
-- Se puede aplicar más de una vez sin dañar datos.

create table if not exists public.ca_cronogramas (
  id          text primary key check (id ~ '^[A-Za-z0-9_-]{16,32}$'),
  blob        text not null check (char_length(blob) between 1 and 700000),
  version     integer not null default 1,
  edit_hash   text not null check (edit_hash ~ '^[0-9a-f]{64}$'),
  avance_hash text check (avance_hash is null or avance_hash ~ '^[0-9a-f]{64}$'),
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create table if not exists public.ca_avances (
  seq      bigint generated always as identity primary key,
  crono_id text not null references public.ca_cronogramas (id) on delete cascade,
  blob     text not null check (char_length(blob) between 1 and 6000),
  creado   timestamptz not null default now()
);
create index if not exists ca_avances_crono on public.ca_avances (crono_id, seq);

alter table public.ca_cronogramas enable row level security;
alter table public.ca_avances enable row level security;
revoke all on public.ca_cronogramas from anon, authenticated;
revoke all on public.ca_avances from anon, authenticated;

create or replace function public.ca_hash(t text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

-- Crea o actualiza. El primer llamado fija el token de edición; después solo ese token publica.
create or replace function public.ca_publicar(
  p_id text, p_blob text, p_edit text,
  p_avance_hash text default null, p_version_base integer default null, p_podar_hasta bigint default 0)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  r public.ca_cronogramas%rowtype;
  v integer;
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{16,32}$' then
    return jsonb_build_object('ok', false, 'error', 'id');
  end if;
  if p_edit is null or char_length(p_edit) not between 16 and 64 then
    return jsonb_build_object('ok', false, 'error', 'token');
  end if;
  if p_blob is null or char_length(p_blob) not between 1 and 700000 then
    return jsonb_build_object('ok', false, 'error', 'tamano');
  end if;
  if p_avance_hash is not null and p_avance_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'token');
  end if;

  select * into r from public.ca_cronogramas where id = p_id for update;
  if not found then
    if (select count(*) from public.ca_cronogramas) >= 20000 then
      return jsonb_build_object('ok', false, 'error', 'lleno');
    end if;
    insert into public.ca_cronogramas (id, blob, edit_hash, avance_hash)
    values (p_id, p_blob, public.ca_hash(p_edit), p_avance_hash);
    return jsonb_build_object('ok', true, 'version', 1, 'nuevo', true);
  end if;

  if r.edit_hash <> public.ca_hash(p_edit) then
    return jsonb_build_object('ok', false, 'error', 'permiso');
  end if;
  if p_version_base is not null and p_version_base <> r.version then
    return jsonb_build_object('ok', false, 'error', 'conflicto', 'version', r.version);
  end if;

  update public.ca_cronogramas
     set blob = p_blob, version = r.version + 1, avance_hash = p_avance_hash, actualizado = now()
   where id = p_id
  returning version into v;

  if coalesce(p_podar_hasta, 0) > 0 then
    delete from public.ca_avances where crono_id = p_id and seq <= p_podar_hasta;
  end if;
  return jsonb_build_object('ok', true, 'version', v);
end $$;

-- Devuelve el contenido cifrado solo si cambió la versión, y los avances posteriores a p_seq.
create or replace function public.ca_leer(p_id text, p_version integer default 0, p_seq bigint default 0)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  r public.ca_cronogramas%rowtype;
  av jsonb;
begin
  select * into r from public.ca_cronogramas where id = p_id;
  if not found then
    return jsonb_build_object('existe', false);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('seq', x.seq, 'blob', x.blob,
           't', floor(extract(epoch from x.creado) * 1000)) order by x.seq), '[]'::jsonb)
    into av
    from (select seq, blob, creado from public.ca_avances
           where crono_id = p_id and seq > coalesce(p_seq, 0) order by seq limit 500) x;
  return jsonb_build_object(
    'existe', true, 'version', r.version, 'acepta_avances', r.avance_hash is not null,
    'actualizado', floor(extract(epoch from r.actualizado) * 1000),
    'blob', case when r.version <> coalesce(p_version, 0) then r.blob else null end,
    'avances', av);
end $$;

-- Agrega un avance cifrado. Exige el token de avance del cronograma.
create or replace function public.ca_avance(p_id text, p_token text, p_blob text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  h text;
  s bigint;
begin
  if p_blob is null or char_length(p_blob) not between 1 and 6000 then
    return jsonb_build_object('ok', false, 'error', 'tamano');
  end if;
  select avance_hash into h from public.ca_cronogramas where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_existe');
  end if;
  if h is null or p_token is null or h <> public.ca_hash(p_token) then
    return jsonb_build_object('ok', false, 'error', 'permiso');
  end if;
  if (select count(*) from public.ca_avances where crono_id = p_id) >= 1000 then
    return jsonb_build_object('ok', false, 'error', 'lleno');
  end if;
  insert into public.ca_avances (crono_id, blob) values (p_id, p_blob) returning seq into s;
  return jsonb_build_object('ok', true, 'seq', s);
end $$;

-- Retira un cronograma y sus avances. Exige el token de edición.
create or replace function public.ca_borrar(p_id text, p_edit text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  h text;
begin
  select edit_hash into h from public.ca_cronogramas where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_existe');
  end if;
  if p_edit is null or h <> public.ca_hash(p_edit) then
    return jsonb_build_object('ok', false, 'error', 'permiso');
  end if;
  delete from public.ca_cronogramas where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Mantenimiento (no expuesto): borra lo que nadie actualizó en p_dias días.
create or replace function public.ca_limpiar(p_dias integer default 365)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.ca_cronogramas where actualizado < now() - make_interval(days => greatest(p_dias, 30));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.ca_hash(text) from public, anon, authenticated;
revoke all on function public.ca_limpiar(integer) from public, anon, authenticated;
revoke all on function public.ca_publicar(text, text, text, text, integer, bigint) from public;
revoke all on function public.ca_leer(text, integer, bigint) from public;
revoke all on function public.ca_avance(text, text, text) from public;
revoke all on function public.ca_borrar(text, text) from public;
grant execute on function public.ca_publicar(text, text, text, text, integer, bigint) to anon, authenticated;
grant execute on function public.ca_leer(text, integer, bigint) to anon, authenticated;
grant execute on function public.ca_avance(text, text, text) to anon, authenticated;
grant execute on function public.ca_borrar(text, text) to anon, authenticated;
