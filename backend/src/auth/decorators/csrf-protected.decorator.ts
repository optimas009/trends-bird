import { SetMetadata } from '@nestjs/common';

export const CSRF_PROTECTED_KEY = 'csrfProtected';

/** Marks a cookie-authenticated state-changing route as requiring CSRF proof. */
export const CsrfProtected = () => SetMetadata(CSRF_PROTECTED_KEY, true);
