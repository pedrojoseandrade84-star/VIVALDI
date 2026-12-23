-- =====================================================================
-- 13. Actualización de diciembre de 2026 (también incluida al final de esquema-supabase.sql)
--     · Todos los módulos guardan en la base: metas, descuentos, postventa, referidos, contenido, inversión de marketing,
--       firmas, tareas, banco de palabras, gestiones de cobranza y consultas al asistente.
--     · Nuevo rol: cobranza (ve clientes, separaciones, cobranzas y sus gestiones; no ve marketing ni comisiones).
--     · Reglas de lotes en la base: nadie cambia un lote bloqueado por otra persona; máximo 3 bloqueos por persona.
--     · Traspaso de cartera: la jefatura cambia el dueño de los clientes y el nuevo asesor los recibe.
--     Si la base ya estaba instalada, correr solo este archivo (se puede correr más de una vez).
-- =====================================================================
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('asesor', 'marketing', 'cobranza', 'jefatura'));

alter table public.registros drop constraint if exists registros_coleccion_check;
alter table public.registros add constraint registros_coleccion_check check (coleccion in (
  'clientes', 'proformas', 'separaciones', 'cobranza', 'visitas', 'lotes',
  'metas', 'descuentos', 'postventa', 'referidos', 'contenido', 'marketing', 'firmas',
  'tareas', 'palabras', 'gestiones', 'consultas'));

create or replace function public.es_cobranza() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'cobranza' and activo);
$$;

-- colecciones del equipo: un solo registro para todos (inventario, metas, contenido, inversión, tareas, banco de palabras, aliados)
create or replace function public.coleccion_compartida(c text) returns boolean
language sql immutable set search_path = public as $$
  select c in ('lotes', 'metas', 'referidos', 'contenido', 'marketing', 'tareas', 'palabras');
$$;

-- la fecha la pone el servidor y el dueño no cambia, salvo en un traspaso hecho por la jefatura (traspasar_clientes)
create or replace function public.registros_antes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actualizado := clock_timestamp();
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.coleccion := old.coleccion;
    if coalesce(current_setting('vivaldi.traspaso', true), '') <> 'si' then new.asesor := old.asesor; end if;
    new.creado := old.creado;
  end if;
  return new;
end $$;

drop policy if exists "leer registros" on public.registros;
create policy "leer registros" on public.registros
  for select using (public.es_activo() and (
    asesor = auth.uid() or public.es_jefatura() or public.coleccion_compartida(coleccion)
    or (public.es_cobranza() and coleccion in ('clientes', 'proformas', 'separaciones', 'cobranza', 'visitas', 'gestiones'))));

drop policy if exists "modificar registros" on public.registros;
create policy "modificar registros" on public.registros
  for update using (public.es_activo() and (
    asesor = auth.uid() or public.es_jefatura()
    or coleccion in ('lotes', 'tareas', 'referidos')
    or (public.es_marketing() and coleccion in ('contenido', 'marketing'))
    or (public.es_cobranza() and coleccion in ('cobranza', 'gestiones'))))
  with check (public.es_activo());

-- reglas de lotes: las mismas que aplica la herramienta, ahora también en la base (no se saltan con un archivo modificado)
create or replace function public.lotes_reglas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  yo text; n integer;
  ahora numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  ob jsonb := case when tg_op = 'UPDATE' then old.contenido -> 'bloq' end;
  nb jsonb := new.contenido -> 'bloq';
