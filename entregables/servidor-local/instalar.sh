#!/bin/bash
# Instalación del servidor interno de Vivaldi (sin nube) en Ubuntu Server 24.04 LTS.
# Uso (como root, con internet SOLO durante la instalación):
#   sudo bash instalar.sh crm.vivaldi.local 192.168.1.50 192.168.1.0/24 192.168.1.20 192.168.1.1 [10.8.0.0/24]
#   (nombre interno, IP fija del servidor, red de la oficina, IP del equipo del administrador, DNS de la oficina, red VPN opcional)
# Qué hace: instala Docker, nginx y el cortafuegos; descarga Supabase autoalojado (código abierto) y lo deja solo en este servidor;
# genera las claves; crea la base de datos de Vivaldi con sus reglas de acceso; publica la herramienta con HTTPS interno;
# y deja el servidor aislado de internet. Al final ejecuta verificar.sh.
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Ejecutar con sudo"; exit 1; }
grep -q 'VERSION_ID="24.04"' /etc/os-release || { echo "Probado para Ubuntu Server 24.04 LTS"; exit 1; }
NOMBRE=${1:?nombre interno}; IP=${2:?IP del servidor}; RED=${3:?red de la oficina}; ADMIN=${4:?IP del administrador}; DNS=${5:?DNS}; VPN=${6:-}
AQUI=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$AQUI/../.." && pwd)
B=/srv/vivaldi; SB=$B/supabase
paso() { echo; echo "== $*"; }

paso "1/9 Paquetes del sistema"
apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -y -q docker.io docker-compose-v2 nginx ufw age git python3 curl fail2ban unattended-upgrades
systemctl enable --now docker
docker compose version

paso "2/9 Datos de la red"
install -d -m 700 /etc/vivaldi
cat > /etc/vivaldi/red.env <<EOF
RED_OFICINA=$RED
RED_VPN=$VPN
IP_ADMIN=$ADMIN
DNS=$DNS
EOF
chmod 600 /etc/vivaldi/red.env

paso "3/9 Supabase autoalojado (código abierto, corre solo en este servidor)"
install -d -m 750 $B
if [ ! -d $B/supabase-fuente ]; then git clone --depth 1 https://github.com/supabase/supabase $B/supabase-fuente; fi
git -C $B/supabase-fuente rev-parse HEAD > $B/VERSION-SUPABASE.txt
if [ ! -f $SB/.env ]; then
  rm -rf $SB; cp -r $B/supabase-fuente/docker $SB; cp $SB/.env.example $SB/.env
  python3 "$AQUI/generar-claves.py" $SB/.env "https://$NOMBRE"
