#!/bin/bash
# Aplica una versión nueva del CRM en el servidor interno, sin reinstalar ni tocar los datos.
# Uso (como root, desde la carpeta del proyecto actualizada que se copió al servidor por USB o scp):
#   sudo bash entregables/servidor-local/actualizar.sh crm.vivaldi.local
# Qué hace: respaldo cifrado previo; publica la herramienta nueva; copia las funciones del servidor y las reinicia;
# aplica los cambios de la base (actualizar-2026-12.sql, se puede repetir sin daño); revisa la seguridad y verifica.
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Ejecutar con sudo"; exit 1; }
NOMBRE=${1:?nombre interno, por ejemplo crm.vivaldi.local}
AQUI=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$AQUI/../.." && pwd)
B=/srv/vivaldi; SB=$B/supabase; DC="docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml"
[ -f $SB/.env ] || { echo "No se encontró la instalación en $SB: primero instalar con instalar.sh"; exit 1; }
paso() { echo; echo "== $*"; }

paso "1/6 Respaldo antes de actualizar"
if mountpoint -q /mnt/respaldo-vivaldi 2>/dev/null; then bash $B/respaldo-local.sh; else echo "AVISO: el disco de respaldo no está montado en /mnt/respaldo-vivaldi."; read -r -p "¿Continuar sin respaldo? (escribe SI) " r; [ "$r" = "SI" ] || exit 1; fi

paso "2/6 Herramienta"
install -m 644 "$REPO/entregables/software/planicie-herramienta-final.html" $B/crm/planicie-herramienta-final.html
sha256sum $B/crm/planicie-herramienta-final.html | cut -c1-16

paso "3/6 Funciones del servidor"
for f in "$REPO"/entregables/base-de-datos/funciones/*/; do cp -r "$f" $SB/volumes/functions/; done
install -m 644 "$AQUI/docker-compose.vivaldi.yml" $SB/docker-compose.vivaldi.yml
cd $SB; $DC config -q; $DC up -d functions

paso "4/6 Base de datos (cambios acumulados, sin borrar datos)"
$DC exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < "$REPO/entregables/base-de-datos/actualizar-2026-12.sql"
echo "Cambios de la base aplicados"

paso "5/6 Scripts y auditoría de seguridad"
install -m 700 "$AQUI/cortafuegos.sh" "$AQUI/respaldo-local.sh" "$AQUI/verificar.sh" "$AQUI/actualizar.sh" $B/
install -m 600 "$REPO/entregables/servidor/auditoria-seguridad.sql" $B/
FILAS=$($DC exec -T db psql -U postgres -d postgres -tA < $B/auditoria-seguridad.sql | grep -c . || true)
[ "$FILAS" = 0 ] && echo "Auditoría de seguridad: 0 problemas" || { echo "La auditoría de seguridad encontró $FILAS problemas: revisar antes de usar"; exit 1; }

paso "6/6 Verificación"
bash $B/verificar.sh "$NOMBRE" || true
echo
echo "Listo. Pide a cada persona que recargue el CRM (Ctrl + F5 en la computadora)."
