
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '@/firebase/admin'; // Asumimos que tienes una inicialización de admin

// Helper para obtener el usuario desde una cookie
async function getUserFromCookie(cookie: string) {
    try {
        const decodedToken = await getAuth(adminApp).verifySessionCookie(cookie, true);
        return decodedToken;
    } catch (error) {
        return null;
    }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('__session')?.value || request.cookies.get('session')?.value;

  const protectedAppRoutes = [
      '/dashboard', '/obras', '/presupuestos', '/programacion', '/calidad', '/riesgos',
      '/personal', '/inventario', '/equipos', '/legal', '/ley-karin', '/logistica',
      '/precios', '/requerimientos', '/capacitacion', '/super-admin'
  ];

  const protectedPortalRoutes = ['/portal'];

  const isAppRoute = protectedAppRoutes.some(route => pathname.startsWith(route));
  const isPortalRoute = protectedPortalRoutes.some(route => pathname.startsWith(route));

  // --- Caso 1: Rutas Públicas ---
  // No hacer nada si la ruta es /login, /home, o la raíz. Dejar que la UI se encargue.
  if (['/login', '/home', '/'].includes(pathname)) {
      return NextResponse.next();
  }

  // --- Caso 2: No hay cookie de sesión ---
  if (!sessionCookie) {
      // Si intenta acceder a cualquier ruta protegida, redirigir a login
      if (isAppRoute || isPortalRoute) {
          return NextResponse.redirect(new URL('/login', request.url));
      }
      return NextResponse.next();
  }
  
  // --- Caso 3: Hay cookie de sesión ---
  // Aquí, en un escenario ideal, verificaríamos los roles del token.
  // Pero como es complejo en el middleware, haremos una redirección basada en la ruta solicitada.
  // La lógica en los layouts (/app/layout.tsx y /client/layout.tsx) proporcionará la capa final de seguridad.
  const decodedToken = await getUserFromCookie(sessionCookie);

  if (!decodedToken) {
    // Cookie inválida, redirigir a login
     if (isAppRoute || isPortalRoute) {
        return NextResponse.redirect(new URL('/login', request.url));
     }
     return NextResponse.next();
  }

  const isInternalUser = decodedToken.orgIds && Array.isArray(decodedToken.orgIds) && decodedToken.orgIds.length > 0;
  
  // Si un usuario interno intenta ir al portal, redirigir a su dashboard
  if (isInternalUser && isPortalRoute) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
  }
  
  // Si un cliente intenta ir a una ruta de app interna, redirigir a su portal
  if (!isInternalUser && isAppRoute) {
      return NextResponse.redirect(new URL('/portal', request.url));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Aplicar a todas las rutas excepto las de la API, estáticos, imágenes, etc.
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)',
  ],
};
