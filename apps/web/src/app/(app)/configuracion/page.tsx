'use client';

import { useState, useEffect, useCallback } from 'react';
import { Building2, Receipt, Stethoscope, Bell, Save, RotateCcw, FileText, Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

interface Setting { key: string; value: string; category: string }

type Section = 'clinic' | 'billing' | 'clinical' | 'notifications' | 'documents';

const SECTIONS: { key: Section; label: string; icon: any }[] = [
  { key: 'clinic',        label: 'Datos de la clínica',  icon: Building2 },
  { key: 'billing',       label: 'Facturación',          icon: Receipt },
  { key: 'clinical',      label: 'Parámetros clínicos',  icon: Stethoscope },
  { key: 'notifications', label: 'Notificaciones',       icon: Bell },
  { key: 'documents',     label: 'Documentos',           icon: FileText },
];

const CONSENT_TYPE_LABELS: Record<string, string> = {
  hemodialysis:    'Consentimiento — Hemodiálisis',
  vascular_access: 'Consentimiento — Acceso vascular',
  transfusion:     'Consentimiento — Transfusiones',
};

const SYSTEM_TEMPLATE_PREVIEWS: Record<string, string> = {
  hemodialysis:
    'Declaro haber recibido información clara y suficiente sobre el procedimiento de hemodiálisis, ' +
    'sus beneficios, riesgos, alternativas y posibles complicaciones. Otorgo mi consentimiento ' +
    'libre y voluntario para que el equipo médico realice dicho procedimiento.\n\n' +
    'Esta firma constituye evidencia digital bajo los artículos 89–99 del Código de Comercio de México ' +
    'y cumple con lo establecido en la NOM-004-SSA3-2012.',
  vascular_access:
    'Declaro haber recibido información sobre el procedimiento de acceso vascular ' +
    '(fístula arteriovenosa, catéter o injerto), sus riesgos y beneficios. Otorgo mi consentimiento ' +
    'libre y voluntario para la realización de dicho acceso.\n\n' +
    'Cumple con la NOM-004-SSA3-2012.',
  transfusion:
    'Declaro haber recibido información sobre la transfusión de hemoderivados, sus indicaciones, ' +
    'riesgos infecciosos e inmunológicos y alternativas disponibles. Otorgo mi consentimiento libre ' +
    'y voluntario para recibir dicho tratamiento.\n\nCumple con la NOM-004-SSA3-2012.',
};

interface DocumentTemplate {
  id: string;
  type: string;
  name: string;
  content: string;
  active: boolean;
}

function TemplateEditorModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: DocumentTemplate;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    type: initial?.type ?? 'hemodialysis',
    name: initial?.name ?? '',
    content: initial?.content ?? '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.content.trim()) {
      setError('El nombre y el contenido son obligatorios.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (initial) {
        await apiRequest('PATCH', `/document-templates/${initial.id}`, { name: form.name, content: form.content });
      } else {
        await apiRequest('POST', '/document-templates', form);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSubmitting(false);
    }
  }

  const VARS = ['{{paciente}}', '{{medico}}', '{{cedula}}', '{{clinica}}', '{{fecha}}', '{{firma}}'];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <h2 className="text-[15px] font-bold text-ink-900">
            {initial ? 'Editar plantilla' : 'Nueva plantilla de documento'}
          </h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 overflow-y-auto">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-600">Tipo de documento</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} disabled={!!initial}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400">
                <option value="hemodialysis">Consentimiento — Hemodiálisis</option>
                <option value="vascular_access">Consentimiento — Acceso vascular</option>
                <option value="transfusion">Consentimiento — Transfusiones</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-600">Nombre de la plantilla</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ej: Consentimiento Clínica Esperanza 2026"
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-medium text-ink-600">Contenido del documento</label>
              <span className="text-[11px] text-ink-400">Variables disponibles:</span>
            </div>
            <div className="flex gap-1.5 flex-wrap mb-2">
              {VARS.map((v) => (
                <button key={v} type="button"
                  onClick={() => setForm({ ...form, content: form.content + v })}
                  className="px-2 py-0.5 bg-accent-50 border border-accent-200 text-accent-700 rounded text-[11px] font-mono hover:bg-accent-100 transition-colors">
                  {v}
                </button>
              ))}
            </div>
            <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })}
              rows={10} placeholder="Escribe el texto del consentimiento. Usa las variables de arriba para insertar datos del paciente, médico, fecha, etc."
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400 resize-none" />
            <p className="text-[11px] text-ink-400">
              Las variables se reemplazarán automáticamente al generar el documento. El sistema agrega la firma, fecha y leyenda legal al final.
            </p>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Guardando…' : initial ? 'Guardar cambios' : 'Crear plantilla'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type SettingsMap = Record<string, string>;

