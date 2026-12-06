import { useState, useMemo } from "react";

const SECTIONS = [
  {
    id: "nom004_historia",
    norma: "NOM-004",
    color: "blue",
    title: "Historia Clínica",
    items: [
      "Datos de identificación del paciente (nombre, CURP, fecha nacimiento, sexo, domicilio)",
      "Motivo de consulta / diagnóstico de ingreso",
      "Antecedentes hereditarios y familiares",
      "Antecedentes personales no patológicos",
      "Antecedentes personales patológicos (incluyendo alergias)",
      "Padecimiento actual con fecha de inicio",
      "Exploración física inicial (signos vitales, peso, talla)",
      "Diagnósticos con código CIE-10",
      "Plan de tratamiento inicial",
    ],
  },
  {
    id: "nom004_notas",
    norma: "NOM-004",
    color: "blue",
    title: "Notas de Evolución Médica",
    items: [
      "Fecha y hora de cada nota",
      "Nombre y firma del médico responsable",
      "Signos vitales actualizados en cada sesión",
      "Evaluación subjetiva y objetiva del paciente",
      "Parámetros de diálisis (flujo, tiempo, membrana, etc.)",
      "Cambios al plan de tratamiento",
      "Nombre legible + cédula profesional del médico",
    ],
  },
  {
    id: "nom004_enfermeria",
    norma: "NOM-004",
    color: "blue",
    title: "Hojas de Enfermería",
    items: [
      "Fecha y hora de inicio y fin de la sesión",
      "Nombre de la enfermera responsable + firma",
      "Acceso vascular utilizado",
      "Parámetros de la máquina (presiones, UF, conductividad)",
      "Medicamentos administrados (nombre, dosis, vía, hora)",
      "Observaciones y eventos durante la sesión",
      "Peso pre y post diálisis",
      "Signos vitales al inicio, durante y al final",
      "Registro de complicaciones o incidentes",
    ],
  },
  {
    id: "nom004_consentimientos",
    norma: "NOM-004",
    color: "blue",
    title: "Consentimientos Informados",
    items: [
      "Consentimiento general para hemodiálisis",
      "Consentimiento para acceso vascular",
      "Consentimiento para transfusiones (si aplica)",
      "Nombre completo del paciente o representante legal",
      "Nombre del médico que otorga la información",
      "Fecha y hora de firma",
      "Testigos (nombre y firma)",
      "Campo explícito de revocación del consentimiento",
    ],
  },
  {
    id: "nom004_labs",
    norma: "NOM-004",
    color: "blue",
    title: "Laboratorio y Gabinete",
    items: [
      "Vinculación de resultados al expediente del paciente",
      "Fecha de toma de muestra y fecha de resultado",
      "Nombre del laboratorio y responsable",
      "Valores de referencia incluidos",
      "Indicadores de diálisis (Kt/V, URR, hemoglobina, ferritina, PTH)",
    ],
  },
  {
    id: "nom024_acceso",
    norma: "NOM-024",
    color: "emerald",
    title: "Control de Acceso y Autenticación",
    items: [
      "Login con contraseña robusta (mínimo 8 caracteres alfanuméricos)",
      "Roles diferenciados: médico, enfermera, administrador, recepción",
      "Permisos granulares por rol (ver, crear, modificar, firmar)",
      "Bloqueo de sesión por inactividad",
      "Sesiones concurrentes controladas",
      "Registro de intentos fallidos de acceso",
    ],
  },
  {
    id: "nom024_auditoria",
    norma: "NOM-024",
    color: "emerald",
    title: "Trazabilidad y Auditoría",
    items: [
      "Log automático: usuario, fecha, hora, IP por cada acción",
      "Registro de creaciones, modificaciones y consultas",
      "Logs NO modificables ni eliminables",
      "Bitácora accesible para el administrador",
      "Historial de versiones de documentos modificados",
    ],
  },
  {
    id: "nom024_integridad",
    norma: "NOM-024",
    color: "emerald",
    title: "Integridad y No Repudio",
    items: [
      "Documentos firmados no editables (solo notas de corrección)",
      "Nota de corrección vinculada al documento original",
      "Firma electrónica o mecanismo equivalente",
      "Timestamps del servidor (no del cliente) en operaciones críticas",
    ],
  },
  {
    id: "nom024_seguridad",
    norma: "NOM-024",
    color: "emerald",
    title: "Confidencialidad y Seguridad",
    items: [
      "Cifrado de datos sensibles en base de datos",
      "HTTPS/TLS en todos los endpoints",
      "Cumplimiento Ley Federal de Protección de Datos Personales",
      "Política de acceso mínimo necesario por rol",
      "Anonimización de datos para reportes estadísticos",
    ],
  },
  {
    id: "nom024_respaldo",
    norma: "NOM-024",
    color: "emerald",
    title: "Respaldo y Continuidad",
    items: [
      "Respaldos automáticos diarios",
      "Respaldos en sitio diferente al servidor principal",
      "Procedimiento documentado de recuperación",
      "Tiempo máximo de recuperación (RTO) definido",
      "Verificación periódica de integridad de respaldos",
    ],
  },
  {
    id: "nom024_interop",
    norma: "NOM-024",
    color: "emerald",
    title: "Interoperabilidad",
    items: [
      "Catálogo CIE-10 para diagnósticos",
      "Catálogo CLUES para establecimientos",
      "Catálogo de medicamentos oficiales (CNIS o CBCISS)",
      "Exportación de expediente en formato HL7 o XML SIRES",
    ],
  },
  {
    id: "osmosis_calidad",
    norma: "NOM-003",
    color: "orange",
    title: "Ósmosis — Calidad del Agua",
    items: [
      "Registro de conductividad (objetivo < 10 µS/cm)",
      "Registro de dureza total (objetivo 1–5 ppm CaCO3)",
      "Registro de cloro y cloraminas (objetivo < 0.1 ppm)",
      "Registro de análisis microbiológico (bacterias, endotoxinas)",
      "Fecha, hora y responsable en cada medición",
      "Resultado: dentro/fuera de rango con valor numérico",
      "Alertas automáticas cuando un parámetro está fuera de rango",
      "Bloqueo/advertencia si análisis tiene más de X días sin registrarse",
    ],
  },
  {
    id: "osmosis_mant",
    norma: "NOM-003",
    color: "orange",
    title: "Ósmosis — Mantenimiento y Reportes",
    items: [
      "Registro de cambio de filtros (sedimentador, carbón, suavizador)",
      "Registro de cambio/limpieza de membranas",
      "Tipo de mantenimiento: preventivo / correctivo / emergencia",
      "Nombre del técnico y fecha de cada mantenimiento",
      "Próxima fecha programada calculada automáticamente",
      "Registro de desinfecciones (fecha, agente, resultado)",
      "Reporte exportable de calidad del agua por rango de fechas",
      "Trazabilidad: usuario + timestamp servidor en cada registro",
    ],
  },
  {
    id: "maquinas_catalogo",
    norma: "NOM-003",
    color: "rose",
    title: "Máquinas — Catálogo y Preventivo",
    items: [
      "Registro de cada máquina con número de serie",
      "Marca, modelo, proveedor y fecha de adquisición",
      "Número de registro sanitario COFEPRIS del equipo",
      "Ubicación física (sala, estación) y estado actual",
      "Calendario de mantenimientos preventivos por equipo",
      "Alertas automáticas de mantenimiento próximo",
      "Lista de verificación de actividades por tipo de mantenimiento",
      "Equipo marcado 'fuera de servicio' automáticamente al abrir correctivo",
    ],
  },
  {
    id: "maquinas_calibracion",
    norma: "NOM-003",
    color: "rose",
    title: "Máquinas — Calibración e Historial",
    items: [
      "Registro de calibración por parámetro (presión, UF, temperatura, conductividad)",
      "Fecha de calibración y fecha de vencimiento de vigencia",
      "Resultado: dentro/fuera de especificación",
      "Certificado de calibración vinculado (adjunto o referencia)",
      "Alerta de calibración vencida o próxima a vencer",
      "Historial completo de mantenimientos por equipo",
      "Reporte de disponibilidad de equipos por período (% uptime)",
      "Exportación de historial por equipo para auditorías COFEPRIS",
    ],
  },
  {
    id: "nodejs",
    norma: "TÉCNICO",
    color: "violet",
    title: "Node.js / Next.js — Requisitos Técnicos",
    items: [
      "Middleware de autenticación en todas las rutas protegidas (JWT)",
      "Rate limiting para prevenir fuerza bruta",
      "Validación de inputs en el servidor",
      "Sanitización contra SQL Injection / XSS",
      "Headers de seguridad HTTP (Helmet.js)",
      "Variables de entorno para secretos (sin hardcode)",
      "Logging centralizado con niveles (info, warn, error, audit)",
      "Rutas protegidas con middleware de Next.js",
      "Tokens CSRF en formularios críticos",
      "Campos de auditoría en todas las tablas (created_by, updated_by)",
      "Tabla de logs separada e inmutable en BD",
    ],
  },
];

