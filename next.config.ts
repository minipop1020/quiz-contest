import type { NextConfig } from "next";

// 모든 화면이 로그인 상태와 서버 시각에 따라 달라지므로
// 미리 만들어 두는 cacheComponents는 쓰지 않는다(요청마다 서버에서 그린다).
const nextConfig: NextConfig = {};

export default nextConfig;
