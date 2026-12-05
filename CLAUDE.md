# 고등학교 학사일정·시수 편성 — 작업 인수인계

이 문서는 다른 컴퓨터(맥미니 등)에서 Claude Code로 이어서 작업하기 위한 안내입니다.
Claude Code는 이 폴더에서 실행되면 이 파일을 자동으로 읽습니다. 사용자와는 **한국어로** 대화합니다.

## 프로젝트 한눈에
- 고등학교 교사가 쓰는 **학사일정 + 창체·수업 시수 편성** 웹앱.
- 참고한 서비스: 리천 "학사 일정·시수 편성 도우미"(haksa.richeon.kr). 기능만 참고하고 화면·양식은 따로 설계함 (베끼지 않기).
- **파일 하나(`index.html`)** 로 동작. 빌드·서버·라이브러리 없음. 브라우저로 열면 바로 실행.
- 대상: **고등학교 전용** (사용자 결정). 2022 개정 교육과정·고교학점제 기준.
  - 창체 3영역: 자율·자치활동 / 동아리활동 / 진로활동 (봉사 영역·자유학기 없음)
  - 법정 수업일수 190일, 1학점 = 50분 × 16회

## 파일
| 파일 | 내용 |
|---|---|
| `index.html` | 앱 전체 (HTML + CSS + JS, 약 1,300줄) |
| `README.md` | 사용자용 기능 설명 |
| `tests/smoke.js` | Playwright 점검 스크립트 (`node tests/smoke.js`) |
| `CLAUDE.md` | 이 문서 |

## 맥미니에서 시작하기
```bash
git clone https://github.com/agoogoong-web/2027academic.git
cd 2027academic
open index.html                # 앱 실행 (기본 브라우저)
claude                         # Claude Code로 이어서 작업
```
점검 스크립트를 쓰려면 최초 1회:
```bash
npm init -y && npm i -D playwright && npx playwright install chromium
node tests/smoke.js            # "통과"가 나오면 정상
```
- 저장소는 **비공개**. clone 할 때 GitHub 로그인이 필요함 (`gh auth login` 또는 브라우저 로그인).
- 작업 브랜치: `main` (Claude 클라우드 세션에서 쓰던 `claude/relaxed-heisenberg-xo0fcr`는 main과 동일, 더 쓰지 않아도 됨).

## 코드 구조 (`index.html` 의 `<script>`)
날짜는 모두 `'YYYY-MM-DD'` 문자열, 계산은 UTC (`toD`, `toS`, `addDays`, `dow`).

- **공휴일** `holidaysForCalendarYear(y)`: 고정 공휴일 + 음력 표 `LUNAR`(설날·추석·부처님오신날, 2024~2032 일부) + 선거일 `EXTRA` + 대체공휴일 규칙(설·추석은 일요일/겹침, 나머지는 토·일/겹침).
  새 학년도 지원하려면 `LUNAR`, `EXTRA`, `YEARS` 배열에 추가.
- **상태 `state`** (localStorage 키 `haksa-hs-v2`, JSON 저장/불러오기 동일 구조, `normalize()`로 옛 파일 보정):
  - `dates`: sem1Start, sem1End(여름방학식), sem2Start, sem2End(겨울방학식), springStart·yearEnd(2월 등교 모드)
  - `disc` 재량휴업일, `customHolidays`, `removedHolidays`
  - `events[]`: `{id,start,end,name,type(event|exam|ceremony|note), grades[1..3], pFrom,pTo(교시, null=하루 전체), treat(none|auto|club|career|exam|off), half(반 나눔 0.5시수), restOff(나머지 교시 수업 없음)}`
  - `swaps{date: 요일번호}`: 그날 다른 요일 시간표로 운영
  - `grades{1..3}`: `periods[0..6]` 요일별 교시 수, `fixed[]` 정규 시간표 고정 창체 `{dow,p,area}`
  - `targets{1..3}`: 창체 편성 시수 `{auto,club,career}` (기본값은 **예시**)
  - `minCount`(학점당 횟수, 16), `examCounts`(지필평가 교시를 횟수에 포함할지)