fi
install -m 644 "$AQUI/docker-compose.vivaldi.yml" $SB/docker-compose.vivaldi.yml
# así cualquier «docker compose» que se ejecute en $SB usa también la configuración de Vivaldi (puertos solo locales, funciones)
grep -q '^COMPOSE_FILE=' $SB/.env || printf '\nCOMPOSE_FILE=docker-compose.yml:docker-compose.vivaldi.yml\n' >> $SB/.env
for f in "$REPO"/entregables/base-de-datos/funciones/*/; do cp -r "$f" $SB/volumes/functions/; done
cd $SB
docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml config -q || { echo "La versión descargada de Supabase cambió: revisar docker-compose.vivaldi.yml"; exit 1; }

paso "4/9 Iniciar servicios"
docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml pull -q
docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml up -d
echo -n "Esperando la base de datos y el servicio de usuarios"
for i in $(seq 1 90); do
  if docker compose exec -T db psql -U postgres -tAc "select to_regclass('auth.users') is not null" 2>/dev/null | grep -q t; then break; fi
  echo -n "."; sleep 4
done; echo
docker compose exec -T db psql -U postgres -tAc "select to_regclass('auth.users') is not null" | grep -q t || { echo "El servicio de usuarios no terminó de iniciar: docker compose logs auth"; exit 1; }

paso "5/9 Base de datos de Vivaldi y reglas de acceso"
if ! docker compose exec -T db psql -U postgres -tAc "select to_regclass('public.registros') is not null" | grep -q t; then
  docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < "$REPO/entregables/base-de-datos/esquema-supabase.sql"
fi
FILAS=$(docker compose exec -T db psql -U postgres -d postgres -tA < "$REPO/entregables/servidor/auditoria-seguridad.sql" | grep -c . || true)
[ "$FILAS" = 0 ] && echo "Auditoría de seguridad: 0 problemas" || { echo "La auditoría de seguridad encontró $FILAS problemas"; exit 1; }

paso "6/9 Certificado HTTPS de la empresa"
[ -f /etc/vivaldi/tls/servidor.crt ] || bash "$AQUI/certificado-interno.sh" "$NOMBRE" "$IP"

paso "7/9 Publicar la herramienta solo en la red interna"
install -d -m 755 $B/crm
install -m 644 "$REPO/entregables/software/planicie-herramienta-final.html" $B/crm/planicie-herramienta-final.html
ANON=$(grep '^ANON_KEY=' $SB/.env | cut -d= -f2)   # clave pública por diseño: sin sesión no lee nada (reglas de acceso)
printf 'window.VV_BASE={url:location.origin,key:"%s"};\n' "$ANON" > $B/crm/vivaldi-config.js; chmod 644 $B/crm/vivaldi-config.js
install -m 644 "$AQUI/proxy.conf" "$AQUI/cabeceras-internas.conf" /etc/vivaldi/
sed -e "s|crm.vivaldi.local|$NOMBRE|g; s|192.168.1.0/24|$RED|" "$AQUI/nginx-interno.conf" > /etc/nginx/sites-available/vivaldi-interno
if [ -n "$VPN" ]; then sed -i "s|10.8.0.0/24|$VPN|" /etc/nginx/sites-available/vivaldi-interno; else sed -i '/allow 10.8.0.0\/24;/d' /etc/nginx/sites-available/vivaldi-interno; fi
rm -f /etc/nginx/sites-enabled/default; ln -sf /etc/nginx/sites-available/vivaldi-interno /etc/nginx/sites-enabled/vivaldi-interno
nginx -t && systemctl reload nginx

paso "8/9 Endurecer el sistema"
# SSH: sin contraseña (solo llave) si el administrador ya dejó su llave; nunca como root
if [ -s /root/.ssh/authorized_keys ] || ls /home/*/.ssh/authorized_keys >/dev/null 2>&1; then
  printf 'PasswordAuthentication no\nPermitRootLogin no\nKbdInteractiveAuthentication no\nMaxAuthTries 3\n' > /etc/ssh/sshd_config.d/10-vivaldi.conf
  systemctl reload ssh || true
else echo "AVISO: no hay llave SSH del administrador; SSH sigue aceptando contraseña. Agregar la llave y volver a ejecutar."; fi
printf '[sshd]\nenabled = true\nmaxretry = 4\nbantime = 1h\n' > /etc/fail2ban/jail.d/vivaldi.conf; systemctl restart fail2ban
chmod 600 $SB/.env; chmod 750 $B
install -m 700 "$AQUI/cortafuegos.sh" "$AQUI/respaldo-local.sh" "$AQUI/verificar.sh" "$AQUI/actualizar.sh" $B/
install -m 600 "$REPO/entregables/servidor/auditoria-seguridad.sql" $B/
cat > /etc/systemd/system/vivaldi-cortafuegos.service <<EOF
[Unit]
Description=Cortafuegos de Vivaldi en modo aislado
After=docker.service network-online.target
Wants=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/bash $B/cortafuegos.sh aislar
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload; systemctl enable vivaldi-cortafuegos.service

paso "9/9 Aislar de internet y verificar"
bash $B/cortafuegos.sh aislar
bash $B/verificar.sh "$NOMBRE" || true
echo
echo "Siguiente: crear los usuarios con  python3 $AQUI/crear-usuarios.py usuarios.csv  y seguir la guía LEEME.md (pasos 5 a 9)."
