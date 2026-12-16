import {
  Body,
  Controller,
  Delete,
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
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import {
  AnonymizeCustomerResponseDto,
  CustomerDetailResponseDto,
  CustomerListItemDto,
  PaginatedCustomersResponseDto,
  RevealCustomerPhoneResponseDto,
} from './dto/customer-response.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { RevealCustomerPhoneDto } from './dto/reveal-phone.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@ApiTags('Customers')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Geçerli bir personel oturumu (Bearer JWT) gerekli.' })
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Yeni müşteri kartı oluştur (OWNER & STAFF)',
    description:
      'Telefon numarasını KVKK uyumlu kanonik `05xxxxxxxxx` formatına normalize eder. ' +
      'Yanıtta açık telefon dönmez (`maskedPhone` döner) ve `CUSTOMER_CREATE` denetim kaydı oluşturulur.',
  })
  @ApiCreatedResponse({ type: CustomerListItemDto })
  @ApiBadRequestResponse({ description: 'Geçersiz telefon veya form alanı.' })
  @ApiConflictResponse({ description: 'Bu telefon numarasıyla kayıtlı aktif bir müşteri zaten mevcut.' })
  create(
    @Body() dto: CreateCustomerDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<CustomerListItemDto> {
    return this.customersService.create(dto, user.id, request.ip);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Müşteri listeleme ve kasa hızlı arama (OWNER & STAFF)',
    description:
      'Son 4 hane telefon (`5432`), kısmi telefon, Türkçe karakter duyarsız ad-soyad (`oguz` -> `Oğuz`), ' +
      'iletişim kanalı, tercih edilen koku ailesi/notası, satın alınan D&P kodu (`A10`), pasif gün (`90`) ' +
      've eksik ürün durumuna göre sayfalı arama yapar. Tüm telefonlar maskeli döner.',
  })
  @ApiOkResponse({ type: PaginatedCustomersResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz sorgu veya sayfalama parametresi.' })
  findAll(@Query() query: ListCustomersQueryDto): Promise<PaginatedCustomersResponseDto> {
    return this.customersService.findAll(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Tekil müşteri detayı ve son siparişler zaman çizelgesi özeti (OWNER & STAFF)',
    description:
      'Müşterinin koku profilini, maskeli telefonunu, en çok tercih ettiği koku ailelerini ve ' +
      'son 5 siparişinin kalem detaylı özetini döndürür.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Müşteri UUID kimliği' })
  @ApiOkResponse({ type: CustomerDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz UUID formatı.' })
  @ApiNotFoundResponse({ description: 'Müşteri kaydı bulunamadı.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CustomerDetailResponseDto> {
    return this.customersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Müşteri kartını güncelle (OWNER & STAFF)',
    description:
      'Müşteri iletişim bilgilerini, tercih ettiği koku ailelerini/notalarını ve servis notunu günceller. ' +
      '`CUSTOMER_UPDATE` denetim kaydına yalnızca değişen alan adları yazılır (PII yazılmaz).',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Müşteri UUID kimliği' })
  @ApiOkResponse({ type: CustomerListItemDto })
  @ApiBadRequestResponse({ description: 'Geçersiz alan veya boş güncelleme isteği.' })
  @ApiNotFoundResponse({ description: 'Müşteri kaydı bulunamadı.' })
  @ApiConflictResponse({ description: 'Bu telefon numarasıyla kayıtlı başka bir aktif müşteri mevcut.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<CustomerListItemDto> {
    return this.customersService.update(id, dto, user.id, request.ip);
  }

  @Post(':id/reveal-phone')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Açık telefon numarasını kontrollü görüntüle (KVKK Audit Log üretir)',
    description:
      'Müşteri kartındaki `[Göster]` aksiyonu içindir. Açık telefonu `05xxxxxxxxx` formatında döndürür ' +
      've her çağrıda `audit_logs` tablosuna `CUSTOMER_UNMASK_PHONE` kaydı düşer.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Müşteri UUID kimliği' })
  @ApiOkResponse({ type: RevealCustomerPhoneResponseDto })
  @ApiNotFoundResponse({ description: 'Müşteri kaydı bulunamadı.' })
  revealPhone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevealCustomerPhoneDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<RevealCustomerPhoneResponseDto> {
    return this.customersService.revealPhone(id, dto.reason ?? 'PHONE_CALL', user.id, request.ip);
  }

  @Delete(':id')
  @Roles('OWNER')
  @ApiOperation({
    summary: 'KVKK Madde 7 müşteri anonimleştirme / silme (Yalnızca OWNER)',
    description:
      'Geçmiş muhasebe tutarlılığını bozmadan müşterinin ad, telefon ve kişisel notlarını tek transaction ' +
      'içinde anonimleştirir (`Anonim Müşteri`, `deleted_at = NOW()`) ve `CUSTOMER_ANONYMIZE` kaydı oluşturur.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Müşteri UUID kimliği' })
  @ApiOkResponse({ type: AnonymizeCustomerResponseDto })
  @ApiNotFoundResponse({ description: 'Müşteri kaydı bulunamadı.' })
  anonymize(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<AnonymizeCustomerResponseDto> {
    return this.customersService.anonymize(id, user.id, request.ip);
  }
}
