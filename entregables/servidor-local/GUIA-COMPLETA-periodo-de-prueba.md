# Guía completa del periodo de prueba de CRM Vivaldi

**Inmobiliaria & Constructora Vivaldi S.A.C.** · RUC 20604145458
**Duración:** 1 mes (4 semanas) · **Modalidad:** servidor propio en la oficina, sin nube
**Versión 1** · diciembre de 2026

Esta es la guía de principio a fin. Sigue el orden de las partes: cada una supone que la anterior está terminada. Al final de cada parte hay una **comprobación**: si no se cumple, no se pasa a la siguiente.

Los detalles técnicos del servidor están en `LEEME.md`. El detalle de la carga de datos está en `periodo-de-prueba-datos-reales.md`. Esta guía los ordena y agrega lo que hace cada persona.

---

## Resumen en una página

| Parte | Qué se hace | Quién | Tiempo aproximado |
|---|---|---|---|
| 1 | Decidir responsables, conseguir el equipo y reunir los datos | Gerencia | 1 semana antes |
| 2 | Instalar el servidor | Responsable técnico | Medio día |
| 3 | Crear los usuarios | Responsable técnico y gerencia | 1 hora |
| 4 | Preparar las computadoras y celulares | Responsable técnico | 10 minutos por equipo |
| 5 | Cargar los datos reales (día 0) | Gerencia, ventas y cobranza | 1 día |
| 6 | Primer día del equipo y capacitación | Gerencia | 1 hora por área |
| 7 | Rutina diaria y semanal | Todos | Durante el mes |
| 8 | Plan de 4 semanas y aprobación | Gerencia | Durante el mes |
| 9 | Mantenimiento: actualizaciones, respaldos y cambios de personal | Responsable técnico | Según se necesite |
| 10 | Qué hacer si algo falla | Todos | Según se necesite |

---

## Parte 1. Antes de empezar (una semana antes)

### 1.1 Responsables

Nombra a tres personas. Pueden ser la misma persona en dos roles, pero no en los tres.

| Rol | Qué hace |
|---|---|
| **Responsable del periodo de prueba** (gerencia) | Decide, aprueba precios y descuentos, revisa cada viernes que los datos coincidan y firma la aprobación final. |
| **Responsable técnico** | Instala y cuida el servidor, crea usuarios, hace los respaldos y aplica las actualizaciones. Conviene que sepa usar la terminal de Linux. |
| **Responsable de cobranza** | Entrega la cartera inicial y concilia la mora con el CRM cada semana. |

### 1.2 Lo que hay que conseguir

- **Un equipo para el servidor:** PC o mini PC dedicada, 4 núcleos, 16 GB de RAM, SSD de 256 GB, conectada por cable y con IP fija.
- **Un disco externo o un NAS** para los respaldos.
- **Una memoria USB cifrada** que guarda gerencia, para las claves maestras.
- **Internet en el servidor solo durante la instalación.** Después queda aislado.

### 1.3 Datos que hay que reunir

Cada archivo con **un solo responsable** y sacado de **una sola fuente** (Evolta, el Excel de gerencia o el de cobranza). Las plantillas se descargan desde el CRM (Administración → Conectar datos) una vez instalado. Antes de eso, basta con tener los datos en Excel con estas columnas.

| Archivo | Columnas | Responsable |
|---|---|---|
| **Usuarios** | correo, nombre, rol (`jefatura`, `asesor`, `cobranza` o `marketing`) | Gerencia |
| **Lotes** | Proyecto, Manzana, Lote, Área m², Precio, Estado, Cliente | Gerencia o ventas |
| **Clientes e interesados activos** | Nombre, Celular, DNI, Proyecto, Etapa, Asesor, Origen, Próximo contacto, Notas | Ventas |
| **Cartera de cobranza** | Cliente, DNI, Celular, Proyecto, Manzana, Lote, Asesor, N° de cuota, Vence, Monto, Fecha de pago | Cobranza |
| **Precios vigentes** por proyecto y tipo de cambio | Proyecto, precio, área | Gerencia |

**Regla de oro: el nombre del asesor.** En los archivos de clientes y de cartera, la columna «Asesor» debe tener exactamente el mismo nombre que ese asesor tiene en el archivo de usuarios. No importan las mayúsculas, pero sí el resto del nombre. Si no coincide, los clientes no le llegan y quedan a nombre de gerencia. Dos personas no pueden tener el mismo nombre: si coinciden, agrega el segundo apellido.

