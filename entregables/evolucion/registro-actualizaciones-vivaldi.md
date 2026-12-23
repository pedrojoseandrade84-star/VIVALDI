# Registro de actualizaciones y mejoras de Vivaldi

Inmobiliaria & Constructora Vivaldi S.A.C. · CRM Vivaldi
Versión 2 · 12 de diciembre de 2026 · Etapas 1 a 3 (auditoría, diagnóstico y propuesta) y aplicación de las fases 1 a 6
Estado: **fases 1 a 6 aplicadas con datos de ejemplo, para periodo de prueba interno.** Las tablas 1 y 2 conservan la foto de la auditoría; el estado actualizado de cada punto está en la sección 0. Respaldo previo: marca de Git `respaldo-antes-evolucion-2026-12-12`.

---

## 0. Actualización del 12 de diciembre de 2026: lo que se aplicó

Todo se probó con **datos de ejemplo**. Ningún módulo existente se retiró y la identidad visual y la navegación son las mismas; lo nuevo se agrega como entradas de menú dentro de las áreas que ya existían. Cada fase es un cambio separado en Git y se puede revertir por sí sola.

### Cambios por fase

| Fase | Qué se hizo | Cambio en Git |
|---|---|---|
| 1. Integridad y seguridad | Se sincronizan con la base 17 colecciones (antes 6): se suman metas, descuentos, postventa, referidos, contenido, inversión de marketing, firmas, gestiones de cobro, tareas, palabras clave y consultas al asistente. Reglas de bloqueo, liberación y separación de lotes dentro de la base. Traspaso de cartera que cambia el dueño del registro en la base | `5a5c9e6` |
| Cobranza (nueva área) | Cartera por tramos de mora, gestiones de cobro, promesas de pago, registro de pagos y estado de cuenta. Espacio propio "Cobranza" | `829e1df` |
| 2. Integración entre módulos | Separación formal (con debida diligencia) desde el plano. Inversión por campaña y piezas de contenido vinculadas a su campaña | `14b5d12` |
| 3. Tareas y seguimiento | Tareas y subtareas con responsable, fechas, prioridad, estado, comentarios, historial e incidencias; vínculo a cliente, lote, campaña, pieza o meta; vista por área | `5c72c88` |
| 4. Banco de palabras clave | Administración en Gerencia → Banco de palabras clave: 34 términos base, sinónimos, intención, módulo y respuesta; alta, edición, ocultar; CSV de ida y vuelta; lista de "lo que se preguntó y no se entendió". Lo usan Ctrl+K y el asistente | `fe000cb` |
| 5. Integraciones | Panel único con estado, última prueba y último error de 8 integraciones; **modo interno** activado por defecto (nada sale a internet). Función de conversiones de Meta (servidor) y plantilla n8n de visitas → Google Calendar | `78fc51b` |
| 6. Asistente Vivaldi | Asistente dentro de la herramienta, con modos comercial, marketing, atención, gestión y conocimiento según el área de cada persona; resumen del día por área; consulta de stock, lotes, mora, visitas, seguimientos, tareas y descuentos; deriva a una persona cuando no sabe; registro de consultas | `a8df8fc` |
| Vivaldito | El asistente del CRM pasa a llamarse **Vivaldito**, con ícono de robot, y es el asistente virtual 24/7 del equipo. Con el servidor encendido responde con un modelo de lenguaje que consulta la base con los permisos de cada persona (solo lectura, sin celulares, DNI ni notas, con tope diario). Sin servidor responde con el motor local. Cortafuegos con una única salida opcional hacia la API del modelo | (este cambio) |
| Servidor interno | Instalación en un servidor propio de la empresa, sin nube: instalador, HTTPS con certificado interno, cortafuegos que aísla el servidor de internet, usuarios sin auto-registro, respaldo cifrado, verificación y cambio de contraseña | `7e95d59` |

### Estado actualizado de la Tabla 1