- **계산** `gradeDay(date, grade)` → 하루 교시별 슬롯(class/auto/club/career/exam/off). `compute()` → 전역 `C`
  (`C.days`, `C.byDate`, `C.agg[학년][학기 0|1|2]` = 수업일수·영역별 시수·`cnt["요일-교시"]` 정규수업 횟수).
- **자동 생성** `generate()`: 개학 3/2 이후 첫 수업일, 여름방학식 7월 셋째 주 금요일 무렵, 2학기 개학 8월 셋째 주 월요일 무렵, 징검다리 재량휴업, 수능일(11월 셋째 목) 재량휴업, 남은 일수로 종업일 계산, 지필평가(4일, 1~3교시 시험 후 귀가)·학력평가(날짜 확인 표시)·행사 배치.
  `fitToTarget()`: 종업일만 다시 계산. `balanceDows()`: 학점제 기준 미달 요일을 여유 요일 수업일의 시간표 대체로 보충.
- **화면** 탭 5개: 연간 달력 `renderCalendar` / 주간 교시표 `renderWeek` / 시수 배정 `renderHours` / 일정 목록 `renderList` / 출력물 `renderDoc`.
  날짜·교시 칸 클릭 → `openDay(date, {grade,p})` 모달.
- **출력물** `docHtml(type)`: week1·week2(주간 학사일정표), annual(달력형), annualList(목록형), desk(월간 탁상용), ch(창체 계획표), plan(수업일수·시수 운영 계획, 결재란). 인쇄는 `#printArea`에 넣고 `window.print()` (A4 가로).
- **내보내기**: CSV(나이스 참고용 — 실제 나이스 업로드 양식은 미확인), 엑셀(.xls HTML 표), .ics, JSON.
- 테스트용 전역: `window.__haksa.state`, `window.__haksa.C`.

## 지금까지 결정·확인된 것
- 2027학년도 기본 생성 결과: 수업일수 190일(1학기 96 · 2학기 94), 개학 3/2, 여름방학식 7/16, 2학기 개학 8/17(8/16 대체공휴일), 종업 2028-01-06.
  기본 상태에서 2학기 월요일이 14회로 학점제 미달 → "요일 균형 자동 맞추기"로 11/12·11/19를 월요일 시간표로 바꿔 해결됨.
- 창체 편성 시수 기본값(자율·자치 56, 동아리 36, 진로 16)과 학력평가 날짜는 예시 → 사용자에게 확인받아야 함.
- 지필평가 시간을 학점 수업 횟수에 포함할지는 학교 기준에 따라 다름 → 설정으로 둠(기본: 미포함).

## 남은 일 / 다음 후보
1. **배포 방법 결정** (사용자 선택 대기):
   - GitHub Pages: 저장소가 비공개 + 무료 플랜이라 켜지지 않음(`has_pages: false`). 공개로 바꾸거나 Pro 필요.
   - 대안: 파일 직접 열기 / Netlify Drop / **구글 스프레드시트**(A: 결과를 시트로 만들기, B: Apps Script 웹 앱으로 앱 올리기) — 사용자가 구글 시트 쪽에 관심.
2. 학교 실제 정보 반영: 학교명, 개교기념일, 정규 시간표(요일별 교시, 고정 창체), 창체 편성 시수, 학력평가 실제 날짜.
3. 나이스 학사일정 실제 업로드 양식 확인 후 CSV 열 맞추기.
4. 3학년 2학기(수능 이후) 운영, 학년별 다른 방학일 등 필요 시 추가.

## 작업 규칙
- 사용자는 고등학교 교사. 설명·화면 문구는 한국어, 쉬운 말로.
- 수정 후 `node tests/smoke.js`로 점검하고, 화면 변경은 스크린샷으로 확인.
- 다른 서비스의 화면·양식을 그대로 베끼지 않기.
