
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Use a generic session cookie name that might be set by Firebase Auth.
  // The presence of this cookie is a hint, not a guarantee of a valid session.
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  const isProtectedRoute = (path: string) => {
    // Client portal is also a protected route.
    const protectedPaths = [
      '/dashboard', '/home', '/obras', '/presupuestos', '/programacion', '/calidad', 
      '/riesgos', '/personal', '/inventario', '/equipos', '/portal', 
      '/charlas', '/legal', '/ley-karin', '/logistica', '/precios', 
      '/requerimientos', '/capacitacion', '/super-admin'
    ];
    return protectedPaths.some(route => path.startsWith(route));
  }
  
  const isAuthRoute = ['/login'].some(route => pathname.startsWith(route));

  // If no session cookie and trying to access a protected route, redirect to login
  if (!sessionCookie && isProtectedRoute(pathname)) {
    const absoluteURL = new URL('/login', request.nextUrl.origin);
    return NextResponse.redirect(absoluteURL.toString());
  }
  
  // If there is a session and the user tries to access an auth route, redirect to root
  // The root page will then decide where to send the user.
  if (sessionCookie && isAuthRoute) {
    return NextResponse.redirect(new URL('/', request.nextUrl.origin));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all routes except for static files and special Next.js paths
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