| # | Área o módulo | Estado anterior | Estado actual | Observación |
|---|---|---|---|---|
| 2 | Buscador | Requiere actualización | Implementada y funcionando | Ctrl+K usa el banco de palabras clave y respeta los permisos de cada área |
| 4 | Plano → separación | Parcial | Implementada y funcionando | Un solo flujo con número de separación y debida diligencia |
| 5 | Bloqueo de lotes | Requiere actualización | Implementada y funcionando | La regla está en la base de datos; probada contra PostgreSQL |
| 6 | Sincronización | Parcial | Implementada y funcionando | 17 colecciones. Requiere el servidor activo |
| 7 | Descuentos con aprobación | Parcial | Implementada y funcionando | Se sincroniza; la solicitud llega a gerencia en otro equipo |
| 8 | Traspasar cartera | Requiere revisión | Implementada y funcionando | El dueño del registro cambia en la base |
| 12 | Marketing – inversión | Parcial | Implementada y funcionando | Inversión por campaña además de por canal |
| 13 | Contenido audiovisual | Parcial | Implementada y funcionando | Cada pieza se vincula a su campaña y a sus resultados |
| 14 | Píxeles y medición | Parcial | Requiere revisión o validación | Función de conversiones de Meta escrita, **sin probar** con una cuenta real |
| 17 | Chatbots especializados | Pendiente | Implementada (Vivaldito) | Cinco modos con alcance, fuentes, límites y escalamiento propios. Motor local siempre disponible; con aprobación de gerencia, modelo de lenguaje desde el servidor. **Falta probarlo con la clave real** |
| 19 | Tablero, metas y reportes | Parcial | Implementada y funcionando | Las metas ya se sincronizan |
| 20 | Tareas y proyectos | Pendiente | Implementada y funcionando | – |
| 21 | Banco de palabras clave | Pendiente | Implementada y funcionando | – |
| 22 | Administración de plugins | Parcial | Implementada y funcionando | Panel de integraciones con modo interno |
| 23 | Hosting | Requiere revisión | Requiere revisión o validación | Se cambia el enfoque a **servidor interno sin nube**. Probado por piezas (base, API, nginx, cortafuegos); la instalación completa se valida en el servidor de la empresa |
| 24 | Seguridad | Requiere actualización | Parcial | Servidor aislado, TLS 1.3, sin auto-registro, límite de intentos, contraseñas de 12+ caracteres, respaldo cifrado. **Falta** la verificación en dos pasos (MFA) en la pantalla de ingreso |
| 28 | Postventa, referidos y comisiones | Parcial | Implementada y funcionando | Se sincronizan |

Los puntos que no figuran aquí mantienen el estado de la Tabla 1.

### Estado actualizado de la Tabla 2

| Sugerencia | Estado actual |
|---|---|
| S1, S2, S3 | Aplicadas (fase 1) |
| S4 | Aplicada (fase 3) |
| S5, S7 | Aplicadas (fase 2) |
| S6 | Aplicada (fase 4) |
| S8 | Aplicada (fase 5) |
| S9 | Función escrita, **sin probar**: requiere cuenta de Meta, píxel y token. Google Ads offline sigue pendiente |
| S10 | Plantilla n8n escrita y disparador en la base probado; **sin probar** contra Google Calendar |
| S11, S12, S13 | Aplicadas como modos de Vivaldito (motor local y, opcional, modelo de lenguaje en el servidor). El asesor virtual 24/7 para clientes (servidor) sigue sin prueba con tráfico real |
| S14 a S20 | Sin cambios |
| Datos reales | **Modo empresa:** desde el servidor interno la herramienta no ofrece datos de ejemplo y borra de cada equipo los que quedaron de una demostración. Cuando gerencia carga registros, cada uno queda a nombre del asesor que figura en la columna «Asesor». Nueva **carga de la cartera de cobranza** desde Excel o CSV: cronograma, cuotas pagadas y pendientes, comprador «Vendido» y lote vendido; se puede deshacer y no duplica. Plantillas de clientes, lotes y cartera. **Revisar que todo coincida**: en la base para gerencia y en `verificar.sh` cada semana. Guía `servidor-local/periodo-de-prueba-datos-reales.md` | ver Git |

