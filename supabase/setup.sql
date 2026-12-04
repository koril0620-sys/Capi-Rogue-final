-- 캐피로그 새 Supabase 프로젝트 한 번에 설정
-- SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. (schema.sql + migrations/ 를 합친 것)
-- 실행 전에 Authentication > Sign In / Providers > Email 에서 'Confirm email'을 꺼주세요.

-- player_accounts 테이블
create table if not exists public.player_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  display_name text,
  password_hash text, -- 예전 계정 이전용. 새 계정은 Supabase Auth가 비밀번호를 관리
  user_type text not null default 'general',
  achievements jsonb default '[]'::jsonb,
  education_progress jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- save_slots 테이블
create table if not exists public.save_slots (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  slot_number integer not null check (slot_number between 1 and 5),
  game_state jsonb not null,
  saved_at timestamptz default now(),
  unique(player_id, slot_number)
);

-- records 테이블
create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.player_accounts(id) on delete cascade,
  result_type text not null default 'CLEAR',
  clear_grade text,
  advisor_id text,
  final_capital bigint,
  clear_floor integer,
  playtime integer,
  profit_turns integer,
  loss_turns integer,
  max_share float,
  bankruptcy_count integer,
  external_events integer,
  event_success_rate float,
  rival_dominated integer,
  monopol_clears jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- RLS 정책, 함수(랭킹, 예전 계정 이전 등)는 migrations/ 폴더의 SQL을 이어서 실행하세요.

-- ===== migrations/20261204000000_auth_rls_leaderboard.sql =====
-- 캐피로그: Supabase Auth 전환 + RLS 강화 + 랭킹
-- Supabase SQL Editor에서 한 번 실행하세요. 여러 번 실행해도 안전하도록 작성했습니다.
-- 실행 전 대시보드 > Authentication > Providers > Email 에서 "Confirm email"을 꺼주세요.

-- 1) 저장 슬롯 테이블 (앱 코드가 사용하는 이름)
create table if not exists public.save_slots (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  slot_number integer not null check (slot_number between 1 and 5),
  game_state jsonb not null,
  saved_at timestamptz default now(),
  unique (player_id, slot_number)
);

-- 2) 비밀번호 해시는 이제 Supabase Auth가 관리하므로 컬럼을 선택 항목으로 바꾼다.
alter table public.player_accounts alter column password_hash drop not null;

-- 3) RLS: 본인 데이터만 접근
alter table public.player_accounts enable row level security;
alter table public.save_slots enable row level security;
alter table public.records enable row level security;

drop policy if exists "본인 계정 접근" on public.player_accounts;
drop policy if exists "본인 기록 접근" on public.records;
drop policy if exists "own account" on public.player_accounts;
drop policy if exists "own saves" on public.save_slots;
drop policy if exists "own records" on public.records;

-- 기존 save_slots에 걸려 있던 정책도 모두 제거 (이름을 알 수 없으므로 반복문으로)
do $$
declare pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in ('save_slots', 'player_accounts', 'records')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

create policy "own account" on public.player_accounts
  for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "own saves" on public.save_slots
  for all to authenticated
  using (player_id = auth.uid())
  with check (player_id = auth.uid());

create policy "own records" on public.records
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4) 아이디 중복 확인 (비밀번호 등은 노출하지 않음)
create or replace function public.is_username_taken(p_username text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.player_accounts where lower(username) = lower(p_username));
$$;
grant execute on function public.is_username_taken(text) to anon, authenticated;

-- 5) 예전 계정 이전: 옛 해시가 맞는지 확인
create or replace function public.check_legacy_login(p_username text, p_hash text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.player_accounts
    where username = p_username
      and password_hash is not null
      and password_hash = p_hash
  );
$$;
grant execute on function public.check_legacy_login(text, text) to anon, authenticated;

-- 6) 예전 계정 이전: 방금 만든 Auth 사용자에게 옛 계정과 저장 데이터를 넘긴다.
create or replace function public.claim_legacy_account(p_username text, p_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  old_row public.player_accounts%rowtype;
  new_id uuid := auth.uid();
begin
  if new_id is null then
    raise exception 'not authenticated';
  end if;

  select * into old_row from public.player_accounts
  where username = p_username and password_hash = p_hash
  limit 1;

  if not found then
    return false;
  end if;

  if old_row.id = new_id then
    return true;
  end if;

  update public.player_accounts
    set username = old_row.username || '__legacy_' || old_row.id
    where id = old_row.id;

  insert into public.player_accounts (id, username, display_name, password_hash, user_type, achievements, education_progress, created_at)
  values (new_id, old_row.username, old_row.display_name, null, old_row.user_type, old_row.achievements, old_row.education_progress, old_row.created_at);

  update public.save_slots set player_id = new_id where player_id = old_row.id;
  update public.records set user_id = new_id where user_id = old_row.id;

  delete from public.player_accounts where id = old_row.id;
  return true;
end;
$$;
grant execute on function public.claim_legacy_account(text, text) to authenticated;

-- 7) 랭킹: 아이디와 기록만 공개 (플레이어별 최고 기록 1개)
create or replace function public.get_leaderboard(p_limit integer default 20)
returns table (
  username text,
  result_type text,
  clear_grade text,
  advisor_id text,
  clear_floor integer,
  final_capital bigint,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select best.* from (
    select distinct on (a.id)
      a.username, r.result_type, r.clear_grade, r.advisor_id, r.clear_floor, r.final_capital, r.created_at
    from public.records r
    join public.player_accounts a on a.id = r.user_id
    order by a.id, r.clear_floor desc nulls last, r.final_capital desc nulls last
  ) best
  order by best.clear_floor desc nulls last, best.final_capital desc nulls last
  limit least(greatest(p_limit, 1), 100)
$$;
grant execute on function public.get_leaderboard(integer) to anon, authenticated;

-- ===== migrations/20261204010000_table_grants.sql =====
-- 새 Supabase 프로젝트는 SQL로 만든 테이블에 API 권한을 자동으로 주지 않는다.
-- 로그인한 사용자(authenticated)에게 테이블 권한을 준다. 실제 접근 범위는 RLS(본인 데이터만)가 제한한다.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.player_accounts to authenticated;
grant select, insert, update, delete on table public.save_slots to authenticated;
grant select, insert, update, delete on table public.records to authenticated;
