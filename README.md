# 나의 포트폴리오

그림, 글, 활동을 담는 한국어 포트폴리오 웹앱입니다. Next.js App Router, TypeScript, Tailwind CSS와 Supabase를 사용합니다.

## Supabase 최초 설정

1. 포트폴리오에 사용할 Supabase 프로젝트의 SQL Editor를 엽니다. 기존 프로젝트에서는 `portfolio_profile`, `portfolio_entries`, `portfolio_admins` 테이블과 `portfolio-images` 버킷이 있는지 확인합니다. 해당 이름이 이미 사용 중이면 기존 설정을 확인한 뒤 적용합니다.
2. [스키마·권한·버킷 마이그레이션](supabase/migrations/20261201000100_portfolio.sql)과 [공개 사진 접근 마이그레이션](supabase/migrations/20261208000100_portfolio_public_photo_access.sql)을 순서대로 실행합니다. 첫 번째 파일을 이미 적용한 프로젝트에서는 공개 사진 접근 마이그레이션을 추가로 실행합니다.
3. `supabase/seed.local.sql`을 실행합니다. 이 파일에는 개인 포트폴리오의 초기 콘텐츠가 들어 있으며 Git에서 제외됩니다. 소개 한 행과 기록 9건을 생성하며 기존 행을 덮어쓰지 않습니다. 사이트 전체 공개는 꺼진 상태로 시작합니다.
4. **Authentication → Users**에서 실제 관리자 이메일 계정을 만들거나 기존 계정을 선택합니다. 사용자의 UUID를 [관리자 등록 SQL](supabase/register-admin.example.sql)의 자리표시자에 넣어 실행합니다. 포트폴리오 전용 프로젝트에서는 Auth 설정에서 신규 가입을 끌 수 있습니다.

로그인에는 관리자 이메일과 계정 비밀번호를 사용합니다. 사이트에는 DB 비밀번호나 Supabase 비밀 키가 필요하지 않습니다. 다른 곳에 공유한 DB 비밀번호는 Dashboard에서 갱신할 수 있습니다. [Supabase 비밀번호 변경 안내](https://supabase.com/kb/troubleshooting/how-do-i-reset-my-supabase-database-password-oTs5sB)

## 로컬 실행

Node.js 22 이상과 npm을 사용합니다. `.env.local`이 없다면 `.env.example`을 복사해 두 값을 채웁니다. Supabase Dashboard의 **Settings → API Keys**에서 publishable key를 확인할 수 있습니다. [Supabase API 키 안내](https://supabase.com/docs/guides/getting-started/api-keys)

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

```sh
npm install
npm run dev
```

| 주소 | 기능 |
| --- | --- |
| `http://localhost:3000/` | 방문자 화면 |
| `http://localhost:3000/admin/login` | 관리자 로그인 |
| `http://localhost:3000/admin` | 소개, 기록, 사진과 공개 상태 관리 |
| `http://localhost:3000/admin/preview` | 저장된 내용과 공개 상태를 함께 보는 관리자 미리보기 |

새 기록은 비공개로 생성됩니다. 기록을 추가할 때 사진 한 장을 함께 저장할 수 있습니다. 기존 기록에서는 **수정 · 사진 추가** 또는 **수정 · 사진 관리**를 열어 파일을 고른 뒤 **기록과 사진 저장**을 누릅니다. 저장된 사진은 **사진 삭제**로 지울 수 있습니다. 사이트와 기록이 모두 공개 상태인 경우에 기록과 사진이 방문자에게 표시됩니다. 사진은 3MB 이하의 JPG·PNG·WebP를 사용할 수 있습니다. 서버가 자동으로 방향을 보정하고 긴 변을 1600px 이하로 줄여 WebP로 저장합니다.

## 검증

```sh
npm run typecheck
npm run lint
npm run build
```

Supabase 테스트 프로젝트에서 관리자용 계정과 일반 계정을 각각 준비합니다. 세 역할에서 다음 동작을 확인할 수 있습니다.

| 역할 | 확인할 동작 |
| --- | --- |
| 익명 방문자 | 전체 비공개 시 준비 화면과 사진 404. 전체 공개 시 공개 기록만 표시. 이전에 열린 사진 주소는 해당 기록이나 사이트를 비공개로 바꾼 다음 요청에 404. |
| 일반 계정 | 관리자 페이지, 미리보기, 관리자 사진을 열 수 없음. 해당 계정의 토큰을 사용해 직접 Data API와 Storage에 접근해도 쓰기 권한이 없음. |
| 관리자 | 새 기록, 글 수정, 사진 추가·교체·삭제, 공개 변경, 기록 삭제가 새로고침과 재로그인 뒤에도 반영됨. 저장 중에는 버튼이 잠기고 실패하면 입력 내용이 유지됨. |

공개 홈의 섹션 메뉴와 카드 배치를 360px, 768px, 데스크톱에서 확인합니다. 3MB를 넘는 파일과 잘못된 파일 형식도 시도해 오류 안내가 보이는지 확인합니다.

## 배포

Next.js와 Node.js 런타임을 지원하는 환경을 사용합니다. 호스팅 환경에 위 두 변수를 설정한 뒤 빌드합니다. 자체 호스팅에서는 `npm run build`와 `npm start`로 실행합니다. 공개 화면, 관리자 화면과 사진 응답의 캐시 설정이 적용되도록 호스팅 환경의 별도 공유 캐시 규칙을 확인합니다. [Next.js 자체 호스팅 안내](https://nextjs.org/docs/app/guides/self-hosting)

관리자 미리보기에서 공개 예정 문장과 사진을 확인합니다. 공개할 준비가 되면 **사이트 전체 공개**를 켜고 **공개 설정 저장**을 누릅니다. `plan.md`, `.env.local`, `supabase/seed.local.sql`은 `.gitignore`로 제외되어 있습니다.
