import { Controller, Get, Header, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { CustomerTimelineResponseDto } from './dto/order-response.dto';
import { OrdersService } from './orders.service';

/**
 * `/customers/:id/timeline` rotası bu modülde tutulur; böylece CustomersModule ile
 * OrdersModule arasında döngüsel bağımlılık oluşmaz.
 */
@ApiTags('Orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Geçerli bir personel oturumu (Bearer JWT) gerekli.' })
@Roles('OWNER', 'STAFF')
@Controller('customers')
export class CustomerTimelineController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get(':id/timeline')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Müşteri sipariş zaman çizelgesi (OWNER & STAFF)',
    description:
      'Müşterinin tüm geçmiş siparişlerini ve kalem detaylarını **en yeniden eskiye** sayfalı döndürür. ' +
      'Telefon her zaman maskelidir. Var olmayan veya anonimleştirilmiş müşteri için `404` döner.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Müşteri UUID kimliği' })
  @ApiOkResponse({ type: CustomerTimelineResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz UUID veya sayfalama parametresi.' })
  @ApiNotFoundResponse({ description: 'Müşteri kaydı bulunamadı.' })
  getTimeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<CustomerTimelineResponseDto> {
    return this.ordersService.getCustomerTimeline(id, query);
  }
}
