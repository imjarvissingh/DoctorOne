import { All, Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { ProviderSearchSchema, type ProviderSearch } from '@doctorone/contracts';
import { ApiException } from '../common/errors';
import { Uuid, Zod, ZodDoc } from '../common/validation';
import { DirectoryService } from './directory.service';

@Controller()
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}

  @Post('providers/search')
  @HttpCode(200)
  @ZodDoc(ProviderSearchSchema)
  search(@Body(new Zod(ProviderSearchSchema)) body: ProviderSearch) {
    return this.directory.search(body);
  }

  /** Search terms never travel in a URL. Declared before :providerId so GET cannot match it. */
  @ApiExcludeEndpoint()
  @All('providers/search')
  rejectOtherMethods(): never {
    throw new ApiException('METHOD_NOT_ALLOWED');
  }

  @Get('providers/:providerId')
  profile(@Param('providerId', Uuid) id: string, @Query('includeUnverified') unverified?: string) {
    return this.directory.profile(id, unverified === 'true');
  }

  @Get('facets')
  facets() {
    return this.directory.facets();
  }
}
