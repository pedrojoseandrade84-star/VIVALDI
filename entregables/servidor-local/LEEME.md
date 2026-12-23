# Servidor interno de Vivaldi: período de prueba sin nube

Diseño y desarrollo: Pedrojose Andrade Paredes.

> **¿Por dónde empezar?** La guía paso a paso del periodo de prueba, de principio a fin y con lo que hace cada persona, está en `GUIA-COMPLETA-periodo-de-prueba.md`. Este archivo es el detalle técnico del servidor.

## Qué se logra

El CRM funciona como Evolta: cada persona abre una dirección en su navegador, entra con su correo y su contraseña y trabaja. La diferencia es dónde quedan los datos:
- **Todo vive en un servidor dentro de la oficina.** Nada pasa por servicios en la nube.
- **El servidor no puede enviar datos a internet.** El cortafuegos lo impide, también para sus contenedores.
- **Solo entran equipos de la oficina o conectados por la VPN de la empresa.**

| Capa | Medida |
|---|---|
| Red | Solo la red de la oficina y la VPN llegan al CRM. El resto recibe «prohibido» antes de ver la página. |
| Salida | El servidor y sus contenedores no salen a internet («modo aislado»). Solo se abre en ventanas de mantenimiento. |
| Cifrado en tránsito | HTTPS solo con TLS 1.3 y certificado de la propia empresa. |
| Cifrado en reposo | El disco del servidor va cifrado (LUKS, al instalar Ubuntu). Los respaldos también van cifrados (age) y la clave para abrirlos la guarda gerencia fuera del servidor. |
| Usuarios | No existe registro libre: gerencia crea cada cuenta. Contraseñas de 12 caracteres o más. Límite de 5 intentos de ingreso por minuto por equipo. Sesiones de 1 hora con renovación segura. |
| Datos | Reglas de acceso en la base de datos para cada fila: cada asesor ve sus clientes, cobranza ve la cartera y marketing no ve deudas. Sin sesión no se lee nada (probado). |
| Navegador | La herramienta solo puede comunicarse con el propio servidor (política CSP). Aunque alguien inyectara código, no podría enviar datos a otra dirección. |
| Asistente | El asistente responde con un motor local. No envía preguntas ni datos fuera de la empresa. |
| Administración | El panel de Supabase no se publica: el administrador entra por un túnel SSH. SSH solo funciona con llave, desde su equipo, y fail2ban bloquea los intentos repetidos. |
| Registro | nginx registra cada acceso sin guardar parámetros ni claves. La base registra quién cambió cada dato (auditoría). |

## Qué se necesita

- **Un equipo para el servidor.** Puede ser una PC o mini PC dedicada, con 4 núcleos, 16 GB de RAM y un SSD de 256 GB, conectada por cable y con IP fija en la red de la oficina.
- **Un disco externo o NAS** para los respaldos.
- **Una memoria USB cifrada**, que guarda gerencia, para dos claves: la clave privada de los respaldos y la clave de la autoridad de certificados.
- **Internet solo durante la instalación** y en las ventanas de mantenimiento.
- **Ubuntu Server 24.04 LTS**, instalado con «Encrypt the LVM group with LUKS» activado (cifrado del disco).

## Pasos

### 1. Preparar el servidor

1. Instala Ubuntu Server 24.04 LTS con **cifrado de disco** y un usuario administrador (no root).
2. Asígnale una **IP fija**, por ejemplo `192.168.1.50`.
3. Desde el equipo del administrador, copia tu llave SSH: `ssh-copy-id administrador@192.168.1.50`.
4. Copia este repositorio al servidor, por ejemplo en `/opt/vivaldi`.

### 2. Instalar

```bash
cd /opt/vivaldi/entregables/servidor-local
sudo bash instalar.sh crm.vivaldi.local 192.168.1.50 192.168.1.0/24 192.168.1.20 192.168.1.1
#                     nombre interno    IP servidor  red oficina    IP admin     DNS
```

