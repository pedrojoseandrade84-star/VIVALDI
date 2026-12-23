#!/bin/bash
# Verificación de seguridad del servidor interno de Vivaldi. Correr al instalar, cada semana del período de prueba y después de cada cambio.
# Uso: sudo bash verificar.sh crm.vivaldi.local      Cada línea dice OK o FALLA; cualquier FALLA se corrige antes de seguir.
# Diseño y desarrollo: Pedrojose Andrade Paredes
NOMBRE=${1:?nombre interno}; SB=/srv/vivaldi/supabase; mal=0
ok() { if eval "$2" >/dev/null 2>&1; then echo "OK     $1"; else echo "FALLA  $1"; mal=$((mal+1)); fi; }
U="https://$NOMBRE"; C="curl -s --max-time 8 --cacert /etc/vivaldi/tls/autoridad.crt --resolve $NOMBRE:443:127.0.0.1"
ANON=$(grep '^ANON_KEY=' $SB/.env 2>/dev/null | cut -d= -f2)

echo "— Red y puertos"
ok "solo SSH, HTTP y HTTPS escuchan hacia la red" "! ss -Htln | awk '{print \$4}' | grep -vE '^(127\.|\[::1\]|\[::ffff:127\.)' | grep -vE ':(22|80|443)$' | grep -q ."
ok "la base de datos no está publicada (5432, 6543)" "! ss -Htln | grep -E ':(5432|6543) ' | grep -v 127.0.0.1"
ok "la puerta interna (8000) solo en el propio servidor" "ss -Htln | grep ':8000 ' | grep -q 127.0.0.1"
ok "cortafuegos activo y sin salida a internet" "ufw status verbose | grep -q 'Status: active' && ufw status verbose | grep -q 'deny (outgoing)'"
ok "el servidor no llega a internet" "! curl -s --max-time 6 https://example.com -o /dev/null"
ok "los contenedores no llegan a internet" "! (cd $SB && docker compose exec -T db bash -c 'timeout 5 bash -c \"</dev/tcp/1.1.1.1/443\"')"

echo "— HTTPS y herramienta"
ok "la herramienta abre con HTTPS de la empresa" "[ \"\$($C -o /dev/null -w '%{http_code}' $U/crm)\" = 200 ]"
ok "cabeceras de seguridad (CSP solo este servidor, HSTS)" "$C -D - -o /dev/null $U/crm | grep -qi \"connect-src 'self'\" && $C -D - -o /dev/null $U/crm | grep -qi strict-transport"
ok "TLS 1.2 o menor rechazado" "! curl -s --max-time 6 --tls-max 1.2 --cacert /etc/vivaldi/tls/autoridad.crt --resolve $NOMBRE:443:127.0.0.1 $U/crm -o /dev/null"
ok "el panel de Supabase no se publica" "[ \"\$($C -o /dev/null -w '%{http_code}' $U/project/default)\" = 404 ]"

echo "— Usuarios y datos"
ok "nadie puede registrarse solo" "[ \"\$($C -o /dev/null -w '%{http_code}' -X POST $U/auth/v1/signup -H 'Content-Type: application/json' -d '{}')\" = 403 ]"
ok "la administración de usuarios no se publica" "[ \"\$($C -o /dev/null -w '%{http_code}' $U/auth/v1/admin/users)\" = 403 ]"
ok "sin sesión no se lee ningún dato" "[ \"\$($C $U/rest/v1/registros?select=id -H \"apikey: $ANON\" -H \"Authorization: Bearer $ANON\")\" = '[]' ]"
ok "contraseña incorrecta rechazada" "[ \"\$($C -o /dev/null -w '%{http_code}' -X POST \"$U/auth/v1/token?grant_type=password\" -H \"apikey: $ANON\" -H 'Content-Type: application/json' -d '{\"email\":\"nadie@vivaldi.local\",\"password\":\"ClaveIncorrecta123\"}')\" = 400 ]"
ok "auditoría de la base: 0 problemas" "[ \"\$(cd $SB && docker compose exec -T db psql -U postgres -tA < /srv/vivaldi/auditoria-seguridad.sql | grep -c .)\" = 0 ]"
ok "datos: 0 puntos graves por corregir (Conectar datos → Revisar que todo coincida)" "[ \"\$(cd $SB && docker compose exec -T db psql -U postgres -tA -c 'select count(*) from public.verificar_datos() where grave and n > 0')\" = 0 ]"
ok "claves del servidor protegidas (.env 600)" "[ \"\$(stat -c %a $SB/.env)\" = 600 ]"
ok "la clave de la autoridad ya no está en el servidor" "[ ! -f /etc/vivaldi/tls/autoridad.key ]"

echo "— Respaldo"
ok "hay un respaldo cifrado de las últimas 26 horas" "find /mnt/respaldo-vivaldi -name 'vivaldi-*.sql.gz.age' -mmin -1560 | grep -q ."
echo
[ $mal = 0 ] && echo "Todo en orden." || echo "$mal punto(s) por corregir."
exit $mal
