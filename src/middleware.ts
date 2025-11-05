import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  const isProtectedRoute = (path: string) => {
    const protectedPaths = [
      '/dashboard', '/obras', '/presupuestos', '/programacion', '/calidad', 
      '/riesgos', '/personal', '/inventario', '/equipos', '/legal', '/ley-karin', 
      '/logistica', '/precios', '/requerimientos', '/capacitacion', '/super-admin',
      '/portal'
    ];
    return protectedPaths.some(route => path.startsWith(route));
  }

  // If no session cookie and trying to access a protected route, redirect to login
  if (!sessionCookie && isProtectedRoute(pathname)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectedFrom', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If a user is logged in and tries to access the login page, redirect them to the root
  // The root page (app/page.tsx) will handle routing them to the correct dashboard
  if (sessionCookie && pathname.startsWith('/login')) {
     return NextResponse.redirect(new URL('/', request.url));
  }
  
  return NextResponse.next();
}

export const config = {
  // Match all routes except for static files and special Next.js paths
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
