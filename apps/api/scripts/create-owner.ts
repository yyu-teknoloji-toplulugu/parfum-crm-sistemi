/**
 * İlk OWNER (Dükkan Sahibi) hesabını oluşturur.
 *
 * Kullanım (apps/api klasöründen):
 *   pnpm create-owner                       # e-posta, ad ve parolayı sorar (parola ekranda görünmez)
 *   pnpm create-owner --email=a@b.com --name="Ad Soyad"   # parolayı yine gizli sorar
 *
 * Etkileşimsiz kullanım için OWNER_EMAIL, OWNER_NAME ve OWNER_PASSWORD ortam değişkenleri
 * okunur. (Parolayı komut satırı argümanı olarak VERMEYİN; kabuk geçmişine yazılır.)
 *
 * .antigravityrules: Bu dosyada sabit parola, e-posta veya kişisel veri YOKTUR.
 * Not: Node 22'nin yerleşik TypeScript desteğiyle çalışır; bu yüzden `import` yerine
 * `require` kullanılır ve dosyada ES module sözdizimi bulunmaz.
 */

const fs: typeof import('node:fs') = require('node:fs');
const readline: typeof import('node:readline') = require('node:readline');
const { Writable }: typeof import('node:stream') = require('node:stream');
const argon2: typeof import('argon2') = require('argon2');
const { PrismaClient }: typeof import('@prisma/client') = require('@prisma/client');

// src/auth/password.service.ts ile AYNI parametreler (OWASP argon2id önerisi).
const ARGON2_OPTIONS: import('argon2').HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function loadEnvFiles(): void {
  // ConfigModule ile aynı öncelik: önce kök .env, sonra apps/api/.env (mevcut değişkenler ezilmez).
  for (const path of ['../../.env', '.env']) {
    if (fs.existsSync(path)) {
      process.loadEnvFile(path);
    }
  }
}

function readCliArgument(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

function ask(question: string, hidden: boolean): Promise<string> {
  return new Promise((resolve) => {
    let muted = false;
    const output = new Writable({
      write(chunk, _encoding, callback) {
        if (!muted) {
          process.stdout.write(chunk);
        }
        callback();
      },
    });
    const rl = readline.createInterface({ input: process.stdin, output, terminal: true });

    rl.question(question, (answer: string) => {
      rl.close();
      if (hidden) {
        process.stdout.write('\n');
      }
      resolve(answer);
    });
    muted = hidden;
  });
}

function fail(message: string): never {
  console.error(`HATA: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  loadEnvFiles();
  if (!process.env.DATABASE_URL) {
    fail('DATABASE_URL tanımlı değil (.env dosyasını kontrol edin).');
  }

  const email = (
    process.env.OWNER_EMAIL ?? readCliArgument('email') ?? (await ask('E-posta: ', false))
  )
    .trim()
    .toLowerCase();
  const fullName = (
    process.env.OWNER_NAME ?? readCliArgument('name') ?? (await ask('Ad Soyad: ', false))
  ).trim();

  let password = process.env.OWNER_PASSWORD;
  if (!password) {
    password = await ask(`Parola (${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} karakter): `, true);
    const confirmation = await ask('Parola (tekrar): ', true);
    if (password !== confirmation) {
      fail('Parolalar eşleşmiyor.');
    }
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 255) {
    fail('Geçerli bir e-posta adresi girin (en fazla 255 karakter).');
  }
  if (fullName.length < 1 || fullName.length > 120) {
    fail('Ad Soyad 1-120 karakter arasında olmalı.');
  }
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    fail(`Parola ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} karakter arasında olmalı.`);
  }

  const prisma = new PrismaClient({ log: ['error'] });
  try {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      fail('Bu e-posta ile kayıtlı bir kullanıcı zaten var; mevcut kayıt değiştirilmedi.');
    }

    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);

    const user = await prisma.$transaction(
      async (tx: import('@prisma/client').Prisma.TransactionClient) => {
      const created = await tx.user.create({
        data: { email, fullName, passwordHash, role: 'OWNER' },
        select: { id: true },
      });
      // KVKK: denetim kaydına e-posta/ad yazılmaz.
      await tx.auditLog.create({
        data: {
          action: 'USER_CREATE',
          entityType: 'user',
          entityId: created.id,
          metadata: { role: 'OWNER', source: 'create-owner-script' },
        },
      });
      return created;
    });

    console.log(`OWNER hesabı oluşturuldu. Kullanıcı ID: ${user.id}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Hata ayrıntısı (bağlantı adresi vb.) basılmaz; yalnızca türü.
  console.error(`HATA: İşlem tamamlanamadı (${error instanceof Error ? error.name : 'bilinmeyen'}).`);
  process.exit(1);
});
