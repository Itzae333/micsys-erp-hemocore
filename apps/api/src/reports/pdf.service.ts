import { Injectable } from '@nestjs/common';
import { StreamableFile } from '@nestjs/common';
import PDFDocument = require('pdfkit');

// ─── Brand tokens ─────────────────────────────────────────────────────────────

const COLOR = {
  brand:   '#C8102E',
  accent:  '#0B5394',
  ink900:  '#1A1A1A',
  ink700:  '#374151',
  ink500:  '#6B7280',
  ink200:  '#E5E7EB',
  ink50:   '#F9FAFB',
  success: '#065F46',
  warning: '#B45309',
  white:   '#FFFFFF',
};

// ─── Shared layout helpers ─────────────────────────────────────────────────────

function createDoc(title: string): PDFKit.PDFDocument {
  const doc = new PDFDocument({ margin: 50, size: 'LETTER', compress: false, bufferPages: true });
  doc.info['Title']   = title;
  doc.info['Author']  = 'HemoCore ERP';
  doc.info['Creator'] = 'HemoCore Technologies SAPI de CV';
  return doc;
}

function drawHeader(doc: PDFKit.PDFDocument, clinicName: string, title: string, subtitle: string) {
  // Brand bar
  doc.rect(0, 0, doc.page.width, 6).fill(COLOR.brand);

  // Logo area
  doc.rect(50, 20, 4, 36).fill(COLOR.brand);

  doc.fontSize(18).font('Helvetica-Bold').fillColor(COLOR.ink900)
     .text('Hemo', 62, 22, { continued: true })
     .fillColor(COLOR.brand).text('Core', { continued: false });

  doc.fontSize(7).font('Helvetica').fillColor(COLOR.ink500)
     .text('El núcleo de tu clínica', 62, 42);

  // Clinic name (right-aligned)
  doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700)
     .text(clinicName, 50, 22, { align: 'right', width: doc.page.width - 100 });
  doc.fontSize(7).fillColor(COLOR.ink500)
     .text(`Generado: ${new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' })} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`,
       50, 34, { align: 'right', width: doc.page.width - 100 });

  // Divider
  doc.moveTo(50, 62).lineTo(doc.page.width - 50, 62).strokeColor(COLOR.ink200).lineWidth(0.5).stroke();

  // Title block
  doc.fontSize(16).font('Helvetica-Bold').fillColor(COLOR.ink900).text(title, 50, 74);
  doc.fontSize(9).font('Helvetica').fillColor(COLOR.ink500).text(subtitle, 50, 94);

  doc.moveTo(50, 110).lineTo(doc.page.width - 50, 110).strokeColor(COLOR.brand).lineWidth(1).stroke();
  doc.y = 122;
}

function drawSection(doc: PDFKit.PDFDocument, label: string) {
  doc.moveDown(0.6);
  doc.fontSize(8).font('Helvetica-Bold').fillColor(COLOR.accent)
     .text(label.toUpperCase(), { characterSpacing: 1.2 });
  doc.moveTo(50, doc.y + 2).lineTo(doc.page.width - 50, doc.y + 2)
     .strokeColor(COLOR.ink200).lineWidth(0.4).stroke();
  doc.moveDown(0.4);
}

function drawTableHeader(doc: PDFKit.PDFDocument, cols: { label: string; width: number }[]) {
  const y = doc.y;
  doc.rect(50, y, doc.page.width - 100, 16).fill(COLOR.brand);
  let x = 50;
  for (const col of cols) {
    doc.fontSize(7).font('Helvetica-Bold').fillColor(COLOR.white)
       .text(col.label, x + 4, y + 4, { width: col.width - 8, ellipsis: true });
    x += col.width;
  }
  doc.y = y + 18;
}

function drawTableRow(
  doc: PDFKit.PDFDocument,
  cols: { value: string; width: number }[],
  even: boolean,
  highlight?: boolean,
) {
  const y = doc.y;
  const rowH = 14;
  if (highlight) {
    doc.rect(50, y, doc.page.width - 100, rowH).fill('#FFF7ED');
  } else if (even) {
    doc.rect(50, y, doc.page.width - 100, rowH).fill(COLOR.ink50);
  }
  let x = 50;
  for (const col of cols) {
    doc.fontSize(7).font('Helvetica').fillColor(highlight ? COLOR.warning : COLOR.ink700)
       .text(col.value, x + 4, y + 3, { width: col.width - 8, ellipsis: true });
    x += col.width;
  }
  doc.y = y + rowH;
}

