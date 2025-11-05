
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  // Define rutas protegidas para la aplicación principal y el portal de clientes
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

  // Si el usuario no está logueado...
  if (!sessionCookie) {
    // ...y trata de acceder a una ruta protegida (app o portal), redirigir a login.
    if (isAppRoute(pathname) || isClientPortalRoute) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  // Si el usuario ya está logueado...
  if (sessionCookie) {
    // ...y trata de acceder a la página de login o a la de marketing, redirigir a la raíz para que el despachador decida.
    if (isAuthRoute || isHomePage) {
       return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // Permitir todas las demás solicitudes
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Aplicar el middleware a todas las rutas excepto las estáticas y de API
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
