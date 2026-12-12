#!/usr/bin/env python3
"""Genera las claves del servidor interno de Vivaldi y las escribe en el archivo .env de Supabase autoalojado.

Uso (en el servidor, como root):  python3 generar-claves.py /srv/vivaldi/supabase/docker/.env  "https://crm.vivaldi.local"
- Crea contraseñas largas y aleatorias (secrets del sistema operativo) y las dos claves JWT (anon y service_role) firmadas con JWT_SECRET.
- No imprime ninguna clave. El archivo queda con permisos 600.
- Si alguna variable no existe en el .env de la versión descargada, se detiene y lo dice (no adivina nombres).
Diseño y desarrollo: Pedrojose Andrade Paredes
"""
import base64, hashlib, hmac, json, os, re, secrets, sys, time

def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def jwt(payload, secreto):
    cab = b64(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    cue = b64(json.dumps(payload, separators=(",", ":")).encode())
    firma = hmac.new(secreto.encode(), f"{cab}.{cue}".encode(), hashlib.sha256).digest()
    return f"{cab}.{cue}.{b64(firma)}"

def clave(n=48):
    # solo letras y números: no rompe URLs de conexión ni archivos .env
    alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
    return "".join(secrets.choice(alfabeto) for _ in range(n))

def main():
    if len(sys.argv) != 3:
        sys.exit("Uso: generar-claves.py RUTA/.env https://direccion-interna")
    ruta, url = sys.argv[1], sys.argv[2].rstrip("/")
    if not re.match(r"^https://[a-z0-9.-]+(:\d+)?$", url):
        sys.exit("La dirección debe ser https://nombre-interno (por ejemplo https://crm.vivaldi.local)")
    texto = open(ruta, encoding="utf-8").read()
    ahora = int(time.time()); diez_anios = ahora + 10 * 365 * 24 * 3600
    jwt_secret = clave(64)
    valores = {
        "POSTGRES_PASSWORD": clave(40),
        "JWT_SECRET": jwt_secret,
        "ANON_KEY": jwt({"role": "anon", "iss": "supabase", "iat": ahora, "exp": diez_anios}, jwt_secret),
        "SERVICE_ROLE_KEY": jwt({"role": "service_role", "iss": "supabase", "iat": ahora, "exp": diez_anios}, jwt_secret),
        "DASHBOARD_USERNAME": "administrador",
        "DASHBOARD_PASSWORD": clave(32),
        "SECRET_KEY_BASE": clave(64),
        "VAULT_ENC_KEY": clave(32),
        "SITE_URL": url,
        "API_EXTERNAL_URL": url,
        "SUPABASE_PUBLIC_URL": url,
        "DISABLE_SIGNUP": "true",              # nadie se registra solo: gerencia crea cada usuario
        "ENABLE_EMAIL_SIGNUP": "true",         # el ingreso es con correo y contraseña
        "ENABLE_EMAIL_AUTOCONFIRM": "false",
        "ENABLE_PHONE_SIGNUP": "false",
        "ENABLE_ANONYMOUS_USERS": "false",
        "JWT_EXPIRY": "3600",                  # la sesión se renueva cada hora
    }
    opcionales = {"ENABLE_ANONYMOUS_USERS", "VAULT_ENC_KEY", "SECRET_KEY_BASE"}
    faltan = []
    for k, v in valores.items():
        patron = re.compile(rf"^{k}=.*$", re.M)
        if patron.search(texto):
            texto = patron.sub(lambda _m: f"{k}={v}", texto)
        elif k in opcionales:
            continue
        else:
            faltan.append(k)
    if faltan:
        sys.exit("El .env de esta versión no tiene: " + ", ".join(faltan) + ". Revisar la guía de Supabase de esa versión antes de seguir.")
    tmp = ruta + ".nuevo"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(texto)
    os.replace(tmp, ruta); os.chmod(ruta, 0o600)
    print("Claves generadas en", ruta, "(permisos 600). No se mostró ninguna clave en pantalla.")

if __name__ == "__main__":
    main()
