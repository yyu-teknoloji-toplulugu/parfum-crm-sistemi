import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

const trimAndLowercase = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LoginDto {
  @ApiProperty({
    description: 'Personel e-posta adresi (küçük harfe normalize edilir).',
    example: 'personel@ornek.com',
    maxLength: 255,
  })
  @Transform(trimAndLowercase)
  @IsString({ message: 'E-posta metin olmalıdır.' })
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi giriniz.' })
  @MaxLength(255, { message: 'E-posta en fazla 255 karakter olabilir.' })
  email!: string;

  @ApiProperty({
    description: 'Personel parolası. (Üst sınır, aşırı uzun girdiyle hash maliyeti saldırısını engeller.)',
    format: 'password',
    minLength: 1,
    maxLength: 128,
  })
  @IsString({ message: 'Parola metin olmalıdır.' })
  @MinLength(1, { message: 'Parola boş olamaz.' })
  @MaxLength(128, { message: 'Parola en fazla 128 karakter olabilir.' })
  password!: string;
}
