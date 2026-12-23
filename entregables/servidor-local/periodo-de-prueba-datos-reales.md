# Periodo de prueba de 1 mes con datos reales

**Inmobiliaria & Constructora Vivaldi S.A.C.**
**CRM Vivaldi · Guía de arranque y operación**
**Versión 1 · diciembre de 2026**

Esta guía explica cómo arrancar el periodo de prueba con los datos reales de Vivaldi y cómo mantenerlos al día durante el mes. El objetivo es que cada pantalla muestre lo mismo que la realidad: los mismos lotes, los mismos clientes, la misma cartera y cada cliente con su asesor.

La instalación del servidor está en `LEEME.md` (pasos 1 a 9). Esta guía empieza donde termina esa instalación.

---

## 1. Qué cambió en el CRM para trabajar con datos reales

| Cambio | Qué hace |
|---|---|
| **Modo empresa** | Si el CRM se abre desde el servidor interno (`https://crm.vivaldi.local/crm`), trabaja solo con datos reales. No ofrece «Ver con datos de ejemplo». Al abrirse, borra del equipo los datos de ejemplo que hayan quedado de una demostración; los datos reales no se tocan. Los datos de ejemplo nunca llegan a la base. |
| **Cada registro queda a nombre de su asesor** | Gerencia puede cargar clientes, ventas y visitas de todo el equipo. Cada registro queda a nombre del asesor que figura en la columna «Asesor», si ese nombre coincide con su usuario del CRM. Así cada asesor ve a sus clientes desde el primer día. |
| **Carga de la cartera de cobranza** | En Administración → Conectar datos se puede subir la cartera de quienes ya compraron, desde Excel o CSV: cronograma de cuotas, cuotas pagadas y pendientes. El CRM la convierte en ventas de «Cartera y mora». Además, registra al comprador como «Vendido» y marca su lote como vendido. |
| **Plantillas** | En la misma pantalla se descargan las plantillas de clientes, lotes y cartera, con las columnas que el CRM reconoce. |
| **Precios compartidos** | Los precios y el tipo de cambio de «Precios y datos» los fija gerencia y llegan a todas las computadoras. Así todas las proformas salen con el mismo precio. Un asesor no puede cambiarlos en la base. |
| **Ingreso y cierre de sesión** | Abierto desde el servidor, el CRM pide el usuario de cada persona. Al cerrar sesión, primero sube los cambios y luego quita los datos de esa computadora. Si no puede subirlos, no cierra la sesión. |
| **Revisar que todo coincida** | Un botón revisa la base y lista lo que no coincide: asesores que no existen, lotes repetidos, ventas sin cronograma, datos de ejemplo y nombres de proyecto mal escritos. `verificar.sh` hace la misma revisión cada semana. |

---

## 2. Datos que hay que reunir antes de empezar

Estos datos los tiene Vivaldi; el CRM no los inventa. Cada archivo debe tener **un solo responsable** y salir de **una sola fuente**: Evolta, el Excel de gerencia o el de cobranza.

| # | Archivo | Responsable | De dónde sale | Plantilla |
|---|---|---|---|---|
| 1 | Usuarios: correo, nombre y rol de cada persona | Gerencia | Planilla del personal | `usuarios-ejemplo.csv` |
| 2 | Proyectos con precio por m², área y estado | Gerencia | Lista de precios vigente | Administración → Proyectos y automatización |
| 3 | Lotes: proyecto, manzana, lote, área, precio, estado y cliente | Gerencia o ventas | Evolta o el Excel de stock | Conectar datos → Plantilla «Lotes» |
| 4 | Clientes e interesados activos, con su asesor | Ventas | Evolta o el Excel de cada asesor | Conectar datos → Plantilla «Clientes» |
| 5 | Cartera: una fila por cuota de cada venta | Cobranza | Sistema o Excel de cobranza | Conectar datos → Plantilla «Cartera de cobranza» |

### La regla más importante: el nombre del asesor

En los archivos 4 y 5, la columna **«Asesor»** debe tener el **mismo nombre** que ese asesor tiene en `usuarios.csv`. No importan las mayúsculas, pero sí el resto del nombre. También sirve su código de asesor.

- Si en usuarios está «Ana Flores» y en el Excel «Anita» o «A. Flores», el cliente no le llega a Ana: queda a nombre de gerencia.
- La revisión lo marca en rojo como «Clientes con un asesor que no existe o está inactivo». Se corrige en el Excel o con «Traspasar cartera».

### Nombres de proyecto

El CRM reconoce los nombres cortos y los pasa al nombre oficial. Por ejemplo, «Planicie» pasa a «La Planicie de Asia» y «Terrazas» a «Las Terrazas de Cerro Azul». Si un nombre no se reconoce, la fila se omite y se avisa en la vista previa. Nombres oficiales:

- La Planicie de Asia
- Las Terrazas de Cerro Azul
- La Portada del Sol
- Lirios del Mar de Asia
- La Esmeralda de Cerro Azul

Diamante de Asia todavía no tiene precio ni área confirmados en el CRM. Si se va a vender durante la prueba, primero se confirman esos datos para agregarlo.

### Formato de la cartera

Va **una fila por cuota**. La cuota inicial puede ir como «0» o «Inicial».

| Cliente | DNI | Celular | Proyecto | Manzana | Lote | Asesor | N° de cuota | Vence | Monto | Fecha de pago |
|---|---|---|---|---|---|---|---|---|---|---|
| Nombre Apellido | 4xxxxxxx | 9xxxxxxxx | La Planicie de Asia | A | 1 | Ana Flores | 0 | 15/01/2026 | 5800 | 15/01/2026 |
| Nombre Apellido | 4xxxxxxx | 9xxxxxxxx | La Planicie de Asia | A | 1 | Ana Flores | 1 | 15/02/2026 | 967 | |

- Las cuotas del mismo cliente, proyecto y lote se juntan en una sola venta.
- Una cuota con «Fecha de pago», o con estado «Pagado», queda como pagada. Si no, queda pendiente y, si ya venció, entra a mora.
- Las fechas pueden ir como `15/01/2026` o `2026-01-15`. Los montos se escriben sin «S/».
- Los pagos parciales todavía no se distinguen. Una cuota pagada a medias se deja pendiente y el pago se registra en «Cartera y mora».

---

## 3. Orden de carga (día 0, antes de que entre el equipo)

El orden importa: primero lo que no depende de nada, al final lo que depende de todo.

1. **Servidor instalado y verificado.** Los pasos 1 a 7 de `LEEME.md` deben estar hechos y `verificar.sh` sin ninguna FALLA.
2. **Usuarios.** Se crean con `crear-usuarios.py` (paso 5 de `LEEME.md`). Se revisa que los nombres sean los que se usarán en los Excel.
3. **Proyectos y precios.** Gerencia entra y revisa Administración → Proyectos y automatización y Precios y datos. Si un precio cambió, se corrige aquí antes de cargar lotes.
4. **Lotes.** En Conectar datos se sube el archivo de lotes y se revisa la vista previa. Después se abre «Consulta de stock» y se comparan 2 o 3 manzanas con el plano real.
5. **Clientes.** Se sube el archivo de clientes. Si Evolta sigue en uso, se conecta desde la pestaña «CRM o base de datos de Vivaldi» y queda sincronizado.
6. **Cartera.** Se sube el archivo de cartera. Se revisa en «Cartera y mora» que el total vencido y el número de morosos coincidan con el último reporte de cobranza.
7. **Revisar que todo coincida.** En Conectar datos se presiona «Revisar ahora». Hay que dejar en cero todo lo marcado en rojo.
8. **Cada equipo de la oficina.** Se abre `https://crm.vivaldi.local/crm` (nunca el archivo HTML suelto) y cada persona inicia sesión con su usuario. Al abrir así, el equipo queda en modo empresa y se limpia lo que quedó de las demostraciones.
9. **Prueba cruzada.** Cada asesor confirma que ve a sus clientes y no los de otros. Cobranza confirma que ve toda la cartera. Gerencia confirma que ve todo.

Toda carga se puede deshacer con el botón **Deshacer**, que aparece al terminar de importar. Si el mismo archivo se sube dos veces, no se duplica nada. Si el archivo trae pagos nuevos, se agregan a la venta que ya existe.

---

## 4. Reglas para que los datos sigan coincidiendo durante el mes

1. **El CRM es la fuente de la verdad.** Lo que no está en el CRM no existe. No se lleva un Excel paralelo. Si Evolta sigue en uso, solo se conecta por la sincronización: nadie copia datos a mano.
2. **Las separaciones se hacen desde el plano.** Así el lote se bloquea para todos al instante y no se puede vender dos veces.
3. **Cada pago se registra en «Cartera y mora»** el mismo día, con su número de operación. Cobranza es la única área que registra pagos.
4. **Un usuario por persona.** Nadie comparte su usuario ni su contraseña. Cada cambio queda registrado con quién lo hizo.
5. **Si un asesor se va o cambia de cartera:** se usa «Traspasar cartera» (gerencia). Nunca se borran sus clientes.
6. **Nada de datos de ejemplo.** Las demostraciones se hacen con el archivo HTML en otro equipo, fuera del servidor.
7. **Los nombres de proyecto y de asesor no se escriben a mano en los Excel:** se copian de la lista oficial y de `usuarios.csv`.