Si habrá trabajo desde casa, agrega la red de la VPN al final (por ejemplo `10.8.0.0/24`).

El instalador hace esto:
- Instala Docker, nginx y el cortafuegos.
- Descarga Supabase autoalojado (código abierto) y anota su versión en `/srv/vivaldi/VERSION-SUPABASE.txt`.
- Genera claves nuevas que no se muestran en pantalla.
- Crea la base de datos de Vivaldi y comprueba que la auditoría de seguridad dé 0 problemas.
- Crea el certificado HTTPS de la empresa y publica la herramienta en `https://crm.vivaldi.local/crm`.
- Deja el servidor aislado de internet y corre `verificar.sh`.

### 3. Guardar las claves maestras fuera del servidor

```bash
age-keygen -o clave-respaldos.txt                                   # en el equipo de gerencia, NO en el servidor
# copiar al servidor SOLO la línea «public key: age1…» en /etc/vivaldi/respaldo.pub
sudo cp /etc/vivaldi/tls/autoridad.key /media/usb-cifrado/ && sudo shred -u /etc/vivaldi/tls/autoridad.key
```

Guarda en la memoria USB cifrada:
- `clave-respaldos.txt`: sin ella nadie puede abrir los respaldos, tampoco quien robe el disco de respaldo.
- `autoridad.key`: sin ella nadie puede imitar al servidor.

### 4. Nombre interno

En el router o el DNS de la oficina, haz que `crm.vivaldi.local` apunte a `192.168.1.50`. Si el router no lo permite, agrega esa línea al archivo `hosts` de cada equipo.

### 5. Usuarios

1. Copia `usuarios-ejemplo.csv` y pon los correos, nombres y roles reales. Roles: `jefatura`, `asesor`, `cobranza`, `marketing`. El nombre de cada asesor debe ser el mismo que figura en la columna «Asesor» de los Excel de clientes y cartera: así cada uno ve a sus clientes (ver `periodo-de-prueba-datos-reales.md`).
2. Ejecuta:

   ```bash
   sudo python3 crear-usuarios.py usuarios.csv
   ```

3. Las contraseñas iniciales quedan en `/root/vivaldi-claves-iniciales.txt`. Entrégalas **en persona** y borra el archivo: `sudo shred -u /root/vivaldi-claves-iniciales.txt`.
4. Cada persona, al entrar por primera vez, va al botón de la base de datos (abajo a la izquierda) → **Cambiar mi contraseña**.
5. Durante el mes: `--lista` muestra los usuarios, `--nueva-clave CORREO` da una contraseña nueva a quien la olvidó (no hay correo en modo aislado), y `--desactivar` o `--activar` quitan o devuelven el acceso.

### 6. Equipos de la oficina

1. Instala el certificado `/root/vivaldi-autoridad-para-instalar.crt` como «Entidad de certificación raíz de confianza» en cada PC y celular de la empresa:
   - **Windows:** doble clic → Instalar certificado → Equipo local → «Entidades de certificación raíz de confianza».
   - **Android o iPhone:** desde Ajustes → Seguridad → Instalar certificado.
2. Abre `https://crm.vivaldi.local/crm` y guárdalo como favorito o como acceso directo en el escritorio.

### 7. Respaldo diario

1. Conecta el disco externo o el NAS y móntalo en `/mnt/respaldo-vivaldi`.
2. Programa el respaldo con `sudo crontab -e`:

   ```
   30 22 * * * /srv/vivaldi/respaldo-local.sh >> /var/log/vivaldi-respaldo.log 2>&1
   ```

3. **Una vez al mes, prueba restaurar** un respaldo en otra máquina; el comando está al final del script. Un respaldo que no se probó no cuenta.

### 8. Trabajo fuera de la oficina (opcional)

