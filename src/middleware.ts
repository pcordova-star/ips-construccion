import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  const isAppRoute = (path: string) => {
    const appPaths = [
      '/dashboard', '/obras', '/presupuestos', '/programacion', '/calidad', 
      '/riesgos', '/personal', '/inventario', '/equipos', '/legal', '/ley-karin', 
      '/logistica', '/precios', '/requerimientos', '/capacitacion', '/super-admin'
    ];
    return appPaths.some(route => path.startsWith(route));
  }
  
  const isClientPortalRoute = pathname.startsWith('/portal');
  const isAuthRoute = pathname.startsWith('/login');
  const isHomePage = pathname === '/home';
  const isRootPage = pathname === '/';

  // If no session cookie is present...
  if (!sessionCookie) {
    // ...and the user is trying to access ANY protected route (app internal or client portal)...
    if (isAppRoute(pathname) || isClientPortalRoute) {
      // ...redirect them to the login page.
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
    // Otherwise, for any other page (like /login or /home), let them proceed.
    return NextResponse.next();
  }

  // If a session cookie IS present...
  if (sessionCookie) {
    // ...and the user is on the login page or the marketing home page...
    if (isAuthRoute || isHomePage) {
       // ...send them to the root page, which will dispatch them to the correct dashboard.
       return NextResponse.redirect(new URL('/', request.url));
    }
  }
  
  // For all other cases (e.g., a logged-in user accessing a valid page), let them proceed.
  return NextResponse.next();
}

export const config = {
  // Apply middleware to all routes except for static files, images, and API calls.
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
