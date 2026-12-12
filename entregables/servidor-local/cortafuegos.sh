#!/bin/bash
# Cortafuegos del servidor interno de Vivaldi (ufw).
#   sudo bash cortafuegos.sh aislar        → modo normal del período de prueba: el servidor NO sale a internet.
#   sudo bash cortafuegos.sh mantenimiento → abre la salida a internet por un rato para actualizar (apt, imágenes de Docker).
#   sudo bash cortafuegos.sh modelo-si     → (opcional, con aprobación de gerencia) además de aislar, deja salir SOLO hacia la API
#                                            del modelo de lenguaje de Vivaldito (HTTPS a las direcciones fijas de Anthropic).
#   sudo bash cortafuegos.sh modelo-no     → vuelve a cerrar esa salida.
# La opción queda guardada en /etc/vivaldi/red.env (PERMITIR_MODELO=si|no) y se aplica también al reiniciar.
# Entrada: HTTPS (443) solo desde la red de la oficina y la VPN; SSH (22) solo desde el equipo del administrador.
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
source /etc/vivaldi/red.env   # RED_OFICINA=192.168.1.0/24  RED_VPN=10.8.0.0/24  IP_ADMIN=192.168.1.20  DNS=192.168.1.1
MODO=${1:?Uso: cortafuegos.sh aislar|mantenimiento|modelo-si|modelo-no}
# direcciones fijas de entrada de la API de Anthropic (platform.claude.com/docs/en/api/ip-addresses; revisar si el proveedor avisa cambios)
API_MODELO_V4="160.79.104.0/23 153.61.224.0/22"; API_MODELO_V6="2607:6bc0::/48"
if [ "$MODO" = "modelo-si" ] || [ "$MODO" = "modelo-no" ]; then
  v=$([ "$MODO" = "modelo-si" ] && echo si || echo no)
  if grep -q '^PERMITIR_MODELO=' /etc/vivaldi/red.env; then sed -i "s/^PERMITIR_MODELO=.*/PERMITIR_MODELO=$v/" /etc/vivaldi/red.env; else echo "PERMITIR_MODELO=$v" >> /etc/vivaldi/red.env; fi
  PERMITIR_MODELO=$v; MODO=aislar
fi
ufw --force reset >/dev/null
ufw default deny incoming
ufw default deny routed
ufw allow in from "$RED_OFICINA" to any port 443 proto tcp comment 'CRM oficina'
ufw allow in from "$RED_OFICINA" to any port 80 proto tcp comment 'redirige a HTTPS'
[ -n "${RED_VPN:-}" ] && ufw allow in from "$RED_VPN" to any port 443 proto tcp comment 'CRM por VPN'
[ -n "${RED_VPN:-}" ] && ufw allow in 51820/udp comment 'WireGuard'
ufw limit in from "$IP_ADMIN" to any port 22 proto tcp comment 'SSH solo administrador'
if [ "$MODO" = "aislar" ]; then
  ufw default deny outgoing
  ufw allow out to "$DNS" port 53 comment 'DNS de la oficina'
  ufw allow out to "$RED_OFICINA" comment 'red de la oficina (respaldo al NAS)'
  ufw allow out 123/udp comment 'hora exacta (NTP)'
  [ -n "${RED_VPN:-}" ] && ufw allow out to "$RED_VPN" comment 'VPN'
  if [ "${PERMITIR_MODELO:-no}" = "si" ]; then
    for r in $API_MODELO_V4 $API_MODELO_V6; do ufw allow out to "$r" port 443 proto tcp comment 'Vivaldito: API del modelo'; done
  fi
  # los contenedores de Docker no pasan por ufw: se les corta la salida en la cadena DOCKER-USER (solo pueden hablar entre ellos)
  iptables -N DOCKER-USER 2>/dev/null || true; iptables -F DOCKER-USER
  iptables -A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN
  iptables -A DOCKER-USER -s 172.16.0.0/12 -d 172.16.0.0/12 -j RETURN
  if [ "${PERMITIR_MODELO:-no}" = "si" ]; then   # solo la función de Vivaldito lo usa; el resto de destinos sigue cortado
    for r in $API_MODELO_V4; do iptables -A DOCKER-USER -s 172.16.0.0/12 -d "$r" -p tcp --dport 443 -j RETURN; done
    iptables -A DOCKER-USER -s 172.16.0.0/12 -d "$DNS" -p udp --dport 53 -j RETURN
    iptables -A DOCKER-USER -s 172.16.0.0/12 -d "$DNS" -p tcp --dport 53 -j RETURN
  fi
  iptables -A DOCKER-USER -s 172.16.0.0/12 -j LOG --log-prefix "vivaldi-salida-bloqueada " --log-level 4
  iptables -A DOCKER-USER -s 172.16.0.0/12 -j DROP
  iptables -A DOCKER-USER -j RETURN
  if [ "${PERMITIR_MODELO:-no}" = "si" ]; then echo "Modo aislado con UNA excepción: solo HTTPS hacia la API del modelo de Vivaldito ($API_MODELO_V4)."
  else echo "Modo aislado: ni el servidor ni sus contenedores pueden enviar datos a internet."; fi
elif [ "$MODO" = "mantenimiento" ]; then
  ufw default allow outgoing
  iptables -N DOCKER-USER 2>/dev/null || true; iptables -F DOCKER-USER; iptables -A DOCKER-USER -j RETURN
  echo "Modo mantenimiento: salida a internet abierta. Al terminar, ejecuta: sudo bash cortafuegos.sh aislar"
else
  echo "Modo desconocido: $MODO"; exit 1
fi
# Docker abre puertos por su cuenta (sin pasar por ufw): por eso docker-compose.vivaldi.yml publica solo en 127.0.0.1.
# Al reiniciar el equipo, el servicio vivaldi-cortafuegos (lo crea instalar.sh) vuelve a dejarlo en modo aislado.
ufw logging medium
ufw --force enable
ufw status verbose