function stampAllPages(doc: PDFKit.PDFDocument, folio: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // mini brand bar en la parte superior de cada página excepto la primera (que ya tiene drawHeader)
    if (i > range.start) {
      doc.rect(0, 0, doc.page.width, 4).fill(COLOR.brand);
    }
    // footer fijo en la parte inferior — coordenadas absolutas, sin wrap
    const fy = doc.page.height - 36;
    doc.moveTo(50, fy).lineTo(doc.page.width - 50, fy)
       .strokeColor(COLOR.ink200).lineWidth(0.4).stroke();
    doc.fontSize(6.5).font('Helvetica').fillColor(COLOR.ink500)
       .text(
         `HemoCore ERP · Documento generado automáticamente · ${folio} · Página ${i + 1} de ${range.count}`,
         50, fy + 5,
         { align: 'center', width: doc.page.width - 100, lineBreak: false },
       );
  }
}

function statsRow(doc: PDFKit.PDFDocument, items: { label: string; value: string; color?: string }[]) {
  const colW = (doc.page.width - 100) / items.length;
  const y = doc.y;
  const boxH = 36;
  items.forEach((item, i) => {
    const x = 50 + i * colW;
    doc.rect(x + 2, y, colW - 4, boxH).fill(COLOR.ink50).stroke(COLOR.ink200);
    doc.fontSize(7).font('Helvetica').fillColor(COLOR.ink500).text(item.label, x + 8, y + 6, { width: colW - 16 });
    doc.fontSize(14).font('Helvetica-Bold').fillColor(item.color ?? COLOR.ink900)
       .text(item.value, x + 8, y + 17, { width: colW - 16 });
  });
  doc.y = y + boxH + 8;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class PdfService {

  async toStreamableFile(doc: PDFKit.PDFDocument, filename: string): Promise<StreamableFile> {
    const folio = filename.replace('.pdf', '').toUpperCase();
    stampAllPages(doc, folio);
    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      doc.end();
    });
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  // ── Sesiones ─────────────────────────────────────────────────────────────────

  buildSessionsPdf(data: {
    period: { from: string; to: string };
    total: number;
    byStatus: Record<string, number>;
    sessions: {
      folio: string; scheduledAt: Date | string; status: string;
      patientName: string; curp: string | null; station?: string | null;
      weightPreKg: any; weightPostKg: any; ufAchievedMl: any; durationMin: any;
    }[];
    clinicName: string;
  }): PDFKit.PDFDocument {
    const doc = createDoc('Reporte de Sesiones');

    drawHeader(doc, data.clinicName, 'Reporte de Sesiones',
      `Periodo: ${data.period.from} al ${data.period.to}`);

    statsRow(doc, [
      { label: 'Total sesiones', value: String(data.total) },
      { label: 'Completadas',    value: String(data.byStatus['completed'] ?? 0), color: COLOR.success },
      { label: 'Canceladas',     value: String(data.byStatus['cancelled'] ?? 0), color: COLOR.warning },
      { label: 'No asistieron',  value: String(data.byStatus['no_show'] ?? 0) },
    ]);

    drawSection(doc, 'Detalle de sesiones');

    const cols = [
      { label: 'Folio',    width: 70  },
      { label: 'Fecha',    width: 70  },
      { label: 'Paciente', width: 120 },
      { label: 'CURP',     width: 90  },
      { label: 'Sillón',   width: 40  },
      { label: 'Peso pre', width: 50  },
      { label: 'UF (ml)',  width: 50  },
      { label: 'Min',      width: 36  },
    ];
    drawTableHeader(doc, cols);

    data.sessions.forEach((s, i) => {
      if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
      drawTableRow(doc, [
        { value: s.folio ?? '—',                                          width: cols[0].width },
        { value: new Date(s.scheduledAt).toLocaleDateString('es-MX'),     width: cols[1].width },
        { value: s.patientName,                                           width: cols[2].width },
        { value: s.curp ?? '—',                                           width: cols[3].width },
        { value: s.station ?? '—',                                        width: cols[4].width },
        { value: s.weightPreKg != null ? `${s.weightPreKg} kg` : '—',    width: cols[5].width },
        { value: s.ufAchievedMl != null ? String(s.ufAchievedMl) : '—',  width: cols[6].width },
        { value: s.durationMin != null ? String(s.durationMin) : '—',    width: cols[7].width },
      ], i % 2 === 0);
    });

    return doc;
  }

  // ── KPIs clínicos ─────────────────────────────────────────────────────────────

  buildKpisPdf(data: {
    period: { from: string; to: string };
    totalSessions: number;
    uniquePatients: number;
    avgIdwgKg: number | null;
    avgUfAchievementPct: number | null;
    clinicName: string;
  }): PDFKit.PDFDocument {
    const doc = createDoc('KPIs Clínicos');

    drawHeader(doc, data.clinicName, 'KPIs Clínicos',
      `Periodo: ${data.period.from} al ${data.period.to}`);

    statsRow(doc, [
      { label: 'Total sesiones',    value: String(data.totalSessions) },
      { label: 'Pacientes únicos',  value: String(data.uniquePatients) },
      { label: 'IDWG promedio',     value: data.avgIdwgKg != null ? `${data.avgIdwgKg} kg` : '—', color: COLOR.accent },
      { label: '% UF logrado',      value: data.avgUfAchievementPct != null ? `${data.avgUfAchievementPct}%` : '—', color: COLOR.brand },
    ]);

    drawSection(doc, 'Interpretación de indicadores');

    const items: [string, string][] = [
      ['IDWG (Ganancia Interdialítica)', 'Peso ganado entre sesiones. Valor óptimo: < 3% del peso seco. > 5% indica riesgo cardiopulmonar.'],
      ['% UF Logrado', 'Porcentaje de ultrafiltración programada que fue alcanzada. Meta: ≥ 90%. Valor < 80% sugiere intolerancia.'],
    ];

    items.forEach(([term, def]) => {
      doc.moveDown(0.3);
      doc.fontSize(8).font('Helvetica-Bold').fillColor(COLOR.ink700).text(term);
      doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink500).text(def, { indent: 12 });
    });

    drawSection(doc, 'Estándares de referencia NOM-003-SSA3-2010');
    doc.moveDown(0.2);
    doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink700)
       .text('Conforme a la Norma Oficial Mexicana NOM-003-SSA3-2010, los indicadores de calidad de hemodiálisis deben monitorearse y registrarse en cada sesión. Este reporte cumple con los requisitos de documentación clínica establecidos.');

    return doc;
  }

  // ── Financiero ───────────────────────────────────────────────────────────────

  buildFinancialPdf(data: {
    period: { from: string; to: string };
    income: { total: number; byMethod: Record<string, number> };
    charges: { total: number; byCategory: Record<string, number> };
    expenses: { total: number };
    netFlow: number;
    collectionRate: number;
    clinicName: string;
  }): PDFKit.PDFDocument {
    const doc = createDoc('Reporte Financiero');

    drawHeader(doc, data.clinicName, 'Reporte Financiero',
      `Periodo: ${data.period.from} al ${data.period.to}`);

    const fmt = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);

    statsRow(doc, [
      { label: 'Ingresos cobrados', value: fmt(data.income.total),   color: COLOR.success },
      { label: 'Cargos generados',  value: fmt(data.charges.total),  color: COLOR.accent  },
      { label: 'Egresos pagados',   value: fmt(data.expenses.total), color: COLOR.brand   },
      { label: 'Flujo neto',        value: fmt(data.netFlow),        color: data.netFlow >= 0 ? COLOR.success : COLOR.brand },
    ]);

    drawSection(doc, 'Ingresos por método de pago');
    const methodCols = [{ label: 'Método', width: 200 }, { label: 'Monto', width: 100 }];
    drawTableHeader(doc, methodCols);
    Object.entries(data.income.byMethod).forEach(([method, amount], i) => {
      drawTableRow(doc, [{ value: method, width: 200 }, { value: fmt(amount), width: 100 }], i % 2 === 0);
    });

    doc.moveDown(0.5);
    drawSection(doc, 'Cargos por categoría');
    const catCols = [{ label: 'Categoría', width: 200 }, { label: 'Monto', width: 100 }];
    drawTableHeader(doc, catCols);
    Object.entries(data.charges.byCategory).forEach(([cat, amount], i) => {
      drawTableRow(doc, [{ value: cat, width: 200 }, { value: fmt(amount), width: 100 }], i % 2 === 0);
    });

    doc.moveDown(0.5);
    drawSection(doc, 'Indicadores de cobranza');
    doc.moveDown(0.2);
    doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700)
       .text(`Tasa de cobranza del periodo: `)
       .fontSize(12).font('Helvetica-Bold').fillColor(data.collectionRate >= 80 ? COLOR.success : COLOR.brand)
       .text(`${data.collectionRate}%`);
    doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink500)
       .text(`(Ingresos cobrados / Total cargos generados). Meta operativa: ≥ 80%.`);

    return doc;
  }

  // ── NOM-003 ───────────────────────────────────────────────────────────────────

  buildNom003Pdf(data: {
    period: { from: string; to: string };
    generatedAt: string;
    disinfections: { total: number; records: any[] };
    pressureQuality: { total: number; outOfRange: number; compliancePct: number };
    maintenance: { total: number; records: any[] };
    incidents: { total: number; records: any[] };
    clinicName: string;
  }): PDFKit.PDFDocument {
    const doc = createDoc('Reporte NOM-003-SSA3-2010');

    drawHeader(doc, data.clinicName,
      'Reporte Regulatorio NOM-003-SSA3-2010',
      `Periodo: ${data.period.from} al ${data.period.to} · Generado: ${new Date(data.generatedAt).toLocaleString('es-MX')}`);

    // Aviso legal
    doc.fontSize(7).font('Helvetica-Oblique').fillColor(COLOR.accent)
       .rect(50, doc.y, doc.page.width - 100, 22).fill('#EEF4FB').stroke(COLOR.accent)
       .fillColor(COLOR.accent)
       .text('Documento oficial para archivo regulatorio. Generado conforme a los requisitos de la Norma Oficial Mexicana NOM-003-SSA3-2010 para la prestación de servicios de hemodiálisis.',
         58, doc.y + 4, { width: doc.page.width - 116 });
    doc.y += 30;

    statsRow(doc, [
      { label: 'Desinfecciones registradas', value: String(data.disinfections.total) },
      { label: 'Lecturas de presión',         value: String(data.pressureQuality.total) },
      { label: '% Cumplimiento presiones',    value: `${data.pressureQuality.compliancePct}%`,
        color: data.pressureQuality.compliancePct >= 95 ? COLOR.success : COLOR.brand },
      { label: 'Incidencias reportadas',      value: String(data.incidents.total),
        color: data.incidents.total > 0 ? COLOR.warning : COLOR.success },
    ]);

    // Desinfecciones
    drawSection(doc, 'Registro de desinfecciones de equipos de ósmosis');
    if (data.disinfections.records.length === 0) {
      doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink500).text('Sin registros en el periodo.');
    } else {
      const cols = [
        { label: 'Equipo',    width: 60  },
        { label: 'Fecha',     width: 80  },
        { label: 'Tipo',      width: 70  },
        { label: 'Agente',    width: 70  },
        { label: 'Conc.',     width: 50  },
        { label: 'Notas',     width: doc.page.width - 100 - 330 },
      ];
      drawTableHeader(doc, cols);
      data.disinfections.records.forEach((r: any, i: number) => {
        if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
        drawTableRow(doc, [
          { value: r.equipmentCode ?? '—',            width: cols[0].width },
          { value: r.performedAt ? new Date(r.performedAt).toLocaleDateString('es-MX') : '—', width: cols[1].width },
          { value: r.type ?? '—',                     width: cols[2].width },
          { value: r.agent ?? '—',                    width: cols[3].width },
          { value: r.concentration ?? '—',            width: cols[4].width },
          { value: r.observations ?? '—',             width: cols[5].width },
        ], i % 2 === 0);
      });
    }

    // Mantenimiento
    drawSection(doc, 'Bitácora de mantenimiento de equipos');
    if (data.maintenance.records.length === 0) {
      doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink500).text('Sin registros en el periodo.');
    } else {
      const cols = [
        { label: 'Equipo', width: 60 },
        { label: 'Tipo',   width: 80 },
        { label: 'Inicio', width: 80 },
        { label: 'Fin',    width: 80 },
        { label: 'Notas',  width: doc.page.width - 100 - 300 },
      ];
      drawTableHeader(doc, cols);
      data.maintenance.records.forEach((r: any, i: number) => {
        if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
        drawTableRow(doc, [
          { value: r.equipmentCode ?? '—',           width: cols[0].width },
          { value: r.maintenanceType ?? '—',         width: cols[1].width },
          { value: r.startedAt ? new Date(r.startedAt).toLocaleDateString('es-MX') : '—', width: cols[2].width },
          { value: r.completedAt ? new Date(r.completedAt).toLocaleDateString('es-MX') : 'En curso', width: cols[3].width },
          { value: r.observations ?? '—',            width: cols[4].width },
        ], i % 2 === 0);
      });
    }

    // Incidencias
    drawSection(doc, 'Incidencias y fallas reportadas');
    if (data.incidents.records.length === 0) {
      doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.success).text('Sin incidencias en el periodo. ✓');
    } else {
      const cols = [
        { label: 'Equipo',    width: 60  },
        { label: 'Fecha',     width: 80  },
        { label: 'Urgencia',  width: 60  },
        { label: 'Estado',    width: 70  },
        { label: 'Descripción', width: doc.page.width - 100 - 270 },
      ];
      drawTableHeader(doc, cols);
      data.incidents.records.forEach((r: any, i: number) => {
        if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
        const urgent = r.urgency === 'critical' || r.urgency === 'high';
        drawTableRow(doc, [
          { value: r.equipmentCode ?? '—',  width: cols[0].width },
          { value: r.reportedAt ? new Date(r.reportedAt).toLocaleDateString('es-MX') : '—', width: cols[1].width },
          { value: r.urgency ?? '—',        width: cols[2].width },
          { value: r.status ?? '—',         width: cols[3].width },
          { value: r.title ?? '—',          width: cols[4].width },
        ], i % 2 === 0, urgent);
      });
    }

    // Firma
    doc.moveDown(2);
    const sigY = Math.min(doc.y, doc.page.height - 120);
    doc.moveTo(50, sigY).lineTo(200, sigY).strokeColor(COLOR.ink700).lineWidth(0.5).stroke();
    doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.ink700).text('Responsable de calidad del agua', 50, sigY + 4);
    doc.moveTo(350, sigY).lineTo(500, sigY).stroke();
    doc.text('Director médico / Responsable sanitario', 350, sigY + 4);

    return doc;
  }

  // ── Serologías ───────────────────────────────────────────────────────────────

  buildSerologyPdf(data: {
    generatedAt: string;
    total: number;
    expiringSoon: number;
    patients: {
      id: string; firstName: string; lastName: string; curp: string | null;
      hbvStatus: string | null; hbvDate: Date | null;
      hcvStatus: string | null; hcvDate: Date | null;
      hivStatus: string | null; hivDate: Date | null;
      expiringIn90: string[];
    }[];
    clinicName: string;
  }): PDFKit.PDFDocument {
    const doc = createDoc('Estado de Serologías');

    const genDate = new Date(data.generatedAt);
    drawHeader(doc, data.clinicName, 'Estado de Serologías',
      `Pacientes activos · Generado: ${genDate.toLocaleDateString('es-MX')} ${genDate.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`);

    statsRow(doc, [
      { label: 'Total pacientes activos', value: String(data.total)         },
      { label: 'Con serología por vencer', value: String(data.expiringSoon), color: data.expiringSoon > 0 ? COLOR.warning : COLOR.success },
    ]);

    drawSection(doc, 'Detalle de serologías por paciente');

    const cols = [
      { label: 'Paciente', width: 140 },
      { label: 'CURP',     width: 100 },
      { label: 'HBV',      width: 50  },
      { label: 'Fecha HBV',width: 70  },
      { label: 'HCV',      width: 50  },
      { label: 'Fecha HCV',width: 70  },
      { label: 'VIH',      width: 50  },
      { label: 'Fecha VIH',width: 70  },
    ];
    drawTableHeader(doc, cols);

    const fmtDate = (d: Date | null) => d ? new Date(d).toLocaleDateString('es-MX') : '—';

    data.patients.forEach((p, i) => {
      if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
      drawTableRow(doc, [
        { value: `${p.lastName}, ${p.firstName}`,  width: cols[0].width },
        { value: p.curp ?? '—',                    width: cols[1].width },
        { value: p.hbvStatus ?? '—',               width: cols[2].width },
        { value: fmtDate(p.hbvDate),               width: cols[3].width },
        { value: p.hcvStatus ?? '—',               width: cols[4].width },
        { value: fmtDate(p.hcvDate),               width: cols[5].width },
        { value: p.hivStatus ?? '—',               width: cols[6].width },
        { value: fmtDate(p.hivDate),               width: cols[7].width },
      ], i % 2 === 0, p.expiringIn90.length > 0);
    });

    if (data.expiringSoon > 0) {
      doc.moveDown(0.8);
      drawSection(doc, 'Pacientes con serologías por vencer (< 90 días)');
      data.patients
        .filter((p) => p.expiringIn90.length > 0)
        .forEach((p) => {
          doc.fontSize(7.5).font('Helvetica').fillColor(COLOR.warning)
             .text(`• ${p.firstName} ${p.lastName} — ${p.expiringIn90.join(', ')} por vencer`);
        });
    }

    return doc;
  }

  // ── Orden de Compra ───────────────────────────────────────────────────────────

  buildPurchaseOrderPdf(data: {
    folio: string;
    status: string;
    emittedAt: Date | string;
    expectedAt: Date | string | null;
    paymentTerms: string | null;
    notes: string | null;
    subtotal: number;
    taxAmount: number;
    total: number;
    supplier: {
      legalName: string;
      commercialName: string | null;
      rfc: string | null;
      contactName: string | null;
      phone: string | null;
      email: string | null;
    };
    items: {
      description: string;
      itemType: string;
      quantity: number;
      unitPrice: number;
      taxRate: number;
      discount: number;
      subtotal: number;
      total: number;
    }[];
    clinicName: string;
  }): PDFKit.PDFDocument {
    const STATUS_ES: Record<string, string> = {
      draft: 'Borrador', sent: 'Enviada', partial: 'Recepción parcial',
      received: 'Recibida', paid: 'Pagada', cancelled: 'Cancelada',
    };
    const TERMS_ES: Record<string, string> = {
      cash: 'Contado', net_15: 'Neto 15 días', net_30: 'Neto 30 días', net_60: 'Neto 60 días',
    };
    const fmt = (n: number) =>
      new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
    const fmtDate = (d: Date | string | null) =>
      d ? new Date(d).toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' }) : '—';

    const doc = createDoc(`Orden de Compra ${data.folio}`);

    drawHeader(
      doc,
      data.clinicName,
      'Orden de Compra',
      `Folio: ${data.folio}  ·  Emisión: ${fmtDate(data.emittedAt)}`,
    );

    // ── Bloque de información en dos columnas ───────────────────────────────────
    const infoY = doc.y;
    const half = (doc.page.width - 100) / 2;

    doc.fontSize(7).font('Helvetica-Bold').fillColor(COLOR.ink500).text('FOLIO', 50, infoY);
    doc.fontSize(11).font('Helvetica-Bold').fillColor(COLOR.ink900).text(data.folio, 50, infoY + 9);

    doc.fontSize(7).font('Helvetica-Bold').fillColor(COLOR.ink500).text('ESTADO', 50, infoY + 26);
    const statusColor = ['sent', 'partial', 'received', 'paid'].includes(data.status) ? COLOR.success : COLOR.brand;
    doc.fontSize(9).font('Helvetica-Bold').fillColor(statusColor)
       .text(STATUS_ES[data.status] ?? data.status, 50, infoY + 35);

    doc.fontSize(7).font('Helvetica-Bold').fillColor(COLOR.ink500)
       .text('ENTREGA ESPERADA', 50 + half, infoY);
    doc.fontSize(9).font('Helvetica').fillColor(COLOR.ink900)
       .text(fmtDate(data.expectedAt), 50 + half, infoY + 9);

    doc.fontSize(7).font('Helvetica-Bold').fillColor(COLOR.ink500)
       .text('TÉRMINOS DE PAGO', 50 + half, infoY + 26);
    doc.fontSize(9).font('Helvetica').fillColor(COLOR.ink900)
       .text(TERMS_ES[data.paymentTerms ?? ''] ?? (data.paymentTerms ?? '—'), 50 + half, infoY + 35);

    doc.y = infoY + 55;
    doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y)
       .strokeColor(COLOR.ink200).lineWidth(0.4).stroke();

    // ── Proveedor ───────────────────────────────────────────────────────────────
    drawSection(doc, 'Proveedor');

    const s = data.supplier;
    const supplierName = s.commercialName ? `${s.legalName} (${s.commercialName})` : s.legalName;
    doc.fontSize(9).font('Helvetica-Bold').fillColor(COLOR.ink900).text(supplierName);
    if (s.rfc) {
      doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700).text(`RFC: ${s.rfc}`);
    }
    const contact = [s.contactName, s.phone ? `Tel: ${s.phone}` : null, s.email].filter(Boolean).join('  ·  ');
    if (contact) {
      doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink500).text(contact);
    }

    // ── Conceptos ───────────────────────────────────────────────────────────────
    doc.moveDown(0.5);
    drawSection(doc, 'Conceptos');

    const cols = [
      { label: '#',          width: 22  },
      { label: 'Descripción',width: 182 },
      { label: 'Tipo',       width: 46  },
      { label: 'Cant.',      width: 36  },
      { label: 'P.U.',       width: 72  },
      { label: 'IVA %',      width: 38  },
      { label: 'Subtotal',   width: 62  },
      { label: 'Total',      width: 54  },
    ];
    drawTableHeader(doc, cols);

    const ITEM_TYPE: Record<string, string> = { medication: 'Medicamento', supply: 'Insumo', other: 'Otro' };

    data.items.forEach((it, i) => {
      if (doc.y > doc.page.height - 80) { doc.addPage(); drawTableHeader(doc, cols); }
      drawTableRow(doc, [
        { value: String(i + 1),                                          width: cols[0].width },
        { value: it.description,                                         width: cols[1].width },
        { value: ITEM_TYPE[it.itemType] ?? it.itemType,                 width: cols[2].width },
        { value: String(it.quantity),                                    width: cols[3].width },
        { value: fmt(Number(it.unitPrice)),                              width: cols[4].width },
        { value: `${Number(it.taxRate)}%`,                               width: cols[5].width },
        { value: fmt(Number(it.subtotal)),                               width: cols[6].width },
        { value: fmt(Number(it.total)),                                  width: cols[7].width },
      ], i % 2 === 0);
    });

    // ── Totales ─────────────────────────────────────────────────────────────────
    doc.moveDown(0.8);
    const totalsX = doc.page.width - 50 - 200;
    const totalsW = 200;
    const tY = doc.y;

    doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700)
       .text('Subtotal:', totalsX, tY, { width: 110, align: 'right' })
       .text(fmt(Number(data.subtotal)), totalsX + 110, tY, { width: 90, align: 'right' });

    doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700)
       .text('IVA 16%:', totalsX, tY + 14, { width: 110, align: 'right' })
       .text(fmt(Number(data.taxAmount)), totalsX + 110, tY + 14, { width: 90, align: 'right' });

    doc.moveTo(totalsX, tY + 28).lineTo(totalsX + totalsW, tY + 28)
       .strokeColor(COLOR.ink700).lineWidth(0.5).stroke();

    doc.rect(totalsX - 4, tY + 30, totalsW + 4, 20).fill(COLOR.brand);
    doc.fontSize(9).font('Helvetica-Bold').fillColor(COLOR.white)
       .text('TOTAL:', totalsX, tY + 35, { width: 110, align: 'right' })
       .text(fmt(Number(data.total)), totalsX + 110, tY + 35, { width: 90, align: 'right' });

    doc.y = tY + 58;

    // ── Notas ───────────────────────────────────────────────────────────────────
    if (data.notes) {
      doc.moveDown(0.5);
      drawSection(doc, 'Notas y condiciones especiales');
      doc.fontSize(8).font('Helvetica').fillColor(COLOR.ink700).text(data.notes, { lineGap: 2 });
    }

    // ── Firmas ──────────────────────────────────────────────────────────────────
    doc.moveDown(2.5);
    const sigY = Math.min(doc.y, doc.page.height - 100);
    doc.moveTo(50, sigY).lineTo(200, sigY).strokeColor(COLOR.ink500).lineWidth(0.5).stroke();
    doc.fontSize(7).font('Helvetica').fillColor(COLOR.ink700)
       .text('Elaboró / Autorizó', 50, sigY + 4);

    doc.moveTo(doc.page.width - 250, sigY).lineTo(doc.page.width - 50, sigY).stroke();
    doc.text('Recibió en almacén', doc.page.width - 250, sigY + 4);

    return doc;
  }
}
