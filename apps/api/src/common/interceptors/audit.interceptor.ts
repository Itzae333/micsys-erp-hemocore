import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from '../../audit/audit.service';
import type { JwtPayload } from '@hemocore/shared';

// Solo mutaciones — GETs no se loguean para no generar ruido en la bitácora
const METHOD_TO_ACTION: Record<string, string> = {
  POST:   'CREATE',
  PATCH:  'UPDATE',
  PUT:    'UPDATE',
  DELETE: 'DELETE',
};

// Primer segmento del path → nombre de entidad en el log
const ENTITY_MAP: Record<string, string> = {
  patients:         'Patient',
  sessions:         'Session',
  'nursing-records':'NursingRecord',
  medications:      'Medication',
  studies:          'Study',
  'study-orders':   'StudyOrder',
  templates:        'ClinicalTemplate',
  stations:         'DialysisStation',
  inventory:        'Inventory',
  maintenance:      'Equipment',
  purchasing:       'PurchaseOrder',
  billing:          'CfdiDocument',
  users:            'User',
  'audit-logs':     'AuditLog',
  system:           'SystemSetting',
  reports:          'Report',
  portal:           'PatientPortal',
  notifications:    'Notification',
};

function resolveEntity(url: string): string {
  const segment = url.replace(/\?.*/, '').split('/').filter(Boolean)[0] ?? 'unknown';
  return ENTITY_MAP[segment] ?? segment;
}

type AppRequest = {
  method: string;
  url: string;
  params?: Record<string, string>;
  user?: JwtPayload;
  ip: string;
  headers: Record<string, string | string[] | undefined>;
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AppRequest>();

    const action = METHOD_TO_ACTION[req.method];
    if (!action) return next.handle();          // no loguear GETs
    if (!req.user) return next.handle();        // solo peticiones autenticadas

    const entity   = resolveEntity(req.url);
    const entityId = req.params?.id ?? 'bulk';
    const rawIp    = req.headers['x-forwarded-for'] ?? req.ip ?? 'unknown';
    const ip       = Array.isArray(rawIp) ? rawIp[0] : (rawIp as string).split(',')[0].trim();
    const ua       = (req.headers['user-agent'] as string | undefined) ?? '';

    return next.handle().pipe(
      tap((responseBody) => {
        // Fire-and-forget: el fallo de auditoría nunca debe bloquear la respuesta principal
        this.audit
          .log({
            clinicId:  req.user!.clinicId,
            userId:    req.user!.sub,
            entity,
            entityId,
            action,
            after:     responseBody as object | undefined,
            ipAddress: ip,
            userAgent: ua,
          })
          .catch(() => { /* silencioso — no interrumpir la operación principal */ });
      }),
    );
  }
}