**Proyectos que reconoce el CRM:** La Planicie de Asia, Las Terrazas de Cerro Azul, La Portada del Sol, Lirios del Mar de Asia y La Esmeralda de Cerro Azul. Diamante de Asia todavía no tiene precio confirmado en el CRM. Si se va a vender durante la prueba, primero hay que confirmar su precio y su área para agregarlo.

### 1.4 Protección de datos personales

El CRM guardará nombres, celulares, DNI y deudas de personas reales. Antes de cargarlos, **revísalo con el asesor legal de la empresa** según la Ley 29733 y su reglamento. Puntos a revisar:
- la inscripción del banco de datos de clientes ante la autoridad de protección de datos personales;
- el consentimiento de los clientes;
- quién puede ver qué dentro de la empresa.

El CRM ya limita el acceso por rol. La parte legal le corresponde a la empresa.

**Comprobación de la Parte 1:** los tres responsables están nombrados, el equipo y el disco están en la oficina, y los cinco archivos de datos están reunidos.

---

## Parte 2. Instalar el servidor (responsable técnico)

El detalle está en `LEEME.md`, pasos 1 a 4. En resumen:

1. **Instala Ubuntu Server 24.04 LTS** con **cifrado de disco** (opción «Encrypt the LVM group with LUKS»). Crea un usuario administrador y asigna una IP fija, por ejemplo `192.168.1.50`.
2. **Copia tu llave SSH** desde tu computadora: `ssh-copy-id administrador@192.168.1.50`.
3. **Copia la carpeta del proyecto** al servidor, por USB o con `scp`, en `/opt/vivaldi`.
4. **Ejecuta el instalador** con internet conectado:

   ```bash
   cd /opt/vivaldi/entregables/servidor-local
   sudo bash instalar.sh crm.vivaldi.local 192.168.1.50 192.168.1.0/24 192.168.1.20 192.168.1.1
   #                     nombre interno    IP servidor  red oficina    IP admin     DNS
   ```

   Si habrá trabajo desde casa por VPN, agrega la red de la VPN al final, por ejemplo `10.8.0.0/24`.
5. **Guarda las claves maestras fuera del servidor** (`LEEME.md`, paso 3):
   - Crea la clave de los respaldos con `age-keygen` y copia al servidor solo la línea pública, en `/etc/vivaldi/respaldo.pub`. Si la computadora de gerencia no tiene `age`, crea la clave en el servidor, cópiala a la USB cifrada y bórrala del servidor con `shred -u`.
   - Mueve `autoridad.key` a la USB cifrada y bórrala del servidor.
6. **Nombre interno:** en el router de la oficina, haz que `crm.vivaldi.local` apunte a la IP del servidor.
7. **Respaldo diario:** monta el disco en `/mnt/respaldo-vivaldi` y prográmalo con `sudo crontab -e`:

   ```
   30 22 * * * /srv/vivaldi/respaldo-local.sh >> /var/log/vivaldi-respaldo.log 2>&1
   ```

   Ejecútalo una vez a mano para confirmar que funciona: `sudo /srv/vivaldi/respaldo-local.sh`.

**Comprobación de la Parte 2:** `sudo bash /srv/vivaldi/verificar.sh crm.vivaldi.local` muestra **OK en todas las líneas**. La de «datos» también saldrá OK porque la base está vacía. Si alguna dice FALLA, se corrige antes de seguir.

---

## Parte 3. Crear los usuarios

1. Copia `usuarios-ejemplo.csv` como `usuarios.csv` y escribe los datos reales: correo, nombre y rol de cada persona.
2. Ejecuta:

   ```bash
   cd /opt/vivaldi/entregables/servidor-local
   sudo python3 crear-usuarios.py usuarios.csv
   ```

   El script se detiene si hay dos nombres iguales, y omite las filas con un correo o un rol inválidos.
3. Las contraseñas iniciales quedan en `/root/vivaldi-claves-iniciales.txt` y no se muestran en pantalla. **Entrégalas en persona**, en papel. Luego borra el archivo:

   ```bash
   sudo shred -u /root/vivaldi-claves-iniciales.txt
   ```

4. Confirma la lista:

   ```bash
   sudo python3 crear-usuarios.py --lista
   ```

**Comandos para el resto del mes:**

