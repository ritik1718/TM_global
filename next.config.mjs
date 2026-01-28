/** @type {import('next').NextConfig} */
const nextConfig = {
  // Your existing images configuration
  images: {
    domains: ['lh3.googleusercontent.com', 'res.cloudinary.com'],
  },

  // Add this new async function for CORS headers
  async headers() {
    return [
      {
        // This pattern matches all of your API routes
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Access-Control-Allow-Origin", value: "*" }, // Be sure to restrict this in production
          { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT" },
          { key: "Access-Control-Allow-Headers", value: "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version" },
        ],
      },
    ];
  },
};

export default nextConfig;