begin
  if new.coleccion <> 'lotes' or auth.uid() is null or public.es_jefatura() then return new; end if;
  -- en una subida "crear o actualizar" el registro ya existente se revisa en la actualización
  if tg_op = 'INSERT' and exists (select 1 from public.registros where id = new.id) then return new; end if;
  select nombre into yo from public.perfiles where id = auth.uid();
  -- 1) lote bloqueado y vigente a nombre de otra persona: no cambia su estado, su cliente ni su bloqueo
  if tg_op = 'UPDATE' and old.contenido ->> 'st' = 'Bloqueado' and ob is not null
     and coalesce(nullif(ob ->> 'hasta', '')::numeric, 0) > ahora
     and coalesce(ob ->> 'por', '') <> '' and ob ->> 'por' is distinct from yo
     and (new.contenido -> 'st' is distinct from old.contenido -> 'st'
          or new.contenido -> 'client' is distinct from old.contenido -> 'client'
          or nb is distinct from ob or new.eliminado) then
    raise exception 'Lote bloqueado por %: solo esa persona o gerencia pueden cambiarlo', ob ->> 'por';
  end if;
  -- 2) un bloqueo nuevo o extendido queda a nombre de quien lo hace, con un máximo de 3 vigentes por persona
  if new.contenido ->> 'st' = 'Bloqueado' and nb is not null and nb is distinct from ob then
    if nb ->> 'por' is distinct from yo then raise exception 'El bloqueo debe quedar a nombre de quien lo hace'; end if;
    select count(*) into n from public.registros r
     where r.coleccion = 'lotes' and not r.eliminado and r.id <> new.id and r.contenido ->> 'st' = 'Bloqueado'
       and r.contenido -> 'bloq' ->> 'por' = yo and coalesce(nullif(r.contenido -> 'bloq' ->> 'hasta', '')::numeric, 0) > ahora;
    if n >= 3 then raise exception 'Ya tienes 3 lotes bloqueados: libera uno antes de bloquear otro'; end if;
  end if;
  return new;
end $$;
drop trigger if exists lotes_reglas on public.registros;
create trigger lotes_reglas before insert or update on public.registros
  for each row execute function public.lotes_reglas();

-- traspaso de cartera (solo jefatura): los clientes pasan a otro asesor, que los recibe en su equipo con su historial
drop function if exists public.traspasar_clientes(text[], text);
create or replace function public.traspasar_clientes(p_ids jsonb, p_asesor text) returns integer
language plpgsql security definer set search_path = public as $$
declare dest uuid; n integer;
begin
  if not public.es_jefatura() then raise exception 'No autorizado'; end if;
  select id into dest from public.perfiles where nombre = p_asesor and activo and rol in ('asesor', 'jefatura')
   order by (rol = 'asesor') desc limit 1;
  if dest is null then raise exception 'No hay un usuario activo llamado %', p_asesor; end if;
  perform set_config('vivaldi.traspaso', 'si', true);
  update public.registros set asesor = dest, contenido = jsonb_set(contenido, '{adv}', to_jsonb(p_asesor))
   where coleccion = 'clientes' and not eliminado and contenido ->> 'id' in (select jsonb_array_elements_text(p_ids));
  get diagnostics n = row_count;
  perform set_config('vivaldi.traspaso', '', true);
  return n;
end $$;
revoke execute on function public.traspasar_clientes(jsonb, text) from public, anon;
grant execute on function public.traspasar_clientes(jsonb, text) to authenticated;


-- ---------------------------------------------------------------------------------------------------------------
-- Integraciones (diciembre 2026): evento «visita» para llevar las visitas al calendario del asesor (plantilla de n8n)
alter table public.webhooks_salida drop constraint if exists webhooks_salida_eventos_check;
alter table public.webhooks_salida add constraint webhooks_salida_eventos_check check (eventos <@ array['solicitud', 'cliente_nuevo', 'cliente_etapa', 'lote_estado', 'venta', 'visita']::text[]);
create or replace function public.webhooks_registros() returns trigger
language plpgsql security definer set search_path = public as $$
declare c jsonb := new.contenido; a text;
begin
  if new.eliminado or coalesce(c->>'demo', 'false') = 'true' then return new; end if;
  select nombre into a from public.perfiles where id = new.asesor;
  if new.coleccion = 'clientes' then
    -- lo que vino del CRM de Vivaldi no se le vuelve a enviar
    if tg_op = 'INSERT' and coalesce(c->>'ext_conector', '') = '' then
      perform public.webhook_encolar('cliente_nuevo', jsonb_build_object('id', new.id, 'nombre', c->>'name', 'celular', c->>'phone', 'proyecto', c->>'proj', 'etapa', c->>'stage',
        'origen', c->>'src', 'presupuesto', c->'budget', 'asesor', a, 'fecha', c->>'created'));
    elsif tg_op = 'UPDATE' and coalesce(c->>'stage', '') <> coalesce(old.contenido->>'stage', '') then
      perform public.webhook_encolar('cliente_etapa', jsonb_build_object('id', new.id, 'nombre', c->>'name', 'celular', c->>'phone', 'proyecto', c->>'proj',
        'etapa_anterior', old.contenido->>'stage', 'etapa', c->>'stage', 'asesor', a, 'crm_id', nullif(split_part(coalesce(c->>'ext_conector', ''), ':', 2), '')));
    end if;
  elsif new.coleccion = 'lotes' and tg_op = 'UPDATE' and coalesce(c->>'st', '') <> coalesce(old.contenido->>'st', '') then
    perform public.webhook_encolar('lote_estado', jsonb_build_object('id', new.id, 'proyecto', c->>'proj', 'manzana', c->>'mz', 'lote', c->>'lt', 'estado_anterior', old.contenido->>'st',
      'estado', c->>'st', 'precio', c->'price', 'area', c->'area'));
  elsif new.coleccion = 'visitas' and (tg_op = 'INSERT' or coalesce(c->>'date', '') || coalesce(c->>'time', '') || coalesce(c->>'st', '') <> coalesce(old.contenido->>'date', '') || coalesce(old.contenido->>'time', '') || coalesce(old.contenido->>'st', '')) then
    -- visitas para el calendario del asesor (Google Calendar mediante n8n): sin DNI ni montos
    perform public.webhook_encolar('visita', jsonb_build_object('id', new.id, 'cliente', c->>'name', 'celular', c->>'phone', 'proyecto', c->>'proj', 'fecha', c->>'date',
      'hora', c->>'time', 'lugar', c->>'meet', 'personas', c->'people', 'estado', c->>'st', 'nueva', tg_op = 'INSERT', 'asesor', a, 'correo_asesor', (select email from auth.users where id = new.asesor)));
  elsif new.coleccion = 'cobranza' and tg_op = 'INSERT' then
    perform public.webhook_encolar('venta', jsonb_build_object('id', new.id, 'cliente', c->>'name', 'celular', c->>'phone', 'proyecto', c->>'projName', 'lote', c->>'lot',
      'fecha', c->>'at', 'asesor', a, 'cuotas', jsonb_array_length(coalesce(c->'sched', '[]'::jsonb))));
  end if;
  return new;
