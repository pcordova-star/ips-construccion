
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

  // If the user is not logged in...
  if (!sessionCookie) {
    // ...and is trying to access any protected route (app or portal), redirect to login.
    if (isAppRoute(pathname) || isClientPortalRoute) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    // Allow access to login and home page for unauthenticated users.
    return NextResponse.next();
  }

  // If the user is logged in...
  if (sessionCookie) {
    // ...and tries to access login or marketing home, redirect them to the root dispatcher.
    if (isAuthRoute || isHomePage) {
       return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // Allow all other requests to proceed.
  // The logic in `src/app/page.tsx` will handle the final redirection.
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Apply middleware to all routes except for static files and API calls.
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
