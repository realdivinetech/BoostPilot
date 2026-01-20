import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // Get the origin from the request to support both localhost and production
  const origin = req.headers.get('origin') || req.headers.get('referer')?.split('/').slice(0, 3).join('/') || 'https://boost-pilot-three.vercel.app';
  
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
        src: `${origin}/og-image.jpg`,
        sizes: '1200x630'
      }
    ]
  };

  return NextResponse.json(manifest, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export async function OPTIONS() {
  return NextResponse.json(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

