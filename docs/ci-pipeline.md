# D&P Perfumum CRM — GitHub Actions CI Pipeline Dokümanı

Bu doküman, repoda her Pull Request (`pull_request -> main`) ve `main` birleştirmesinde (`push -> main`) otomatik çalışan **GitHub Actions CI Pipeline** mimarisini, KVKK/güvenlik kontrollerini ve geliştiricilerin PR açmadan önce yerelde çalıştırması gereken doğrulama adımlarını açıklar.

## 1. Pipeline Dosyaları

- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): Ana CI iş akışı (`pull_request`, `push` → `main` ve manuel `workflow_dispatch`).
- [`.github/actions/setup-workspace/action.yml`](../.github/actions/setup-workspace/action.yml): `pnpm`, `Node.js 22` (pnpm önbellekli) ve `pnpm install --frozen-lockfile` adımlarını tek sorumlulukla yöneten ortak composite action.
- [`.gitleaks.toml`](../.gitleaks.toml): Gitleaks gizli anahtar tarama yapılandırması (yalnızca açık örnek/CI yer tutucularına allowlist verir).

## 2. CI İşleri (Jobs)

Tüm doğrulama işleri paralel çalışır ve her biri `permissions: contents: read` (en az yetki ilkesi) ile `timeout-minutes` sınırına tabidir.

| Job | Görünen Ad (Status Check) | Kapsam |
| --- | --- | --- |
| `secret-scan` | **Secret Scan & KVKK Guard** | Git takibinde yasaklı dosya kontrolü + SHA-256 doğrulamalı Gitleaks OSS CLI (`git` ve `dir`, `--redact`) |
| `prisma-validate` | **Prisma Validate** | `apps/api/prisma/schema.prisma` şemasının `pnpm prisma:validate` ile doğrulanması |
| `lint` | **Lint** | `apps/web`, `apps/api` ve `packages/shared` için `pnpm lint` |
| `typecheck` | **Typecheck** | `pnpm prisma:generate` ardından tüm monorepo için `pnpm typecheck` |
| `build` | **Build** | `pnpm prisma:generate` ardından tüm uygulama ve paketler için `pnpm build` |
| `ci-gate` | **CI Pipeline Gate** | Yukarıdaki 5 işin tamamının `success` olduğunu doğrulayan özet kapı kontrolü |

## 3. KVKK ve Güvenlik Kontrolleri (`.antigravityrules`)

1. **Yasaklı Dosya Koruması (`secret-scan`):**
   - `.env` ve `.env.*` dosyaları (yalnızca `.env.example` hariç),
   - Veritabanı ve yedek dosyaları (`*.sqlite`, `*.sqlite3`, `*.db`, `*.dump`, `*.sql.bak`, `*.sql.gz`, `*.bak`, `*.enc`, `*.gpg`, `backups/`),
   - Özel anahtar/sertifika dosyaları (`*.pem`, `*.key`, `*.p12`, `*.pfx`)
   repoda takip ediliyorsa CI anında başarısız olur.
2. **Gizli Anahtar Taraması (Gitleaks):**
   - Gitleaks `v8.30.1` arşivi indirilip resmi **SHA-256 checksum** ile doğrulandıktan sonra çalıştırılır.
   - Çıktılar `--redact` bayrağıyla maskelenir; CI loglarına hiçbir gizli değer veya müşteri verisi yazılmaz.
3. **Eşzamanlılık (`concurrency`):**
   - Aynı PR'a art arda push yapıldığında eski koşu iptal edilir; `main` branch'indeki koşular hiçbir zaman yarıda kesilmez.

## 4. PR Açmadan Önce Yerel Doğrulama Komutları

Geliştiriciler PR açmadan önce repo kök dizininde aşağıdaki komutların tamamının yeşil geçtiğini doğrulamalıdır:

```bash
pnpm prisma:validate
pnpm prisma:generate
pnpm lint
pnpm typecheck
pnpm build
```

## 5. Branch Protection İçin Önerilen Zorunlu Kontroller

`main` branch'inde Branch Protection / Ruleset yapılandırılırken aşağıdaki kontrollerden **CI Pipeline Gate** (veya doğrudan 5 temel kontrolün tamamı) zorunlu tutulabilir:

- `CI Pipeline Gate` *(tüm 5 kontrolü kapsayan tek özet kapı)*
- Veya tek tek: `Secret Scan & KVKK Guard`, `Prisma Validate`, `Lint`, `Typecheck`, `Build`
