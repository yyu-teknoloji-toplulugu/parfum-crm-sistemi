import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { CustomerTimelineController } from './customer-timeline.controller';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuditModule],
  controllers: [OrdersController, CustomerTimelineController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
