/** @type {import('next').NextConfig} */
const nextConfig = {
	// Skip Next's built-in ESLint during build to avoid a runner/options mismatch.
	eslint: {
		ignoreDuringBuilds: true,
	},
};

module.exports = nextConfig;
