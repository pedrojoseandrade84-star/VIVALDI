#!/bin/bash
# Endurecimiento básico de un VPS Ubuntu 24.04 para Vivaldi. Correr UNA vez como root, revisando cada bloque.
# Antes: crear tu usuario con llave SSH (ssh-copy-id) y comprobar que entras con ella; si no, este script te deja afuera.
# Uso: sudo bash endurecer-servidor.sh usuario [--n8n]
#   --n8n: equipo solo para n8n detrás de Cloudflare Tunnel (plan gratuito): instala Docker y NO abre 80/443 a internet.
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
U="${1:?indica el usuario administrador (el que entra con llave SSH)}"; MODO="${2:-}"
id "$U" >/dev/null || { echo "El usuario $U no existe"; exit 1; }
[ -s "/home/$U/.ssh/authorized_keys" ] || { echo "El usuario $U no tiene llave SSH: agrégala antes de seguir"; exit 1; }

# 1. Actualizaciones de seguridad automáticas
apt-get update && apt-get -y upgrade
if [ "$MODO" = "--n8n" ]; then apt-get -y install unattended-upgrades ufw fail2ban docker.io docker-compose-v2 age
else apt-get -y install unattended-upgrades ufw fail2ban nginx certbot python3-certbot-nginx wireguard age rclone; fi
dpkg-reconfigure -f noninteractive unattended-upgrades

# 2. SSH: solo llaves, sin root, sin contraseñas
cat > /etc/ssh/sshd_config.d/10-vivaldi.conf <<CFG
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
LoginGraceTime 30
AllowUsers $U
X11Forwarding no
CFG
sshd -t && systemctl reload ssh

# 3. Cortafuegos: solo SSH, web y la VPN
ufw default deny incoming; ufw default allow outgoing
ufw limit 22/tcp
[ "$MODO" = "--n8n" ] || { ufw allow 80/tcp; ufw allow 443/tcp; ufw allow 51820/udp; }   # con túnel no se abre nada más
ufw --force enable

# 4. Bloqueo de ataques de fuerza bruta (SSH y nginx)
cat > /etc/fail2ban/jail.d/vivaldi.conf <<CFG
[sshd]
enabled = true
maxretry = 4
bantime = 1h
[nginx-limit-req]
enabled = $([ "$MODO" = "--n8n" ] && echo false || echo true)
logpath = /var/log/nginx/error.log
maxretry = 10
bantime = 30m
CFG
systemctl enable --now fail2ban && systemctl restart fail2ban

# 5. Núcleo: protecciones de red
cat > /etc/sysctl.d/90-vivaldi.conf <<CFG
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
kernel.kptr_restrict = 2
CFG
sysctl --system >/dev/null

# 6. Carpetas del sitio: de solo lectura para nginx
[ "$MODO" = "--n8n" ] && { usermod -aG docker "$U"; mkdir -p "/home/$U/n8n/archivos"; chown -R "$U" "/home/$U/n8n"; }
mkdir -p /srv/vivaldi/publico /srv/vivaldi/crm /var/backups/vivaldi
chown -R "$U":www-data /srv/vivaldi && chmod -R 750 /srv/vivaldi
chmod 700 /var/backups/vivaldi
echo "Listo. Siguiente: copiar nginx-vivaldi.conf y vivaldi-cabeceras.conf, correr certbot y programar respaldo-postgres.sh."
