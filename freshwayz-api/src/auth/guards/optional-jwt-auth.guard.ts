import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * OptionalJwtAuthGuard (added 17-Dec-2026)
 *
 * For PUBLIC routes that return extra/private data only to certain logged-in users.
 * - Valid token   -> req.user is set (same payload as JwtAuthGuard)
 * - No token, invalid or expired token -> request is still ALLOWED, req.user = null
 *   (treated as an anonymous visitor). It never returns 401.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any) {
    return err || !user ? null : user;
  }
}
