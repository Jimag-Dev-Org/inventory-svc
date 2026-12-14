import { S3Client } from '@aws-sdk/client-s3';

// In EKS, credentials come from IRSA via the default provider chain. Locally,
// S3_ENDPOINT points at LocalStack, which accepts any static keys.
const local = process.env.S3_ENDPOINT;

export const s3 = new S3Client({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(local && {
    endpoint: local,
    forcePathStyle: true,
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  }),
});
