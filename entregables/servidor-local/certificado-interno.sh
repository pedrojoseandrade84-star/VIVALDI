#!/bin/bash
# Certificado HTTPS de la empresa para el servidor interno (sin depender de internet ni de terceros).
# Crea una autoridad propia «Vivaldi interna» y, con ella, el certificado del servidor. La autoridad se instala una vez en cada PC
# y celular de la empresa; así el navegador confía en https://crm.vivaldi.local sin avisos.
# Uso: sudo bash certificado-interno.sh crm.vivaldi.local 192.168.1.50
# Diseño y desarrollo: Pedrojose Andrade Paredes
set -euo pipefail
NOMBRE=${1:?Falta el nombre interno, por ejemplo crm.vivaldi.local}; IP=${2:?Falta la IP fija del servidor}
D=/etc/vivaldi/tls; install -d -m 700 "$D"; cd "$D"; umask 077
if [ ! -f autoridad.key ]; then
  openssl ecparam -name prime256v1 -genkey -noout -out autoridad.key
  openssl req -x509 -new -key autoridad.key -sha256 -days 1825 -subj "/O=Inmobiliaria y Constructora Vivaldi/CN=Vivaldi interna" \
    -addext "basicConstraints=critical,CA:TRUE,pathlen:0" -addext "keyUsage=critical,keyCertSign,cRLSign" -out autoridad.crt
fi
openssl ecparam -name prime256v1 -genkey -noout -out servidor.key
openssl req -new -key servidor.key -subj "/O=Inmobiliaria y Constructora Vivaldi/CN=$NOMBRE" -out servidor.csr
printf "subjectAltName=DNS:%s,IP:%s\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n" "$NOMBRE" "$IP" > ext.cnf
openssl x509 -req -in servidor.csr -CA autoridad.crt -CAkey autoridad.key -CAcreateserial -days 397 -sha256 -extfile ext.cnf -out servidor.crt
rm -f servidor.csr ext.cnf; chmod 600 ./*.key; chmod 644 ./*.crt
install -m 644 autoridad.crt /root/vivaldi-autoridad-para-instalar.crt
echo "Listo. Instala /root/vivaldi-autoridad-para-instalar.crt en cada equipo (ver la guía, paso 6)."
echo "IMPORTANTE: copia $D/autoridad.key a un USB cifrado guardado por gerencia y bórrala del servidor con: shred -u $D/autoridad.key"
echo "(sin ella no se puede firmar otro certificado; con ella, cualquiera podría imitar al servidor)."
