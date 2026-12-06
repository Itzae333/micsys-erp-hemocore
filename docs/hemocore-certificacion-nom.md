# Hemocore ERP — Guía de Certificación NOM-004 y NOM-024

## Contexto
Sistema: **Hemocore ERP** (Node.js + Next.js)  
Módulos en scope: Expediente clínico, Hojas de enfermería, Consentimientos informados, Ósmosis inversa, Mantenimiento de máquinas  
Normas objetivo: **NOM-004-SSA3-2012**, **NOM-024-SSA3-2012**, **NOM-003-SSA3-2010** / **PROY-NOM-018-SSA-2024**

---

## PARTE 1 — NOM-004-SSA3-2012 (Contenido del Expediente Clínico)

Regula **qué información** debe contener el expediente. El sistema debe capturar y almacenar todos los elementos obligatorios.

### 1.1 Historia Clínica
- [ ] Datos de identificación del paciente (nombre, CURP, fecha de nacimiento, sexo, domicilio)
- [ ] Motivo de consulta / diagnóstico de ingreso
- [ ] Antecedentes hereditarios y familiares
- [ ] Antecedentes personales no patológicos
- [ ] Antecedentes personales patológicos (incluyendo alergias)
- [ ] Padecimiento actual con fecha de inicio
- [ ] Exploración física inicial (signos vitales, peso, talla)
- [ ] Diagnósticos (principal y secundarios con CIE-10)
- [ ] Plan de tratamiento inicial

### 1.2 Notas de Evolución Médica
- [ ] Fecha y hora de cada nota
- [ ] Nombre y firma del médico responsable
- [ ] Signos vitales actualizados en cada sesión
- [ ] Evaluación subjetiva y objetiva del paciente
- [ ] Parámetros de diálisis de la sesión (flujo, tiempo, membrana, etc.)
- [ ] Cambios al plan de tratamiento
- [ ] Nombre legible + cédula profesional del médico

### 1.3 Hojas de Enfermería
- [ ] Fecha y hora de inicio y fin de la sesión
- [ ] Nombre de la enfermera responsable + firma
- [ ] Acceso vascular utilizado
- [ ] Parámetros de la máquina durante la sesión (presiones, UF, conductividad)
- [ ] Medicamentos administrados (nombre, dosis, vía, hora)
- [ ] Observaciones y eventos durante la sesión
- [ ] Peso pre y post diálisis
- [ ] Signos vitales al inicio, durante y al final de la sesión
- [ ] Registro de complicaciones o incidentes

### 1.4 Consentimientos Informados
- [ ] Consentimiento general para procedimientos de hemodiálisis
- [ ] Consentimiento para acceso vascular (fístula, catéter, injerto)
- [ ] Consentimiento para transfusiones (si aplica)
- [ ] Nombre completo del paciente o representante legal
- [ ] Nombre del médico que otorga la información
- [ ] Fecha y hora de firma
- [ ] Testigos (nombre y firma)
- [ ] Posibilidad de revocar el consentimiento (campo explícito)

### 1.5 Resultados de Laboratorio y Gabinete
- [ ] Vinculación de resultados al expediente del paciente
- [ ] Fecha de toma de muestra y fecha de resultado
- [ ] Nombre del laboratorio y responsable
- [ ] Valores de referencia incluidos
- [ ] Indicadores específicos de diálisis (Kt/V, URR, hemoglobina, ferritina, PTH, etc.)

### 1.6 Hoja de Indicaciones Médicas
- [ ] Prescripción de la sesión de hemodiálisis (tipo de membrana, duración, flujo)
- [ ] Medicamentos indicados con dosis, frecuencia y vía
- [ ] Restricciones dietéticas y de líquidos
- [ ] Fecha de emisión de indicaciones
- [ ] Firma del médico tratante

---

## PARTE 2 — NOM-024-SSA3-2012 (Sistema de Información / SIRES)

Regula **cómo el software debe funcionar técnicamente**. Se aplica al sistema Hemocore en cuanto a seguridad, interoperabilidad y trazabilidad.

### 2.1 Identificación de Pacientes
- [ ] Registro con CURP obligatorio
- [ ] Validación de CURP contra catálogo oficial (o formato válido)
- [ ] Número de expediente único por paciente
- [ ] Datos de identificación no modificables sin trazabilidad

