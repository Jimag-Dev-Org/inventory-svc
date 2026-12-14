import {
  IsInt,
  IsOptional,
  IsString,
  IsIn,
  Min,
  Max,
  Length,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

const toNum = () =>
  Transform(({ value }) => (value === undefined ? undefined : Number(value)));

const CURRENT_YEAR = new Date().getFullYear();

export class CreateCarDto {
  // A VIN is 17 characters and excludes I, O and Q to avoid confusion with 1
  // and 0. Rejecting a malformed one here beats a unique-constraint violation
  // surfacing as a 500 later.
  @IsString()
  @Length(17, 17, { message: 'vin must be exactly 17 characters' })
  @Matches(/^[A-HJ-NPR-Z0-9]{17}$/i, {
    message: 'vin contains characters that are not valid in a VIN (I, O and Q are excluded)',
  })
  vin!: string;

  @IsString() @Length(1, 60) make!: string;
  @IsString() @Length(1, 60) model!: string;

  @toNum() @IsInt() @Min(1900) @Max(CURRENT_YEAR + 2)
  year!: number;

  // Cents, not dollars. Storing money as an integer avoids float rounding;
  // the field name says so to stop anyone passing 16500.00.
  @toNum() @IsInt() @Min(0) @Max(100_000_000)
  priceCents!: number;

  @toNum() @IsInt() @Min(0) @Max(2_000_000)
  mileage!: number;

  @IsOptional() @IsString() @Length(1, 40) color?: string;

  @IsOptional() @IsIn(['new', 'used', 'certified'])
  condition?: 'new' | 'used' | 'certified';

  @IsOptional() @IsString() @Length(0, 5000) description?: string;

  @IsOptional() @IsIn(['AVAILABLE', 'RESERVED', 'SOLD'])
  status?: 'AVAILABLE' | 'RESERVED' | 'SOLD';
}

// Every field optional, but each one still validated when present. Extending
// CreateCarDto with PartialType would need @nestjs/mapped-types; restating the
// fields keeps the dependency list unchanged.
export class UpdateCarDto {
  @IsOptional() @IsString() @Length(1, 60) make?: string;
  @IsOptional() @IsString() @Length(1, 60) model?: string;

  @IsOptional() @toNum() @IsInt() @Min(1900) @Max(CURRENT_YEAR + 2)
  year?: number;

  @IsOptional() @toNum() @IsInt() @Min(0) @Max(100_000_000)
  priceCents?: number;

  @IsOptional() @toNum() @IsInt() @Min(0) @Max(2_000_000)
  mileage?: number;

  @IsOptional() @IsString() @Length(1, 40) color?: string;

  @IsOptional() @IsIn(['new', 'used', 'certified'])
  condition?: 'new' | 'used' | 'certified';

  @IsOptional() @IsString() @Length(0, 5000) description?: string;

  @IsOptional() @IsIn(['AVAILABLE', 'RESERVED', 'SOLD'])
  status?: 'AVAILABLE' | 'RESERVED' | 'SOLD';

  // VIN is deliberately absent. It identifies the physical vehicle, so changing
  // it means this is a different car — create a new record instead.
}
