import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthResponse } from '@parfum-crm/shared';
import { Public } from '../auth/decorators/public.decorator';

@Public()
@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'API servis sağlık kontrolü' })
  @ApiOkResponse({ description: 'Servis sağlıklı çalışıyor' })
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'parfum-crm-api',
      timestamp: new Date().toISOString(),
    };
  }
}