const COLOR_MAP = {
  blue: {
    badge: "bg-blue-100 text-blue-700",
    header: "bg-blue-50 border-blue-200",
    progress: "bg-blue-500",
    check: "text-blue-500",
    ring: "ring-blue-300",
  },
  emerald: {
    badge: "bg-emerald-100 text-emerald-700",
    header: "bg-emerald-50 border-emerald-200",
    progress: "bg-emerald-500",
    check: "text-emerald-500",
    ring: "ring-emerald-300",
  },
  violet: {
    badge: "bg-violet-100 text-violet-700",
    header: "bg-violet-50 border-violet-200",
    progress: "bg-violet-500",
    check: "text-violet-500",
    ring: "ring-violet-300",
  },
  orange: {
    badge: "bg-orange-100 text-orange-700",
    header: "bg-orange-50 border-orange-200",
    progress: "bg-orange-500",
    check: "text-orange-500",
    ring: "ring-orange-300",
  },
  rose: {
    badge: "bg-rose-100 text-rose-700",
    header: "bg-rose-50 border-rose-200",
    progress: "bg-rose-500",
    check: "text-rose-500",
    ring: "ring-rose-300",
  },
};

const FILTER_OPTIONS = ["Todos", "NOM-004", "NOM-024", "NOM-003", "TÉCNICO"];