---

## 5. Rutina durante el mes

| Cuándo | Quién | Qué hace |
|---|---|---|
| Cada mañana | Asesores | Revisan «Agenda y alertas» y «Mis tareas». Registran cada llamada, visita y proforma en el momento. |
| Cada mañana | Cobranza | Revisan «Cartera y mora». Gestionan primero los casos con más días de atraso. Registran promesas y pagos. |
| Cada tarde | Gerencia | Revisa el «Tablero de dirección» y los leads sin atender. |
| Cada viernes | Gerencia | Presiona «Revisar ahora» en Conectar datos y corrige lo marcado. Compara el stock con el plano y la mora con el reporte de cobranza. |
| Cada viernes | Responsable del servidor | Ejecuta `sudo bash /srv/vivaldi/verificar.sh crm.vivaldi.local`, que ahora incluye la revisión de datos. Confirma el respaldo del día. |
| Fin de la semana 4 | Gerencia y responsable del servidor | Hacen el simulacro de restauración del respaldo y deciden si el CRM pasa a producción. |

### Plan de las 4 semanas

| Semana | Quiénes entran | Meta de datos |
|---|---|---|
| 1 | Gerencia, 2 asesores y cobranza | Carga completa (día 0) y revisión sin puntos rojos. Cada pago y cada cliente nuevo se registra en el CRM. |
| 2 | Todo ventas | Todos los leads nuevos entran al CRM. Ningún lote se separa fuera del plano. |
| 3 | Más marketing | Las campañas y su origen quedan registrados. El banco de palabras se completa con lo que Vivaldito no entendió. |
| 4 | Todos | La cartera del CRM coincide con la de cobranza. El stock coincide con el plano. Se hace la prueba del respaldo. |

**Criterio para aprobar en datos:** las 4 semanas sin puntos rojos en la revisión y el cierre del mes cuadrado. Es decir, la cartera, el stock y las ventas del CRM coinciden con los reportes de cobranza y gerencia.

---

## 6. Si algo no coincide

| Lo que se ve | Por qué pasa | Cómo se corrige |
|---|---|---|
| Un asesor no ve a sus clientes | El nombre en la columna «Asesor» no es igual al de su usuario | Gerencia usa «Traspasar cartera» o corrige el Excel y lo vuelve a subir. |
| «Clientes con un asesor que no existe» | Nombre mal escrito o asesor que ya no está | Igual que el caso anterior. Si el asesor se fue, se traspasa su cartera. |
| «Lotes repetidos» | El mismo lote se cargó con dos escrituras (por ejemplo «A» y «a») | Se elimina el duplicado en Consulta de stock y se deja el que tiene el estado correcto. |
| «Lotes separados o vendidos sin cliente» | El Excel de lotes no traía el cliente | Se completa el cliente en el lote o se sube la cartera, que lo completa sola. |
| «Ventas en cobranza sin cronograma» | La venta se cargó sin cuotas | Se vuelve a subir la cartera de ese cliente con sus cuotas. |
| «Proyectos con un nombre que no está en la lista oficial» | Nombre escrito a mano | Se corrige el Excel con el nombre oficial y se vuelve a subir. |
| «Datos de ejemplo en la base» | Alguien cargó la demostración en un equipo conectado | No debería pasar con el modo empresa. Si aparece, se avisa al responsable del servidor. |
| La mora del CRM no cuadra con la de cobranza | Pagos registrados solo en el sistema de cobranza | Se vuelve a subir la cartera actualizada: los pagos nuevos se agregan sin duplicar. |

---

## 7. Lo que queda por hacer y lo que no se pudo probar

- **Los datos tienen que venir de Vivaldi.** Desde aquí no tengo acceso a Evolta ni a los Excel de la empresa. Por eso las plantillas y la carga están listas, pero el contenido lo aporta cada responsable.
- **La conexión con Evolta** depende de que Evolta permita exportar a Excel o CSV, o dé acceso a su base o API. Si solo exporta a Excel, se usa la carga por archivo una vez por semana hasta cerrar la migración.
- **La carga de la cartera se probó con archivos de prueba:** cronogramas, pagos, cuotas repetidas, deshacer, volver a subir y el dueño de cada registro en la base. Conviene hacer la primera carga real con una copia pequeña (10 ventas) y comparar con cobranza antes de subir todo.
- **Los pagos parciales** todavía no se distinguen al importar (ver la sección 2).
- **La instalación completa de Supabase en el servidor de la empresa** no se pudo levantar en el entorno de desarrollo. Ver «Lo que queda pendiente» en `LEEME.md`.

---

**Inmobiliaria & Constructora Vivaldi S.A.C.** · RUC 20604145458
Documento interno de uso exclusivo de la empresa.
