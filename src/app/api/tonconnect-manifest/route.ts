import { NextRequest, NextResponse } from 'next/server';

export async function GET(_req: NextRequest) {
  const productionUrl = 'https://boost-pilot-three.vercel.app';
  
  // Hardcode the origin for production to be absolutely sure no backticks are injected
  const origin = productionUrl;

  const manifest = {
    url: origin,
    name: 'BoostPilot',
    description: 'Your ultimate social growth automation platform. Boost your presence on TikTok, Instagram, YouTube, and more with instant, automated SMM services. Now accepting TON crypto payments!',
    iconUrl: 'https://raw.githubusercontent.com/ton-community/tutorials/main/03-client/test/public/ton-logo.png',
    termsOfUseUrl: `${origin}/terms`,
    privacyPolicyUrl: `${origin}/privacy`,
    supportUrl: `${origin}/support`,
    contactEmail: 'support@boostpilot.com'
  };

  return new NextResponse(JSON.stringify(manifest), {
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
