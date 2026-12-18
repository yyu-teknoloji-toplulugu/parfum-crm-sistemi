/**
 * D&P Perfumum CRM — Otomatik Güvenlik ve .antigravityrules Denetim Betiği (#21)
 *
 * Kullanım (apps/api klasöründen):
 *   pnpm security:audit
 *   pnpm security:audit -- --url=http://localhost:4000/api
 *
 * Not: Node 22 yerel TypeScript desteğiyle çalışır (yalnızca CommonJS `require`).
 */

const fsAudit: typeof import('node:fs') = require('node:fs');
const pathAudit: typeof import('node:path') = require('node:path');

interface AuditCheckResult {
  name: string;
  passed: boolean;
  details: string;
}

const REPO_ROOT = pathAudit.resolve(__dirname, '../../..');
const API_SRC_DIR = pathAudit.join(REPO_ROOT, 'apps/api/src');
const WEB_SRC_DIR = pathAudit.join(REPO_ROOT, 'apps/web/src');

function collectTsFiles(dir: string): string[] {
  if (!fsAudit.existsSync(dir)) {
    return [];
  }
  const files: string[] = [];
  for (const entry of fsAudit.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = pathAudit.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      files.push(fullPath);
    }
  }
  return files;
}

function scanPattern(files: string[], pattern: RegExp): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const content = fsAudit.readFileSync(file, 'utf8');
    if (pattern.test(content)) {
      hits.push(pathAudit.relative(REPO_ROOT, file));
    }
  }
  return hits;
}

function runStaticAudit(): AuditCheckResult[] {
  const apiFiles = collectTsFiles(API_SRC_DIR);
  const webFiles = collectTsFiles(WEB_SRC_DIR);
  const results: AuditCheckResult[] = [];

  const unsafeRawHits = scanPattern(apiFiles, /\$(queryRawUnsafe|executeRawUnsafe)\b/);
  results.push({
    name: 'SQLi Guard ($queryRawUnsafe / $executeRawUnsafe yasagi)',
    passed: unsafeRawHits.length === 0,
    details:
      unsafeRawHits.length === 0
        ? 'Ham güvensiz SQL çağrısı bulunmadı.'
        : `Tespit edilen dosyalar: ${unsafeRawHits.join(', ')}`,
  });

  const consoleHits = scanPattern(apiFiles, /\bconsole\.(log|debug|info|warn|error)\b/);
  results.push({
    name: 'KVKK Log Guard (apps/api/src içinde console.* yasagi)',
    passed: consoleHits.length === 0,
    details:
      consoleHits.length === 0
        ? 'apps/api/src içinde console.* çağrısı yok.'
        : `Tespit edilen dosyalar: ${consoleHits.join(', ')}`,
  });

  const xssHits = scanPattern(webFiles, /\bdangerouslySetInnerHTML\b/);
  results.push({
    name: 'XSS Guard (apps/web/src içinde dangerouslySetInnerHTML yasagi)',
    passed: xssHits.length === 0,
    details:
      xssHits.length === 0
        ? 'dangerouslySetInnerHTML kullanımı yok.'
        : `Tespit edilen dosyalar: ${xssHits.join(', ')}`,
  });

  const webStorageHits = scanPattern(
    webFiles,
    /\b(localStorage|sessionStorage)\b|document\.cookie/,
  );
  results.push({
    name: 'Token Depolama Guard (apps/web/src içinde localStorage/sessionStorage yasagi)',
    passed: webStorageHits.length === 0,
    details:
      webStorageHits.length === 0
        ? 'Tarayıcı kalıcı depolama/cookie erişimi yok (yalnızca bellek içi token).'
        : `Tespit edilen dosyalar: ${webStorageHits.join(', ')}`,
  });

  const apiClientPath = pathAudit.join(WEB_SRC_DIR, 'lib/api-client.ts');
  const apiClientContent = fsAudit.existsSync(apiClientPath)
    ? fsAudit.readFileSync(apiClientPath, 'utf8')
    : '';
  const hasSecureApiClient =
    apiClientContent.includes("credentials: 'include'") &&
    apiClientContent.includes(".replace(/\\/api$");
  results.push({
    name: 'Web API İstemci Guard (credentials: include & /api normalizasyonu)',
    passed: hasSecureApiClient,
    details: hasSecureApiClient
      ? 'HttpOnly cookie gönderimi ve NEXT_PUBLIC_API_URL /api normalizasyonu aktif.'
      : 'api-client.ts içinde credentials: include veya /api normalizasyonu eksik.',
  });

  const customersCtrlPath = pathAudit.join(API_SRC_DIR, 'customers/customers.controller.ts');
  const productsCtrlPath = pathAudit.join(API_SRC_DIR, 'products/products.controller.ts');
  const customersCtrl = fsAudit.existsSync(customersCtrlPath)
    ? fsAudit.readFileSync(customersCtrlPath, 'utf8')
    : '';
  const productsCtrl = fsAudit.existsSync(productsCtrlPath)
    ? fsAudit.readFileSync(productsCtrlPath, 'utf8')
    : '';
  const hasCrudGuards =
    customersCtrl.includes('ParseUUIDPipe') &&
    customersCtrl.includes("@Roles('OWNER')") &&
    productsCtrl.includes('ParseUUIDPipe') &&
    productsCtrl.includes("@Roles('OWNER')");
  results.push({
    name: 'CRUD Controller Guard (ParseUUIDPipe & OWNER RBAC)',
    passed: hasCrudGuards,
    details: hasCrudGuards
      ? 'Customers ve Products controller uç noktalarında ParseUUIDPipe ve @Roles(OWNER) aktif.'
      : 'Customers veya Products controller üzerinde eksik ParseUUIDPipe / @Roles(OWNER).',
  });

  const appModulePath = pathAudit.join(API_SRC_DIR, 'app.module.ts');
  const appModuleContent = fsAudit.existsSync(appModulePath)
    ? fsAudit.readFileSync(appModulePath, 'utf8')
    : '';
  const hasGlobalGuards =
    appModuleContent.includes('JwtAuthGuard') &&
    appModuleContent.includes('RolesGuard') &&
    appModuleContent.includes('ThrottlerGuard');
  results.push({
    name: 'Global Guard Zinciri (Throttler + JwtAuth + Roles)',
    passed: hasGlobalGuards,
    details: hasGlobalGuards
      ? 'Tüm global guardlar AppModule üzerinde kayıtlı.'
      : 'AppModule üzerinde eksik global guard tespit edildi.',
  });

  const codeownersExists = fsAudit.existsSync(pathAudit.join(REPO_ROOT, '.github/CODEOWNERS'));
  const rulesExist = fsAudit.existsSync(pathAudit.join(REPO_ROOT, '.antigravityrules'));
  results.push({
    name: 'Yönetişim Dosyaları (.antigravityrules & CODEOWNERS)',
    passed: codeownersExists && rulesExist,
    details:
      codeownersExists && rulesExist
        ? 'Her iki yönetişim dosyası mevcut.'
        : 'Eksik yönetişim dosyası tespit edildi.',
  });

  return results;
}

