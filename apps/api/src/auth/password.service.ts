import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * OWASP önerisi argon2id parametreleri (19 MiB bellek, 2 iterasyon, 1 paralellik).
 * apps/api/scripts/create-owner.ts aynı parametreleri kullanır; değiştirirsen orayı da güncelle.
 */
const ARGON2_COST = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const ARGON2_OPTIONS: argon2.HashOptions = { ...ARGON2_COST, type: argon2.argon2id };

@Injectable()
export class PasswordService {
  private dummyHashPromise?: Promise<string>;

  hash(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, ARGON2_OPTIONS);
  }

  /** Bozuk/uyumsuz özet gelirse hata fırlatmak yerine false döner. */
  async verify(passwordHash: string, plainPassword: string): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      return false;
    }
  }

  /** Parametreler güçlendirildiyse eski özet bir sonraki girişte yenilenir. */
  needsRehash(passwordHash: string): boolean {
    return argon2.needsRehash(passwordHash, ARGON2_COST);
  }

  /**
   * Kullanıcı bulunamadığında da gerçek bir doğrulama süresi harcanır; böylece yanıt
   * süresinden "bu e-posta kayıtlı mı" bilgisi sızmaz (timing attack koruması).
   */
  async burnVerificationTime(plainPassword: string): Promise<void> {
    this.dummyHashPromise ??= this.hash(`dummy-${Date.now()}-${Math.random()}`);
    await this.verify(await this.dummyHashPromise, plainPassword);
  }
}
