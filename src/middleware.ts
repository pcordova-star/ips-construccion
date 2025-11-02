
// This file is intentionally deactivated by renaming it with a leading underscore.
// The primary routing logic post-login is now handled by the /dashboard page,
// which acts as a "dispatcher" to avoid race conditions between middleware and client-side auth state.
//
// If server-side session cookies are implemented in the future, this file can be
// renamed back to `middleware.ts` and used for robust server-side route protection.

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Use a generic session cookie name that might be set by Firebase Auth.
  // The presence of this cookie is a hint, not a guarantee of a valid session.
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  const protectedRoutes = [
    '/dashboard', '/home', '/obras', '/presupuestos', '/programacion', '/calidad', 
    '/riesgos', '/personal', '/inventario', '/equipos', '/portal', 
    '/charlas', '/legal', '/ley-karin', '/logistica', '/precios', 
    '/requerimientos', '/capacitacion', '/super-admin'
  ].some(route => pathname.startsWith(route));
  
  const authRoutes = ['/login'];

  // If no session cookie and trying to access a protected route, redirect to login
  if (!sessionCookie && protectedRoutes) {
    const absoluteURL = new URL('/login', request.nextUrl.origin);
    return NextResponse.redirect(absoluteURL.toString());
  }

  // If there is a session and the user tries to access an auth route, redirect to dashboard
  if (sessionCookie && authRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.redirect(new URL('/dashboard', request.nextUrl.origin));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all routes except for static files and special Next.js paths
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|$).*)',
  ],
};