### Lo que falta y quién lo hace

- **Validar la instalación completa** en el servidor interno de la empresa, siguiendo `entregables/servidor-local/LEEME.md`. A cargo de Vivaldi o de su técnico, con este documento.
- **Verificación en dos pasos (MFA).** El servidor de usuarios la admite, pero la pantalla de ingreso de la herramienta todavía no la pide.
- **Conversiones de Meta y Google Calendar.** Probar con cuentas reales cuando se salga del modo interno.
- **Recursos gráficos de la empresa.** Se pidió incorporarlos desde la carpeta de descargas del equipo del usuario, pero ese equipo no ofrece la carpeta a esta sesión. Queda pendiente hasta recibir los archivos.
- **Revisión legal** de la Ley 29733 antes de cargar datos reales.
- **Reunir y cargar los datos reales** (usuarios, lotes, clientes y cartera) con las plantillas de Conectar datos, en el orden de `servidor-local/periodo-de-prueba-datos-reales.md`. A cargo de gerencia, ventas y cobranza de Vivaldi.

---

## 1. Alcance de la auditoría

### Qué se revisó

- **Código fuente.** Se revisaron los 19 módulos de `fuentes/` (CRM, plano, ventas, marketing, conectar, buscador, espacios, dirección, sincronización y el resto) y los archivos que se entregan en `entregables/software/`.
- **Base de datos.** Se revisaron el esquema de Supabase, sus reglas de acceso (RLS) y las tres funciones del servidor: asistente, conector y enviar-whatsapp.
- **Pruebas y documentación.**
  - Batería de pruebas: 519 pruebas aprobadas en la última ejecución.
  - Documentos de servidor y seguridad.
  - Landings y píxeles.
- **Historial del repositorio.** Son 78 cambios registrados entre el 5 de noviembre y el 6 de diciembre de 2026.

### Qué conversaciones se pudieron recuperar (lea esto antes que nada)

| Periodo | Cómo se recuperó | Fiabilidad |
|---|---|---|
| Desde el 20-nov-2026 hasta hoy | Mensajes textuales del usuario (41 mensajes) | Completa |
| Antes del 20-nov-2026 | Solo resúmenes automáticos de la conversación, no el texto original | Parcial: se conocen los pedidos principales, no cada detalle |
| Antes del 5-nov-2026 (inicio del repositorio) | **No es accesible** | Ninguna. Si hubo acuerdos en otras conversaciones o reuniones, no figuran aquí |

Las decisiones de periodos no accesibles no se han supuesto. Si existe un pedido que no aparece en la Tabla 1, se debe añadir manualmente.

---

## 2. Tabla 1 – Registro de actualizaciones y mejoras de Vivaldi

Los estados usados son:

- Implementada y funcionando
- Parcial
- Pendiente
- Requiere actualización
- Requiere revisión o validación
- Descartada o reemplazada

