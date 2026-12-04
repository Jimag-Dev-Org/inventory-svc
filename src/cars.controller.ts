import {
  Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { CarsService } from './cars.service.js';
import { ImagesService } from './images.service.js';
import { ListCarsQuery } from './dto/query.dto.js';
import { CreateCarDto, UpdateCarDto } from './dto/car.dto.js';
import { AddImageDto, PresignImageDto } from './dto/image.dto.js';
import { WritesEnabledGuard } from './writes-enabled.guard.js';

@Controller('cars')
export class CarsController {
  constructor(
    private readonly cars: CarsService,
    private readonly images: ImagesService,
  ) {}

  @Get()
  list(@Query() q: ListCarsQuery) {
    return this.cars.list(q);
  }

  @Get(':id')
  async byId(@Param('id') id: string) {
    const car = await this.cars.get(id);
    if (!car) throw new NotFoundException('Car not found');
    return car;
  }

  @Get(':id/images')
  listImages(@Param('id') id: string) {
    return this.cars.listImages(id);
  }

  @Post()
  @HttpCode(201)
  @UseGuards(WritesEnabledGuard)
  create(@Body() body: CreateCarDto) {
    return this.cars.create(body);
  }

  // PATCH, not PUT: a PUT that blanks omitted fields loses data via a form.
  @Patch(':id')
  @UseGuards(WritesEnabledGuard)
  update(@Param('id') id: string, @Body() body: UpdateCarDto) {
    return this.cars.update(id, body);
  }

  @Delete(':id')
  @UseGuards(WritesEnabledGuard)
  remove(@Param('id') id: string) {
    return this.cars.remove(id);
  }

  @Post(':id/images/presign')
  @UseGuards(WritesEnabledGuard)
  presign(@Param('id') id: string, @Body() body: PresignImageDto) {
    return this.images.presign(id, body.contentType);
  }

  @Post(':id/images')
  @UseGuards(WritesEnabledGuard)
  addImage(@Param('id') id: string, @Body() body: AddImageDto) {
    return this.images.register(id, body.key, body.altText, body.order);
  }
}