end $$;

-- Vivaldito (asistente 24/7 del CRM): cuántas consultas hace cada persona al día, para poner un techo de gasto.
-- Solo guarda el conteo (no las preguntas). Gerencia puede ver el uso; nadie puede escribir la tabla directamente.
create table if not exists public.vivaldito_uso (
  usuario uuid not null references auth.users (id) on delete cascade,
  dia     date not null,
  n       integer not null default 0,
  primary key (usuario, dia)
);
alter table public.vivaldito_uso enable row level security;
drop policy if exists "jefatura ve uso de vivaldito" on public.vivaldito_uso;
create policy "jefatura ve uso de vivaldito" on public.vivaldito_uso for select to authenticated using (public.es_jefatura());
create or replace function public.vivaldito_contar(p_tope integer default 80) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'America/Lima')::date; v integer; t integer := greatest(coalesce(p_tope, 80), 1);
begin
  if auth.uid() is null or not public.es_activo() then raise exception 'No autorizado'; end if;
  insert into public.vivaldito_uso as u (usuario, dia, n) values (auth.uid(), d, 1)
    on conflict (usuario, dia) do update set n = u.n + 1 returning n into v;
  return jsonb_build_object('ok', v <= t, 'usados', v, 'tope', t);
end $$;
revoke execute on function public.vivaldito_contar(integer) from public, anon;
grant execute on function public.vivaldito_contar(integer) to authenticated;

-- ============ Datos reales (periodo de prueba) ============
-- 1. Al importar (Excel, CSV o cartera), gerencia carga registros a nombre de cada asesor: si el campo «adv» coincide con el
--    nombre o el código de un usuario activo, el registro queda a nombre de ese usuario y él lo ve en su CRM.
create or replace function public.registros_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  new.actualizado := clock_timestamp();
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.coleccion := old.coleccion;
    if coalesce(current_setting('vivaldi.traspaso', true), '') <> 'si' then new.asesor := old.asesor; end if;
    new.creado := old.creado;
  elsif public.es_jefatura() and new.coleccion in ('clientes', 'proformas', 'separaciones', 'cobranza', 'visitas')
        and nullif(trim(coalesce(new.contenido->>'adv', '')), '') is not null then
    select id into v from public.perfiles p
      where p.activo and (lower(p.nombre) = lower(trim(new.contenido->>'adv')) or lower(coalesce(p.codigo, '')) = lower(trim(new.contenido->>'adv')))
      order by (lower(p.nombre) = lower(trim(new.contenido->>'adv'))) desc limit 1;
    if v is not null then new.asesor := v; end if;
  end if;
  return new;
