/** @type {import('next').NextConfig} */
const nextConfig = {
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
	turbopack: {},
	// Suppress Edge Runtime warnings for Supabase packages
	// These warnings occur because Supabase uses Node.js APIs that aren't available in Edge Runtime
	// but are safe to ignore for our use case since we only use Supabase in server components
	webpack: (config, { isServer }) => {
		config.ignoreWarnings = [
			...(config.ignoreWarnings || []),
			{
				module: /@supabase\/realtime-js/,
				message: /A Node\.js API is used/,
			},
			{
				module: /@supabase\/supabase-js/,
				message: /A Node\.js API is used/,
			},
		];
		return config;
	},
};

export default nextConfig;
