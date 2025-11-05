
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session') || request.cookies.get('session');

  // Rutas que requieren autenticación
  const protectedRoutes = [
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
      '/portal' 
  ];

  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));

  // Si intenta acceder a una ruta protegida sin sesión, redirigir a login
  if (!sessionCookie && isProtectedRoute) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectedFrom', pathname);
    return NextResponse.redirect(loginUrl);
  }
  
  // Si un usuario autenticado intenta acceder a /login, redirigirlo a la raíz para que el despachador decida
  if (sessionCookie && pathname === '/login') {
    return NextResponse.redirect(new URL('/', request.url));
  }
  
  return NextResponse.next();
}

// Matcher para aplicar el middleware
export const config = {
  matcher: [
    // Aplicar a todas las rutas excepto las de la API, estáticos, imágenes, etc.
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$|logoips.png$).*)',
  ],
};