async function runLiveApiAudit(baseUrl: string): Promise<AuditCheckResult[]> {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const results: AuditCheckResult[] = [];

  const [meRes, customersRes, productsRes] = await Promise.all([
    fetch(`${normalizedBase}/auth/me`),
    fetch(`${normalizedBase}/customers`),
    fetch(`${normalizedBase}/products`),
  ]);
  results.push({
    name: 'Canlı API: Token olmadan korumalı uç noktalar -> 401',
    passed: meRes.status === 401 && customersRes.status === 401 && productsRes.status === 401,
    details: `HTTP /auth/me=${meRes.status}, /customers=${customersRes.status}, /products=${productsRes.status}`,
  });

  const badLoginRes = await fetch(`${normalizedBase}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'secret-test-value' }),
  });
  const badLoginBody = await badLoginRes.text();
  const leaksPassword = badLoginBody.includes('secret-test-value');
  results.push({
    name: 'Canlı API: Geçersiz DTO -> 400 & parola yansıtılmaz',
    passed: badLoginRes.status === 400 && !leaksPassword,
    details: `HTTP ${badLoginRes.status}, parola yansıtma=${String(leaksPassword)}`,
  });

  const hasPoweredBy = meRes.headers.has('x-powered-by');
  results.push({
    name: 'Canlı API: Helmet & X-Powered-By gizleme',
    passed: !hasPoweredBy,
    details: `x-powered-by başlığı mevcut=${String(hasPoweredBy)}`,
  });

  return results;
}

async function runSecurityQaAudit(): Promise<void> {
  const urlArg = process.argv.find((arg) => arg.startsWith('--url='));
  const results = runStaticAudit();

  if (urlArg) {
    const targetUrl = urlArg.slice('--url='.length);
    results.push(...(await runLiveApiAudit(targetUrl)));
  }

  let failed = 0;
  for (const check of results) {
    const badge = check.passed ? 'PASS' : 'FAIL';
    process.stdout.write(`[${badge}] ${check.name} -> ${check.details}\n`);
    if (!check.passed) {
      failed += 1;
    }
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runSecurityQaAudit().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Bilinmeyen denetim hatası';
  process.stderr.write(`[ERROR] Güvenlik denetimi başarısız: ${message}\n`);
  process.exit(1);
});
