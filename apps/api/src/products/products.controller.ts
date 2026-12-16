import {
  Body,
  Controller,
  Delete,
  Get,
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
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
  ProductVariantResponseDto,
} from './dto/product-response.dto';
import { CreateProductVariantDto, UpdateProductVariantDto } from './dto/product-variant.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Geçerli bir personel oturumu (Bearer JWT) gerekli.' })
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'D&P parfüm kataloğu listeleme ve filtreleme (OWNER & STAFF)',
    description:
      '204 ürünlü D&P parfüm kataloğunu (`U-` kodları, koku ailesi, üst/orta/baz notalar ve ' +
      '`50cc` / `55cc` / `100cc` varyantlarıyla) sayfalı döndürür. Kasa sipariş ekranında tüm kataloğu ' +
      'tek istekte çekmek için `limit=250` kullanılabilir.',
  })
  @ApiOkResponse({ type: PaginatedProductsResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz filtre veya sayfalama parametresi.' })
  findAll(
    @Query() query: ListProductsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAll(query, user.role);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Tekil D&P parfüm ve varyantları detayı (OWNER & STAFF)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz UUID formatı.' })
  @ApiNotFoundResponse({ description: 'Ürün kaydı bulunamadı.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.productsService.findOne(id, user.role);
  }

  @Post()
  @Roles('OWNER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Yeni D&P parfüm ürünü ve varyantlarını oluştur (Yalnızca OWNER)',
    description:
      'Yeni bir D&P kodunu (`A10`, `U-M5` vb.) ve başlangıç şişe varyantlarını (`50cc` / `55cc` / `100cc`) ' +
      'atomik olarak ekler. PostgreSQL trigger ile `all_notes_normalized` otomatik güncellenir.',
  })
  @ApiCreatedResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz ürün kodu, koku ailesi veya varyant bilgisi.' })
  @ApiConflictResponse({ description: 'Bu D&P kodu ve cinsiyet kategorisinde ürün zaten mevcut.' })
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductResponseDto> {
    return this.productsService.create(dto, user.id, request.ip);
  }

  @Patch(':id')
  @Roles('OWNER')
  @ApiOperation({
    summary: 'D&P parfüm ürün bilgilerini ve koku notalarını güncelle (Yalnızca OWNER)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz alan veya boş güncelleme isteği.' })
  @ApiNotFoundResponse({ description: 'Ürün kaydı bulunamadı.' })
  @ApiConflictResponse({ description: 'Aynı kod ve cinsiyette başka bir ürün mevcut.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductResponseDto> {
    return this.productsService.update(id, dto, user.id, request.ip);
  }

  @Delete(':id')
  @Roles('OWNER')
  @ApiOperation({
    summary: 'D&P parfüm ürününü ve varyantlarını pasife al (Yalnızca OWNER)',
    description:
      'Geçmiş sipariş kalemlerinin bozulmaması için fiziksel silme yapılmaz; ürün ve bağlı tüm ' +
      'varyantları `isActive = false` olarak pasife alınır.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ description: 'Ürün kaydı bulunamadı.' })
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductResponseDto> {
    return this.productsService.deactivate(id, user.id, request.ip);
  }

  @Post(':id/variants')
  @Roles('OWNER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Ürüne yeni hacim/ambalaj varyantı (50/55/100cc) ekle (Yalnızca OWNER)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiCreatedResponse({ type: ProductVariantResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz hacim (yalnızca 50, 55, 100) veya fiyat.' })
  @ApiNotFoundResponse({ description: 'Ürün kaydı bulunamadı.' })
  @ApiConflictResponse({ description: 'Aynı hacim/ambalaj varyantı veya SKU zaten mevcut.' })
  addVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateProductVariantDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductVariantResponseDto> {
    return this.productsService.addVariant(id, dto, user.id, request.ip);
  }

  @Patch(':id/variants/:variantId')
  @Roles('OWNER')
  @ApiOperation({
    summary: 'Varyant birim fiyatını, anlık stoğunu veya aktifliğini güncelle (Yalnızca OWNER)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiParam({ name: 'variantId', format: 'uuid', description: 'Varyant UUID kimliği' })
  @ApiOkResponse({ type: ProductVariantResponseDto })
  @ApiBadRequestResponse({ description: 'Geçersiz fiyat/stok alanı veya boş güncelleme isteği.' })
  @ApiNotFoundResponse({ description: 'Bu ürüne ait varyant bulunamadı.' })
  @ApiConflictResponse({ description: 'Belirtilen SKU başka bir varyantta kullanımda.' })
  updateVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() dto: UpdateProductVariantDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductVariantResponseDto> {
    return this.productsService.updateVariant(id, variantId, dto, user.id, request.ip);
  }

  @Delete(':id/variants/:variantId')
  @Roles('OWNER')
  @ApiOperation({
    summary: 'Ürün varyantını pasife al (Yalnızca OWNER)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Ürün UUID kimliği' })
  @ApiParam({ name: 'variantId', format: 'uuid', description: 'Varyant UUID kimliği' })
  @ApiOkResponse({ type: ProductVariantResponseDto })
  @ApiNotFoundResponse({ description: 'Bu ürüne ait varyant bulunamadı.' })
  deactivateVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ): Promise<ProductVariantResponseDto> {
    return this.productsService.deactivateVariant(id, variantId, user.id, request.ip);
  }
}
