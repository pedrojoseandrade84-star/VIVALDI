#!/bin/bash
# Respaldo diario CIFRADO de la base de datos a un disco externo o NAS de la oficina (sin nube).
# Programar: sudo crontab -e  →  30 22 * * * /srv/vivaldi/respaldo-local.sh >> /var/log/vivaldi-respaldo.log 2>&1
# Necesita: /etc/vivaldi/respaldo.pub (clave pública de «age»; la privada la guarda gerencia fuera del servidor)
#           y el destino montado en /mnt/respaldo-vivaldi (disco USB o carpeta del NAS).
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
DEST=/mnt/respaldo-vivaldi; DIR=/srv/vivaldi/supabase
mountpoint -q "$DEST" || { echo "$(date -Is) ERROR: el disco de respaldo no está conectado en $DEST"; exit 1; }
umask 077
F="$DEST/vivaldi-$(date +%Y%m%d-%H%M).sql.gz.age"
cd "$DIR"
docker compose exec -T db pg_dump -U postgres --no-owner --no-privileges postgres | gzip -9 | age -R /etc/vivaldi/respaldo.pub > "$F"
[ -s "$F" ] || { echo "$(date -Is) ERROR: respaldo vacío"; rm -f "$F"; exit 1; }
sha256sum "$F" > "$F.sha256"
find "$DEST" -name 'vivaldi-*.sql.gz.age*' -mtime +30 -delete      # 30 días de respaldos
echo "$(date -Is) ok $(du -h "$F" | cut -f1)"
# Restauración de prueba (una vez al mes, en otra máquina, nunca sobre el servidor en uso):
#   age -d -i clave-privada.txt vivaldi-AAAAMMDD-HHMM.sql.gz.age | gunzip | psql "postgresql://postgres@localhost/prueba"
