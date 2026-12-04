import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

// SVG is excluded on purpose: it can carry script, and a raster-only allowlist
// is what every image host enforces.
export const ALLOWED_IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
} as const;

export type AllowedImageType = keyof typeof ALLOWED_IMAGE_TYPES;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export class PresignImageDto {
  @IsIn(Object.keys(ALLOWED_IMAGE_TYPES))
  contentType!: AllowedImageType;
}

export class AddImageDto {
  @IsString() @Length(1, 300) key!: string;
  @IsOptional() @IsString() @Length(0, 200) altText?: string;
  @IsOptional() @IsInt() @Min(0) @Max(50) order?: number;
}
