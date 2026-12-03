import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  NotFoundException,
} from '@nestjs/common';
import { CarsService } from './cars.service.js';
import { ListCarsQuery } from './dto/query.dto.js';
import { CreateCarDto, UpdateCarDto } from './dto/car.dto.js';

type AddCarImageBody = {
  // Preferred field going forward because it matches the Prisma model
  s3KeyOriginal?: string;

  // Backward-compatible aliases so older UI/admin code still works
  key?: string;
  s3Key?: string;

  altText?: string;
  order?: number;
};

@Controller('cars')
export class CarsController {
  constructor(private readonly cars: CarsService) {}

  @Get()
  async list(@Query() q: ListCarsQuery) {
    return this.cars.list(q as any);
  }

  @Get(':id')
  async byId(@Param('id') id: string) {
    const car = await this.cars.get(id);

    if (!car) {
      throw new NotFoundException('Car not found');
    }

    return car;
  }

  // Creating a listing. Without this there is no way to add a car other than the
  // seed script, which is dev-only because it truncates the table first.
  @Post()
  @HttpCode(201)
  async create(@Body() body: CreateCarDto) {
    return this.cars.create(body);
  }

  // PATCH rather than PUT: callers send the fields they are changing, not the
  // whole record. A PUT that silently blanks omitted fields is a common way to
  // lose data through an admin form.
  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: UpdateCarDto) {
    return this.cars.update(id, body);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.cars.remove(id);
  }

  @Get(':id/images')
  async images(@Param('id') id: string) {
    return this.cars.listImages(id);
  }

  @Post(':id/images')
  async addImage(
    @Param('id') id: string,
    @Body() body: AddCarImageBody,
  ) {
    return this.cars.addImage(id, body);
  }
}