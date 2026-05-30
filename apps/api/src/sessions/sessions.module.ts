import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { NursingService } from './nursing.service';
import { SessionsController } from './sessions.controller';
import { AuditModule } from '../audit/audit.module';
import { TemplatesModule } from '../templates/templates.module';

@Module({
  imports: [AuditModule, TemplatesModule],
  providers: [SessionsService, NursingService],
  controllers: [SessionsController],
  exports: [SessionsService],
})
export class SessionsModule {}
