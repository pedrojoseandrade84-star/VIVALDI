#!/bin/bash
# Respaldo diario cifrado de la base de datos (Supabase o PostgreSQL propio), con copia fuera del servidor.
# Programar: crontab -e  →  15 3 * * * /srv/vivaldi/respaldo-postgres.sh >> /var/log/vivaldi-respaldo.log 2>&1
# Requiere (en /etc/vivaldi/respaldo.env, permisos 600, dueño root): DB_URL="postgresql://..." y DESTINO="r2:vivaldi-respaldos"
# Clave pública de cifrado en /etc/vivaldi/respaldo.pub (age-keygen). La clave privada NO se guarda en el servidor:
# la tiene la gerencia en un lugar seguro. Así, aunque roben el servidor, los respaldos no se pueden leer.
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
source /etc/vivaldi/respaldo.env
D=/var/backups/vivaldi; F="$D/vivaldi-$(date +%Y%m%d-%H%M).sql.gz.age"
umask 077
pg_dump --no-owner --no-privileges "$DB_URL" | gzip -9 | age -R /etc/vivaldi/respaldo.pub > "$F"
[ -s "$F" ] || { echo "$(date) ERROR: respaldo vacío"; exit 1; }
rclone copy "$F" "$DESTINO" --immutable                    # copia fuera del servidor (Cloudflare R2, S3, Drive...)
find "$D" -name 'vivaldi-*.sql.gz.age' -mtime +14 -delete  # en el servidor, 14 días; en la nube, según su regla (90 días)
echo "$(date) ok $(du -h "$F" | cut -f1)"
# Prueba de restauración (una vez al mes, en otra máquina):
#   age -d -i clave-privada.txt vivaldi-AAAAMMDD-HHMM.sql.gz.age | gunzip | psql "postgresql://localhost/prueba"
