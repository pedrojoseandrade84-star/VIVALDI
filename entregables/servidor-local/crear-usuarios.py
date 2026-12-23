#!/usr/bin/env python3
"""Crea los usuarios del período de prueba desde un CSV (correo,nombre,rol) en el servidor interno.

Uso (en el servidor, como root):
  python3 crear-usuarios.py usuarios.csv              crea los usuarios del archivo (correo,nombre,rol)
  python3 crear-usuarios.py --lista                   muestra los usuarios con su rol y si están activos
  python3 crear-usuarios.py --nueva-clave CORREO      contraseña inicial nueva para quien olvidó la suya
  python3 crear-usuarios.py --desactivar CORREO       quien deja la empresa: ya no entra ni ve datos (sus clientes se traspasan desde el CRM)
  python3 crear-usuarios.py --activar CORREO          vuelve a habilitar a un usuario desactivado
- Roles válidos: asesor, jefatura, marketing, cobranza.
- El nombre debe ser único y es el que se escribe en la columna «Asesor» de los Excel de clientes y cartera.
- Cada persona recibe una contraseña inicial aleatoria de 16 caracteres. Las contraseñas NO se muestran en pantalla:
  quedan en /root/vivaldi-claves-iniciales.txt (permisos 600) para entregarlas en persona y luego borrar el archivo (shred -u).
- Cada persona cambia su contraseña al entrar: botón de la base de datos → «Cambiar mi contraseña».
- Usa la clave service_role del .env, solo dentro del servidor (127.0.0.1). Nunca va a la herramienta.
Diseño y desarrollo: Pedrojose Andrade Paredes
"""
import csv, json, os, re, secrets, sys, urllib.request, urllib.error

ENV = os.environ.get("VIVALDI_ENV", "/srv/vivaldi/supabase/.env")
API = os.environ.get("VIVALDI_API", "http://127.0.0.1:8000")
SALIDA = os.environ.get("VIVALDI_CLAVES", "/root/vivaldi-claves-iniciales.txt")
ROLES = {"asesor", "jefatura", "marketing", "cobranza"}

def env(k):
    for linea in open(ENV, encoding="utf-8"):
        if linea.startswith(k + "="):
            return linea.split("=", 1)[1].strip()
    sys.exit(f"Falta {k} en {ENV}")

def pedir(metodo, ruta, cuerpo, clave, extra=None):
    h = {"apikey": clave, "Authorization": "Bearer " + clave, "Content-Type": "application/json"}
    h.update(extra or {})
    r = urllib.request.Request(API + ruta, data=None if cuerpo is None else json.dumps(cuerpo).encode(), headers=h, method=metodo)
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

def guardar_clave(linea):
    fd = os.open(SALIDA, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(linea)

def usuarios(srv):
    todos, pagina = [], 1
    while True:
        st, r = pedir("GET", f"/auth/v1/admin/users?page={pagina}&per_page=200", None, srv)
        if st != 200 or not isinstance(r, dict):
            sys.exit(f"No se pudo leer la lista de usuarios: {st} {r}")
        lote = r.get("users") or []
        todos += lote
        if len(lote) < 200:
            return todos
        pagina += 1

def perfiles(srv):
    st, r = pedir("GET", "/rest/v1/perfiles?select=id,nombre,rol,activo", None, srv)
    if st != 200 or not isinstance(r, list):
        sys.exit(f"No se pudo leer los perfiles: {st} {r}")
    return {p["id"]: p for p in r}

def buscar(srv, correo):
    correo = correo.strip().lower()
    u = next((x for x in usuarios(srv) if (x.get("email") or "").lower() == correo), None)
    if not u:
        sys.exit(f"No existe un usuario con el correo {correo}")
    return u

def accion(op, correo):
    srv = env("SERVICE_ROLE_KEY")
    if op == "--lista":
        P = perfiles(srv)
        for u in sorted(usuarios(srv), key=lambda x: (P.get(x["id"], {}).get("rol", ""), P.get(x["id"], {}).get("nombre", ""))):
            p = P.get(u["id"], {})
            print(f"{u.get('email', ''):38} {p.get('nombre', '(sin perfil)'):28} {p.get('rol', ''):10} {'activo' if p.get('activo') else 'INACTIVO'}")
        return
    u = buscar(srv, correo)
    if op == "--nueva-clave":
        clave = clave_inicial()
        st, r = pedir("PUT", f"/auth/v1/admin/users/{u['id']}", {"password": clave}, srv)
        if st not in (200, 201):
            sys.exit(f"No se pudo cambiar la contraseña: {st} {r}")
        guardar_clave(f"{u['email']}\t(nueva clave)\t\t{clave}\n")
        print(f"Contraseña nueva de {u['email']} en {SALIDA} (no se muestra en pantalla). Entrégala en persona y pide que la cambie al entrar.")
    elif op in ("--desactivar", "--activar"):
        activo = op == "--activar"
        st, r = pedir("PATCH", f"/rest/v1/perfiles?id=eq.{u['id']}", {"activo": activo}, srv, {"Prefer": "return=minimal"})
        if st not in (200, 204):
            sys.exit(f"No se pudo cambiar el perfil: {st} {r}")
        # además se bloquea (o se libera) el ingreso: un usuario inactivo no obtiene sesión
        pedir("PUT", f"/auth/v1/admin/users/{u['id']}", {"ban_duration": "none" if activo else "876000h"}, srv)
        print(f"{u['email']}: {'habilitado' if activo else 'desactivado (ya no puede entrar; sus datos siguen en la base)'}")

def main():
    if len(sys.argv) >= 2 and sys.argv[1].startswith("--"):
        if sys.argv[1] not in ("--lista", "--nueva-clave", "--desactivar", "--activar") or (sys.argv[1] != "--lista" and len(sys.argv) != 3):
            sys.exit(__doc__)
        return accion(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "")
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    srv = env("SERVICE_ROLE_KEY")
    filas = list(csv.DictReader(open(sys.argv[1], encoding="utf-8-sig")))
    # el nombre es la llave con la que cada cliente llega a su asesor: no puede repetirse
    vistos, existentes = {}, {(p.get("nombre") or "").strip().lower() for p in perfiles(srv).values()}
    for r in filas:
        n = re.sub(r"\s+", " ", (r.get("nombre") or "").strip()).lower()
        if n and n in vistos:
            sys.exit(f"El nombre «{r.get('nombre')}» está repetido en el archivo. Usa nombres distintos (por ejemplo, con el segundo apellido) y vuelve a ejecutar.")
        vistos[n] = 1
    salida = SALIDA
    fd = os.open(salida, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    creados = errores = 0
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        for r in filas:
            correo = (r.get("correo") or "").strip().lower(); nombre = (r.get("nombre") or "").strip(); rol = (r.get("rol") or "").strip().lower()
            if not re.match(r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", correo) or not nombre or rol not in ROLES:
                print(f"Fila omitida (revisar correo, nombre o rol): {correo or '(sin correo)'}"); errores += 1; continue
            if nombre.lower() in existentes:
                print(f"Fila omitida: ya existe un usuario con el nombre «{nombre}» ({correo})"); errores += 1; continue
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
