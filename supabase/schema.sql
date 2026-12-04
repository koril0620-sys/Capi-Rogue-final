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
