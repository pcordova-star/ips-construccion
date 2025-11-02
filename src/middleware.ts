import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Este middleware se ejecutará para las rutas que coincidan con el `matcher`.
export async function middleware(request: NextRequest) {
  
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('session')?.value;

  // Rutas que requieren autenticación
  const protectedRoutes = ['/dashboard', '/obras', '/presupuestos', '/programacion', '/calidad', '/riesgos', '/personal', '/inventario', '/equipos', '/portal', '/charlas', '/legal', '/ley-karin', '/logistica', '/precios', '/requerimientos', '/capacitacion', '/super-admin'];
  // Rutas de autenticación
  const authRoutes = ['/login'];

  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));

  if (!sessionCookie && isProtectedRoute) {
    // Si no hay sesión y la ruta es protegida, redirigir a login
    const absoluteURL = new URL('/login', request.nextUrl.origin);
    return NextResponse.redirect(absoluteURL.toString());
  }

  if (sessionCookie && authRoutes.some(route => pathname.startsWith(route))) {
    // Si hay sesión y el usuario intenta acceder a login/register, redirigir al dashboard
    const absoluteURL = new URL('/dashboard', request.nextUrl.origin);
    return NextResponse.redirect(absoluteURL.toString());
  }

  return NextResponse.next()
}

// Configuración del matcher para especificar qué rutas deben pasar por el middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - marketing page (/)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|$).*)',
  ],
}
