export default {
  devIndicators: false,
  env: {
    NEXT_PUBLIC_DEMO_ONLY: process.env.VERCEL &&
      !(process.env.MONGODB_URI && process.env.SMTP_URL && process.env.SMTP_FROM)
      ? "1" : "0",
  },
  async rewrites() {
    if (process.env.VERCEL || process.env.EVENTLENS_SERVERLESS === "1") return [];
    return { beforeFiles: [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:43127/api/:path*",
      },
    ] };
  },
};
