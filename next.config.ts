
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/dashboard',
        permanent: true,
      },
    ]
  },
  staticPageGenerationTimeout: 120, // Aumenta el tiempo de espera para la generación de páginas estáticas
  experimental: {
    serverActions: {
      bodyTimeout: 120, // Aumenta el tiempo de espera para las acciones del servidor a 120 segundos
      bodySizeLimit: '10mb', // Aumenta el límite de tamaño del cuerpo a 10MB
    },
    allowedDevOrigins: [
        "https://6000-firebase-studio-1755963756833.cluster-hlmk2l2htragyudeyf6f3tzsi6.cloudworkstations.dev",
        "https://studio.web.app",
        "https://studioprod.web.app"
    ]
  }
};

export default nextConfig;