| # | Área o módulo | Lo conversado y solicitado | Situación actual (verificada en el código) | Actualización necesaria | Prioridad | Estado |
|---|---|---|---|---|---|---|
| 1 | CRM – clientes | "Crea un CRM propio", todo integrado en uno solo | Embudo (kanban), ficha 360 del cliente, historial, actividades (llamada, WhatsApp, visita, reunión, correo, nota) con próximo contacto | Ninguna | – | Implementada y funcionando |
| 2 | Buscador | "Que el buscador sea mejor… como Evolta"; filtros por proyecto, cliente y fechas | Búsqueda arriba, Ctrl+K, busca por cliente, lote, DNI y celular, normaliza tildes. No reconoce sinónimos ni intenciones ("separado" no encuentra "reservado") | Conectarlo al banco de palabras clave (ver Tabla 2, S6) | Media | Requiere actualización |
| 3 | Consulta de stock y plano | Funciones tipo Evolta para asesores | Plano por estado y precio/m², filtros, ficha del lote, cotizar, bloquear 24/48 h, comparador, envío por WhatsApp, impresión. 62 pruebas | Ninguna | – | Implementada y funcionando |
| 4 | Plano → separación | Separar un lote desde el plano | Marca el lote como separado y lo anota en el cliente, pero **no emite la separación formal** (número, monto, vencimiento, debida diligencia). Esto solo ocurre en "Separaciones y ventas" | Que "Separar" abra el formulario formal con el lote y el cliente ya cargados | Alta | Parcial |
| 5 | Bloqueo de lotes | Solo quien bloquea o gerencia puede liberar o separar | La regla se aplica en la herramienta. **La base de datos permite que cualquier asesor activo modifique cualquier lote**, así que un archivo alterado podría saltarse la regla | Llevar la regla a la base de datos (función segura) | Alta | Requiere actualización |
| 6 | Sincronización con la nube | "Que todo se pueda almacenar", datos compartidos entre equipos | Se sincronizan 6 colecciones: clientes, proformas, separaciones, cobranza, visitas y lotes. **No se sincronizan** metas, descuentos, postventa, referidos y comisiones, contenido, inversión de marketing ni firmas. Esos datos viven solo en el navegador de cada equipo | Ampliar la sincronización a esas 7 colecciones sin cambiar las 6 actuales | **Alta** | Parcial |
| 7 | Descuentos con aprobación | Gerencia aprueba descuentos | Funciona en un mismo equipo. Como no se sincroniza (punto 6), la solicitud del asesor no llega al equipo de gerencia | Se resuelve con el punto 6 | Alta | Parcial |
| 8 | Traspasar cartera | Gerencia reasigna clientes entre asesores | Funciona en la herramienta. En modo nube, el registro sigue a nombre del asesor original, así que **el nuevo asesor podría no verlo en su equipo** (se dedujo leyendo el código; no se probó con dos usuarios) | Función de jefatura que cambie el dueño del registro en la base de datos y prueba con dos usuarios | Alta | Requiere revisión o validación |
| 9 | Debida diligencia (KYC) | Control de origen de fondos y PEP en separaciones | Bloquea la emisión hasta completar los datos, pide aprobación de gerencia si es PEP y permite exportar a Excel | Definir el **monto umbral de pago en efectivo**, que está pendiente de su confirmación | Media | Requiere revisión o validación |
| 10 | Conector universal | "Conexión con todos los CRM y bases de datos" | 15 tipos de origen: HubSpot, Pipedrive, Kommo, Zoho, Salesforce, Dynamics, Odoo, Clientify, Airtable, Google Sheets, CSV, API REST, PostgreSQL, MySQL, SQL Server. También importa Excel y CSV y tiene webhooks de entrada y salida. Las claves se guardan como secretos del servidor; la herramienta solo guarda el *nombre* del secreto. Se probó con un servidor simulado | Ninguna en código. Falta probar con un sistema real | Media | Implementada (probada en simulación) |
| 11 | Evolta | "Me dijeron que es un CRM exclusivo para inmobiliarias – Evolta" | No hay conector específico. Hoy se puede traer la información de Evolta con su exportación a Excel o CSV. **No se verificó si Evolta ofrece API pública** | Consultar a Evolta por acceso a API o exportación programada | Media | Requiere revisión o validación |
| 12 | Marketing – campañas e inversión | Inversión, fuentes y resultados | Inversión **por canal** (Meta, Google, TikTok, portales, impreso), enlaces UTM con QR, resultados por canal y por campaña (utm_campaign). Falta la inversión **por campaña**, así que no hay costo por lead por campaña | Registrar la inversión por campaña y calcular costo por lead, por visita y por venta | Media | Parcial |
| 13 | Contenido audiovisual | Calendario de contenido, relación con resultados | Calendario mensual con aprobación de gerencia y enlace publicado. **La pieza no se vincula a una campaña ni a los leads** que generó | Campo campaña en cada pieza, enlace UTM automático y resultados por pieza | Media | Parcial |
| 14 | Píxeles y medición | Píxeles en landings | Meta Pixel, GA4, Google Ads y TikTok Pixel en las landings (navegador). **No existe Meta Conversions API (servidor)** ni envío de ventas cerradas a las plataformas | Conversiones del servidor (ver Tabla 2, S9) | Baja | Parcial |
| 15 | Asesor virtual 24/7 | "Agente 24/7", WhatsApp y web | Función del servidor con 4 acciones (consultar lotes, calcular cuota, registrar cliente, derivar a asesor), límite diario por cliente y tope de gasto, y conversaciones en la bandeja "WhatsApp 24/7". **La llamada real a Claude no se ha probado** (requiere clave y despliegue) | Prueba real con la clave en el servidor y configurar los dominios permitidos | Alta | Requiere revisión o validación |
| 16 | Chatbot de ventas (herramienta) | Chatbots funcionales | Simulador local con los datos de la herramienta. Con el servidor activo usa el asesor virtual | Ninguna | – | Implementada y funcionando |
| 17 | Chatbots especializados | Marketing, gestión, atención y conocimiento interno | No existen como asistentes separados con alcance, permisos y registro propio | Ver Tabla 2, S11 a S14 (no se implementan sin aprobación) | Media | Pendiente |
| 18 | Áreas y espacios | Ventas, marketing audiovisual, marketing analítica, gerencia | Cada área tiene su menú e inicio. Marketing no ve celulares ni notas de clientes. Gerencia ve todo | Ninguna | – | Implementada y funcionando |
| 19 | Tablero, metas y reportes | Analítica total, metas, pronóstico, reporte por asesor | Implementado. Las metas no se sincronizan (punto 6) | Se resuelve con el punto 6 | Media | Parcial |
| 20 | Tareas y proyectos del equipo | Tareas, subtareas, responsables, fechas, prioridades, comentarios, historial, alertas e incidencias | **No existe.** "Proyectos y automatización" es el editor de proyectos inmobiliarios y de mensajes automáticos, no un gestor de tareas | Nuevo módulo integrado (Tabla 2, S4) | Alta | Pendiente |
| 21 | Banco de palabras clave | Sinónimos, intenciones y administración sin tocar código | No existe | Nuevo módulo (Tabla 2, S6) | Media | Pendiente |
| 22 | Administración de plugins | Panel único de integraciones | "Conectar datos" cubre CRMs, bases de datos, hojas y webhooks. No hay panel para Ads, Google Calendar, Make o Zapier, ni estado de salud de cada conexión | Panel de integraciones (Tabla 2, S8) | Media | Parcial |
| 23 | Hosting gratuito | Supabase, Cloudflare, n8n, GitHub Actions | Guías, scripts de despliegue, respaldo y endurecimiento entregados. **No se verificó un despliegue en producción** | Confirmar si ya está publicado y con qué cuentas | Alta | Requiere revisión o validación |
| 24 | Seguridad | "Bloques seguros de ciberseguridad" | RLS por asesor y jefatura, historial de cambios, borrado lógico, firma de webhooks, secretos solo en el servidor. Si no se configura `ORIGENES_PERMITIDOS`, el chat web acepta llamadas desde cualquier dominio | Configurar dominios permitidos y resolver el punto 5 | Alta | Requiere actualización |
| 25 | Celular y velocidad | "Apto para celular", "que no sea pesado" | Sin desbordes en celular según las pruebas. Herramienta de 2,5 MB en un solo archivo | Ninguna | – | Implementada y funcionando |
| 26 | Lenguaje de la interfaz | "Que no se vea muy IA", sin emojis | No aparece "IA" en la herramienta; se usa "Asesor virtual 24/7" | Ninguna | – | Implementada y funcionando |
| 27 | Showroom virtual y 3D | Showroom tipo realidad virtual | Showroom WebXR y 5 exploradores entregados. Hubo un reporte de que no cargaba en Mac; el resumen disponible no confirma que se haya revalidado en ese equipo | Revalidar en Mac y Safari | Baja | Requiere revisión o validación |
| 28 | Postventa, referidos y comisiones | Seguimiento postventa y comisiones de brokers | Implementado. No se sincroniza (punto 6) | Se resuelve con el punto 6 | Media | Parcial |
| 29 | Plan de IA de pago y costos de tokens | Plan por rol y costo estimado | Entregado como documento en noviembre | Actualizar si se aprueban los chatbots nuevos | Baja | Implementada (documento) |
| 30 | Interfaz | Quitar el pie con el nombre del usuario | Retirado | Ninguna | – | Implementada y funcionando |
| 31 | Pendientes antiguos | Conversiones offline, telefonía, portal de brokers | Figuran como ideas en los resúmenes; no hay código | Decidir si siguen vigentes (Tabla 2) | Baja | Pendiente |