- Usa una VPN WireGuard en el router o en el servidor (puerto UDP 51820), con un perfil por persona.
- Sin VPN no se entra.
- Si alguien deja la empresa, se borra su perfil de VPN y se desactiva su usuario: `sudo python3 crear-usuarios.py --desactivar correo@vivaldi.local`. Antes, gerencia traspasa sus clientes desde el CRM (Clientes → Traspasar cartera).

### 9. Verificar cada semana

```bash
sudo bash /srv/vivaldi/verificar.sh crm.vivaldi.local
```

Cada línea dice OK o FALLA. Revisa:
- puertos y cortafuegos;
- que ni el servidor ni los contenedores salgan a internet;
- HTTPS y cabeceras;
- que nadie pueda registrarse solo;
- que sin sesión no se lea nada;
- la auditoría de la base;
- los permisos de las claves;
- el respaldo de las últimas 26 horas;
- que los datos coincidan: 0 puntos graves en la revisión de datos (asesores inexistentes, lotes repetidos, ventas sin cronograma, datos de ejemplo, proyectos mal escritos).

### 9-bis. Cargar los datos reales

Antes de que entre el equipo, sigue `periodo-de-prueba-datos-reales.md`. Ahí está el orden: usuarios, proyectos, lotes, clientes, cartera de cobranza y la revisión final. También las plantillas y la rutina del mes. Abierto desde este servidor, el CRM trabaja en modo empresa: no ofrece datos de ejemplo y borra de cada equipo los que hubieran quedado de una demostración.

### 10. Vivaldito con modelo de lenguaje (opcional)

Vivaldito, el asistente virtual 24/7 del CRM (botón con el robot, abajo a la derecha), funciona siempre: sin nada más, responde con las **respuestas rápidas** de la herramienta (resumen del día, a quién llamar, mora, visitas, stock, tareas y el banco de palabras), sin enviar datos fuera.

Si gerencia lo aprueba por escrito, las preguntas abiertas («¿qué clientes de Cerro Azul no contacto hace una semana?», «resúmeme la mora de este mes») las responde un modelo de lenguaje de Anthropic. Funciona así:

- La herramienta le pregunta al **servidor interno**, nunca directamente a internet.
- El servidor consulta la base **con la sesión de la persona**: un asesor solo ve sus clientes, cobranza ve la cartera y marketing no ve datos personales.
- Al proveedor del modelo solo van nombres, etapas, proyectos, fechas y montos. **Nunca** celulares, DNI, correos ni notas internas.
- Vivaldito solo consulta: no crea, cambia ni borra nada.
- Hay un tope de consultas por persona al día (80 por defecto) para controlar el gasto. Gerencia ve el uso en la tabla `vivaldito_uso`.

Para encenderlo:

1. Contrata la API de Anthropic con una cuenta de la empresa y crea una clave.
2. En `/srv/vivaldi/supabase/.env` (con `sudo nano`; el archivo es solo legible por root) agrega:
   ```
   ANTHROPIC_API_KEY=la-clave-de-la-empresa
   VIVALDITO_ACTIVO=si
   VIVALDITO_TOPE_DIA=80
   ```
3. Reinicia las funciones: `cd /srv/vivaldi/supabase && sudo docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml up -d functions`
4. Abre en el cortafuegos **solo** la salida hacia la API del modelo:
   ```bash
   sudo bash /srv/vivaldi/cortafuegos.sh modelo-si
   ```
   El servidor sigue aislado: solo puede salir por HTTPS hacia las direcciones fijas que publica Anthropic (160.79.104.0/23, 153.61.224.0/22 y 2607:6bc0::/48). La opción queda guardada y se mantiene al reiniciar.
5. En la herramienta, como gerencia: Administración → Integraciones → «Vivaldito con modelo de lenguaje» → Probar conexión.

Para apagarlo: `VIVALDITO_ACTIVO=no`, reinicia las funciones y ejecuta `sudo bash /srv/vivaldi/cortafuegos.sh modelo-no`. Vivaldito vuelve solo a las respuestas rápidas.

