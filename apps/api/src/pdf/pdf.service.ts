import { Injectable, Logger } from '@nestjs/common';
import { buildSessionPdfHtml } from './pdf-template';
import type { Session } from '@hemocore/database';

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  async generateSessionPdf(session: Session & { patient: any; station?: any; nursingRecord?: any; clinic?: any }): Promise<Buffer> {
    const html = buildSessionPdfHtml({
      folio: session.folio,
      clinicName: session.clinic?.name ?? 'HemoCore',
      clinicAddress: session.clinic?.address,
      clinicPhone: session.clinic?.phone,
      patientName: `${session.patient.firstName} ${session.patient.lastName}`,
      patientCurp: session.patient.curp,
      patientBirth: session.patient.birthDate
        ? new Date(session.patient.birthDate).toLocaleDateString('es-MX')
        : undefined,
      sessionDate: new Date(session.scheduledAt).toLocaleDateString('es-MX', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
      }),
      sessionStart: session.startedAt
        ? new Date(session.startedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
        : undefined,
      sessionEnd: session.endedAt
        ? new Date(session.endedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
        : undefined,
      stationName: session.station?.name,
      weightPre: session.weightPreKg ? Number(session.weightPreKg) : undefined,
      weightPost: session.weightPostKg ? Number(session.weightPostKg) : undefined,
      dryWeight: session.patient.dryWeightKg ? Number(session.patient.dryWeightKg) : undefined,
      ufProgrammed: session.ufProgrammedMl ?? undefined,
      ufAchieved: session.ufAchievedMl ?? undefined,
      data: (session.data ?? {}) as Record<string, unknown>,
      signatureHash: session.nursingRecord?.signatureHash,
      signatureUrl: session.nursingRecord?.signatureUrl,
      generatedAt: new Date().toLocaleString('es-MX'),
    });

    return this.renderHtmlToPdf(html);
  }

  private async renderHtmlToPdf(html: string): Promise<Buffer> {
    try {
      // Intenta usar Puppeteer si está disponible
      const puppeteer = await import('puppeteer').catch(() => null);
      if (puppeteer) {
        const browser = await puppeteer.default.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdf = await page.pdf({ format: 'Letter', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
        await browser.close();
        return Buffer.from(pdf);
      }
    } catch (e) {
      this.logger.warn('Puppeteer no disponible — devolviendo HTML como fallback');
    }

    // Fallback: devolver el HTML codificado (en producción usar siempre Puppeteer)
    return Buffer.from(html, 'utf-8');
  }
}
