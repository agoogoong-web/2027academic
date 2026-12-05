// 앱 점검 스크립트: node tests/smoke.js
// 필요: npm i -D playwright && npx playwright install chromium (맥미니 최초 1회)
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const url = "file://" + path.resolve(__dirname, "..", "index.html");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", d => d.accept());
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const r = await page.evaluate(() => {
    const { C, state } = window.__haksa;
    const g = n => C.agg[n][0];
    return { total: C.total, target: state.target, dates: state.dates, g1: g(1), g3: g(3) };
  });
  const fail = [];
  if (r.total < r.target) fail.push(`수업일수 ${r.total} < ${r.target}`);
  if (r.dates.sem1Start !== "2027-03-02") fail.push(`1학기 개학 ${r.dates.sem1Start}`);
  if (r.dates.sem2Start !== "2027-08-17") fail.push(`2학기 개학 ${r.dates.sem2Start} (8/16 대체공휴일 반영 확인)`);

  // 요일 균형 자동 맞추기
  await page.click(".tabs button[data-tab=hours]");
  await page.click("#btnBalance");
  const minOk = await page.evaluate(() => /충족/.test(document.getElementById("summary").innerText));
  if (!minOk) fail.push("요일 균형 후에도 학점제 기준 미달");

  // 출력물 전부 렌더링
  await page.click(".tabs button[data-tab=docs]");
  for (const t of ["week1", "week2", "annual", "annualList", "desk", "ch", "plan"]) {
    await page.selectOption("#docType", t);
    const len = await page.evaluate(() => document.getElementById("docPreview").innerHTML.length);
    if (len < 500) fail.push(`출력물 ${t} 비어 있음`);
  }
  await page.screenshot({ path: path.join(__dirname, "screenshot.png") });
  await browser.close();

  if (errors.length) fail.push("페이지 오류: " + errors.join(" / "));
  console.log(`수업일수 ${r.total}일 · 1학년 시수 ${r.g1.total} · 3학년 시수 ${r.g3.total}`);
  if (fail.length) { console.error("실패:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("통과");
})();
