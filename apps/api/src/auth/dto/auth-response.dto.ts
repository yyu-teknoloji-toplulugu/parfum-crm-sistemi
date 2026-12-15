import { ApiProperty } from '@nestjs/swagger';
import { USER_ROLES, type UserRole } from '@parfum-crm/shared';

/** Parola veya token özeti içermeyen, dışarıya açılabilir kullanıcı görünümü. */
export class AuthUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Ad Soyad' })
  fullName!: string;

  @ApiProperty({ example: 'personel@ornek.com' })
  email!: string;

  @ApiProperty({
    enum: [...USER_ROLES],
    enumName: 'UserRole',
    description: 'OWNER: Dükkan Sahibi, STAFF: Kasa/Satış',
  })
  role!: UserRole;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLoginAt!: Date | null;
}

export class AuthSessionResponseDto {
  @ApiProperty({
    description: 'Kısa ömürlü JWT. Authorization: Bearer <token> başlığıyla gönderilir; bellekte tutulmalıdır.',
  })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ description: 'Access token ömrü (saniye).', example: 900 })
  expiresIn!: number;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}
