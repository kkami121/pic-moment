import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["192.168.219.110", "pic-moment.duckdns.org"],
  outputFileTracingExcludes: { "*": [".data/**"] },
  async redirects() {
    return [
      { source: "/camera", destination: "/booth", permanent: false },
      { source: "/result", destination: "/booth", permanent: false }
    ];
  },
  async headers() {
    // 링크를 가진 사람만 보는 주소라서 외부로 주소가 새지 않게 합니다.
    return [{ source: "/half/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
  }
};

export default nextConfig;
