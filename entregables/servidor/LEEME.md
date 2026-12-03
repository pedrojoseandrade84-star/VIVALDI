# Hosting gratuito y seguridad: Vivaldi

Diseño y desarrollo: Pedrojose Andrade Paredes. Resumen para la gerencia: `fuentes/presentacion/hosting_seguridad.html` (costos de Claude en `fuentes/presentacion/costos_claude.py`).

## Dónde vive cada parte (planes gratuitos)

| Parte | Servicio | Archivo de esta carpeta |
|---|---|---|
| Web, landings, portal, 3D y CRM | Cloudflare Pages | `_headers` (el armado lo genera `fuentes/hosting/publicar.py`) |
| Entrada al CRM y a n8n | Cloudflare Access (gratis hasta 50 usuarios) | Se configura en el panel: Zero Trust → Access → Applications |
| Base de datos, usuarios y funciones | Supabase Free | `../base-de-datos/esquema-supabase.sql` y `auditoria-seguridad.sql` |
| Automatizaciones | n8n Community autoalojado + Cloudflare Tunnel | `n8n/docker-compose.yml`, `n8n/.env.ejemplo`, `endurecer-servidor.sh --n8n` |
| Respaldo diario cifrado y «despertador» de Supabase | GitHub Actions → Cloudflare R2 | `github/respaldo-diario.yml` |
| Publicación automática | GitHub Actions → Cloudflare Pages | `github/publicar.yml` |
| Alternativa: servidor propio (VPS) | Nginx | `nginx-vivaldi.conf`, `vivaldi-cabeceras.conf`, `respaldo-postgres.sh` |

## Pasos

1. **Supabase Free.** Crear el proyecto y correr `esquema-supabase.sql` en el editor SQL. Luego correr `auditoria-seguridad.sql`: debe devolver 0 filas.
2. **Funciones de Supabase.** Cargar los secretos de las funciones:
   - `ANTHROPIC_API_KEY`
   - `WHATSAPP_TOKEN`
   - `WHATSAPP_APP_SECRET`
   - `WHATSAPP_PHONE_ID`
   - `WHATSAPP_VERIFY_TOKEN`
   - `ORIGENES_PERMITIDOS=https://vivaldiinmobiliaria.com,https://www.vivaldiinmobiliaria.com`

   Opcionales:
   - `ASISTENTE_LIMITE_DIA` (40 mensajes por cliente al día)
   - `ASISTENTE_TOPE_DIA` (600 mensajes al día por canal, que es el techo de gasto)
3. **Cloudflare Pages.**
   - Para probar a mano: `python3 fuentes/hosting/publicar.py` y luego `npx wrangler pages deploy publicar --project-name=vivaldi`.
   - Para que se publique solo: copiar `github/publicar.yml` a `.github/workflows/`.
4. **Cloudflare Access.** Crear una aplicación para `vivaldiinmobiliaria.com/crm/*` y otra para el dominio de n8n.
   - Regla: correos @vivaldiinmobiliaria.com (o la lista del equipo).
   - Método de entrada: código de un solo uso por correo.
5. **Cloudflare, ajustes gratuitos.** Activar DNSSEC, Bot Fight Mode y las reglas WAF gestionadas.
6. **R2.** Crear el bucket `vivaldi-respaldos`.
   - Regla de ciclo de vida: borrar a los 90 días.
   - Token de API con permiso solo de escritura a ese bucket.
   - Generar las llaves con `age-keygen`. La pública va en la variable `RESPALDO_PUB` de GitHub. La privada se guarda fuera de internet.
7. **Respaldo y despertador.** Copiar `github/respaldo-diario.yml` a `.github/workflows/` y cargar sus secretos. Probarlo con «Run workflow».
8. **n8n.**
   - En el equipo que lo aloje: `sudo bash endurecer-servidor.sh usuario --n8n`.
   - Luego, en la carpeta `n8n/`: `cp .env.ejemplo .env`, completar el archivo y correr `docker compose up -d`.
   - Crear el túnel en Zero Trust → Networks → Tunnels y apuntarlo a `http://n8n:5678`.
9. **Anthropic.** Poner el límite de gasto mensual y las alertas en la consola.
10. **Antes del primer cliente real:** restaurar un respaldo en una base de prueba con `age -d -i llave.txt archivo.sql.gz.age | gunzip | psql ...`.

## Reglas que no se rompen

- **Claves fuera de las páginas.** Ninguna clave va en las páginas, el repositorio, n8n ni los chats. La clave maestra de Supabase (`service_role`) solo vive en los secretos de las funciones.
- **Bajas el mismo día.** Cuando alguien deja la empresa, se le da de baja en Supabase y en Cloudflare Access ese mismo día, y se cambian las claves que conocía.
- **Revisión mensual.** Cada mes se corre `auditoria-seguridad.sql`, se revisan los registros de Supabase y Cloudflare y se actualizan las versiones fijadas de n8n y cloudflared.
