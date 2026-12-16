import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export const PHONE_REVEAL_REASONS = [
  'PHONE_CALL',
  'WHATSAPP_FOLLOWUP',
  'MISSING_ITEM_NOTICE',
  'ORDER_CONFIRMATION',
  'OTHER',
] as const;

export type PhoneRevealReason = (typeof PHONE_REVEAL_REASONS)[number];

export class RevealCustomerPhoneDto {
  @ApiPropertyOptional({
    description: 'KVKK denetim kaydına yazılacak açık telefon görüntüleme nedeni.',
    enum: [...PHONE_REVEAL_REASONS],
    example: 'WHATSAPP_FOLLOWUP',
    default: 'PHONE_CALL',
  })
  @IsOptional()
  @IsIn(PHONE_REVEAL_REASONS, { message: 'Geçersiz telefon görüntüleme nedeni.' })
  reason?: PhoneRevealReason;
}
