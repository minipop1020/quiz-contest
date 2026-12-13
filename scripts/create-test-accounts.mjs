// 채점용 계정 5개를 만든다(공고 4.2, 설계 8.2-5).
// 실행: node --env-file=.env.local scripts/create-test-accounts.mjs
// - 비밀번호는 .env.local의 TEST_PW_* 에서 읽는다(저장소에 쓰지 않는다).
// - 이미 있는 계정은 건너뛰고 비밀번호를 덮어쓰지 않는다(R-ACC-4).
// - 이메일 확인은 관리자 API로 바로 끝낸다(email_confirm: true).
import { createClient } from "@supabase/supabase-js";

const ACCOUNTS = [
  { email: "haewoong150+setter1@gmail.com", name: "출제자1", role: "setter", pw: "TEST_PW_SETTER1" },
  { email: "haewoong150+setter2@gmail.com", name: "출제자2", role: "setter", pw: "TEST_PW_SETTER2" },
  { email: "haewoong150+player1@gmail.com", name: "응시자1", role: "player", pw: "TEST_PW_PLAYER1" },
  { email: "haewoong150+player2@gmail.com", name: "응시자2", role: "player", pw: "TEST_PW_PLAYER2" },
  { email: "haewoong150+player3@gmail.com", name: "응시자3", role: "player", pw: "TEST_PW_PLAYER3" },
];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SECRET_KEY가 필요합니다(.env.local).");
  process.exit(1);
}
const missing = ACCOUNTS.filter((a) => !process.env[a.pw]);
if (missing.length) {
  console.error("비밀번호가 비어 있습니다:", missing.map((a) => a.pw).join(", "));
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// 이미 있는 사용자를 이메일로 찾기 위해 전체 목록을 읽는다.
const existing = new Map();
for (let page = 1; ; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  for (const u of data.users) if (u.email) existing.set(u.email.toLowerCase(), u.id);
  if (data.users.length < 1000) break;
}

for (const a of ACCOUNTS) {
  let id = existing.get(a.email);
  if (id) {
    console.log(`${a.name}: 계정이 이미 있어 건너뜀(비밀번호 그대로)`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: a.email,
      password: process.env[a.pw],
      email_confirm: true,
    });
    if (error) throw error;
    id = data.user.id;
    console.log(`${a.name}: 계정을 만듦`);
  }

  const { data: profile, error: pe } = await admin.from("qz_profiles").select("role").eq("user_id", id).maybeSingle();
  if (pe) throw pe;
  if (profile) {
    console.log(`${a.name}: 프로필이 이미 있음(역할 ${profile.role})`);
  } else {
    const { error } = await admin.from("qz_profiles").insert({ user_id: id, display_name: a.name, role: a.role });
    if (error) throw error;
    console.log(`${a.name}: 프로필을 만듦(역할 ${a.role})`);
  }
}
