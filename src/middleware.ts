import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

async function decodeSessionCookie(sessionCookie: string) {
  try {
    // Decoding the JWT payload without verification, as we can't use crypto libraries here easily.
    // This is safe because the middleware only uses it for non-sensitive routing decisions.
    // The actual security is enforced by Firestore security rules.
    const payload = sessionCookie.split('.')[1];
    if (!payload) return null;
    const decodedPayload = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodedPayload);
  } catch (error) {
    console.error("Error decoding session cookie:", error);
    return null;
  }
}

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

  // User has a session cookie
  const decodedToken = await decodeSessionCookie(sessionCookie);
  const isSuperAdmin = decodedToken?.superadmin === true;

  if (authRoutes.some(route => pathname.startsWith(route))) {
    const targetUrl = isSuperAdmin ? '/super-admin' : '/dashboard';
    return NextResponse.redirect(new URL(targetUrl, request.nextUrl.origin));
  }

  if (isSuperAdmin && !pathname.startsWith('/super-admin')) {
    return NextResponse.redirect(new URL('/super-admin', request.nextUrl.origin));
  }

  if (!isSuperAdmin && pathname.startsWith('/super-admin')) {
    return NextResponse.redirect(new URL('/dashboard', request.nextUrl.origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|$).*)',
  ],
};
