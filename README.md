# CapiRogue 캐피로그

경제 교육용 로그라이크 경영 시뮬레이션. React + Vite + Zustand, 서버는 Supabase.

## 개발

```bash
npm install
cp .env.example .env.local   # Supabase URL, anon key 입력
npm run dev
npm test                     # vitest
npm run lint
npm run build
```

Supabase 설정이 없어도 게스트 모드로 플레이할 수 있습니다 (저장은 브라우저 localStorage).

## Supabase 설정

1. **Authentication > Providers > Email** 에서 *Confirm email* 을 끕니다.
   아이디를 내부용 이메일(`아이디@capirogue.app`)로 바꿔 Supabase Auth에 가입시키기 때문에 실제 메일은 보내지 않습니다.
2. SQL Editor에서 실행합니다.
   - **새 프로젝트**: `supabase/setup.sql` 하나만 실행 (스키마 + 마이그레이션을 합친 파일, 여러 번 실행해도 안전)
   - **기존 프로젝트**: `supabase/migrations/20261204000000_auth_rls_leaderboard.sql`만 실행
     - 본인 데이터만 읽고 쓰는 RLS
     - 아이디 중복 확인, 예전 계정 이전, 랭킹 RPC
3. AI 어드바이저 (선택)
   ```bash
   supabase functions deploy ai-advisor
   supabase secrets set OPENAI_API_KEY=sk-...
   ```
   OpenAI 키는 서버에만 둡니다. `VITE_OPENAI_API_KEY`는 더 이상 쓰지 않습니다.
   게임이 부르는 함수 이름은 기본 `quick-processor`(현재 배포된 함수)입니다.
   다른 이름으로 배포했다면 Vercel 환경변수 `VITE_AI_FUNCTION_NAME`에 그 이름을 넣으세요.

### 예전 계정

Supabase Auth 도입 전에 만든 계정은 처음 로그인할 때 자동으로 옮겨집니다
(옛 비밀번호 확인 → Auth 계정 생성 → 저장 슬롯과 기록 이전).

## 밸런스 시뮬레이터

```bash
npm run sim                 # 어드바이저별 300판 자동 플레이
SIM_RUNS=1000 npm run sim   # 판 수 변경
SIM_POLICY=analyst npm run sim   # 모두 같은 이벤트 선택 성향으로 비교
SIM_TRACE=raider npm run sim     # 한 판을 층별로 출력
```

실제 정산·이벤트·보상 로직을 그대로 쓰고, 가격·발주·이벤트 선택만 봇이 대신합니다.
어드바이저 수치는 `src/logic/advisorEffects.js`에 모여 있습니다.

## 주요 기능

- 120층(개월) 경영, MONOPOL 라이벌 스테이지, 보스전
- 난이도(쉬움/보통/어려움)와 시드 모드(무작위, 오늘의 챌린지, 직접 입력)
- 캐피 포인트와 영구 강화 (타이틀 > 성장)
- 경기 국면별 이벤트와 연쇄 이벤트
- 랭킹 (타이틀 > 랭킹)

## 구조

- `src/logic/` 게임 엔진 (정산, 수요, 이벤트, 대출, 난수 `rng.js`, 영구 강화 `metaEngine.js`)
- `src/constants/` 데이터 (이벤트, 라이벌, 업적, 난이도, 영구 강화)
- `src/screens/`, `src/components/` 화면
- `src/__tests__/` vitest 테스트
- `supabase/` 스키마, 마이그레이션, Edge Function