### 2.2 Control de Acceso y Autenticación
- [ ] Sistema de login con usuario y contraseña robusta (mínimo 8 caracteres, alfanumérica)
- [ ] Roles diferenciados: médico, enfermera, administrador, recepción
- [ ] Permisos por rol (qué puede ver, crear, modificar, firmar cada rol)
- [ ] Bloqueo de sesión por inactividad
- [ ] Sesiones concurrentes controladas
- [ ] Registro de intentos fallidos de acceso

### 2.3 Trazabilidad y Auditoría (Bitácora)
- [ ] Log automático de cada acción: usuario, fecha, hora, IP
- [ ] Registro de creaciones, modificaciones y consultas de expedientes
- [ ] Los registros del log NO deben ser modificables ni eliminables
- [ ] Bitácora accesible para el administrador del sistema
- [ ] Conservación del historial de versiones de documentos modificados

### 2.4 Integridad y No Repudio
- [ ] Una vez firmado un documento (nota médica, consentimiento), no debe poder editarse
- [ ] Si se requiere corrección, debe crearse una nota de corrección vinculada
- [ ] Firma electrónica o mecanismo equivalente para notas y consentimientos
- [ ] Timestamps del servidor (no del cliente) para todas las operaciones críticas

### 2.5 Confidencialidad y Protección de Datos
- [ ] Cifrado de datos sensibles en la base de datos (datos clínicos, CURP, etc.)
- [ ] Comunicación cifrada (HTTPS/TLS) en todos los endpoints
- [ ] Datos personales protegidos conforme a la Ley Federal de Protección de Datos Personales
- [ ] Política de acceso mínimo necesario por rol
- [ ] Mecanismo para anonimización de datos para reportes estadísticos

### 2.6 Respaldo y Continuidad
- [ ] Respaldos automáticos periódicos (mínimo diarios)
- [ ] Respaldos en sitio diferente al servidor principal
- [ ] Procedimiento documentado de recuperación ante desastre
- [ ] Tiempo máximo de recuperación definido (RTO)
- [ ] Verificación periódica de integridad de respaldos

### 2.7 Interoperabilidad
- [ ] Uso de catálogos oficiales: CIE-10 para diagnósticos
- [ ] Uso de catálogos oficiales: CLUES para identificar establecimientos
- [ ] Uso de catálogos de medicamentos oficiales (CNIS o CBCISS)
- [ ] Capacidad de exportar expediente en formato estándar (HL7 o XML SIRES)
- [ ] Campos compatibles con formatos de intercambio de la SS

### 2.8 Disponibilidad del Sistema
- [ ] Disponibilidad documentada (uptime objetivo ≥ 99%)
- [ ] Mecanismo de contingencia en caso de caída del sistema
- [ ] Plan documentado para mantenimientos programados
- [ ] Alertas automáticas ante fallos críticos

### 2.9 Gestión de Usuarios
- [ ] Alta, baja y modificación de usuarios solo por administrador
- [ ] Registro de creación y baja de usuarios con fecha y motivo
- [ ] Asignación de cédula profesional para médicos y enfermeras
- [ ] Vigencia de credenciales (caducidad de contraseñas)

### 2.10 Documentación Técnica (para proceso de certificación DGIS)
- [ ] Manual de usuario por rol
- [ ] Manual técnico del sistema
- [ ] Diagrama de arquitectura y flujo de datos
- [ ] Política de seguridad de la información documentada
- [ ] Procedimientos de respaldo y recuperación documentados

---

## PARTE 3 — Requisitos específicos para Node.js / Next.js

### 3.1 Backend (Node.js)
- [ ] Middleware de autenticación en todas las rutas protegidas (JWT o sesión segura)
- [ ] Rate limiting para prevenir ataques de fuerza bruta
- [ ] Validación de inputs en el servidor (no solo en cliente)
- [ ] Sanitización de datos para prevenir SQL Injection / XSS
- [ ] Headers de seguridad HTTP (Helmet.js o equivalente)
- [ ] Variables de entorno para secretos (nunca hardcoded)
- [ ] Logging centralizado con niveles (info, warn, error, audit)

