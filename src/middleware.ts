
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('session')?.value;

  const isProtectedRoute = [
    '/dashboard', '/obras', '/presupuestos', '/programacion', '/calidad', 
    '/riesgos', '/personal', '/inventario', '/equipos', '/portal', 
    '/charlas', '/legal', '/ley-karin', '/logistica', '/precios', 
    '/requerimientos', '/capacitacion', '/super-admin'
  ].some(route => pathname.startsWith(route));
  
  const authRoutes = ['/login'];

  if (!sessionCookie) {
    if (isProtectedRoute) {
      const absoluteURL = new URL('/login', request.nextUrl.origin);
      return NextResponse.redirect(absoluteURL.toString());
    }
    return NextResponse.next();
  }

  // If user has a session and tries to access login page, redirect them
  if (authRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.redirect(new URL('/dashboard', request.nextUrl.origin));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|$).*)',
  ],
};
