import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { randomUUID } from 'node:crypto';
import { s3 } from './s3.client.js';
import { config } from './config.js';
import { PrismaService } from './prisma.service.js';
import { ALLOWED_IMAGE_TYPES, AllowedImageType, MAX_IMAGE_BYTES } from './dto/image.dto.js';

@Injectable()
export class ImagesService {
  constructor(private readonly prisma: PrismaService) {}

  private bucket() {
    if (!config.s3Bucket) throw new BadRequestException('Image uploads are not configured');
    return config.s3Bucket;
  }

  private async assertCar(carId: string) {
    const car = await this.prisma.car.findUnique({ where: { id: carId }, select: { id: true } });
    if (!car) throw new NotFoundException('Car not found');
  }

  // Presigned POST, not PUT: only POST policies can enforce a size limit and an
  // exact content type on S3's side. The key is chosen here, never by the
  // client, so an upload can only land in this listing's folder. Encryption is
  // the bucket's default KMS key, so no SSE header is sent.
  async presign(carId: string, contentType: AllowedImageType) {
    await this.assertCar(carId);
    const key = `cars/${carId}/${randomUUID()}.${ALLOWED_IMAGE_TYPES[contentType]}`;

    const { url, fields } = await createPresignedPost(s3, {
      Bucket: this.bucket(),
      Key: key,
      Expires: 300,
      Fields: { 'Content-Type': contentType },
      Conditions: [
        ['content-length-range', 1, MAX_IMAGE_BYTES],
        ['eq', '$Content-Type', contentType],
      ],
    });

    return { key, url, fields, maxBytes: MAX_IMAGE_BYTES };
  }

  // Registers an uploaded object against the listing. The key must sit under
  // this car's prefix and the object must really exist, so a listing cannot
  // point at another listing's photo or at nothing.
  async register(carId: string, key: string, altText?: string, order = 0) {
    await this.assertCar(carId);
    if (!key.startsWith(`cars/${carId}/`)) {
      throw new BadRequestException('Image key does not belong to this listing');
    }

    try {
      await s3.send(new HeadObjectCommand({ Bucket: this.bucket(), Key: key }));
    } catch {
      throw new BadRequestException('Image has not been uploaded');
    }

    const image = await this.prisma.carImage.create({
      data: { carId, s3KeyOriginal: key, altText, order },
      select: { id: true, s3KeyOriginal: true, altText: true, order: true },
    });
    return { ...image, url: imageUrl(image.s3KeyOriginal) };
  }
}

export function imageUrl(key?: string | null) {
  return key && config.publicImageBase ? `${config.publicImageBase}/${key}` : undefined;
}
