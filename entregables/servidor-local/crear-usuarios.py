#!/usr/bin/env python3
"""Crea los usuarios del período de prueba desde un CSV (correo,nombre,rol) en el servidor interno.

Uso (en el servidor, como root):  python3 crear-usuarios.py usuarios.csv
- Roles válidos: asesor, jefatura, marketing, cobranza.
- Cada persona recibe una contraseña inicial aleatoria de 16 caracteres. Las contraseñas NO se muestran en pantalla:
  quedan en /root/vivaldi-claves-iniciales.txt (permisos 600) para entregarlas en persona y luego borrar el archivo (shred -u).
- Cada persona cambia su contraseña al entrar: botón de la base de datos → «Cambiar mi contraseña».
- Usa la clave service_role del .env, solo dentro del servidor (127.0.0.1). Nunca va a la herramienta.
Diseño y desarrollo: Pedrojose Andrade Paredes
"""
import csv, json, os, re, secrets, sys, urllib.request, urllib.error

ENV = os.environ.get("VIVALDI_ENV", "/srv/vivaldi/supabase/.env")
API = "http://127.0.0.1:8000"
ROLES = {"asesor", "jefatura", "marketing", "cobranza"}

def env(k):
    for linea in open(ENV, encoding="utf-8"):
        if linea.startswith(k + "="):
            return linea.split("=", 1)[1].strip()
    sys.exit(f"Falta {k} en {ENV}")

def pedir(metodo, ruta, cuerpo, clave, extra=None):
    h = {"apikey": clave, "Authorization": "Bearer " + clave, "Content-Type": "application/json"}
    h.update(extra or {})
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode(), headers=h, method=metodo)
    try:
        with urllib.request.urlopen(r, timeout=20) as x:
            t = x.read().decode() or "null"
            return x.status, json.loads(t)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]

def clave_inicial():
    a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
    while True:
        c = "".join(secrets.choice(a) for _ in range(16))
        if re.search(r"[a-z]", c) and re.search(r"[A-Z]", c) and re.search(r"\d", c):
            return c

def main():
    if len(sys.argv) != 2:
        sys.exit("Uso: crear-usuarios.py usuarios.csv")
    srv = env("SERVICE_ROLE_KEY")
    filas = list(csv.DictReader(open(sys.argv[1], encoding="utf-8-sig")))
    salida = "/root/vivaldi-claves-iniciales.txt"
    fd = os.open(salida, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    creados = errores = 0
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        for r in filas:
            correo = (r.get("correo") or "").strip().lower(); nombre = (r.get("nombre") or "").strip(); rol = (r.get("rol") or "").strip().lower()
            if not re.match(r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", correo) or not nombre or rol not in ROLES:
                print(f"Fila omitida (revisar correo, nombre o rol): {correo or '(sin correo)'}"); errores += 1; continue
            clave = clave_inicial()
            st, u = pedir("POST", "/auth/v1/admin/users", {"email": correo, "password": clave, "email_confirm": True}, srv)
            if st not in (200, 201) or not isinstance(u, dict):
                print(f"No se creó {correo}: {st} {u}"); errores += 1; continue
            st2, p = pedir("POST", "/rest/v1/perfiles", {"id": u["id"], "nombre": nombre, "rol": rol, "activo": True}, srv, {"Prefer": "resolution=merge-duplicates,return=minimal"})
            if st2 not in (200, 201, 204):
                print(f"Usuario {correo} creado, pero falló su perfil: {st2} {p}"); errores += 1; continue
            f.write(f"{correo}\t{nombre}\t{rol}\t{clave}\n"); creados += 1
            print(f"Creado: {correo} ({rol})")
    print(f"\n{creados} creados, {errores} con problemas. Contraseñas iniciales en {salida} (no se mostraron en pantalla).")

if __name__ == "__main__":
    main()
