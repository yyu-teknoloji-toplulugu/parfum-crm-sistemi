import { Injectable, Logger } from '@nestjs/common';
import { isIP } from 'node:net';
import { PrismaService } from '../prisma/prisma.service';

/** docs/crm-database.md 4.7: audit_logs.action olay kodları. */
export const AuditAction = {
  AUTH_LOGIN: 'AUTH_LOGIN',
  AUTH_LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  AUTH_LOGOUT: 'AUTH_LOGOUT',
  AUTH_REFRESH_REUSE: 'AUTH_REFRESH_REUSE',
  USER_CREATE: 'USER_CREATE',
  CUSTOMER_CREATE: 'CUSTOMER_CREATE',
  CUSTOMER_UPDATE: 'CUSTOMER_UPDATE',
  CUSTOMER_UNMASK_PHONE: 'CUSTOMER_UNMASK_PHONE',
  CUSTOMER_ANONYMIZE: 'CUSTOMER_ANONYMIZE',
  PRODUCT_CREATE: 'PRODUCT_CREATE',
  PRODUCT_UPDATE: 'PRODUCT_UPDATE',
  PRODUCT_DEACTIVATE: 'PRODUCT_DEACTIVATE',
  PRODUCT_VARIANT_CREATE: 'PRODUCT_VARIANT_CREATE',
  PRODUCT_VARIANT_UPDATE: 'PRODUCT_VARIANT_UPDATE',
  PRODUCT_VARIANT_DEACTIVATE: 'PRODUCT_VARIANT_DEACTIVATE',
  ORDER_CREATE: 'ORDER_CREATE',
  ORDER_COMPLETE_MISSING: 'ORDER_COMPLETE_MISSING',
} as const;

export type AuditActionCode = (typeof AuditAction)[keyof typeof AuditAction];

export type AuditMetadata = Record<string, string | number | boolean | null>;

export interface AuditRecordInput {
  action: AuditActionCode;
  entityType: string;
  actorUserId?: string | null;
  entityId?: string | null;
  /** KVKK: e-posta, ad-soyad, telefon, parola YAZILMAZ; yalnızca neden kodu gibi alanlar. */
  metadata?: AuditMetadata;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Denetim kaydı yazar. Kayıt hatası asıl işlemi (ör. giriş) bozmasın diye
   * hata yutulur; yalnızca genel bir uyarı loglanır (içerik loglanmaz).
   */
  async record(input: AuditRecordInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: input.action,
          entityType: input.entityType,
          actorUserId: input.actorUserId ?? null,
          entityId: input.entityId ?? null,
          metadata: input.metadata ?? {},
          ipAddress: input.ipAddress && isIP(input.ipAddress) !== 0 ? input.ipAddress : null,
        },
      });
    } catch {
      this.logger.warn(`Denetim kaydı yazılamadı (action=${input.action}).`);
    }
  }
}