Antes de encenderlo, revisa con el área legal que el contrato con el proveedor cubra la Ley 29733: aunque no salen celulares ni DNI, sí salen nombres de clientes.

## Mantenimiento mensual

Toma unos 30 minutos y se hace fuera del horario de trabajo:

```bash
sudo bash /srv/vivaldi/cortafuegos.sh mantenimiento     # abre la salida a internet
sudo apt-get update && sudo apt-get upgrade -y          # parches de seguridad del sistema
cd /srv/vivaldi/supabase && sudo docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml pull && sudo docker compose -f docker-compose.yml -f docker-compose.vivaldi.yml up -d
sudo bash /srv/vivaldi/cortafuegos.sh aislar            # vuelve a cerrar
sudo bash /srv/vivaldi/verificar.sh crm.vivaldi.local
```

Para aplicar una versión nueva del CRM (herramienta, funciones y cambios de la base), copia la carpeta del proyecto actualizada y ejecuta `sudo bash entregables/servidor-local/actualizar.sh crm.vivaldi.local`. Hace un respaldo antes, no borra datos y termina con `verificar.sh`.

Para entrar al panel de Supabase (solo el administrador), abre un túnel desde su equipo:

```bash
ssh -L 8000:127.0.0.1:8000 administrador@192.168.1.50
```

Luego abre `http://localhost:8000` con el usuario `administrador` y la contraseña `DASHBOARD_PASSWORD` del archivo `/srv/vivaldi/supabase/.env`.

## Plan del período de prueba (4 semanas)

| Semana | Quiénes | Qué se mide |
|---|---|---|
| 1 | Gerencia, 2 asesores y cobranza | Carga de los datos reales y revisión sin puntos rojos. Que todos entren, cambien su contraseña y registren lo de su día. Verificación diaria. |
| 2 | Todo ventas | Leads, proformas, separaciones desde el plano y tareas. Tiempo para registrar un cliente. |
| 3 | Más marketing | Campañas, contenido y banco de palabras. Consultas que Vivaldito no entendió, para agregarlas al banco. Si gerencia lo aprobó, Vivaldito con modelo de lenguaje para un grupo pequeño. |
| 4 | Todos | Simulacro de restauración del respaldo y de corte de luz. Decidir si pasa a producción. |

Criterios para aprobar:
- cero accesos desde fuera de la red;
- `verificar.sh` sin FALLA las 4 semanas;
- respaldo restaurado con éxito;
- los usuarios registran su trabajo diario sin volver al Excel.

## Lo que queda pendiente (con honestidad)

- **No se probó la instalación completa aquí.** Se probó por separado con PostgreSQL y PostgREST reales, nginx real y los scripts:
  - sin sesión no se lee nada, una clave falsa se rechaza y cada asesor ve solo lo suyo;
  - la configuración de nginx (bloqueos, límite de intentos, TLS 1.3, cabeceras);
  - los certificados;
  - la generación de claves;
  - la creación de usuarios.

  La instalación completa de Supabase no se pudo levantar en el entorno de desarrollo por el límite de descargas de imágenes. Por eso la primera instalación conviene hacerla en un equipo de prueba antes del servidor definitivo.
- **Supabase autoalojado cambia de versión.** El instalador revisa que la configuración de Vivaldi encaje (`docker compose config`) y se detiene si no.
- **Doble factor (MFA).** Supabase lo permite, pero la herramienta todavía no tiene la pantalla para activarlo. Mientras tanto, el acceso solo desde la red interna o la VPN cumple ese papel.
- **Vivaldito con modelo de lenguaje.** Se probó con un sustituto del proveedor (permisos, datos que salen, tope diario, apagado y respaldo local) y el cortafuegos en seco. Falta una prueba con la clave real de Anthropic en el servidor.
- **Integraciones externas.** WhatsApp, Meta, Google Calendar y Google Sheets quedan apagadas por el modo interno. Se pueden activar más adelante, una por una, con la aprobación de gerencia (Administración → Integraciones).