| Situación | Comando |
|---|---|
| Alguien olvidó su contraseña | `sudo python3 crear-usuarios.py --nueva-clave correo@vivaldi.local` |
| Alguien deja la empresa | `sudo python3 crear-usuarios.py --desactivar correo@vivaldi.local` y luego, en el CRM, gerencia traspasa sus clientes (Parte 9.4). |
| Vuelve a habilitarse a alguien | `sudo python3 crear-usuarios.py --activar correo@vivaldi.local` |
| Entra una persona nueva | Se agrega su fila a un archivo nuevo y se ejecuta `crear-usuarios.py` con ese archivo. |

**Comprobación de la Parte 3:** `--lista` muestra a todas las personas con su rol correcto y «activo».

---

## Parte 4. Preparar las computadoras y los celulares

En **cada** computadora y celular de la empresa que usará el CRM:

1. **Instala el certificado de la empresa** (`/root/vivaldi-autoridad-para-instalar.crt`). Así el navegador confía en el servidor:
   - **Windows:** doble clic → Instalar certificado → Equipo local → «Entidades de certificación raíz de confianza».
   - **Android o iPhone:** Ajustes → Seguridad → Instalar certificado.
2. **Abre `https://crm.vivaldi.local/crm`** y crea un acceso directo en el escritorio, o en la pantalla de inicio del celular.
3. **No uses el archivo HTML suelto** para trabajar. Solo la dirección del servidor guarda los datos en la base. El archivo suelto queda para demostraciones fuera de la empresa.

Al abrir el CRM desde el servidor:
- **Pide el ingreso.** Cada persona entra con su correo y su contraseña.
- **Trabaja solo con datos reales.** No ofrece datos de ejemplo y borra los que hayan quedado de una demostración.
- **Al cerrar sesión, primero sube todo y luego quita los datos de esa computadora.** Si no puede subirlos, avisa y no cierra la sesión, para no perder nada.

**Comprobación de la Parte 4:** en cada equipo, la dirección abre sin aviso de seguridad y aparece la ventana de ingreso.

---

## Parte 5. Cargar los datos reales (día 0, antes de que entre el equipo)

Lo hace **gerencia, con su usuario de jefatura**, en este orden. Gerencia carga en nombre de todos; cada registro queda a nombre del asesor que dice su columna «Asesor».

| Paso | Qué se hace y dónde | Cómo se comprueba |
|---|---|---|
| 1. Cambiar la contraseña | Botón de la base de datos, abajo a la izquierda → Cambiar mi contraseña | Se vuelve a entrar con la contraseña nueva. |
| 2. Precios | Administración → **Precios y datos**: precio de cada proyecto y tipo de cambio | Los cambios de gerencia llegan a todo el equipo: las proformas de todos salen con esos precios. Un asesor no puede cambiarlos. |
| 3. Lotes | Administración → **Conectar datos** → arrastrar el Excel de lotes → revisar la vista previa → Importar | En **Consulta de stock**, compara 2 o 3 manzanas con el plano físico. |
| 4. Clientes | Conectar datos → Excel de clientes → Importar | En **Clientes**, el número total coincide con el Excel. |
| 5. Cartera | Conectar datos → Excel de cartera (una fila por cuota) → la herramienta reconoce «Cartera de cobranza» → Importar | En **Cartera y mora**, la deuda vencida total y el número de morosos coinciden con el último reporte de cobranza. |
| 6. Revisión | Conectar datos → **Revisar que todo coincida** → Revisar ahora | Debe decir «Todo coincide». Lo marcado en rojo se corrige y se vuelve a revisar. |
| 7. Prueba cruzada | Cada asesor entra en su computadora | Ve a sus clientes, y solo a los suyos. Cobranza ve toda la cartera. |

Toda importación muestra una vista previa antes de guardar. Se puede **deshacer** al terminar, y subir el mismo archivo otra vez **no duplica** nada. Si Evolta se sigue usando durante el mes, se exporta a Excel una vez por semana y se vuelve a subir: el CRM completa lo nuevo sin repetir lo que ya está.

**Recomendación:** la primera vez, sube una muestra de unas 10 filas de cada archivo, revisa el resultado y recién después sube todo.

**Comprobación de la Parte 5:** «Revisar que todo coincida» dice «Todo coincide», y la prueba cruzada del paso 7 salió bien.

---

## Parte 6. Primer día del equipo

Una sesión de una hora por área, con su propia computadora y su propio usuario.