### 3.2 Frontend (Next.js)
- [ ] Rutas protegidas por autenticación (middleware de Next.js)
- [ ] Tokens CSRF en formularios críticos
- [ ] Campos de consentimiento con validación de doble confirmación
- [ ] Formularios de enfermería bloqueados una vez firmados
- [ ] Indicador visual de modo "solo lectura" vs "edición" por rol
- [ ] Timeout de sesión con aviso al usuario

### 3.3 Base de Datos
- [ ] Campos de auditoría en todas las tablas críticas (created_by, updated_by, created_at, updated_at)
- [ ] Tabla de logs/auditoría separada e inmutable
- [ ] Backups automatizados con script documentado
- [ ] Índices en campos de búsqueda frecuente (CURP, expediente, fecha)

---

## PARTE 4 — Proceso de Certificación DGIS (NOM-024)

### Pasos para obtener la certificación:
1. **Autoevaluación** — Completar el checklist de funcionalidades del Anexo A de la norma
2. **Solicitud** — Ingresar solicitud ante la DGIS (dgis.salud.gob.mx)
3. **Entrega de documentación técnica** — Manuales, arquitectura, políticas de seguridad
4. **Evaluación por organismo** — La DGIS o un organismo autorizado evalúa el sistema
5. **Pruebas funcionales** — Demostración de los requisitos en ambiente de pruebas
6. **Certificado de cumplimiento** — Emisión del certificado con vigencia definida
7. **Mantenimiento** — Renovación periódica del certificado ante cambios mayores

### Contacto DGIS:
- Sitio: http://www.dgis.salud.gob.mx/contenidos/intercambio/certificacion-nom-024-ssa3-2012.html
- Correo de contacto disponible en el portal oficial

---

## PARTE 5 — Normas Complementarias para la Clínica

Estas normas no aplican directamente al software pero la clínica operadora debe cumplirlas:

| Norma | Tema |
|---|---|
| NOM-003-SSA3-2010 | Práctica de la hemodiálisis (infraestructura, personal) |
| PROY-NOM-018-SSA-2024 | Nueva norma de terapias dialíticas (reemplazará NOM-003) |
| NOM-087-ECOL-SSA1-2002 | Residuos biológico-infecciosos |
| NOM-010-SSA2 | Prevención y control de VIH/Hepatitis |
| NOM-005-SSA3-2018 | Infraestructura mínima establecimientos ambulatorios |

---

---

## PARTE 6 — Módulo de Ósmosis Inversa (NOM-003-SSA3-2010)

Este módulo **no requiere certificación NOM-024** porque no gestiona expediente clínico. Sin embargo, sus registros son auditados directamente por COFEPRIS y la Secretaría de Salud en verificaciones a la clínica.

> **Clasificación del módulo:** Gestión operativa de infraestructura sanitaria — no es SaMD (Software as a Medical Device) siempre que el sistema solo registre y alerte, sin tomar decisiones clínicas automáticas.

### 6.1 Registro de Calidad del Agua
- [ ] Registro de conductividad del agua producto (valor objetivo: < 10 µS/cm)
- [ ] Registro de dureza total (objetivo: 1–5 ppm de CaCO3)
- [ ] Registro de cloro y cloraminas (objetivo: < 0.1 ppm)
- [ ] Registro de análisis microbiológico (bacterias mesófilas, endotoxinas)
- [ ] Fecha y hora de cada medición
- [ ] Nombre del técnico o responsable que tomó la muestra
- [ ] Resultado: dentro/fuera de rango con valor numérico
- [ ] Campo de observaciones por lectura
- [ ] Alertas automáticas cuando un parámetro está fuera de rango

### 6.2 Mantenimiento del Sistema de Ósmosis
- [ ] Registro de cambio de filtros (sedimentador, carbón activado, suavizador)
- [ ] Registro de cambio o limpieza de membranas de ósmosis inversa
- [ ] Fecha de cada mantenimiento (preventivo o correctivo)
- [ ] Nombre del técnico responsable
- [ ] Tipo de mantenimiento: preventivo / correctivo / emergencia
- [ ] Descripción del trabajo realizado
- [ ] Próxima fecha programada de mantenimiento
- [ ] Estado del equipo post-mantenimiento (operativo / en reparación)

