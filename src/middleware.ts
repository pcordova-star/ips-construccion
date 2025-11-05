import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  const isProtectedRoute = (path: string) => {
    const protectedPaths = [
      '/dashboard', 
      '/obras', 
      '/presupuestos', 
      '/programacion', 
      '/calidad', 
      '/riesgos', 
      '/personal', 
      '/inventario', 
      '/equipos', 
      '/legal', 
      '/ley-karin', 
      '/logistica', 
      '/precios', 
      '/requerimientos', 
      '/capacitacion', 
      '/super-admin',
      '/portal' // Portal is also protected
    ];
    return protectedPaths.some(route => path.startsWith(route));
  }

  // If trying to access a protected route without a session, redirect to login
  if (!sessionCookie && isProtectedRoute(pathname)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectedFrom', pathname);
    return NextResponse.redirect(loginUrl);
  }
  
  return NextResponse.next();
}

// Match all routes except for static files and special Next.js paths
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