---

## 3. Tabla 2 – Posibles funcionalidades y sugerencias

**Estas sugerencias no se implementan sin su aprobación.** La complejidad es relativa: baja es menos de un día, media es de 1 a 3 días, alta es más de 3 días de trabajo.

### Necesarias

| # | Sugerencia | Problema | Beneficio | Módulo | Complejidad | Dependencias | Recomendación |
|---|---|---|---|---|---|---|---|
| S1 | Sincronizar metas, descuentos, postventa, referidos, contenido, inversión de marketing y firmas | Esos datos se pierden si se borra el navegador y no se comparten entre equipos | Datos completos en la nube, aprobaciones que llegan a gerencia | Sincronización y base de datos | Media | Supabase activo | Hacer primero |
| S2 | Reglas de lotes en la base de datos (bloquear, liberar, separar) | Hoy solo la herramienta impide pisar el bloqueo de otro asesor | Nadie puede saltarse la regla, ni con un archivo alterado | Plano y base de datos | Media | S1 no es requisito | Hacer primero |
| S3 | Traspaso de cartera en la nube | El nuevo asesor podría no ver los clientes traspasados | Reasignación confiable con historial | Buscador y base de datos | Baja | Supabase activo | Hacer primero |
| S4 | Módulo de **tareas y seguimiento** | No hay dónde asignar, medir y cerrar trabajo del equipo | Tareas y subtareas, responsable, fechas, prioridad, estado, comentarios, historial, alertas en "Agenda y alertas" e incidencias. Cada tarea se puede vincular a un cliente, lote, campaña, pieza o meta | Nuevo (área Gestión) | Alta | S1 (para compartirse) | Hacer en la fase 3 |
| S5 | Separación formal desde el plano | Hay dos caminos y uno no deja documento | Un solo flujo con debida diligencia | Plano y separaciones | Baja | – | Hacer en la fase 2 |