### 6.3 Historial y Reportes
- [ ] Historial completo por equipo de ósmosis (identificado por número de serie o ID interno)
- [ ] Reporte exportable de calidad del agua por rango de fechas (PDF o Excel)
- [ ] Reporte de mantenimientos realizados por período
- [ ] Registro de desinfecciones del sistema (fecha, agente desinfectante, resultado)
- [ ] Alerta de vencimiento de mantenimiento programado
- [ ] Trazabilidad: cada registro vinculado a usuario del sistema + timestamp del servidor

### 6.4 Vinculación con la Operación Clínica
- [ ] Indicador de estado del sistema de agua visible para el personal antes de iniciar sesiones
- [ ] Bloqueo o advertencia si el último análisis de agua tiene más de X días sin registrarse
- [ ] Registro de contingencias (falla de ósmosis) vinculado a bitácora de la clínica

---

## PARTE 7 — Módulo de Mantenimiento de Máquinas de Hemodiálisis (NOM-003-SSA3-2010)

Similar al módulo de ósmosis: **no requiere certificación NOM-024**, pero es auditado por la autoridad sanitaria. COFEPRIS exige que cada equipo tenga documentados sus registros de mantenimiento y calibración.

### 7.1 Catálogo de Equipos
- [ ] Registro de cada máquina con número de serie
- [ ] Marca, modelo y proveedor
- [ ] Número de registro sanitario COFEPRIS del equipo
- [ ] Fecha de adquisición y fecha de instalación
- [ ] Ubicación física dentro de la clínica (sala, estación)
- [ ] Estado actual: activo / en mantenimiento / baja
- [ ] Manual técnico vinculado o referenciado en el registro

### 7.2 Mantenimiento Preventivo
- [ ] Calendario de mantenimientos preventivos por equipo
- [ ] Alertas automáticas de mantenimiento próximo (configurable: días de anticipación)
- [ ] Registro de cada mantenimiento realizado con fecha y hora
- [ ] Nombre y firma del técnico responsable (interno o empresa externa)
- [ ] Lista de verificación de actividades realizadas por tipo de mantenimiento
- [ ] Próxima fecha programada calculada automáticamente

### 7.3 Mantenimiento Correctivo
- [ ] Registro de falla: descripción, fecha/hora de detección, quién la reportó
- [ ] Equipo marcado como "fuera de servicio" automáticamente al abrir orden correctiva
- [ ] Diagnóstico del técnico
- [ ] Piezas o refacciones utilizadas
- [ ] Fecha y hora de resolución y regreso a operación
- [ ] Vinculación con proveedor de servicio externo (si aplica)

### 7.4 Calibración y Verificación
- [ ] Registro de calibración periódica por parámetro (presión arterial, venosa, UF, temperatura, conductividad)
- [ ] Fecha de calibración y fecha de vencimiento de vigencia
- [ ] Resultado: dentro/fuera de especificación
- [ ] Certificado de calibración vinculado (archivo adjunto o referencia)
- [ ] Alerta de calibración vencida o próxima a vencer

### 7.5 Historial y Reportes
- [ ] Historial completo de mantenimientos por equipo
- [ ] Reporte de disponibilidad de equipos por período (% uptime)
- [ ] Reporte de fallas recurrentes por equipo o tipo
- [ ] Exportación de historial por equipo para auditorías COFEPRIS
- [ ] Trazabilidad: cada registro con usuario + timestamp del servidor

---

## Resumen de Certificaciones y Alcance por Módulo

| Módulo | Norma aplicable | ¿Requiere certificación formal? | Ante quién |
|---|---|---|---|
| Expediente clínico | NOM-004 + NOM-024 | ✅ Sí | DGIS |
| Hojas de enfermería | NOM-004 + NOM-024 | ✅ Sí | DGIS |
| Consentimientos | NOM-004 + NOM-024 | ✅ Sí | DGIS |
| Ósmosis inversa | NOM-003 / NOM-018 | ❌ No (auditable) | COFEPRIS / SS |
| Mantenimiento máquinas | NOM-003 / NOM-018 | ❌ No (auditable) | COFEPRIS / SS |

---

*Documento generado para el equipo de desarrollo de Hemocore ERP*  
*Versión 1.1 — Para revisión con equipo legal/regulatorio antes de iniciar trámites*
