import { All, Controller, Post } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { ApiException } from '../common/errors';

/**
 * Assessment is off. No body is read, validated, logged or matched, and no fixtures exist.
 * Turning it on needs the release controls in the clinical safety documents, not a flag.
 */
@Controller('symptoms')
export class SymptomsController {
  @Post('search')
  search(): never {
    throw new ApiException('CLINICAL_ENGINE_INACTIVE');
  }

  @ApiExcludeEndpoint()
  @All('search')
  rejectOtherMethods(): never {
    throw new ApiException('METHOD_NOT_ALLOWED');
  }
}
