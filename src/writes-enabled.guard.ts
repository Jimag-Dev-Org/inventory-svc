import { CanActivate, ForbiddenException, Injectable } from '@nestjs/common';
import { config } from './config.js';

// Temporary gate until v0.2.0 adds authentication. Unauthenticated writes are
// never acceptable on a public endpoint, so prod ships read-only and dev turns
// this on to exercise the write path. Replaced by a JWT + ownership guard.
@Injectable()
export class WritesEnabledGuard implements CanActivate {
  canActivate(): boolean {
    if (!config.writesEnabled) {
      throw new ForbiddenException('Listing management is not available yet');
    }
    return true;
  }
}
