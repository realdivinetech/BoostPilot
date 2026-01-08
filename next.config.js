/** @type {import('next').NextConfig} */
const nextConfig = {
	// Skip Next's built-in ESLint during build to avoid a runner/options mismatch.
	eslint: {
		ignoreDuringBuilds: true,
	},
	images: {
		remotePatterns: [
			{
				protocol: 'https',
				hostname: '**.supabase.co',
				port: '',
				pathname: '/storage/v1/object/public/**',
			},
		],
	},
};

export default nextConfig;
