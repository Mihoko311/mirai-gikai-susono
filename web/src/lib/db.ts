import { neon } from "@neondatabase/serverless";
import seed from "./data/seed.json";
import type { SiteData } from "./types";

// 本番はNeon前提。DATABASE_URL（Vercel環境変数のみ）が未設定のローカルでは
// 同梱seedデータで表示するフォールバックを使う。接続文字列はコードに書かない。
// Neon無料プランのプロジェクト上限のため、既存Neonプロジェクトに相乗りし、
// 自治体ごとのスキーマ（susono）にデータを置く（2026-12-24ユーザー選択）。
const SCHEMA = "susono";

export async function getSiteData(): Promise<SiteData> {
  const url = process.env.DATABASE_URL;
  if (!url) return seed as SiteData;
  const sql = neon(url);
  const [sessions, bills, bill_contents, general_questions, councilors] =
    await Promise.all([
      sql.query(
        `select id,name,kind,starts_on::text,ends_on::text,status,summary,source_url,sort_order from ${SCHEMA}.sessions order by sort_order`,
      ),
      sql.query(
        `select id,session_id,number_label,kind,title,result,source_url,source_is_pdf,sort_order from ${SCHEMA}.bills order by session_id,sort_order`,
      ),
      sql.query(
        `select bill_id,level,summary,body,source_url from ${SCHEMA}.bill_contents`,
      ),
      sql.query(
        `select session_id,member_name,faction,topics,answer_summary,notice_only,source_url,sort_order from ${SCHEMA}.general_questions order by session_id,sort_order`,
      ),
      sql.query(
        `select seat_number,name,role,faction,source_url from ${SCHEMA}.councilors order by seat_number`,
      ),
    ]);
  return {
    sessions,
    bills,
    bill_contents,
    general_questions,
    councilors,
  } as unknown as SiteData;
}
