import { Controller, Get, Post, Query, Body, StreamableFile } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProduces } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { PdfService } from './pdf.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

const CLINIC_NAME_FALLBACK = 'HemoCore Clínica';

// ─── Dashboards ───────────────────────────────────────────────────────────────

@ApiTags('dashboards')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private service: ReportsService) {}

  @Get('executive')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Dashboard ejecutivo: ingresos, pacientes, ocupación, deudores' })
  executive(@CurrentUser() u: JwtPayload) {
    return this.service.getExecutiveDashboard(u.clinicId);
  }

  @Get('clinical')
  @Roles('doctor', 'enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Dashboard clínico: sesiones del día, alertas, KPIs' })
  clinical(@CurrentUser() u: JwtPayload) {
    return this.service.getClinicalDashboard(u.clinicId);
  }

  @Get('operations')
  @ApiOperation({ summary: 'Dashboard operativo: sesiones en curso, pre-arranque, equipos' })
  operations(@CurrentUser() u: JwtPayload) {
    return this.service.getOperationsDashboard(u.clinicId);
  }

  @Get('inventory')
  @Roles('almacen', 'compras', 'admin_clinica')
  @ApiOperation({ summary: 'Dashboard inventario: stocks críticos, lotes por vencer, OC pendientes' })
  inventory(@CurrentUser() u: JwtPayload) {
    return this.service.getInventoryDashboard(u.clinicId);
  }
}

// ─── Reportes ─────────────────────────────────────────────────────────────────

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(
    private service: ReportsService,
    private pdf: PdfService,
  ) {}

  // ── JSON endpoints ────────────────────────────────────────────────────────────

  @Get('sessions')
  @ApiOperation({ summary: 'Reporte de sesiones por periodo' })
  sessions(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('patientId') patientId?: string,
  ) {
    return this.service.getSessionsReport(u.clinicId, from, to, patientId);
  }

  @Get('clinical-kpis')
  @Roles('doctor', 'admin_clinica')
  @ApiOperation({ summary: 'KPIs clínicos del periodo: Kt/V estimado, IDWG, % UF' })
  clinicalKpis(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.getClinicalKpis(u.clinicId, from, to);
  }

  @Get('financial')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Reporte financiero: ingresos, cobros, egresos, flujo neto' })
  financial(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.getFinancialReport(u.clinicId, from, to);
  }

  @Get('regulatory/nom-003')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Reporte regulatorio NOM-003: desinfecciones, presiones, mantenimiento, incidencias' })
  nom003(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.getNom003Report(u.clinicId, from, to);
  }

  @Get('serology-status')
  @Roles('doctor', 'enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Estado de serologías (HBV, HCV, VIH) de pacientes activos' })
  serology(@CurrentUser() u: JwtPayload) {
    return this.service.getSerologyReport(u.clinicId);
  }

  @Get('saved')
  @ApiOperation({ summary: 'Listar reportes guardados' })
  savedList(@CurrentUser() u: JwtPayload) {
    return this.service.listSavedReports(u.clinicId);
  }

  @Post('save')
  @ApiOperation({ summary: 'Guardar configuración de reporte con programación opcional' })
  save(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.saveReport(u.clinicId, u.sub, body);
  }

  // ── PDF endpoints ─────────────────────────────────────────────────────────────

  @Get('sessions/pdf')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar reporte de sesiones como PDF' })
  async sessionsPdf(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<StreamableFile> {
    const data = await this.service.getSessionsReport(u.clinicId, from, to);
    const doc = this.pdf.buildSessionsPdf({ ...data, clinicName: CLINIC_NAME_FALLBACK });
    return this.pdf.toStreamableFile(doc, `sesiones_${from}_${to}.pdf`);
  }

  @Get('clinical-kpis/pdf')
  @Roles('doctor', 'admin_clinica')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar KPIs clínicos como PDF' })
  async clinicalKpisPdf(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<StreamableFile> {
    const data = await this.service.getClinicalKpis(u.clinicId, from, to);
    const doc = this.pdf.buildKpisPdf({ ...data, clinicName: CLINIC_NAME_FALLBACK });
    return this.pdf.toStreamableFile(doc, `kpis_clinicos_${from}_${to}.pdf`);
  }

  @Get('financial/pdf')
  @Roles('contabilidad', 'admin_clinica')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar reporte financiero como PDF' })
  async financialPdf(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<StreamableFile> {
    const data = await this.service.getFinancialReport(u.clinicId, from, to);
    const doc = this.pdf.buildFinancialPdf({ ...data, clinicName: CLINIC_NAME_FALLBACK });
    return this.pdf.toStreamableFile(doc, `financiero_${from}_${to}.pdf`);
  }

  @Get('regulatory/nom-003/pdf')
  @Roles('admin_clinica', 'super_admin')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar reporte NOM-003 como PDF' })
  async nom003Pdf(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<StreamableFile> {
    const data = await this.service.getNom003Report(u.clinicId, from, to);
    const doc = this.pdf.buildNom003Pdf({ ...data, clinicName: CLINIC_NAME_FALLBACK });
    return this.pdf.toStreamableFile(doc, `NOM003_${from}_${to}.pdf`);
  }

  @Get('serology-status/pdf')
  @Roles('doctor', 'enfermeria', 'admin_clinica')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar estado de serologías como PDF' })
  async serologyPdf(@CurrentUser() u: JwtPayload): Promise<StreamableFile> {
    const data = await this.service.getSerologyReport(u.clinicId);
    const doc = this.pdf.buildSerologyPdf({ ...data, clinicName: CLINIC_NAME_FALLBACK });
    const today = new Date().toISOString().slice(0, 10);
    return this.pdf.toStreamableFile(doc, `serologias_${today}.pdf`);
  }
}