end $$;

-- gerencia puede crear registros a nombre de un asesor (lo decide el disparador anterior según «adv»); los demás, solo a su nombre
drop policy if exists "crear registros" on public.registros;
create policy "crear registros" on public.registros
  for insert with check (public.es_activo() and (asesor = auth.uid() or public.es_jefatura()));

-- 2. Revisión de datos: lo que no coincide antes y durante el periodo de prueba. Solo gerencia (o el administrador en el servidor).
create or replace function public.verificar_datos_json() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '[]'::jsonb;
begin
  if auth.uid() is not null and not public.es_jefatura() then raise exception 'Solo gerencia'; end if;
  -- datos de ejemplo que hayan llegado a la base (no debería haber ninguno)
  r := r || (select jsonb_build_object('chequeo', 'Datos de ejemplo en la base', 'grave', true, 'n', count(*),
      'ejemplos', coalesce(jsonb_agg(coleccion || ': ' || coalesce(contenido->>'name', contenido->>'id', id)) filter (where true), '[]'::jsonb))
    from (select * from public.registros where not eliminado and (contenido->>'demo' = 'true' or id like '%demo-%') limit 50) x);
  -- clientes con un asesor que no es un usuario activo
  r := r || (select jsonb_build_object('chequeo', 'Clientes con un asesor que no existe o está inactivo', 'grave', true, 'n', count(*),
      'ejemplos', coalesce(jsonb_agg(distinct x.adv) , '[]'::jsonb))
    from (select contenido->>'adv' as adv from public.registros c where c.coleccion = 'clientes' and not c.eliminado
            and nullif(trim(coalesce(c.contenido->>'adv', '')), '') is not null
            and not exists (select 1 from public.perfiles p where p.activo and (lower(p.nombre) = lower(trim(c.contenido->>'adv')) or lower(coalesce(p.codigo, '')) = lower(trim(c.contenido->>'adv'))))) x);
  -- clientes sin asesor
  r := r || (select jsonb_build_object('chequeo', 'Clientes sin asesor asignado', 'grave', false, 'n', count(*),
      'ejemplos', coalesce(jsonb_agg(contenido->>'name'), '[]'::jsonb))
    from public.registros where coleccion = 'clientes' and not eliminado and nullif(trim(coalesce(contenido->>'adv', '')), '') is null);
  -- el dueño en la base no es el asesor que dice el registro (el asesor no lo vería): se corrige con «Traspasar cartera»
  r := r || (select jsonb_build_object('chequeo', 'Registros a nombre de otra persona que no es su asesor', 'grave', true, 'n', count(*),
      'ejemplos', coalesce(jsonb_agg(distinct (c.contenido->>'name') || ' → ' || (c.contenido->>'adv')) filter (where true), '[]'::jsonb))
    from public.registros c join public.perfiles d on d.id = c.asesor
    where c.coleccion in ('clientes', 'cobranza', 'visitas') and not c.eliminado and nullif(trim(coalesce(c.contenido->>'adv', '')), '') is not null
      and lower(d.nombre) <> lower(trim(c.contenido->>'adv')) and lower(coalesce(d.codigo, '')) <> lower(trim(c.contenido->>'adv'))
      and exists (select 1 from public.perfiles p where p.activo and lower(p.nombre) = lower(trim(c.contenido->>'adv'))));
  -- clientes repetidos (mismo celular)
  r := r || (select jsonb_build_object('chequeo', 'Clientes repetidos (mismo celular)', 'grave', false, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(cel), '[]'::jsonb))
    from (select regexp_replace(contenido->>'phone', '\D', '', 'g') as cel from public.registros where coleccion = 'clientes' and not eliminado
            and length(regexp_replace(coalesce(contenido->>'phone', ''), '\D', '', 'g')) >= 9 group by 1 having count(*) > 1) x);
  -- lotes repetidos
  r := r || (select jsonb_build_object('chequeo', 'Lotes repetidos (mismo proyecto, manzana y lote)', 'grave', true, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(l), '[]'::jsonb))
    from (select (contenido->>'proj') || ' Mz ' || upper(trim(contenido->>'mz')) || ' Lt ' || trim(contenido->>'lt') as l from public.registros
            where coleccion = 'lotes' and not eliminado group by 1 having count(*) > 1) x);
  -- lotes separados o vendidos sin cliente
  r := r || (select jsonb_build_object('chequeo', 'Lotes separados o vendidos sin cliente', 'grave', false, 'n', count(*),
      'ejemplos', coalesce(jsonb_agg((contenido->>'proj') || ' Mz ' || (contenido->>'mz') || ' Lt ' || (contenido->>'lt')), '[]'::jsonb))
    from public.registros where coleccion = 'lotes' and not eliminado and contenido->>'st' in ('Separado', 'Vendido') and nullif(trim(coalesce(contenido->>'client', '')), '') is null);
  -- cartera sin cronograma
  r := r || (select jsonb_build_object('chequeo', 'Ventas en cobranza sin cronograma de cuotas', 'grave', true, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(contenido->>'name'), '[]'::jsonb))
    from public.registros where coleccion = 'cobranza' and not eliminado and jsonb_array_length(coalesce(contenido->'sched', '[]'::jsonb)) = 0);
  -- cartera cuyo cliente no está en clientes
  r := r || (select jsonb_build_object('chequeo', 'Ventas en cobranza cuyo cliente no está en Clientes', 'grave', false, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(k.contenido->>'name'), '[]'::jsonb))
    from public.registros k where k.coleccion = 'cobranza' and not k.eliminado
      and not exists (select 1 from public.registros c where c.coleccion = 'clientes' and not c.eliminado and lower(trim(c.contenido->>'name')) = lower(trim(k.contenido->>'name'))));
  -- proyectos tal como están escritos (para encontrar nombres mal escritos)
  r := r || (select jsonb_build_object('chequeo', 'Proyectos usados en clientes, lotes y cartera', 'grave', false, 'info', true, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(p || ' (' || n || ')' order by n desc), '[]'::jsonb))
    from (select coalesce(nullif(contenido->>'proj', ''), contenido->>'projName', 'Sin proyecto') as p, count(*) as n from public.registros
            where coleccion in ('clientes', 'lotes', 'cobranza') and not eliminado group by 1) x);
  -- usuarios activos por rol
  r := r || (select jsonb_build_object('chequeo', 'Usuarios activos', 'grave', false, 'info', true, 'n', count(*), 'ejemplos', coalesce(jsonb_agg(nombre || ' (' || rol || ')' order by rol, nombre), '[]'::jsonb))
    from public.perfiles where activo);
  return r;