| Área | Lo que aprende a hacer el primer día |
|---|---|
| **Ventas** | Entrar y cambiar la contraseña. Revisar Agenda y alertas, Mis tareas y Mis clientes. Registrar un cliente nuevo y cambiar su etapa. Hacer una proforma. Separar un lote desde Consulta de stock (plano). Agendar una visita. Usar Vivaldito para preguntar por stock, cuotas y a quién llamar. |
| **Cobranza** | Revisar Cartera y mora por tramos. Registrar una gestión (llamada, WhatsApp) y una promesa de pago. Usar **Registrar pago** con su N° de operación. Descargar el estado de cuenta y el reporte de mora en Excel. |
| **Marketing** | Revisar Presupuesto y medios de llegada, Calendario de contenido y Banco de palabras clave. Registrar la inversión de cada campaña. |
| **Gerencia** | Revisar el Tablero de dirección, el Reporte por asesor y la Aprobación de descuentos. Usar Traspasar cartera y Revisar que todo coincida. |

Reglas que se explican a todos el primer día:
1. **El CRM es la única fuente.** No se lleva un Excel paralelo.
2. **Se registra en el momento**, no al final del día.
3. **Los lotes se separan solo desde el plano.** Así nadie puede vender el mismo lote dos veces.
4. **Los pagos los registra solo cobranza**, el mismo día y con su número de operación.
5. **Cada uno usa su usuario.** Nadie presta su contraseña.
6. **Al terminar en una computadora compartida, se cierra la sesión.**

---

## Parte 7. Rutina durante el mes

| Cuándo | Quién | Qué hace |
|---|---|---|
| Cada mañana | Asesores | Agenda y alertas, Mis tareas y los seguimientos del día. Registran cada llamada, visita y proforma al momento. |
| Cada mañana | Cobranza | Cartera y mora: primero los casos con más días de atraso y las promesas que vencen hoy. |
| Cada tarde | Gerencia | Tablero de dirección y leads sin atender. Aprobación de descuentos pendientes. |
| Cada viernes | Gerencia | **Revisar que todo coincida.** Comparar el stock con el plano y la mora con el reporte de cobranza. |
| Cada viernes | Responsable técnico | `sudo bash /srv/vivaldi/verificar.sh crm.vivaldi.local`: todas las líneas en OK, incluida la de datos. Confirmar que existe el respaldo del día en el disco. |
| Cada día, 10:30 p. m. | El servidor, solo | Respaldo cifrado al disco externo. |

---

## Parte 8. Plan de 4 semanas y aprobación

| Semana | Quiénes entran | Meta |
|---|---|---|
| 1 | Gerencia, 2 asesores y cobranza | Carga del día 0 completa. Revisión en «Todo coincide». Todos registran su día en el CRM. |
| 2 | Todo ventas | Todos los leads nuevos entran al CRM. Ningún lote se separa fuera del plano. |
| 3 | Se suma marketing | Las campañas y su inversión quedan registradas. El Banco de palabras se completa con lo que Vivaldito no entendió. |
| 4 | Todos | Cierre del mes cuadrado, simulacro de restauración del respaldo y decisión. |

### Lista de aprobación (fin de la semana 4)

- [ ] `verificar.sh` en OK todos los viernes, incluida la revisión de datos.
- [ ] La cartera del CRM coincide con el reporte de cobranza al cierre del mes.
- [ ] El stock del CRM coincide con el plano físico.
- [ ] Las ventas y separaciones del mes coinciden con lo firmado.
- [ ] El respaldo se restauró con éxito en otra máquina (Parte 9.2).
- [ ] Ningún acceso desde fuera de la red de la oficina o la VPN.
- [ ] El equipo trabaja sin volver al Excel.

Si todo está marcado, el CRM puede pasar a uso definitivo.

---

## Parte 9. Mantenimiento

### 9.1 Aplicar una actualización del CRM

Cuando llegue una versión nueva:
1. Copia la carpeta del proyecto actualizada al servidor (USB o `scp`).
2. Ejecuta:

   ```bash
   cd /opt/vivaldi/entregables/servidor-local
   sudo bash actualizar.sh crm.vivaldi.local
   ```

   El script hace lo siguiente:
   - un respaldo antes de tocar nada;
   - publica la herramienta nueva;
   - actualiza las funciones del servidor;
   - aplica los cambios de la base sin borrar datos;
   - revisa la seguridad y ejecuta `verificar.sh`.
3. Pide a todos que recarguen el CRM con **Ctrl + F5**.

### 9.2 Probar que el respaldo sirve (una vez al mes)

