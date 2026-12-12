import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** qz_ 테이블을 읽고 쓰는 유일한 통로. secret 키를 쓰므로 서버에서만 불러온다. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL 또는 SUPABASE_SECRET_KEY가 없습니다");
    client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
