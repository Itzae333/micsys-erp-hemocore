import { Module } from '@nestjs/common';
import { PortalService } from './portal.service';
import { PortalAuthController, PortalMeController } from './portal.controller';

@Module({
  providers: [PortalService],
  controllers: [PortalAuthController, PortalMeController],
  exports: [PortalService],
})
export class PortalModule {}
