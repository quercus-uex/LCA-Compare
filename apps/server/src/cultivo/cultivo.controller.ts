import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CultivoService } from './cultivo.service';

@ApiTags('Cultivo')
@Controller('/cultivo')
export class CultivoController {
  constructor(private readonly cultivoService: CultivoService) {}

  @Get('tipos')
  @ApiOperation({
    summary: 'Tipos de cultivo que tienen algún resultado de ACV',
  })
  @ApiOkResponse({
    description: 'Tipos de cultivo, en orden alfabético',
    schema: {
      type: 'object',
      properties: { data: { type: 'array', items: { type: 'string' } } },
    },
  })
  async getTipos() {
    return { data: await this.cultivoService.findTipos() };
  }
}
