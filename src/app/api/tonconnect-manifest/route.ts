import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // Extract origin from request - try multiple sources
  let origin = process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app';
  
  // Try origin header first
  const originHeader = req.headers.get('origin');
  if (originHeader) {
    origin = originHeader;
    console.log('Using origin header:', origin);
  } else {
    // Try referer header as fallback
    const referer = req.headers.get('referer');
    if (referer) {
      const refererUrl = new URL(referer);
      origin = `${refererUrl.protocol}//${refererUrl.host}`;
      console.log('Using referer header:', origin);
    } else {
      // Try host header for localhost
      const host = req.headers.get('host');
      if (host && (host.includes('localhost') || host.includes('127.0.0.1'))) {
        const protocol = req.headers.get('x-forwarded-proto') || 'http';
        origin = `${protocol}://${host}`;
        console.log('Using host header:', origin);
      }
    }
  }
  
  console.log('Final manifest origin:', origin);
  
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

  return NextResponse.json(manifest, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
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