### Recomendables

| # | Sugerencia | Problema | Beneficio | Módulo | Complejidad | Dependencias | Recomendación |
|---|---|---|---|---|---|---|---|
| S6 | **Banco de palabras clave** con administración | El buscador no entiende sinónimos ni intenciones | Gerencia agrega, edita y elimina términos (con sinónimos, intención y módulo destino) e importa o exporta en CSV, sin tocar código. Categorías: comercial, marketing, proyectos y gestión, finanzas, audiovisual y analítica. Lo usan el buscador y, si se aprueban, los chatbots | Nuevo (Administración) y buscador | Media | S1 | Fase 4 |
| S7 | Inversión por campaña y vínculo pieza → campaña → leads → ventas | No se sabe qué campaña ni qué pieza vende | Costo por lead, visita y venta por campaña y por pieza | Marketing y contenido | Media | – | Fase 2 |
| S8 | **Panel de integraciones** | Cada conexión se ve por separado y sin estado | Una lista única con estado, última sincronización, último error, "probar conexión" y pausa. Las credenciales quedan como nombre de secreto, nunca el valor | Conectar datos | Media | – | Fase 5 |
| S9 | Conversiones del servidor (Meta Conversions API y conversiones offline de Google Ads) | Las plataformas no saben qué lead terminó en venta | Mejor optimización de anuncios | Servidor (nueva función) | Media | Cuentas de Meta y Google Ads, token y secretos | Fase 5, previa validación de cuentas |
| S10 | Visitas → Google Calendar | Las visitas no aparecen en el calendario del asesor | Recordatorios en el celular | Visitas y n8n | Baja a media | Cuenta de Google y n8n | Fase 5 |
| S11 | Chatbot de **atención al cliente** (C) | – | Ya existe la base: el asesor virtual 24/7. Falta definir alcance, fuentes autorizadas, límites, derivación y registro de consultas | Asesor virtual | Baja | Prueba real (Tabla 1, #15) | Fase 6, primero de los chatbots |
| S12 | Chatbot **comercial interno** (A) para asesores | Los asesores buscan datos en varias pantallas | Responde stock, condiciones, objeciones y datos del cliente asignado. Solo lectura, con los permisos del asesor | Herramienta y servidor | Media | S11 y la clave en el servidor | Fase 6 |

### Opcionales

| # | Sugerencia | Problema | Beneficio | Módulo | Complejidad | Dependencias | Recomendación |
|---|---|---|---|---|---|---|---|
| S13 | Chatbots de marketing (B), gestión (D) y conocimiento interno (E) | – | Consultas sobre campañas, tareas y procedimientos | Servidor | Media cada uno | S4, S6 y S11 | Evaluar después de usar S11 y S12 |
| S14 | Lectura automática del gasto en Meta Ads, Google Ads y TikTok Ads por API | La inversión se anota a mano | Gasto real diario por campaña | Marketing y servidor | Alta | Cada plataforma exige una app aprobada y un token. Google Ads exige además un *developer token* aprobado. Plazos y condiciones a verificar en cada plataforma | Mantener el registro manual hasta tener volumen que lo justifique |
| S15 | Plantillas para Make, Zapier y n8n | – | Automatizaciones sin código usando los webhooks existentes | Documentación | Baja | n8n gratis si se aloja en el servidor propio. Make y Zapier tienen planes de pago según volumen (verificar precios vigentes) | Solo documentar; no se necesita código nuevo |
| S16 | Revalidar el showroom en Mac y Safari | Reporte anterior de falla | Experiencia confiable | Experiencia 3D | Baja | Un equipo Mac para probar | Cuando haya oportunidad |

### Experimentales

| # | Sugerencia | Problema | Beneficio | Módulo | Complejidad | Dependencias | Recomendación |
|---|---|---|---|---|---|---|---|
| S17 | Puntuación de leads según historial | Priorización manual | Foco en leads con más probabilidad | CRM | Media | Datos de varios meses reales | No antes de tener historial suficiente |
| S18 | Portal de brokers | Referidos por WhatsApp | Autogestión de brokers | Web y base de datos | Alta | S1 | Evaluar con el volumen real de brokers |
| S19 | Conector directo con Evolta | Datos duplicados si conviven ambos sistemas | Sincronización automática | Conectar datos | Desconocida | Que Evolta otorgue API o exportación programada | Consultar primero a Evolta |
| S20 | Telefonía con registro de llamadas | Llamadas fuera del historial | Historial completo | CRM | Alta | Proveedor de telefonía en la nube con costo por minuto | No prioritario |

---

## 4. Riesgos, dependencias y oportunidades

### Riesgos actuales

1. **Pérdida de datos locales.** Si se borra el navegador o se cambia de equipo, se pierden metas, descuentos, postventa, referidos, contenido, inversión y firmas (punto 6). Hasta resolverlo, conviene usar el respaldo en archivo que ya tiene la herramienta.
2. **Reglas de lotes que dependen del navegador.** El bloqueo de lotes no está protegido en la base de datos (punto 5).
3. **Asesor virtual sin probar en real.** El costo y el comportamiento no se han observado con tráfico real. Tiene tope diario configurable.
4. **Chat web abierto a cualquier dominio** mientras no se configure `ORIGENES_PERMITIDOS`.
5. **Datos personales.** El CRM guarda DNI, celulares y datos de debida diligencia. Antes de usarlo con clientes reales, se recomienda una revisión legal de la Ley 29733 de protección de datos personales.

### Dependencias externas, a cargo de Vivaldi

- Proyecto de Supabase activo, con los usuarios y roles creados.
- Clave de la API de Anthropic guardada como secreto del servidor.
- Cuenta de WhatsApp Business API con número verificado.
- Accesos de administrador a Meta Business, Google Ads y Google Analytics, si se aprueban S9 y S14.
- Respuesta de Evolta sobre acceso a API.
- Monto umbral de efectivo para la debida diligencia.

### Oportunidades

- La base ya está lista para crecer sin rehacer nada: el patrón de módulos, la sincronización por colección y el conector con secretos en el servidor.
- El módulo de tareas (S4) y el banco de palabras clave (S6) se integran a menús que ya existen, sin cambiar la navegación.
- El asesor virtual ya tiene derivación a humano y límites de gasto; ampliar a otros chatbots reutiliza esa misma base.

---

## 5. Propuesta de implementación (etapa 3)

### Cómo se trabaja en cada fase

- Respaldo previo con una marca en Git y una copia de la herramienta.
- Pruebas automáticas nuevas y la batería completa.
- Actualización de este registro.
- Cada fase se puede revertir por separado.
- **No cambian** la identidad visual, la navegación ni los módulos existentes.

| Fase | Contenido | Archivos que cambian | Funciones afectadas | Riesgo para datos actuales |
|---|---|---|---|---|
| **1. Integridad y seguridad** | S1 sincronización ampliada, S2 reglas de lotes en la base, S3 traspaso en la nube, dominios permitidos del chat | `fuentes/sync.html`, `fuentes/plano.html`, `fuentes/buscador.html`, `entregables/base-de-datos/esquema-supabase.sql` y un script de migración nuevo, `funciones/asistente/index.ts` (solo documentación de la configuración). Pruebas en `tsync.js`, `tplano.js` y `tbuscador.js` | Sincronización, plano, traspaso | Bajo: solo agrega colecciones y reglas; las 6 colecciones actuales no cambian |
| **2. Integración entre módulos** | S5 separación formal desde el plano, S7 inversión por campaña y vínculo pieza → campaña → resultados | `fuentes/plano.html`, `fuentes/ventas.html`, `fuentes/marketing.html` y sus pruebas | Plano, separaciones, marketing, contenido | Bajo: campos nuevos opcionales |
| **3. Tareas y seguimiento** | S4 módulo de tareas con vínculo a cliente, lote, campaña, pieza y meta, y alertas en "Agenda y alertas" | Nuevo `fuentes/tareas.html`, `fuentes/espacios.html` (una entrada de menú por área), `fuentes/regenerar.py`, `fuentes/sync.html`, el esquema y la nueva prueba `ttareas.js` | Menús, agenda, sincronización | Nulo: es un módulo nuevo |
| **4. Banco de palabras clave** | S6 administración con importación y exportación CSV, y uso en el buscador | Nuevo `fuentes/palabras.html`, `fuentes/buscador.html`, `fuentes/espacios.html` (Administración) y sus pruebas | Buscador | Nulo |
| **5. Integraciones** | S8 panel de integraciones, S10 visitas a Google Calendar vía n8n y, si hay cuentas, S9 conversiones del servidor | `fuentes/conectar.html`, nueva función `funciones/conversiones/`, plantilla n8n | Conectar datos | Bajo |
| **6. Chatbots por alcance** | S11 atención al cliente (endurecer el existente: alcance, fuentes autorizadas, registro de consultas, derivación) y luego S12 comercial interno. Cada chatbot nuevo se aprueba por separado | `funciones/asistente/index.ts`, `fuentes/crmplus.html` | Asesor virtual | Bajo |

Al cerrar cada fase se envía el resumen de la etapa 6: archivos modificados, funciones añadidas y corregidas, configuraciones pendientes, pruebas, problemas encontrados y las dos tablas actualizadas.