En **otra** máquina, nunca en el servidor en uso:

```bash
age -d -i clave-respaldos.txt vivaldi-AAAAMMDD-HHMM.sql.gz.age | gunzip | psql "postgresql://postgres@localhost/prueba"
```

Después, revisa que estén los clientes, los lotes y la cartera. Un respaldo que no se probó no cuenta como respaldo.

### 9.3 Contraseña olvidada

Ver la Parte 3: `--nueva-clave`. La nueva contraseña se entrega en persona y la persona la cambia al entrar.

### 9.4 Alguien deja la empresa o se reorganiza la cartera

1. Gerencia entra al CRM → **Clientes** → **Traspasar cartera**: elige el asesor que sale y el que recibe. Queda registrado quién lo hizo.
2. El responsable técnico ejecuta `--desactivar` con el correo de esa persona.
3. Los clientes de la persona no se borran: siguen en la base y pasan al asesor nuevo.

### 9.5 Vivaldito con modelo de lenguaje (opcional)

Durante la prueba, Vivaldito responde en **modo local**: no sale nada de la empresa. Si gerencia decide probar las respuestas con el modelo de lenguaje, se sigue `LEEME.md`, sección 10. Para eso se abre una salida a internet limitada solo a ese proveedor. Se recomienda hacerlo recién en la semana 3, con un grupo pequeño y después de la revisión legal.

---

## Parte 10. Qué hacer si algo falla

| Lo que pasa | Causa probable | Qué hacer |
|---|---|---|
| El navegador dice «conexión no segura» | Falta el certificado en ese equipo | Instalarlo (Parte 4). |
| La página no abre | El equipo no está en la red de la oficina, o el nombre no apunta al servidor | Revisar la red y el DNS o el archivo `hosts`. |
| «Correo o contraseña incorrectos» | Contraseña mal escrita u olvidada | `--nueva-clave` (Parte 3). Después de muchos intentos seguidos, el servidor pide esperar un minuto. |
| «Tu usuario no está habilitado» | Usuario desactivado | `--activar`, si corresponde. |
| Un asesor no ve a sus clientes | El nombre en la columna «Asesor» no coincide con su usuario | Gerencia usa Traspasar cartera o corrige el Excel y lo vuelve a subir. |
| La revisión marca lotes repetidos | El mismo lote se cargó dos veces con distinta escritura | Se elimina el repetido en Consulta de stock. |
| La mora no coincide con la de cobranza | Pagos registrados fuera del CRM | Se sube la cartera actualizada: los pagos nuevos se agregan sin duplicar. |
| Un asesor ve precios distintos | Su equipo no sincronizó todavía | Botón de la base de datos → Sincronizar ahora. Los precios vienen de gerencia. |
| El botón de la base de datos dice «Sin señal: guardado en el equipo» | Se cortó la red con el servidor | Seguir trabajando: todo se sube al volver la conexión. No cerrar sesión mientras tanto. |
| «La base de datos no aceptó un cambio» | Se intentó algo que las reglas no permiten (por ejemplo, separar un lote ya separado por otra persona) | La herramienta vuelve el dato a como está en la base. Revisar el lote o el cliente. |
| `verificar.sh` marca FALLA | Depende de la línea | Ver `LEEME.md`, sección 9. No se trabaja con datos nuevos hasta resolverlo. |
| Falla el disco del servidor | Hardware | Se restaura el último respaldo en un equipo nuevo, con la clave de la USB cifrada. |

---

## Lo que esta guía no puede garantizar

- **La instalación completa en el servidor de la empresa no se pudo probar aquí**, porque las imágenes de Supabase no se pudieron descargar en el entorno de desarrollo. Cada pieza sí se probó por separado: la base con sus reglas, el servidor web con su configuración real, los scripts y la herramienta de punta a punta. Por eso conviene hacer la primera instalación en un equipo de prueba.
- **Los datos los aporta Vivaldi.** La calidad del resultado depende de que los archivos de la Parte 1 estén completos y de que los nombres coincidan.
- **Conexión automática con Evolta:** el servidor está aislado de internet, así que durante la prueba Evolta se conecta exportando a Excel y subiendo el archivo.
- **Pagos parciales:** al importar la cartera, una cuota pagada a medias queda pendiente y el pago se registra en Cartera y mora.

---

**Inmobiliaria & Constructora Vivaldi S.A.C.** · Documento interno de uso exclusivo de la empresa.