function Field({ label, value, onChange, type = 'text', hint }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[12px] font-medium text-ink-700">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400 bg-white"
      />
      {hint && <p className="text-[11px] text-ink-400">{hint}</p>}
    </div>
  );
}

export default function ConfiguracionPage() {
  const user = useAuthStore((s) => s.user);
  const [section, setSection] = useState<Section>('clinic');
  const [settings, setSettings] = useState<SettingsMap>({});
  const [original, setOriginal] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Documentos
  const [docMode, setDocMode] = useState<'system' | 'custom'>('system');
  const [docModeLoading, setDocModeLoading] = useState(false);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [showTemplateEditor, setShowTemplateEditor] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | undefined>();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Setting[]>('GET', `/settings?category=${section}`);
      const map: SettingsMap = {};
      data.forEach((s) => { map[s.key] = s.value; });
      setSettings(map);
      setOriginal(map);
    } catch {
      // silencioso — mostrar campos vacíos
    } finally {
      setLoading(false);
    }
  }, [section]);

  const fetchDocuments = useCallback(async () => {
    setTemplatesLoading(true);
    try {
      const [modeRes, tplRes] = await Promise.allSettled([
        apiRequest<{ mode: 'system' | 'custom' }>('GET', '/document-templates/mode'),
        apiRequest<DocumentTemplate[]>('GET', '/document-templates'),
      ]);
      if (modeRes.status === 'fulfilled') setDocMode(modeRes.value.mode);
      if (tplRes.status === 'fulfilled') setTemplates(tplRes.value);
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (section === 'documents') fetchDocuments();
    else fetchSettings();
  }, [section, fetchSettings, fetchDocuments]);

  async function handleSetDocMode(mode: 'system' | 'custom') {
    setDocModeLoading(true);
    try {
      await apiRequest('PATCH', '/document-templates/mode', { mode });
      setDocMode(mode);
    } finally {
      setDocModeLoading(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    if (!confirm('¿Eliminar esta plantilla? Esta acción no se puede deshacer.')) return;
    await apiRequest('DELETE', `/document-templates/${id}`);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  async function handleToggleActive(tpl: DocumentTemplate) {
    await apiRequest('PATCH', `/document-templates/${tpl.id}`, { active: !tpl.active });
    setTemplates((prev) => prev.map((t) => t.id === tpl.id ? { ...t, active: !t.active } : t));
  }

  function set(key: string, value: string) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const changed = Object.entries(settings)
        .filter(([k, v]) => v !== original[k])
        .map(([key, value]) => ({ key, value, category: section }));
      if (changed.length === 0) { setSaved(true); setTimeout(() => setSaved(false), 2000); return; }
      await apiRequest('POST', '/settings/bulk', { settings: changed });
      setOriginal({ ...settings });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  }

  const isDirty = Object.entries(settings).some(([k, v]) => v !== original[k]);

  return (
    <div className="max-w-[900px] space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink-900">Configuración</h1>
        <p className="text-sm text-ink-500 mt-0.5">Parámetros del sistema y preferencias de la clínica</p>
      </div>

      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-48 shrink-0">
          <nav className="flex flex-col gap-1">
            {SECTIONS.map(({ key, label, icon: Icon }) => (
              <button key={key} onClick={() => setSection(key)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all text-left w-full ${
                  section === key ? 'bg-brand-50 text-brand-700 border border-brand-200' : 'text-ink-600 hover:bg-ink-50'}`}>
                <Icon size={15} className="shrink-0" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* Form */}
        <div className="flex-1 bg-white border border-ink-200 rounded-xl p-6">
          {loading ? (
            <div className="flex items-center gap-3 text-ink-400 h-32">
              <Spinner size={20} /><span className="text-sm">Cargando…</span>
            </div>
          ) : (
            <>
              {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-4">{error}</p>}

              {section === 'clinic' && (
                <div className="space-y-4">
                  <h2 className="text-[14px] font-bold text-ink-900 mb-4">Datos de la clínica</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Nombre de la clínica"    value={settings['clinic.name'] ?? ''}        onChange={(v) => set('clinic.name', v)} />
                    <Field label="RFC"                     value={settings['clinic.rfc'] ?? ''}         onChange={(v) => set('clinic.rfc', v)} />
                    <Field label="Responsable sanitario"   value={settings['clinic.responsible'] ?? ''} onChange={(v) => set('clinic.responsible', v)} />
                    <Field label="Licencia sanitaria"      value={settings['clinic.license'] ?? ''}    onChange={(v) => set('clinic.license', v)} />
                    <Field label="Teléfono"                value={settings['clinic.phone'] ?? ''}      onChange={(v) => set('clinic.phone', v)} />
                    <Field label="Correo"                  value={settings['clinic.email'] ?? ''}      onChange={(v) => set('clinic.email', v)} type="email" />
                  </div>
                  <Field label="Dirección"                 value={settings['clinic.address'] ?? ''}    onChange={(v) => set('clinic.address', v)} />
                </div>
              )}

              {section === 'billing' && (
                <div className="space-y-4">
                  <h2 className="text-[14px] font-bold text-ink-900 mb-4">Facturación y cobranza</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Serie de CFDI"           value={settings['billing.serie'] ?? 'A'}    onChange={(v) => set('billing.serie', v)} />
                    <Field label="Folio inicial"           value={settings['billing.folio'] ?? '1'}    onChange={(v) => set('billing.folio', v)} type="number" />
                    <Field label="IVA (%)"                 value={settings['billing.iva'] ?? '16'}     onChange={(v) => set('billing.iva', v)} type="number"
                      hint="Porcentaje sin símbolo. Ej: 16" />
                    <Field label="Días para morosidad"     value={settings['billing.days_overdue'] ?? '90'} onChange={(v) => set('billing.days_overdue', v)} type="number"
                      hint="Días sin pago para marcar cuenta como vencida" />
                  </div>
                </div>
              )}

              {section === 'clinical' && (
                <div className="space-y-4">
                  <h2 className="text-[14px] font-bold text-ink-900 mb-4">Parámetros clínicos</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Kt/V mínimo aceptable"  value={settings['clinical.ktv_min'] ?? '1.2'}     onChange={(v) => set('clinical.ktv_min', v)} type="number"
                      hint="Estándar NOM-003: ≥ 1.2" />
                    <Field label="Ganancia máx. IDWG (%)" value={settings['clinical.idwg_max_pct'] ?? '5'}   onChange={(v) => set('clinical.idwg_max_pct', v)} type="number"
                      hint="Porcentaje de peso seco. Alerta si se supera." />
                    <Field label="TA sistólica mín. (mmHg)" value={settings['clinical.bp_sys_min'] ?? '90'}  onChange={(v) => set('clinical.bp_sys_min', v)} type="number" />
                    <Field label="TA sistólica máx. (mmHg)" value={settings['clinical.bp_sys_max'] ?? '180'} onChange={(v) => set('clinical.bp_sys_max', v)} type="number" />
                    <Field label="Temperatura máx. (°C)"   value={settings['clinical.temp_max'] ?? '37.5'}   onChange={(v) => set('clinical.temp_max', v)} type="number" />
                    <Field label="Duración sesión (min)"    value={settings['clinical.session_duration'] ?? '240'} onChange={(v) => set('clinical.session_duration', v)} type="number" />
                  </div>
                </div>
              )}

              {section === 'notifications' && (
                <div className="space-y-4">
                  <h2 className="text-[14px] font-bold text-ink-900 mb-4">Notificaciones</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Anticipación recordatorio (h)" value={settings['notif.reminder_hours'] ?? '24'}  onChange={(v) => set('notif.reminder_hours', v)} type="number"
                      hint="Horas antes de la sesión para enviar recordatorio" />
                    <Field label="Proveedor SMS"                 value={settings['notif.sms_provider'] ?? 'twilio'} onChange={(v) => set('notif.sms_provider', v)}
                      hint="twilio, nexmo, etc." />
                    <Field label="Correo remitente"              value={settings['notif.from_email'] ?? ''}        onChange={(v) => set('notif.from_email', v)} type="email" />
                    <Field label="Proveedor email"               value={settings['notif.email_provider'] ?? 'resend'} onChange={(v) => set('notif.email_provider', v)} />
                  </div>
                </div>
              )}

              {section === 'documents' && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-[14px] font-bold text-ink-900 mb-1">Documentos y consentimientos</h2>
                    <p className="text-[12px] text-ink-500">Elige si usas los documentos validados del sistema o tus propias plantillas.</p>
                  </div>

                  {/* Selector de modo */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      {
                        mode: 'system' as const,
                        title: 'Documentos del sistema',
                        desc: 'Plantillas pre-validadas, redactadas conforme a la NOM-004-SSA3-2012. Actualizadas automáticamente.',
                      },
                      {
                        mode: 'custom' as const,
                        title: 'Mis plantillas',
                        desc: 'Sube o escribe tus propios documentos. Usa variables para insertar datos del paciente y médico.',
                      },
                    ].map(({ mode, title, desc }) => (
                      <button key={mode} onClick={() => handleSetDocMode(mode)} disabled={docModeLoading}
                        className={`text-left p-4 rounded-xl border-2 transition-all ${docMode === mode
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-ink-200 bg-white hover:border-ink-300'}`}>
                        <div className="flex items-start gap-3">
                          <div className={`w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${docMode === mode ? 'border-brand-500 bg-brand-500' : 'border-ink-300'}`}>
                            {docMode === mode && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <div>
                            <p className={`text-[13px] font-semibold ${docMode === mode ? 'text-brand-700' : 'text-ink-800'}`}>{title}</p>
                            <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">{desc}</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Vista del modo sistema */}
                  {docMode === 'system' && (
                    <div className="space-y-3">
                      <p className="text-[12px] font-semibold text-ink-600 uppercase tracking-widest">Plantillas activas del sistema</p>
                      {Object.entries(CONSENT_TYPE_LABELS).map(([type, label]) => (
                        <div key={type} className="border border-ink-200 rounded-xl p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle2 size={14} className="text-clinical-success" />
                            <p className="text-[13px] font-semibold text-ink-900">{label}</p>
                            <span className="ml-auto text-[11px] bg-green-50 text-clinical-success border border-green-200 px-2 py-0.5 rounded-full font-medium">NOM-004 validado</span>
                          </div>
                          <p className="text-[11px] text-ink-400 leading-relaxed whitespace-pre-line line-clamp-3">
                            {SYSTEM_TEMPLATE_PREVIEWS[type]}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Vista del modo personalizado */}
                  {docMode === 'custom' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[12px] font-semibold text-ink-600 uppercase tracking-widest">Mis plantillas</p>
                        <button onClick={() => { setEditingTemplate(undefined); setShowTemplateEditor(true); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-[12px] font-medium transition-colors">
                          <Plus size={13} /> Nueva plantilla
                        </button>
                      </div>

                      {templatesLoading ? (
                        <div className="flex items-center gap-2 text-ink-400 py-4"><Spinner size={16} /><span className="text-sm">Cargando…</span></div>
                      ) : templates.length === 0 ? (
                        <div className="border-2 border-dashed border-ink-200 rounded-xl p-8 text-center">
                          <FileText size={28} className="mx-auto mb-2 text-ink-300" />
                          <p className="text-[13px] font-medium text-ink-600">Sin plantillas personalizadas</p>
                          <p className="text-[12px] text-ink-400 mt-1">
                            Crea una plantilla por cada tipo de consentimiento que necesites.
                          </p>
                        </div>
                      ) : (
                        templates.map((tpl) => (
                          <div key={tpl.id} className={`border rounded-xl p-4 transition-colors ${tpl.active ? 'border-ink-200 bg-white' : 'border-ink-100 bg-ink-50 opacity-60'}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-[11px] font-semibold bg-accent-50 text-accent-700 border border-accent-200 px-2 py-0.5 rounded-full">
                                    {CONSENT_TYPE_LABELS[tpl.type] ?? tpl.type}
                                  </span>
                                  {tpl.active && <span className="text-[11px] bg-green-50 text-clinical-success border border-green-200 px-2 py-0.5 rounded-full font-medium">Activa</span>}
                                </div>
                                <p className="text-[13px] font-semibold text-ink-900">{tpl.name}</p>
                                <p className="text-[11px] text-ink-400 mt-1 line-clamp-2">{tpl.content}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button onClick={() => handleToggleActive(tpl)}
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-ink-200 hover:bg-ink-50 text-ink-600 transition-colors">
                                  {tpl.active ? 'Desactivar' : 'Activar'}
                                </button>
                                <button onClick={() => { setEditingTemplate(tpl); setShowTemplateEditor(true); }}
                                  className="p-1.5 rounded-lg border border-ink-200 hover:bg-ink-50 text-ink-500 transition-colors">
                                  <Pencil size={13} />
                                </button>
                                <button onClick={() => handleDeleteTemplate(tpl.id)}
                                  className="p-1.5 rounded-lg border border-red-100 hover:bg-red-50 text-clinical-critical transition-colors">
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}

                      <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-[12px] text-amber-700 leading-relaxed">
                        <strong>Nota:</strong> Al usar plantillas propias, eres responsable de que el contenido cumpla con la NOM-004-SSA3-2012. El sistema seguirá agregando la firma autógrafa digital, fecha/hora y hash de no repudio.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {section !== 'documents' && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-ink-100">
                  <button onClick={() => { setSettings({ ...original }); }}
                    disabled={!isDirty || saving}
                    className="flex items-center gap-2 px-4 py-2 text-ink-600 hover:text-ink-900 disabled:opacity-40 text-[13px] font-medium transition-colors">
                    <RotateCcw size={14} /> Descartar cambios
                  </button>
                  <button onClick={handleSave} disabled={saving || !isDirty}
                    className="flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors">
                    {saving ? <><Spinner size={13} /> Guardando…</>
                      : saved ? <><Save size={14} /> Guardado</>
                      : <><Save size={14} /> Guardar cambios</>}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showTemplateEditor && (
        <TemplateEditorModal
          initial={editingTemplate}
          onClose={() => { setShowTemplateEditor(false); setEditingTemplate(undefined); }}
          onSaved={fetchDocuments}
        />
      )}
    </div>
  );
}