function ProgressRing({ pct, color, size = 56 }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width={size} height={size} viewBox="0 0 56 56">
      <circle cx="28" cy="28" r={r} fill="none" stroke="#e5e7eb" strokeWidth="5" />
      <circle
        cx="28" cy="28" r={r} fill="none"
        stroke={color === "blue" ? "#3b82f6" : color === "emerald" ? "#10b981" : color === "orange" ? "#f97316" : color === "rose" ? "#f43f5e" : "#8b5cf6"}
        strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: "stroke-dasharray 0.4s ease" }}
      />
      <text x="28" y="33" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#374151">
        {pct}%
      </text>
    </svg>
  );
}

export default function HemocoreValidador() {
  const [checks, setChecks] = useState({});
  const [filter, setFilter] = useState("Todos");
  const [expanded, setExpanded] = useState({});

  const toggle = (sectionId, idx) => {
    const key = `${sectionId}__${idx}`;
    setChecks(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExpand = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  const sectionProgress = useMemo(() =>
    SECTIONS.reduce((acc, s) => {
      const done = s.items.filter((_, i) => checks[`${s.id}__${i}`]).length;
      acc[s.id] = { done, total: s.items.length, pct: Math.round((done / s.items.length) * 100) };
      return acc;
    }, {}),
    [checks]
  );

  const globalStats = useMemo(() => {
    const total = SECTIONS.reduce((a, s) => a + s.items.length, 0);
    const done = SECTIONS.reduce((a, s) =>
      a + s.items.filter((_, i) => checks[`${s.id}__${i}`]).length, 0);
    const byNorma = {};
    SECTIONS.forEach(s => {
      if (!byNorma[s.norma]) byNorma[s.norma] = { done: 0, total: 0 };
      byNorma[s.norma].total += s.items.length;
      byNorma[s.norma].done += s.items.filter((_, i) => checks[`${s.id}__${i}`]).length;
    });
    return { total, done, pct: Math.round((done / total) * 100), byNorma };
  }, [checks]);

  const filteredSections = filter === "Todos" ? SECTIONS : SECTIONS.filter(s => s.norma === filter);

  const statusLabel = (pct) => {
    if (pct === 100) return { label: "✓ Completo", cls: "text-green-600 font-semibold" };
    if (pct >= 60) return { label: "En progreso", cls: "text-yellow-600" };
    return { label: "Pendiente", cls: "text-red-500" };
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 font-sans">
      <div className="max-w-3xl mx-auto">

        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 mb-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl">🩺</span>
                <h1 className="text-xl font-bold text-gray-800">Hemocore ERP</h1>
              </div>
              <p className="text-sm text-gray-500">Validador de certificación NOM-004 · NOM-024</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-800">{globalStats.pct}%</div>
              <div className="text-xs text-gray-400">{globalStats.done}/{globalStats.total} ítems</div>
            </div>
          </div>

          {/* Global progress bar */}
          <div className="mt-4">
            <div className="w-full bg-gray-100 rounded-full h-3">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-blue-500 via-emerald-500 to-violet-500 transition-all duration-500"
                style={{ width: `${globalStats.pct}%` }}
              />
            </div>
          </div>

          {/* Por norma */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {Object.entries(globalStats.byNorma).map(([norma, { done, total }]) => {
              const pct = Math.round((done / total) * 100);
              const color = norma === "NOM-004" ? "blue" : norma === "NOM-024" ? "emerald" : norma === "NOM-003" ? "orange" : "violet";
              return (
                <div key={norma} className={`rounded-xl p-3 border ${COLOR_MAP[color].header} flex items-center gap-3`}>
                  <ProgressRing pct={pct} color={color} />
                  <div>
                    <div className={`text-xs font-semibold px-2 py-0.5 rounded-full inline-block mb-1 ${COLOR_MAP[color].badge}`}>{norma}</div>
                    <div className="text-xs text-gray-500">{done}/{total}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {FILTER_OPTIONS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                filter === f
                  ? "bg-gray-800 text-white shadow"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Sections */}
        <div className="space-y-3">
          {filteredSections.map(section => {
            const { done, total, pct } = sectionProgress[section.id];
            const isOpen = expanded[section.id] !== false; // default open
            const c = COLOR_MAP[section.color];
            const { label, cls } = statusLabel(pct);

            return (
              <div key={section.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                {/* Section header */}
                <button
                  onClick={() => toggleExpand(section.id)}
                  className={`w-full flex items-center justify-between p-4 ${c.header} border-b border-gray-100 text-left`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${c.badge}`}>
                      {section.norma}
                    </span>
                    <span className="font-semibold text-gray-700 text-sm">{section.title}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs ${cls}`}>{label}</span>
                    <div className="flex items-center gap-1">
                      <div className="w-16 bg-gray-200 rounded-full h-1.5">
                        <div className={`h-1.5 rounded-full ${c.progress} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-gray-400 w-10 text-right">{done}/{total}</span>
                    </div>
                    <span className="text-gray-400 text-xs">{isOpen ? "▲" : "▼"}</span>
                  </div>
                </button>

                {/* Items */}
                {isOpen && (
                  <div className="divide-y divide-gray-50">
                    {section.items.map((item, idx) => {
                      const key = `${section.id}__${idx}`;
                      const checked = !!checks[key];
                      return (
                        <label
                          key={idx}
                          className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                            checked ? "bg-gray-50" : "hover:bg-gray-50"
                          }`}
                        >
                          <div className="mt-0.5 flex-shrink-0">
                            <div
                              onClick={() => toggle(section.id, idx)}
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                                checked
                                  ? `bg-current border-transparent ${c.check} ring-2 ${c.ring}`
                                  : "border-gray-300 bg-white"
                              }`}
                            >
                              {checked && (
                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 12 12">
                                  <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              )}
                            </div>
                          </div>
                          <span className={`text-sm leading-snug ${checked ? "line-through text-gray-400" : "text-gray-700"}`}>
                            {item}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="mt-6 bg-white rounded-2xl border border-gray-200 p-5 text-center shadow-sm">
          {globalStats.pct === 100 ? (
            <div>
              <div className="text-3xl mb-2">🎉</div>
              <p className="font-bold text-gray-800">¡Hemocore cumple todos los requisitos!</p>
              <p className="text-sm text-gray-500 mt-1">Listo para iniciar trámite ante DGIS</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-500">
                Faltan <span className="font-bold text-gray-700">{globalStats.total - globalStats.done} ítems</span> para completar la preparación
              </p>
              <p className="text-xs text-gray-400 mt-1">Trámite ante DGIS: dgis.salud.gob.mx</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
