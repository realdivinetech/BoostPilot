import { NextResponse } from 'next/server';

export async function GET() {
  const manifest = {
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app',
    name: 'BoostPilot',
    description: 'Your ultimate social growth automation platform. Boost your presence on TikTok, Instagram, YouTube, and more with instant, automated SMM services. Now accepting TON crypto payments!',
    termsOfUseUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app'}/terms`,
    privacyPolicyUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app'}/privacy`,
    supportUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app'}/support`,
    contactEmail: 'support@boostpilot.com',
    icons: [
      {
        src: `${process.env.NEXT_PUBLIC_APP_URL || 'https://boost-pilot-three.vercel.app'}/og-image.jpg`,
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
