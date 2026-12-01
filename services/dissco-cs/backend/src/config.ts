function toBool(value: string | undefined, defaultValue: boolean): boolean {
  if (!value) {
    return defaultValue;
  }
  return ['true', '1', 'yes'].includes(value.toLowerCase());
}

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function requiredNumber(name: string, fallback?: number): number {
  const raw = process.env[name] ?? (fallback !== undefined ? String(fallback) : undefined);
  if (!raw) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  const value = Number(raw);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid numeric environment variable: ${name}`);
  }
  return value;
}

function validateSchemaName(schema: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) {
    throw new Error(`Invalid PostgreSQL schema name: ${schema}`);
  }
  return schema;
}

export const appConfig = {
  host: process.env.HOST ?? '0.0.0.0',
  port: requiredNumber('PORT', 8000),
  migrate: toBool(process.env.MIGRATE, false),
  postgresHost: required('POSTGRES_HOST', 'shared-postgres'),
  postgresPort: requiredNumber('POSTGRES_PORT', 5432),
  postgresUser: required('POSTGRES_USER', 'postgres'),
  postgresPassword: required('POSTGRES_PASSWORD', 'postgres'),
  postgresDatabase: required('POSTGRES_DB', 'postgres'),
  postgresSchema: validateSchemaName(required('POSTGRES_SCHEMA', 'dissco_cs')),
  startupRetryMs: requiredNumber('STARTUP_RETRY_MS', 1000),
  startupRetryCount: requiredNumber('STARTUP_RETRY_COUNT', 120),
  madocGatewayUrl: process.env.MADOC_GATEWAY_URL ?? 'http://gateway:8080',
  madocServiceJwtPath: process.env.MADOC_SERVICE_JWT_PATH ?? '/app/service-jwt-responses/dissco-cs-api.json',
    // Madoc's public key (madoc.pub in Madoc's certs folder), to check the signature of every user
  // token this service receives itself instead of trusting the gateway (see auth/jwt-verify.ts).
  madocPublicKeyPath: process.env.MADOC_PUBLIC_KEY_PATH ?? '/app/madoc-certs/madoc.pub',
  // Max number of Madoc list pages requested at once when a forwarded call walks every page (all
  // pages are always fetched). Higher is faster but puts more concurrent queries on Madoc's
  // Postgres. This backend's own service-JWT loops stay sequential regardless.
  madocPageConcurrency: requiredNumber('MADOC_PAGE_CONCURRENCY', 6),
  // Read-only reuse of tasks-api's own DB user, for the honour-board and stats queries
  // (see madoc-db/pools.ts).
  tasksApiPostgresUser: required('POSTGRES_TASKS_API_USER'),
  tasksApiPostgresPassword: required('POSTGRES_TASKS_API_PASSWORD'),
  tasksApiPostgresSchema: validateSchemaName(required('POSTGRES_TASKS_API_SCHEMA', 'tasks_api')),
  // Read-only reuse of madoc-ts's own DB user, for the stats queries
  // (see madoc-db/pools.ts).
  madocTsPostgresUser: required('POSTGRES_MADOC_TS_USER'),
  madocTsPostgresPassword: required('POSTGRES_MADOC_TS_PASSWORD'),
  madocTsPostgresSchema: validateSchemaName(required('POSTGRES_MADOC_TS_SCHEMA', 'madoc_ts')),
  smtpHost: process.env.SMTP_HOST,
  smtpPort: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined,
  smtpSecurity: process.env.SMTP_SECURITY,
  smtpUser: process.env.SMTP_USER,
  smtpPassword: process.env.SMTP_PASSWORD,
  mailFromUser: process.env.MAIL_FROM_USER,
  // Uploaded files (manual attachments, site images). Must be a volume in Docker, or the files are
  // gone with the next container.
  filesDir: process.env.FILES_DIR ?? '/app/files',
};
