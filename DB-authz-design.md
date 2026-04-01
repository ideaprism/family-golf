# 가족 골프 소통 앱 DB/권한 설계 (MVP)

## 1. 설계 원칙

- 비로그인 사용자는 전체 열람 가능
- 로그인 사용자(가족 고정 계정)는 콘텐츠 CRUD 가능
- 특정 관리자 전용 권한 없이 가족 계정 전체에 동일 작성 권한 부여
- 향후 공개 범위 제어를 위해 `visibility_scope` 확장 필드 고려

## 2. 엔티티 구성

1. users
2. lessons
3. lesson_reactions
4. lesson_comments
5. board_posts
6. board_reactions
7. board_comments
8. score_entries
9. ability_snapshots

## 3. 테이블 스키마 (초안)

## 3.1 users

- id (PK, uuid)
- username (unique, 고정 계정 ID)
- display_name
- role (기본값: family_member)
- is_active (boolean)
- created_at
- updated_at

## 3.2 lessons

- id (PK, uuid)
- author_id (FK -> users.id)
- title
- summary
- description (text)
- youtube_url
- tags (json or text array)
- visibility_scope (기본값: public)
- created_at
- updated_at
- deleted_at (soft delete)

## 3.3 lesson_reactions

- id (PK, uuid)
- lesson_id (FK -> lessons.id)
- user_id (FK -> users.id)
- emoji_type
- created_at

제약:
- unique(lesson_id, user_id, emoji_type)

## 3.4 lesson_comments

- id (PK, uuid)
- lesson_id (FK -> lessons.id)
- user_id (FK -> users.id)
- parent_comment_id (nullable, self FK)
- content (text)
- created_at
- updated_at
- deleted_at (soft delete)

규칙:
- parent_comment_id가 null이면 댓글
- parent_comment_id가 존재하면 대댓글
- MVP에서는 1단계 대댓글까지만 허용

## 3.5 board_posts

- id (PK, uuid)
- author_id (FK -> users.id)
- category (equipment, knowhow, question, review)
- title
- content (text)
- visibility_scope (기본값: public)
- created_at
- updated_at
- deleted_at

## 3.6 board_reactions

- id (PK, uuid)
- post_id (FK -> board_posts.id)
- user_id (FK -> users.id)
- emoji_type
- created_at

제약:
- unique(post_id, user_id, emoji_type)

## 3.7 board_comments

- id (PK, uuid)
- post_id (FK -> board_posts.id)
- user_id (FK -> users.id)
- parent_comment_id (nullable, self FK)
- content (text)
- created_at
- updated_at
- deleted_at

규칙:
- lesson_comments와 동일한 스레드 정책 적용

## 3.8 score_entries

- id (PK, uuid)
- user_id (FK -> users.id)
- play_type (screen, field)
- par_total (기준타수)
- score_total (최종 스코어)
- eagle_count
- birdie_count
- par_count
- bogey1_count
- bogey2_count
- bogey3plus_count
- played_at (date)
- created_at
- updated_at

검증 규칙:
- 각 카운트 값은 0 이상 정수
- 항목 합계 검증은 라운드 정책에 맞게 서비스 레이어에서 처리

## 3.9 ability_snapshots

- id (PK, uuid)
- user_id (FK -> users.id)
- source_type (screen, field, merged)
- score_management (0-100)
- stability (0-100)
- birdie_productivity (0-100)
- risk_control (0-100)
- aggressiveness (0-100)
- insight_text
- computed_from_start (date)
- computed_from_end (date)
- created_at

설명:
- 차트 렌더링 최적화를 위해 계산 결과를 스냅샷 형태로 저장
- 초기에는 실시간 계산 후 저장, 추후 배치 계산으로 전환 가능

## 4. 관계 요약

- users 1:N lessons
- users 1:N board_posts
- users 1:N lesson_comments / board_comments
- users 1:N score_entries
- lessons 1:N lesson_reactions / lesson_comments
- board_posts 1:N board_reactions / board_comments
- score_entries N:1 users, ability_snapshots N:1 users

## 5. 권한 정책 (AuthZ)

## 5.1 권한 매트릭스

| 기능 | 비로그인 | 로그인 |
|---|---|---|
| 레슨/게시판/능력치 조회 | 허용 | 허용 |
| 레슨 CRUD | 금지 | 허용 |
| 게시글 CRUD | 금지 | 허용 |
| 반응/댓글/대댓글 CRUD | 금지 | 허용 |
| 스코어 입력/수정 | 금지 | 허용 |

## 5.2 소유권 정책

- 수정/삭제는 기본적으로 작성자 본인 허용
- MVP 단순화를 위해 가족 계정 사용자 간 상호 수정/삭제는 기본 금지
- 단, 운영 정책상 필요하면 `moderator` 롤 추가로 확장 가능

## 5.3 비로그인 정책

- GET 계열 공개 API 허용
- POST/PATCH/DELETE는 401 반환
- 작성 버튼 클릭 시 로그인 유도 UI 표시

## 6. API 권한 규칙 (요약)

## 6.1 공개 조회 API

- GET /lessons
- GET /lessons/{id}
- GET /board-posts
- GET /board-posts/{id}
- GET /abilities/{userId}

## 6.2 인증 필요 API

- POST /lessons
- PATCH /lessons/{id}
- DELETE /lessons/{id}
- POST /lessons/{id}/reactions
- POST /lessons/{id}/comments
- POST /lessons/{id}/comments/{commentId}/replies
- POST /board-posts
- PATCH /board-posts/{id}
- DELETE /board-posts/{id}
- POST /board-posts/{id}/reactions
- POST /board-posts/{id}/comments
- POST /board-posts/{id}/comments/{commentId}/replies
- POST /scores

## 7. 인덱스 권장안

- lessons(created_at desc)
- board_posts(created_at desc)
- lesson_comments(lesson_id, created_at)
- board_comments(post_id, created_at)
- score_entries(user_id, play_type, played_at desc)
- ability_snapshots(user_id, source_type, created_at desc)

## 8. 데이터 보존/삭제 정책

- 사용자 액션 로그 보존을 위해 soft delete 우선
- 삭제된 댓글/대댓글은 "삭제된 메시지" 플레이스홀더로 렌더링 가능
- 계정 비활성화 시 기존 콘텐츠는 유지, 신규 작성만 제한

## 9. 확장 고려사항

- 공개 범위 제어 토글 추가 시 `visibility_scope` 컬럼 중심 확장
- OCR 기능 도입 시 `score_uploads` 테이블 추가
- 파일 메타(원본 이미지, OCR 결과, 검수 상태) 분리 저장
