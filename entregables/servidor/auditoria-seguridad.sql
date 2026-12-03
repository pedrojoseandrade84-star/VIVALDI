-- Auditoría de seguridad de la base de datos de Vivaldi. Correr en el editor SQL de Supabase (o psql) cada mes y
-- después de cada cambio al esquema. Cada consulta debe devolver CERO filas; si devuelve algo, hay que corregirlo.
-- Diseño y desarrollo: Pedrojose Andrade Paredes

-- 1. Tablas públicas sin seguridad por filas (RLS): cualquiera con la clave pública podría leerlas
select 'tabla sin RLS' as problema, c.relname as objeto
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- 2. Funciones con privilegios elevados (security definer) sin search_path fijo: permiten secuestrar nombres
select 'security definer sin search_path' as problema, p.proname as objeto
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%');

-- 3. Funciones internas que el público (anon) puede ejecutar y no debería
select 'función interna abierta al público' as problema, p.proname as objeto
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('asistente_turno', 'asistente_responder', 'asistente_registrar', 'encolar')
  and has_function_privilege('anon', p.oid, 'execute');

-- 4. Políticas que dejan escribir a cualquiera (with check (true)) a usuarios con sesión o sin ella.
--    Esperadas y protegidas: el formulario web (solicitudes: una por celular cada 24 h y tope de 300 por hora) y el
--    Libro de Reclamaciones (reclamos: tope de 50 por hora). Cualquier otra que aparezca es un error.
select 'política de escritura abierta' as problema, tablename || ' · ' || policyname as objeto
from pg_policies
where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  and coalesce(with_check, qual) = 'true' and roles && array['anon', 'public']::name[]
  and tablename not in ('solicitudes', 'reclamos');

-- 5. Usuarios del CRM activos que no entran hace más de 60 días (dar de baja: menor privilegio)
-- (requiere acceso al esquema auth de Supabase; en PostgreSQL propio, omitir)
-- select 'usuario inactivo' as problema, u.email as objeto from auth.users u join public.perfiles p on p.id = u.id
-- where p.activo and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '60 days';
