// Template HTML para el PDF clínico de sesión de hemodiálisis
// Optimizado para impresión en hoja carta (8.5" x 11")

interface PdfData {
  folio: string;
  clinicName: string;
  clinicAddress?: string;
  clinicPhone?: string;
  patientName: string;
  patientCurp?: string;
  patientBirth?: string;
  sessionDate: string;
  sessionStart?: string;
  sessionEnd?: string;
  stationName?: string;
  attendingDoctor?: string;
  attendingNurse?: string;
  weightPre?: number;
  weightPost?: number;
  dryWeight?: number;
  ufProgrammed?: number;
  ufAchieved?: number;
  data: Record<string, unknown>;
  signatureHash?: string;
  signatureUrl?: string;
  generatedAt: string;
}

export function buildSessionPdfHtml(d: PdfData): string {
  const gain = d.weightPre && d.dryWeight
    ? (((d.weightPre - d.dryWeight) / d.dryWeight) * 100).toFixed(1)
    : null;

  const pre = (d.data['preSesion'] ?? {}) as Record<string, unknown>;
  const presc = (d.data['prescripcion'] ?? {}) as Record<string, unknown>;
  const post = (d.data['postSesion'] ?? {}) as Record<string, unknown>;
  const rows: Array<Record<string, unknown>> = (d.data['horario'] as Array<Record<string, unknown>>) ?? [];

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
  @page { size: letter; margin: 15mm 12mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Arial', sans-serif; font-size: 9pt; color: #1A1A1A; }

  /* Header */
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #C8102E; padding-bottom: 8px; margin-bottom: 10px; }
  .clinic-name { font-size: 13pt; font-weight: 700; color: #C8102E; }
  .clinic-meta { font-size: 8pt; color: #6B7280; margin-top: 2px; }
  .folio-block { text-align: right; }
  .folio-label { font-size: 7pt; color: #6B7280; letter-spacing: 1px; text-transform: uppercase; }
  .folio-val { font-size: 11pt; font-weight: 700; font-family: monospace; }
  .folio-date { font-size: 8pt; color: #6B7280; }

  /* Section title */
  .section { margin-bottom: 8px; }
  .section-title { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C8102E; border-bottom: 1px solid #E5E7EB; padding-bottom: 3px; margin-bottom: 5px; }

  /* KV grid */
  .kv-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 10px; }
  .kv-grid-2 { grid-template-columns: repeat(2, 1fr); }
  .kv-grid-3 { grid-template-columns: repeat(3, 1fr); }
  .kv { }
  .kv-label { font-size: 7pt; color: #6B7280; }
  .kv-value { font-size: 9pt; font-weight: 600; }
  .kv-value.mono { font-family: monospace; }
  .kv-value.red { color: #C8102E; }
  .kv-value.amber { color: #B45309; }

  /* Table */
  table { width: 100%; border-collapse: collapse; font-size: 8pt; margin-top: 4px; }
  th { background: #F3F4F6; font-weight: 700; padding: 4px 5px; text-align: left; border: 1px solid #D1D5DB; font-size: 7pt; text-transform: uppercase; color: #6B7280; }
  td { padding: 3px 5px; border: 1px solid #D1D5DB; vertical-align: top; }
  tr:nth-child(even) td { background: #F9FAFB; }

  /* Firma */
  .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; page-break-inside: avoid; }
  .sig-box { border: 1px solid #D1D5DB; border-radius: 6px; padding: 8px; min-height: 80px; position: relative; }
  .sig-label { font-size: 7pt; color: #6B7280; text-align: center; margin-top: 4px; }
  .sig-name { font-size: 8pt; font-weight: 600; text-align: center; }
  .sig-img { display: block; max-width: 100%; max-height: 60px; margin: 0 auto; }

  /* Footer */
  .footer { position: fixed; bottom: 8mm; left: 0; right: 0; padding: 0 12mm; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #E5E7EB; padding-top: 4px; }
  .footer-left { font-size: 7pt; color: #9CA3AF; }
  .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-35deg); font-size: 60pt; color: rgba(200, 16, 46, 0.04); font-weight: 900; z-index: -1; pointer-events: none; }

  .alert-box { background: #FEF3C7; border: 1px solid #FCD34D; border-radius: 4px; padding: 4px 8px; font-size: 8pt; color: #92400E; margin-top: 4px; }
</style>
</head>
<body>

<div class="watermark">HemoCore</div>

<!-- Header -->
<div class="header">
  <div>
    <div class="clinic-name">${esc(d.clinicName)}</div>
    ${d.clinicAddress ? `<div class="clinic-meta">${esc(d.clinicAddress)}</div>` : ''}
    ${d.clinicPhone ? `<div class="clinic-meta">Tel. ${esc(d.clinicPhone)}</div>` : ''}
    <div class="clinic-meta" style="margin-top:4px;font-weight:600">NOTA DE SESIÓN DE HEMODIÁLISIS</div>
  </div>
  <div class="folio-block">
    <div class="folio-label">Folio</div>
    <div class="folio-val">${esc(d.folio)}</div>
    <div class="folio-date">${esc(d.sessionDate)}</div>
  </div>
</div>

<!-- Datos del paciente -->
<div class="section">
  <div class="section-title">Datos del paciente</div>
  <div class="kv-grid kv-grid-3">
    <div class="kv"><div class="kv-label">Nombre</div><div class="kv-value">${esc(d.patientName)}</div></div>
    ${d.patientCurp ? `<div class="kv"><div class="kv-label">CURP</div><div class="kv-value mono">${esc(d.patientCurp)}</div></div>` : ''}
    ${d.patientBirth ? `<div class="kv"><div class="kv-label">Fecha de nacimiento</div><div class="kv-value">${esc(d.patientBirth)}</div></div>` : ''}
    <div class="kv"><div class="kv-label">Sillón</div><div class="kv-value">${esc(d.stationName ?? '—')}</div></div>
    <div class="kv"><div class="kv-label">Inicio</div><div class="kv-value mono">${esc(d.sessionStart ?? '—')}</div></div>
    <div class="kv"><div class="kv-label">Cierre</div><div class="kv-value mono">${esc(d.sessionEnd ?? '—')}</div></div>
  </div>
</div>

<!-- Pre-sesión -->
<div class="section">
  <div class="section-title">Pre-sesión</div>
  <div class="kv-grid">
    <div class="kv"><div class="kv-label">Peso seco (kg)</div><div class="kv-value mono">${fmt(d.dryWeight)}</div></div>
    <div class="kv"><div class="kv-label">Peso pre (kg)</div><div class="kv-value mono">${fmt(d.weightPre)}</div></div>
    <div class="kv"><div class="kv-label">Ganancia interdialítica</div><div class="kv-value ${gain && parseFloat(gain) > 5 ? 'amber' : ''}">${gain ? gain + '%' : '—'}</div></div>
    <div class="kv"><div class="kv-label">TA pre</div><div class="kv-value mono">${esc(String(pre['taSistolicaPre'] ?? '—'))}/${esc(String(pre['taDiastolicaPre'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">FC pre</div><div class="kv-value">${esc(String(pre['fcPre'] ?? '—'))} lpm</div></div>
    <div class="kv"><div class="kv-label">Temp. pre</div><div class="kv-value">${esc(String(pre['tempPre'] ?? '—'))} °C</div></div>
    <div class="kv"><div class="kv-label">Estado general</div><div class="kv-value">${esc(String(pre['estadoGeneral'] ?? '—'))}</div></div>
  </div>
  ${gain && parseFloat(gain) > 5 ? `<div class="alert-box">⚠ Ganancia interdialítica ${gain}% — superior al 5% del peso seco. Revisar UF antes de iniciar.</div>` : ''}
</div>

<!-- Prescripción -->
<div class="section">
  <div class="section-title">Prescripción de la sesión</div>
  <div class="kv-grid">
    <div class="kv"><div class="kv-label">Duración (min)</div><div class="kv-value mono">${esc(String(presc['duracionMin'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">QB (mL/min)</div><div class="kv-value mono">${esc(String(presc['qbMlMin'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">QD (mL/min)</div><div class="kv-value mono">${esc(String(presc['qdMlMin'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">UF programada (mL)</div><div class="kv-value mono">${fmt(d.ufProgrammed)}</div></div>
    <div class="kv"><div class="kv-label">Filtro</div><div class="kv-value">${esc(String(presc['filtroTipo'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Bicarbonato (mEq/L)</div><div class="kv-value mono">${esc(String(presc['bicarbonato'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Heparina bolo (UI)</div><div class="kv-value mono">${esc(String(presc['heparinaBolo'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Heparina mant. (UI/h)</div><div class="kv-value mono">${esc(String(presc['heparinaMantenimiento'] ?? '—'))}</div></div>
  </div>
</div>

<!-- Registro horario -->
<div class="section">
  <div class="section-title">Registro horario de parámetros</div>
  <table>
    <thead>
      <tr>
        <th>Hora</th><th>TA (mmHg)</th><th>FC</th><th>Temp °C</th>
        <th>QB mL/min</th><th>PV</th><th>PA</th><th>UF acum. mL</th><th>Observaciones</th>
      </tr>
    </thead>
    <tbody>
      ${rows.length > 0
        ? rows.map((r) => `<tr>
            <td>${esc(String(r['hora'] ?? ''))}</td>
            <td>${esc(String(r['ta'] ?? ''))}</td>
            <td>${esc(String(r['fc'] ?? ''))}</td>
            <td>${esc(String(r['temp'] ?? ''))}</td>
            <td>${esc(String(r['qb'] ?? ''))}</td>
            <td>${esc(String(r['pv'] ?? ''))}</td>
            <td>${esc(String(r['pa'] ?? ''))}</td>
            <td>${esc(String(r['ufAcumulada'] ?? ''))}</td>
            <td>${esc(String(r['obs'] ?? ''))}</td>
          </tr>`).join('')
        : '<tr><td colspan="9" style="text-align:center;color:#9CA3AF">Sin registros horarios</td></tr>'
      }
    </tbody>
  </table>
</div>

<!-- Post-sesión -->
<div class="section">
  <div class="section-title">Post-sesión</div>
  <div class="kv-grid">
    <div class="kv"><div class="kv-label">Peso post (kg)</div><div class="kv-value mono">${fmt(d.weightPost)}</div></div>
    <div class="kv"><div class="kv-label">UF lograda (mL)</div><div class="kv-value mono">${fmt(d.ufAchieved)}</div></div>
    <div class="kv"><div class="kv-label">TA post</div><div class="kv-value mono">${esc(String(post['taSistolicaPost'] ?? '—'))}/${esc(String(post['taDiastolicaPost'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Estado al egreso</div><div class="kv-value">${esc(String(post['estadoEgreso'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Tolerancia</div><div class="kv-value">${esc(String(post['toleranciaGeneral'] ?? '—'))}</div></div>
    <div class="kv"><div class="kv-label">Médico</div><div class="kv-value">${esc(d.attendingDoctor ?? '—')}</div></div>
  </div>
  ${post['indicaciones'] ? `<div style="margin-top:5px"><span class="kv-label">Indicaciones al egreso: </span>${esc(String(post['indicaciones']))}</div>` : ''}
</div>

<!-- Firmas -->
<div class="section">
  <div class="section-title">Firmas</div>
  <div class="signatures">
    <div class="sig-box">
      <div class="sig-label">Médico responsable</div>
      <div class="sig-name">${esc(d.attendingDoctor ?? '')}</div>
    </div>
    <div class="sig-box">
      <div class="sig-label">Enfermería</div>
      <div class="sig-name">${esc(d.attendingNurse ?? '')}</div>
    </div>
    <div class="sig-box">
      ${d.signatureUrl ? `<img src="${d.signatureUrl}" class="sig-img" />` : ''}
      <div class="sig-label">Acompañante / Paciente</div>
      ${d.signatureHash ? `<div style="font-size:6pt;color:#9CA3AF;word-break:break-all;margin-top:2px">SHA-256: ${d.signatureHash.slice(0, 20)}…</div>` : ''}
    </div>
  </div>
</div>

<!-- Footer fijo -->
<div class="footer">
  <div class="footer-left">
    Folio ${esc(d.folio)} · Generado ${esc(d.generatedAt)} · HemoCore ERP<br>
    Documento con validez normativa bajo NOM-003-SSA3-2010 y NOM-004-SSA3-2012
  </div>
</div>

</body>
</html>`;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return String(n);
}
