import { Controller, Get, Header, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { LocationsService } from './locations.service.js';

const ONE_DAY_CACHE = 'public, max-age=86400';

@ApiTags('Địa giới hành chính')
@Public()
@Controller('locations')
export class LocationsController {
  constructor(private readonly service: LocationsService) {}

  @Get('provinces')
  @Header('Cache-Control', ONE_DAY_CACHE)
  provinces() {
    return this.service.listProvinces();
  }

  @Get('provinces/:id/wards')
  @Header('Cache-Control', ONE_DAY_CACHE)
  wards(@Param('id', ParseIntPipe) id: number) {
    return this.service.listWards(id);
  }
}
