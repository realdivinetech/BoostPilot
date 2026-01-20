import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // Use the production URL as default, or environment variable if provided
  // We strip any accidental backticks or quotes that might be in the env file
  const productionUrl = 'https://boost-pilot-three.vercel.app';
  let origin = (process.env.NEXT_PUBLIC_APP_URL || productionUrl).replace(/[`'"]/g, '').trim();

  // Try to detect the actual request origin for local development
  const host = req.headers.get('host');
  if (host && (host.includes('localhost') || host.includes('127.0.0.1'))) {
    const protocol = req.headers.get('x-forwarded-proto') || 'http';
    origin = `${protocol}://${host}`;
  }

  const manifest = {
    url: origin,
    name: 'BoostPilot',
    description: 'Your ultimate social growth automation platform. Boost your presence on TikTok, Instagram, YouTube, and more with instant, automated SMM services. Now accepting TON crypto payments!',
    termsOfUseUrl: `${origin}/terms`,
    privacyPolicyUrl: `${origin}/privacy`,
    supportUrl: `${origin}/support`,
    contactEmail: 'support@boostpilot.com',
    icons: [
      {
        src: 'https://raw.githubusercontent.com/ton-community/tutorials/main/03-client/test/public/ton-logo.png',
        sizes: '256x256'
      }
    ]
  };

  // Forcefully remove any backticks from the final JSON string to prevent the "App Manifest Error"
  const manifestJson = JSON.stringify(manifest).replace(/`/g, '');

  return new NextResponse(manifestJson, {
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
