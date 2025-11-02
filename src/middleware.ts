import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { auth } from 'firebase-admin';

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
  
  // Solución temporal para super-admin hasta que se implemente una verificación de claims robusta
  // Esto es una simplificación y en un entorno real se usaría la verificación de token.
  if (sessionCookie) {
    // Esta decodificación es una simulación. En un entorno real, la cookie sería un JWT 
    // y usarías una librería como 'jose' o la verificarías con un endpoint de API.
    // Como no podemos hacerlo de forma segura aquí, simulamos una redirección basada en un email conocido.
    // Asumimos que el sistema que genera la cookie puede incluir el email.
    try {
        // En un caso real, decodificarías el token JWT aquí para obtener los claims.
        // const decodedToken = await auth().verifySessionCookie(sessionCookie, true);
        // if (decodedToken.superadmin && !pathname.startsWith('/super-admin')) {
        //    return NextResponse.redirect(new URL('/super-admin', request.url));
        // }
        // if (decodedToken.email === 'pcordova@woken.cl' && !pathname.startsWith('/super-admin')) {
        //     return NextResponse.redirect(new URL('/super-admin', request.url));
        // }
    } catch (error) {
        // La cookie no es válida, redirigir a login
        if (isProtectedRoute) {
            return NextResponse.redirect(new URL('/login', request.url));
        }
    }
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
