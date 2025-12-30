/** @type {import('next').NextConfig} */
const nextConfig = {
	eslint: {
		// Skip ESLint during `next build` to avoid invalid-options from mismatched runners.
		// Linting should be run separately (e.g. `npm run lint`).
		ignoreDuringBuild: true,
	},
};

module.exports = nextConfig;
