// Neonへseed.jsonを投入する。DATABASE_URLは実行環境の環境変数で渡す（コード・チャットに書かない）。
// 詳しい版（bill_contents level='detailed'）の週次追加も、seed.jsonへ追加して同じ経路で投入する。
// Neon無料プランのプロジェクト上限のため、既存Neonプロジェクトに相乗りし、
// 自治体ごとのスキーマ（susono）にデータを置く（2026-12-24ユーザー選択）。
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const SCHEMA = "susono";
const url = process.env.DATABASE_URL;
if (!url) {
  // ローカルビルド等、DATABASE_URL未設定時は投入をスキップする（サイトはseed.jsonで表示）。
  console.log("DATABASE_URL is not set; skipping Neon seed");
  process.exit(0);
}
const sql = neon(url);
await sql.query(`create schema if not exists ${SCHEMA}`);
const schema = await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8");
const schemaWithoutComments = schema
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .replace(
    /\b(sessions|bills|bill_contents|general_questions|councilors)\b/g,
    `${SCHEMA}.$1`,
  );
for (const stmt of schemaWithoutComments.split(/;\s*\n/).filter((s) => s.trim())) {
  await sql.query(stmt);
}
const seed = JSON.parse(
  await readFile(new URL("../src/lib/data/seed.json", import.meta.url), "utf8"),
);
for (const s of seed.sessions) {
  await sql.query(
    `insert into ${SCHEMA}.sessions (id,name,kind,starts_on,ends_on,status,summary,source_url,sort_order)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    on conflict (id) do update set name=excluded.name,kind=excluded.kind,starts_on=excluded.starts_on,ends_on=excluded.ends_on,status=excluded.status,summary=excluded.summary,source_url=excluded.source_url,sort_order=excluded.sort_order`,
    [s.id, s.name, s.kind, s.starts_on, s.ends_on, s.status, s.summary, s.source_url, s.sort_order],
  );
}
for (const b of seed.bills) {
  await sql.query(
    `insert into ${SCHEMA}.bills (id,session_id,number_label,kind,title,result,source_url,source_is_pdf,sort_order)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    on conflict (id) do update set session_id=excluded.session_id,number_label=excluded.number_label,kind=excluded.kind,title=excluded.title,result=excluded.result,source_url=excluded.source_url,source_is_pdf=excluded.source_is_pdf,sort_order=excluded.sort_order`,
    [b.id, b.session_id, b.number_label, b.kind, b.title, b.result, b.source_url, b.source_is_pdf, b.sort_order],
  );
}
for (const c of seed.bill_contents) {
  await sql.query(
    `insert into ${SCHEMA}.bill_contents (bill_id,level,summary,body,source_url)
    values ($1,$2,$3,$4,$5)
    on conflict (bill_id,level) do update set summary=excluded.summary,body=excluded.body,source_url=excluded.source_url`,
    [c.bill_id, c.level, c.summary, c.body, c.source_url],
  );
}
for (const q of seed.general_questions) {
  await sql.query(
    `insert into ${SCHEMA}.general_questions (session_id,member_name,faction,topics,answer_summary,notice_only,source_url,sort_order)
    values ($1,$2,$3,$4::jsonb,$5,$6,$7,$8)
    on conflict (session_id,sort_order) do update set member_name=excluded.member_name,faction=excluded.faction,topics=excluded.topics,answer_summary=excluded.answer_summary,notice_only=excluded.notice_only,source_url=excluded.source_url`,
    [q.session_id, q.member_name, q.faction, JSON.stringify(q.topics), q.answer_summary, q.notice_only, q.source_url, q.sort_order],
  );
}
for (const c of seed.councilors) {
  await sql.query(
    `insert into ${SCHEMA}.councilors (seat_number,name,role,faction,source_url)
    values ($1,$2,$3,$4,$5)
    on conflict (seat_number) do update set name=excluded.name,role=excluded.role,faction=excluded.faction,source_url=excluded.source_url`,
    [c.seat_number, c.name, c.role, c.faction, c.source_url],
  );
}
console.log(
  `seeded schema=${SCHEMA} sessions=${seed.sessions.length} bills=${seed.bills.length} questions=${seed.general_questions.length} councilors=${seed.councilors.length}`,
);
