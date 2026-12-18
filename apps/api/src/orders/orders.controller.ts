import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/auth.interfaces';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderResponseDto, PaginatedOrdersResponseDto } from './dto/order-response.dto';
import { SearchOrdersQueryDto } from './dto/search-orders-query.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Geçerli bir personel oturumu (Bearer JWT) gerekli.' })
@Roles('OWNER', 'STAFF')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Atomik sipariş kaydı (OWNER & STAFF)',
    description:
      'Sipariş ve kalemleri tek veritabanı transaction\'ında oluşturur. İstemci yalnızca varyant ve adet ' +
      'gönderir; **birim fiyat, tutarlar ve stok durumu sunucuda hesaplanır**. Stok yetersizse varsayılan ' +
      'olarak `409` döner; `allowMissing: true` ile ilgili kalem **Eksik Ürün** (`MISSING`) olarak kaydedilir ' +
      've sipariş `MISSING_ITEM` durumuna geçer. Müşteri sayaçları (`lastOrderAt`, `totalOrdersCount`) ' +
      'aynı transaction içinde güncellenir. Satışı giren personel JWT\'den alınır.',
  })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    description: 'Geçersiz alan, mükerrer varyant, istemciden fiyat gönderimi veya indirim > ara toplam.',
  })
  @ApiNotFoundResponse({ description: 'Müşteri veya ürün varyantı bulunamadı.' })
  @ApiConflictResponse({ description: 'Stok yetersiz (allowMissing: false) veya ürün satışta değil.' })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<OrderResponseDto> {
    return this.ordersService.create(dto, user.id, request.ip);
  }

  // DİKKAT: `search`, `:id` rotasından ÖNCE tanımlanmalıdır; aksi halde "search" bir UUID olarak yorumlanır.
  @Get('search')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Çoklu filtreli sipariş arama motoru (OWNER & STAFF)',
    description:
      'Tüm filtreler birlikte (AND) uygulanır. `q`: müşteri adı (Türkçe karakter duyarsız), telefon son 4 hane / ' +
      'kısmi telefon veya D&P ürün kodu. `scentFamily`, `note` ve `ml` aynı sipariş kaleminde birlikte ' +
      'aranır. Telefonlar her zaman maskeli döner. Sorgular tamamen parametreli çalışır.',
  })
  @ApiOkResponse({ type: PaginatedOrdersResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz/zararlı sorgu parametresi veya tarih aralığı.' })
  search(@Query() query: SearchOrdersQueryDto): Promise<PaginatedOrdersResponseDto> {
    return this.ordersService.search(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Tekil sipariş ve kalem detayı (OWNER & STAFF)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Sipariş UUID kimliği' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz UUID formatı.' })
  @ApiNotFoundResponse({ description: 'Sipariş kaydı bulunamadı.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<OrderResponseDto> {
    return this.ordersService.findOne(id);
  }

  @Patch(':id/items/:itemId/deliver')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Eksik ürünü teslim et (OWNER & STAFF)',
    description:
      '`MISSING` kalemi `DELIVERED` yapar, stoğu atomik düşer ve siparişte başka eksik kalem kalmadıysa ' +
      'sipariş durumunu `COMPLETED` olarak günceller. Stok yetersizse `409` döner ve hiçbir değişiklik yapılmaz.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Sipariş UUID kimliği' })
  @ApiParam({ name: 'itemId', format: 'uuid', description: 'Sipariş kalemi UUID kimliği' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz UUID formatı.' })
  @ApiNotFoundResponse({ description: 'Sipariş veya bu siparişe ait kalem bulunamadı.' })
  @ApiConflictResponse({
    description: 'Kalem zaten teslim edilmiş, sipariş iptal/iade durumunda veya stok yetersiz.',
  })
  deliver(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<OrderResponseDto> {
    return this.ordersService.deliverMissingItem(id, itemId, user.id, request.ip);
  }
}