end $$;
revoke execute on function public.verificar_datos_json() from public, anon;
grant execute on function public.verificar_datos_json() to authenticated;
-- la misma revisión como tabla (una fila por chequeo), que es como la lee la herramienta
drop function if exists public.verificar_datos();
create or replace function public.verificar_datos()
returns table (chequeo text, grave boolean, info boolean, n int, ejemplos jsonb)
language sql stable security definer set search_path = public as $$
  select x->>'chequeo', coalesce((x->>'grave')::boolean, false), coalesce((x->>'info')::boolean, false), (x->>'n')::int, coalesce(x->'ejemplos', '[]'::jsonb)
  from jsonb_array_elements(public.verificar_datos_json()) x
$$;
revoke execute on function public.verificar_datos() from public, anon;
grant execute on function public.verificar_datos() to authenticated;

-- ============ Precios compartidos ============
-- «Precios y datos» (precios por proyecto y tipo de cambio) viaja a la base como colección del equipo; solo gerencia la cambia.
alter table public.registros drop constraint if exists registros_coleccion_check;
alter table public.registros add constraint registros_coleccion_check check (coleccion in (
  'clientes', 'proformas', 'separaciones', 'cobranza', 'visitas', 'lotes',
  'metas', 'descuentos', 'postventa', 'referidos', 'contenido', 'marketing', 'firmas',
  'tareas', 'palabras', 'gestiones', 'consultas', 'precios'));
create or replace function public.coleccion_compartida(c text) returns boolean
language sql immutable set search_path = public as $$
  select c in ('lotes', 'metas', 'referidos', 'contenido', 'marketing', 'tareas', 'palabras', 'precios');
$$;
drop policy if exists "precios solo gerencia crea" on public.registros;
create policy "precios solo gerencia crea" on public.registros as restrictive
  for insert with check (coleccion <> 'precios' or public.es_jefatura());
drop policy if exists "precios solo gerencia cambia" on public.registros;
create policy "precios solo gerencia cambia" on public.registros as restrictive
  for update using (coleccion <> 'precios' or public.es_jefatura());
