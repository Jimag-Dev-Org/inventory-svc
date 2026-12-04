// Read once at startup and fail fast. A pod that starts with a missing setting
// and errors on the first request is harder to diagnose than one that never
// becomes ready.
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

const flag = (name: string) => process.env[name] === 'true';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: required('DATABASE_URL'),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  s3Bucket: process.env.S3_BUCKET,
  publicImageBase: process.env.PUBLIC_IMAGE_BASE?.replace(/\/$/, ''),
  // Off unless explicitly enabled. Writes stay closed in prod until v0.2.0
  // adds Cognito auth and listing ownership.
  writesEnabled: flag('WRITES_ENABLED'),
  swaggerEnabled: flag('SWAGGER_ENABLED'),
};
