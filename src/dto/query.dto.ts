import { IsInt, IsOptional, IsString, IsIn, Length, Min, Max } from 'class-validator';
import { Transform } from 'class-transformer';

// Helper: parse optional numbers
const toNum = () => Transform(({ value }) => (value === undefined ? undefined : Number(value)));

export class ListCarsQuery {
  // Bounded so a query string cannot become an expensive scan or a huge log line.
  @IsOptional() @IsString() @Length(1, 60) make?: string;
  @IsOptional() @IsString() @Length(1, 60) model?: string;

  @IsOptional() @toNum() @IsInt() @Min(1900) @Max(2100) yearMin?: number;
  @IsOptional() @toNum() @IsInt() @Min(1900) @Max(2100) yearMax?: number;

  // Dollars in the query string; the service converts to cents.
  @IsOptional() @toNum() @IsInt() @Min(0) @Max(1_000_000) priceMin?: number;
  @IsOptional() @toNum() @IsInt() @Min(0) @Max(1_000_000) priceMax?: number;

  @IsOptional() @toNum() @IsInt() @Min(0) @Max(2_000_000) mileageMax?: number;

  @IsOptional() @IsIn(['newest','price_asc','price_desc','mileage_asc'])
  sort: 'newest'|'price_asc'|'price_desc'|'mileage_asc' = 'newest';

  @IsOptional() @toNum() @IsInt() @Min(1) page: number = 1;
  @IsOptional() @toNum() @IsInt() @Min(1) @Max(100) pageSize: number = 12;
}
