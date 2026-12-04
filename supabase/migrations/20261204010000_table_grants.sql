-- 새 Supabase 프로젝트는 SQL로 만든 테이블에 API 권한을 자동으로 주지 않는다.
-- 로그인한 사용자(authenticated)에게 테이블 권한을 준다. 실제 접근 범위는 RLS(본인 데이터만)가 제한한다.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.player_accounts to authenticated;
grant select, insert, update, delete on table public.save_slots to authenticated;
grant select, insert, update, delete on table public.records to authenticated;
