// Campos obligatorios por NOM-003-SSA3-2010 y NOM-004-SSA3-2012.
// Ninguna plantilla puede omitir estos keys — el validador los rechaza.

export const NOM_003_REQUIRED_KEYS = [
  'preSesion.pesoPreKg',
  'preSesion.taSistolicaPre',
  'preSesion.taDiastolicaPre',
  'preSesion.fcPre',
  'prescripcion.duracionMin',
  'prescripcion.qbMlMin',
  'prescripcion.qdMlMin',
  'prescripcion.ufObjetivoMl',
  'prescripcion.filtroTipo',
  'prescripcion.bicarbonato',
  'prescripcion.heparinaBolo',
  'horario',            // tabla dinámica de parámetros cada 30 min
  'postSesion.pesoPostKg',
  'postSesion.ufLogradaMl',
  'postSesion.taSistolicaPost',
  'postSesion.estadoEgreso',
  'firmas.medico',
  'firmas.enfermera',
  'firmas.acompanante',
] as const;

export type NomKey = (typeof NOM_003_REQUIRED_KEYS)[number];

// Plantilla por defecto pre-cargada (semilla HemoCore estándar)
export const DEFAULT_TEMPLATE_SCHEMA = {
  sections: [
    {
      id: 'pre_sesion',
      title: 'Pre-sesión',
      nomKeys: ['preSesion.pesoPreKg', 'preSesion.taSistolicaPre', 'preSesion.taDiastolicaPre', 'preSesion.fcPre'],
      fields: [
        { key: 'preSesion.pesoPreKg', label: 'Peso pre-sesión (kg)', type: 'decimal', required: true, placeholder: '71.2', unit: 'kg' },
        { key: 'preSesion.taSistolicaPre', label: 'TA sistólica pre', type: 'number', required: true, unit: 'mmHg' },
        { key: 'preSesion.taDiastolicaPre', label: 'TA diastólica pre', type: 'number', required: true, unit: 'mmHg' },
        { key: 'preSesion.fcPre', label: 'Frecuencia cardíaca pre', type: 'number', required: true, unit: 'lpm' },
        { key: 'preSesion.tempPre', label: 'Temperatura pre', type: 'decimal', required: false, unit: '°C' },
        { key: 'preSesion.spo2Pre', label: 'SpO₂ pre', type: 'number', required: false, unit: '%' },
        { key: 'preSesion.estadoGeneral', label: 'Estado general al ingreso', type: 'select', required: false, options: ['Bueno', 'Regular', 'Malo'] },
        { key: 'preSesion.sintomatologia', label: 'Sintomatología al ingreso', type: 'textarea', required: false },
        { key: 'preSesion.permeabilidadAcceso', label: 'Permeabilidad del acceso vascular', type: 'select', required: false, options: ['Permeable', 'Con dificultad', 'No permeable'] },
      ],
    },
    {
      id: 'prescripcion',
      title: 'Prescripción de la sesión',
      nomKeys: ['prescripcion.duracionMin', 'prescripcion.qbMlMin', 'prescripcion.qdMlMin', 'prescripcion.ufObjetivoMl', 'prescripcion.filtroTipo', 'prescripcion.bicarbonato', 'prescripcion.heparinaBolo'],
      fields: [
        { key: 'prescripcion.duracionMin', label: 'Duración programada (min)', type: 'number', required: true, defaultValue: 240, unit: 'min' },
        { key: 'prescripcion.qbMlMin', label: 'QB — Flujo de sangre (mL/min)', type: 'number', required: true, unit: 'mL/min' },
        { key: 'prescripcion.qdMlMin', label: 'QD — Flujo de dializado (mL/min)', type: 'number', required: true, defaultValue: 500, unit: 'mL/min' },
        { key: 'prescripcion.ufObjetivoMl', label: 'UF total programada (mL)', type: 'number', required: true, unit: 'mL' },
        { key: 'prescripcion.filtroTipo', label: 'Tipo de filtro / membrana', type: 'text', required: true, placeholder: 'F8 HPS' },
        { key: 'prescripcion.filtroLote', label: 'Lote del filtro', type: 'text', required: false },
        { key: 'prescripcion.bicarbonato', label: 'Bicarbonato del baño (mEq/L)', type: 'number', required: true, defaultValue: 35, unit: 'mEq/L' },
        { key: 'prescripcion.sodio', label: 'Sodio del baño (mEq/L)', type: 'number', required: false, unit: 'mEq/L' },
        { key: 'prescripcion.potasio', label: 'Potasio del baño (mEq/L)', type: 'number', required: false, unit: 'mEq/L' },
        { key: 'prescripcion.heparinaBolo', label: 'Heparina — Bolo inicial (UI)', type: 'number', required: true, unit: 'UI' },
        { key: 'prescripcion.heparinaMantenimiento', label: 'Heparina — Mantenimiento (UI/h)', type: 'number', required: false, unit: 'UI/h' },
      ],
    },
    {
      id: 'horario',
      title: 'Registro horario',
      nomKeys: ['horario'],
      fields: [
        {
          key: 'horario',
          label: 'Parámetros cada 30 min',
          type: 'table',
          required: true,
          columns: [
            { key: 'hora', label: 'Hora', type: 'time' },
            { key: 'ta', label: 'TA', type: 'text', placeholder: '120/80' },
            { key: 'fc', label: 'FC', type: 'number', unit: 'lpm' },
            { key: 'temp', label: 'Temp', type: 'decimal', unit: '°C' },
            { key: 'qb', label: 'QB', type: 'number', unit: 'mL/min' },
            { key: 'pv', label: 'PV', type: 'text', placeholder: '+150' },
            { key: 'pa', label: 'PA', type: 'text' },
            { key: 'ufAcumulada', label: 'UF acum.', type: 'number', unit: 'mL' },
            { key: 'obs', label: 'Observaciones', type: 'text' },
          ],
        },
      ],
    },
    {
      id: 'post_sesion',
      title: 'Post-sesión',
      nomKeys: ['postSesion.pesoPostKg', 'postSesion.ufLogradaMl', 'postSesion.taSistolicaPost', 'postSesion.estadoEgreso'],
      fields: [
        { key: 'postSesion.pesoPostKg', label: 'Peso post-sesión (kg)', type: 'decimal', required: true, unit: 'kg' },
        { key: 'postSesion.taSistolicaPost', label: 'TA sistólica post', type: 'number', required: true, unit: 'mmHg' },
        { key: 'postSesion.taDiastolicaPost', label: 'TA diastólica post', type: 'number', required: false, unit: 'mmHg' },
        { key: 'postSesion.fcPost', label: 'FC post', type: 'number', required: false, unit: 'lpm' },
        { key: 'postSesion.ufLogradaMl', label: 'UF lograda real (mL)', type: 'number', required: true, unit: 'mL' },
        { key: 'postSesion.estadoEgreso', label: 'Estado al egreso', type: 'select', required: true, options: ['Estable', 'Regular', 'Inestable', 'Trasladado'] },
        { key: 'postSesion.toleranciaGeneral', label: 'Tolerancia general', type: 'select', required: false, options: ['Buena', 'Regular', 'Mala'] },
        { key: 'postSesion.indicaciones', label: 'Indicaciones al egreso', type: 'textarea', required: false },
        { key: 'postSesion.observaciones', label: 'Observaciones generales', type: 'textarea', required: false },
      ],
    },
    {
      id: 'firmas',
      title: 'Firmas',
      nomKeys: ['firmas.medico', 'firmas.enfermera', 'firmas.acompanante'],
      fields: [
        { key: 'firmas.medico', label: 'Firma del médico responsable', type: 'signature_doctor', required: true },
        { key: 'firmas.enfermera', label: 'Firma de enfermería', type: 'signature_nurse', required: true },
        { key: 'firmas.acompanante', label: 'Firma del acompañante', type: 'signature_companion', required: true },
      ],
    },
  ],
};

export function validateTemplateNOM(schema: typeof DEFAULT_TEMPLATE_SCHEMA): string[] {
  const missing: string[] = [];
  const allKeys = schema.sections.flatMap((s) =>
    s.fields.flatMap((f) => (f.key === 'horario' ? ['horario'] : [f.key])),
  );

  for (const nomKey of NOM_003_REQUIRED_KEYS) {
    if (!allKeys.includes(nomKey)) {
      missing.push(nomKey);
    }
  }
  return missing;
}
