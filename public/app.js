const state = {
  token: localStorage.getItem("familyGolfToken"),
  user: null,
  users: [],
  abilityMode: "merged",
  abilityUserId: "",
  radarChart: null,
  lessonTagFilter: "",
  lessonSort: "recent",
  postCatFilter: "",
  allLessons: [],
  allPosts: []
};

const authButton = document.getElementById("auth-button");
const loginDialog = document.getElementById("login-dialog");
const loginForm = document.getElementById("login-form");
const homeSummary = document.getElementById("home-summary");
const lessonList = document.getElementById("lesson-list");
const postList = document.getElementById("post-list");
const mePanel = document.getElementById("me-panel");
const abilityChart = document.getElementById("ability-chart");

const lessonForm = document.getElementById("lesson-form");
const postForm = document.getElementById("post-form");
const scoreForm = document.getElementById("score-form");

function requireLogin() {
  if (state.user) return true;
  loginDialog.showModal();
  return false;
}

function showToast(message, type = "info") {
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401) {
    state.token = null;
    state.user = null;
    localStorage.removeItem("familyGolfToken");
    renderAuthButton();
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "요청 처리에 실패했습니다.");
  }
  return data;
}

function renderAuthButton() {
  authButton.textContent = state.user
    ? `${state.user.displayName} (로그아웃)`
    : "로그인";
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-content").forEach((node) => {
    node.classList.toggle("active", node.id === tabId);
  });
  document.querySelectorAll(".bottom-tabs button").forEach((node) => {
    node.classList.toggle("active", node.dataset.tab === tabId);
  });
}

function cardTitleRow(title, meta = "") {
  return `<h3>${title}</h3><p class="meta">${meta}</p>`;
}

function categoryLabel(category) {
  if (category === "equipment") return "장비 자랑";
  if (category === "knowhow") return "나만의 노하우";
  if (category === "question") return "질문";
  if (category === "review") return "라운딩 후기";
  return category || "기타";
}

function renderHomeSummary(data) {
  homeSummary.innerHTML = `
    <article class="card stat-card">
      <div class="stat-icon">📚</div>
      <div><div class="stat-num">${data.lessonCount}</div><div class="stat-label">레슨</div></div>
    </article>
    <article class="card stat-card">
      <div class="stat-icon">📋</div>
      <div><div class="stat-num">${data.postCount}</div><div class="stat-label">게시글</div></div>
    </article>
    <article class="card stat-card">
      <div class="stat-icon">⛳</div>
      <div><div class="stat-num">${data.scoreCount}</div><div class="stat-label">스코어 기록</div></div>
    </article>
  `;
}

function renderMePanel() {
  const meContents = document.getElementById("me-contents");
  if (!state.user) {
    mePanel.innerHTML = `
      <p>게스트로 열람 중입니다. 작성/수정/삭제는 로그인 후 가능합니다.</p>
      <p class="meta">예시 계정: grandpa / golf80</p>
    `;
    if (meContents) meContents.classList.add("hidden");
    return;
  }
  mePanel.innerHTML = `
    <div class="me-profile">
      <div class="me-avatar">${state.user.displayName.slice(0,1)}</div>
      <div>
        <strong>${state.user.displayName}</strong>
        <p class="meta">@${state.user.username}</p>
      </div>
    </div>
  `;
  if (meContents) meContents.classList.remove("hidden");
  loadMeContents();
}

async function loadMeContents() {
  try {
    const [data, scoreRes] = await Promise.all([
      api("/api/me/contents"),
      api("/api/scores")
    ]);

    const meLessons = document.getElementById("me-lessons");
    if (meLessons) {
      meLessons.innerHTML = data.lessons.length === 0
        ? `<p class="meta">작성한 레슨이 없습니다.</p>`
        : data.lessons.map((x) => `
            <article class="card feed-card" data-goto-tab="lessons">
              <div class="feed-tag">${(x.tags||[]).slice(0,2).map((t)=>`<span class="tag">${t}</span>`).join("")}</div>
              <strong>${x.title}</strong>
              <p class="meta">${new Date(x.createdAt).toLocaleDateString("ko-KR")}</p>
            </article>`).join("");
    }

    const mePosts = document.getElementById("me-posts");
    if (mePosts) {
      mePosts.innerHTML = data.posts.length === 0
        ? `<p class="meta">작성한 게시글이 없습니다.</p>`
        : data.posts.map((x) => `
            <article class="card feed-card" data-goto-tab="posts">
              <span class="tag">${categoryLabel(x.category)}</span>
              <strong>${x.title}</strong>
              <p class="meta">${new Date(x.createdAt).toLocaleDateString("ko-KR")}</p>
            </article>`).join("");
    }

    // 스코어 기록
    const meScores = document.getElementById("me-scores");
    if (meScores) {
      const scores = scoreRes.items || [];
      meScores.innerHTML = scores.length === 0
        ? `<p class="meta">스코어 기록이 없습니다.</p>`
        : scores.map((s) => `
            <div class="card score-item">
              <div class="score-row">
                <span class="tag">${s.playType === "screen" ? "스크린" : "필드"}</span>
                <strong>${s.playedAt}</strong>
                <span class="meta">기준타 ${s.parTotal} / 최종 ${s.scoreTotal}</span>
              </div>
              <p class="meta score-detail">이글 ${s.eagleCount} · 버디 ${s.birdieCount} · 파 ${s.parCount} · 1오버 ${s.bogey1Count} · 2오버 ${s.bogey2Count} · 3오버+ ${s.bogey3plusCount}</p>
              <div class="actions">
                <button data-delete-score-id="${s.id}" class="danger-ghost">🗑 삭제</button>
              </div>
            </div>`).join("");
    }

    const meComments = document.getElementById("me-comments");
    if (meComments) {
      const all = [
        ...data.lessonComments.map((c) => ({ ...c, kind: "레슨" })),
        ...data.postComments.map((c) => ({ ...c, kind: "게시판" }))
      ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
      meComments.innerHTML = all.length === 0
        ? `<p class="meta">작성한 댓글이 없습니다.</p>`
        : all.map((c) => `
            <div class="card comment-item">
              <span class="tag">${c.kind}</span>
              <p>${c.content}</p>
              <p class="meta">${new Date(c.createdAt).toLocaleDateString("ko-KR")}</p>
            </div>`).join("");
    }
  } catch (e) {
    // 비로그인이면 무시
  }
}

function reactionButtons(type, itemId) {
  const emojis = ["like", "clap", "thanks", "fire"];
  return emojis
    .map(
      (emoji) =>
        `<button data-reaction-type="${type}" data-item-id="${itemId}" data-emoji="${emoji}">${emoji}</button>`
    )
    .join("");
}

function canEditAuthor(author) {
  return Boolean(state.user && author && author.id === state.user.id);
}

function renderThread(comments, type, itemId) {
  if (!comments.length) return `<p class="meta">아직 댓글이 없습니다.</p>`;
  return comments
    .map((c) => {
      const replies = c.replies
        .map(
          (r) => `
            <div class="comment reply">
              <strong>${r.author?.displayName || "알 수 없음"}</strong>
              <p>${r.content}</p>
              ${
                canEditAuthor(r.author)
                  ? `<div class="actions">
                      <button data-edit-comment-type="${type}" data-item-id="${itemId}" data-comment-id="${r.id}">수정</button>
                      <button data-delete-comment-type="${type}" data-item-id="${itemId}" data-comment-id="${r.id}">삭제</button>
                    </div>`
                  : ""
              }
            </div>
          `
        )
        .join("");
      return `
        <div class="comment">
          <strong>${c.author?.displayName || "알 수 없음"}</strong>
          <p>${c.content}</p>
          <div class="actions">
            <button data-reply-type="${type}" data-item-id="${itemId}" data-comment-id="${c.id}">답글</button>
            ${
              canEditAuthor(c.author)
                ? `<button data-edit-comment-type="${type}" data-item-id="${itemId}" data-comment-id="${c.id}">수정</button>
                   <button data-delete-comment-type="${type}" data-item-id="${itemId}" data-comment-id="${c.id}">삭제</button>`
                : ""
            }
          </div>
        </div>
        ${replies}
      `;
    })
    .join("");
}

function formatReactionSummary(reactionSummary) {
  return Object.entries(reactionSummary || {})
    .map(([k, v]) => `${k}:${v}`)
    .join("  ");
}

function renderLessonList(items) {
  lessonList.innerHTML = items.length === 0
    ? `<p class="meta">해당 조건의 레슨이 없습니다.</p>`
    : items.map((item) => `
      <article class="card">
        ${cardTitleRow(item.title, `${item.author?.displayName || "알 수 없음"} | ${item.tags.join(", ") || "태그 없음"}`)}
        ${item.imageUrl ? `<img src="${item.imageUrl}" alt="레슨 이미지" class="post-image" loading="lazy" />` : ""}
        <p>${item.summary || ""}</p>
        <a href="${item.youtubeUrl}" target="_blank" rel="noreferrer">유튜브 열기 ↗</a>
        <p class="meta">반응: ${formatReactionSummary(item.reactionSummary) || "없음"} | 댓글: ${item.commentCount}</p>
        <div class="actions">
          ${reactionButtons("lesson", item.id)}
          <button data-open-type="lesson" data-item-id="${item.id}" class="ghost">💬 대화 열기</button>
          ${canEditAuthor(item.author)
            ? `<button data-edit-lesson-id="${item.id}">✏️ 수정</button>
               <button data-delete-lesson-id="${item.id}" class="danger-ghost">🗑 삭제</button>`
            : ""}
        </div>
      </article>`).join("");
}

function applyLessonFilter() {
  let items = [...state.allLessons];
  if (state.lessonTagFilter) {
    items = items.filter((x) => (x.tags || []).includes(state.lessonTagFilter));
  }
  if (state.lessonSort === "reaction") {
    items.sort((a, b) => {
      const ra = Object.values(a.reactionSummary || {}).reduce((s, v) => s + v, 0);
      const rb = Object.values(b.reactionSummary || {}).reduce((s, v) => s + v, 0);
      return rb - ra;
    });
  }
  renderLessonList(items);
}

function buildTagFilterBar(lessons) {
  const tagSet = new Set();
  for (const l of lessons) for (const t of (l.tags || [])) tagSet.add(t);
  const bar = document.getElementById("lesson-tag-filter");
  if (!bar) return;
  const tags = ["", ...tagSet];
  bar.innerHTML = tags.map((t) =>
    `<button class="tag-btn${state.lessonTagFilter === t ? " active" : ""}" data-tag="${t}">${t || "전체"}</button>`
  ).join("");
}

async function loadLessons() {
  const { items } = await api("/api/lessons");
  state.allLessons = items;
  buildTagFilterBar(items);
  applyLessonFilter();
}

function applyPostFilter() {
  let items = [...state.allPosts];
  if (state.postCatFilter) {
    items = items.filter((x) => x.category === state.postCatFilter);
  }
  postList.innerHTML = items.length === 0
    ? `<p class="meta">해당 카테고리의 게시글이 없습니다.</p>`
    : items.map((item) => `
      <article class="card">
        ${cardTitleRow(item.title, `${categoryLabel(item.category)} | ${item.author?.displayName || "알 수 없음"}`)}
        ${item.imageUrl ? `<img src="${item.imageUrl}" alt="게시글 이미지" class="post-image" loading="lazy" />` : ""}
        <p>${item.content}</p>
        <p class="meta">반응: ${formatReactionSummary(item.reactionSummary) || "없음"} | 댓글: ${item.commentCount}</p>
        <div class="actions">
          ${reactionButtons("post", item.id)}
          <button data-open-type="post" data-item-id="${item.id}" class="ghost">💬 대화 열기</button>
          ${canEditAuthor(item.author)
            ? `<button data-edit-post-id="${item.id}">✏️ 수정</button>
               <button data-delete-post-id="${item.id}" class="danger-ghost">🗑 삭제</button>`
            : ""}
        </div>
      </article>`).join("");
}

async function loadPosts() {
  const { items } = await api("/api/posts");
  state.allPosts = items;
  applyPostFilter();
}

const RADAR_LABELS = ["스코어\n관리력", "안정성", "버디\n생산력", "위기\n관리력", "공격성"];
const RADAR_KEYS = ["scoreManagement", "stability", "birdieProductivity", "riskControl", "aggressiveness"];

function abilityInsightText(ability, mode, count) {
  if (count === 0) return "아직 스코어 기록이 없습니다. 스코어를 입력하면 분석이 시작됩니다.";
  const modeLabel = mode === "screen" ? "스크린" : mode === "field" ? "필드" : "전체";
  const top = RADAR_KEYS.reduce((a, b) => (ability[a] >= ability[b] ? a : b));
  const bottom = RADAR_KEYS.reduce((a, b) => (ability[a] <= ability[b] ? a : b));
  const topLabel = RADAR_LABELS[RADAR_KEYS.indexOf(top)].replace("\n", " ");
  const bottomLabel = RADAR_LABELS[RADAR_KEYS.indexOf(bottom)].replace("\n", " ");
  return `${modeLabel} 기록 ${count}개 기준 — 강점: <strong>${topLabel} (${ability[top]})</strong> · 보완 포인트: <strong>${bottomLabel} (${ability[bottom]})</strong>`;
}

function renderRadarChart(datasets, count, mode) {
  // insight text
  const insightEl = document.getElementById("ability-insight");
  const firstAbility = datasets[0]?.ability || {};
  if (insightEl) {
    insightEl.innerHTML = abilityInsightText(firstAbility, mode, count);
  }

  if (state.radarChart) {
    state.radarChart.destroy();
    state.radarChart = null;
  }

  const canvas = document.getElementById("radar-canvas");
  if (!canvas) return;

  const chartDatasets = datasets.map((ds) => ({
    label: ds.label,
    data: RADAR_KEYS.map((k) => ds.ability[k] ?? 0),
    backgroundColor: ds.bg,
    borderColor: ds.border,
    borderWidth: 2,
    pointBackgroundColor: ds.border,
    pointRadius: 4
  }));

  state.radarChart = new Chart(canvas, {
    type: "radar",
    data: {
      labels: RADAR_LABELS,
      datasets: chartDatasets
    },
    options: {
      responsive: true,
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: { stepSize: 20, color: "#8896a4", font: { size: 11 } },
          grid: { color: "#dde4ec" },
          angleLines: { color: "#dde4ec" },
          pointLabels: { color: "#2a3a4a", font: { size: 13, weight: "600" } }
        }
      },
      plugins: {
        legend: {
          display: chartDatasets.length > 1,
          labels: { color: "#2a3a4a", font: { size: 13 } }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw}`
          }
        }
      }
    }
  });
}

async function loadAbility() {
  const userId = state.abilityUserId || state.user?.id || state.users[0]?.id || "";
  state.abilityUserId = userId;

  if (state.abilityMode === "merged") {
    // merged: 스크린+필드 두 데이터셋 겹쳐보기
    const [screenRes, fieldRes] = await Promise.all([
      api(`/api/abilities?userId=${encodeURIComponent(userId)}&playType=screen`),
      api(`/api/abilities?userId=${encodeURIComponent(userId)}&playType=field`)
    ]);
    const datasets = [];
    if (screenRes.count > 0) {
      datasets.push({ label: "스크린", ability: screenRes.ability, bg: "rgba(23,107,88,0.15)", border: "#176b58" });
    }
    if (fieldRes.count > 0) {
      datasets.push({ label: "필드", ability: fieldRes.ability, bg: "rgba(240,138,62,0.15)", border: "#f08a3e" });
    }
    if (datasets.length === 0) {
      datasets.push({ label: "기록 없음", ability: { scoreManagement:0, stability:0, birdieProductivity:0, riskControl:0, aggressiveness:0 }, bg: "rgba(200,200,200,0.15)", border: "#aaa" });
    }
    renderRadarChart(datasets, screenRes.count + fieldRes.count, "merged");
  } else {
    const res = await api(`/api/abilities?userId=${encodeURIComponent(userId)}&playType=${state.abilityMode}`);
    const color = state.abilityMode === "screen" ? { bg: "rgba(23,107,88,0.18)", border: "#176b58" } : { bg: "rgba(240,138,62,0.18)", border: "#f08a3e" };
    const label = state.abilityMode === "screen" ? "스크린" : "필드";
    renderRadarChart([{ label, ability: res.ability, ...color }], res.count, state.abilityMode);
  }
}

async function loadHome() {
  const [lessonRes, postRes] = await Promise.all([api("/api/lessons"), api("/api/posts")]);
  const userId = state.user?.id || state.users[0]?.id || "";
  const abilityRes = await api(`/api/abilities?userId=${encodeURIComponent(userId)}&playType=merged`);

  renderHomeSummary({
    lessonCount: lessonRes.items.length,
    postCount: postRes.items.length,
    scoreCount: abilityRes.count
  });

  // 최근 레슨 3개
  const homeLessons = document.getElementById("home-lessons");
  if (homeLessons) {
    const recent = lessonRes.items.slice(0, 3);
    homeLessons.innerHTML = recent.length === 0
      ? `<p class="meta">아직 레슨이 없습니다.</p>`
      : recent.map((item) => `
        <article class="card feed-card" data-goto-tab="lessons">
          <div class="feed-tag">${(item.tags || []).slice(0,2).map((t) => `<span class="tag">${t}</span>`).join("")}</div>
          <strong>${item.title}</strong>
          <p class="meta">${item.author?.displayName || ""} · 반응 ${Object.values(item.reactionSummary || {}).reduce((a,b)=>a+b,0)}개 · 댓글 ${item.commentCount}개</p>
        </article>`).join("");
  }

  // 최근 게시글 3개
  const homePosts = document.getElementById("home-posts");
  if (homePosts) {
    const recent = postRes.items.slice(0, 3);
    homePosts.innerHTML = recent.length === 0
      ? `<p class="meta">아직 게시글이 없습니다.</p>`
      : recent.map((item) => `
        <article class="card feed-card" data-goto-tab="posts">
          <span class="tag">${categoryLabel(item.category)}</span>
          <strong>${item.title}</strong>
          <p class="meta">${item.author?.displayName || ""} · 반응 ${Object.values(item.reactionSummary || {}).reduce((a,b)=>a+b,0)}개 · 댓글 ${item.commentCount}개</p>
        </article>`).join("");
  }
}

async function loadUsers() {
  try {
    const { items } = await api("/api/users");
    state.users = items;
    // populate ability user select
    const sel = document.getElementById("ability-user-select");
    if (sel) {
      sel.innerHTML = items.map((u) =>
        `<option value="${u.id}">${u.displayName}</option>`
      ).join("");
      sel.value = state.user?.id || items[0]?.id || "";
      state.abilityUserId = sel.value;
    }
  } catch {
    // 비로그인 시 사용자 목록 없이 진행 (자신 or 빈값)
    const sel = document.getElementById("ability-user-select");
    if (sel) sel.innerHTML = `<option value="">전체</option>`;
  }
}

async function loadSession() {
  if (!state.token) return;
  const { user } = await api("/api/me");
  state.user = user;
}

function bindTabEvents() {
  document.querySelectorAll(".bottom-tabs button").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });
  // 홈 피드카드 클릭 → 해당 탭 이동
  document.body.addEventListener("click", (e) => {
    const card = e.target.closest("[data-goto-tab]");
    if (card) switchTab(card.dataset.gotoTab);
  });
}

function bindToggleForms() {
  document.getElementById("toggle-lesson-form").addEventListener("click", () => {
    if (!requireLogin()) return;
    lessonForm.classList.toggle("hidden");
  });
  document.getElementById("toggle-post-form").addEventListener("click", () => {
    if (!requireLogin()) return;
    postForm.classList.toggle("hidden");
  });
  document.getElementById("toggle-score-form").addEventListener("click", () => {
    if (!requireLogin()) return;
    scoreForm.classList.toggle("hidden");
  });
}

function bindFilterEvents() {
  // 레슨 태그 필터 (이벤트 위임)
  document.getElementById("lesson-tag-filter")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".tag-btn");
    if (!btn) return;
    state.lessonTagFilter = btn.dataset.tag;
    document.querySelectorAll("#lesson-tag-filter .tag-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.tag === state.lessonTagFilter)
    );
    applyLessonFilter();
  });

  // 레슨 정렬
  document.getElementById("lesson-sort")?.addEventListener("change", (e) => {
    state.lessonSort = e.target.value;
    applyLessonFilter();
  });

  // 게시판 카테고리 필터 (이벤트 위임)
  document.getElementById("post-category-filter")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".tag-btn");
    if (!btn) return;
    state.postCatFilter = btn.dataset.cat;
    document.querySelectorAll("#post-category-filter .tag-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.cat === state.postCatFilter)
    );
    applyPostFilter();
  });
}

function bindAuth() {
  authButton.addEventListener("click", async () => {
    if (!state.user) return loginDialog.showModal();
    await api("/api/auth/logout", { method: "POST" });
    state.token = null;
    state.user = null;
    localStorage.removeItem("familyGolfToken");
    renderAuthButton();
    renderMePanel();
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(loginForm);
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: String(form.get("username") || ""),
          password: String(form.get("password") || "")
        })
      });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem("familyGolfToken", state.token);
      loginDialog.close();
      renderAuthButton();
      renderMePanel();
      await refreshAll();
    } catch (error) {
      alert(error.message);
    }
  });
}

function bindCreateForms() {
  lessonForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!requireLogin()) return;
    const fd = new FormData(lessonForm);
    try {
      await api("/api/lessons", {
        method: "POST",
        body: JSON.stringify({
          title: fd.get("title"),
          youtubeUrl: fd.get("youtubeUrl"),
          tags: String(fd.get("tags") || "")
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          summary: fd.get("summary"),
          description: fd.get("description")
        })
      });
      lessonForm.reset();
      lessonForm.classList.add("hidden");
      await refreshAll();
    } catch (error) {
      alert(error.message);
    }
  });

  postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!requireLogin()) return;
    const fd = new FormData(postForm);
    try {
      await api("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          category: fd.get("category"),
          title: fd.get("title"),
          content: fd.get("content")
        })
      });
      postForm.reset();
      postForm.classList.add("hidden");
      await refreshAll();
    } catch (error) {
      alert(error.message);
    }
  });

  scoreForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!requireLogin()) return;
    const fd = new FormData(scoreForm);
    try {
      await api("/api/scores", {
        method: "POST",
        body: JSON.stringify({
          playType: fd.get("playType"),
          parTotal: Number(fd.get("parTotal")),
          scoreTotal: Number(fd.get("scoreTotal")),
          eagleCount: Number(fd.get("eagleCount")),
          birdieCount: Number(fd.get("birdieCount")),
          parCount: Number(fd.get("parCount")),
          bogey1Count: Number(fd.get("bogey1Count")),
          bogey2Count: Number(fd.get("bogey2Count")),
          bogey3plusCount: Number(fd.get("bogey3plusCount"))
        })
      });
      scoreForm.reset();
      scoreForm.classList.add("hidden");
      await refreshAll();
    } catch (error) {
      alert(error.message);
    }
  });
}

// ── 범용 모달 헬퍼 ──────────────────────────────────────────────
function openTextDialog(title, initial = "") {
  return new Promise((resolve) => {
    const dlg = document.getElementById("text-dialog");
    const titleEl = document.getElementById("text-dialog-title");
    const input = document.getElementById("text-dialog-input");
    const form = document.getElementById("text-dialog-form");
    const cancelBtn = document.getElementById("text-dialog-cancel");

    titleEl.textContent = title;
    input.value = initial;
    dlg.showModal();
    input.focus();

    function cleanup() {
      form.removeEventListener("submit", onSubmit);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onCancel);
    }
    function onSubmit(e) {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      cleanup();
      dlg.close();
      resolve(val);
    }
    function onCancel() {
      cleanup();
      dlg.close();
      resolve(null);
    }
    form.addEventListener("submit", onSubmit);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onCancel, { once: true });
  });
}

function openEditLessonDialog(item) {
  return new Promise((resolve) => {
    const dlg = document.getElementById("edit-lesson-dialog");
    const form = document.getElementById("edit-lesson-form");
    const cancelBtn = document.getElementById("edit-lesson-cancel");

    document.getElementById("edit-lesson-title").value = item.title || "";
    document.getElementById("edit-lesson-youtube").value = item.youtubeUrl || "";
    document.getElementById("edit-lesson-tags").value = (item.tags || []).join(", ");
    document.getElementById("edit-lesson-summary").value = item.summary || "";
    document.getElementById("edit-lesson-desc").value = item.description || "";
    dlg.showModal();

    function cleanup() {
      form.removeEventListener("submit", onSubmit);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onCancel);
    }
    function onSubmit(e) {
      e.preventDefault();
      cleanup();
      dlg.close();
      resolve({
        title: document.getElementById("edit-lesson-title").value.trim(),
        youtubeUrl: document.getElementById("edit-lesson-youtube").value.trim(),
        tags: document.getElementById("edit-lesson-tags").value.split(",").map((x) => x.trim()).filter(Boolean),
        summary: document.getElementById("edit-lesson-summary").value.trim(),
        description: document.getElementById("edit-lesson-desc").value.trim()
      });
    }
    function onCancel() {
      cleanup();
      dlg.close();
      resolve(null);
    }
    form.addEventListener("submit", onSubmit);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onCancel, { once: true });
  });
}

function openEditPostDialog(item) {
  return new Promise((resolve) => {
    const dlg = document.getElementById("edit-post-dialog");
    const form = document.getElementById("edit-post-form");
    const cancelBtn = document.getElementById("edit-post-cancel");

    document.getElementById("edit-post-category").value = item.category || "knowhow";
    document.getElementById("edit-post-title").value = item.title || "";
    document.getElementById("edit-post-content").value = item.content || "";
    dlg.showModal();

    function cleanup() {
      form.removeEventListener("submit", onSubmit);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onCancel);
    }
    function onSubmit(e) {
      e.preventDefault();
      cleanup();
      dlg.close();
      resolve({
        category: document.getElementById("edit-post-category").value,
        title: document.getElementById("edit-post-title").value.trim(),
        content: document.getElementById("edit-post-content").value.trim()
      });
    }
    function onCancel() {
      cleanup();
      dlg.close();
      resolve(null);
    }
    form.addEventListener("submit", onSubmit);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onCancel, { once: true });
  });
}

// ── 삭제 확인 토스트 ───────────────────────────────────────────
function confirmDelete(message) {
  return new Promise((resolve) => {
    const toast = document.createElement("div");
    toast.className = "confirm-toast";
    toast.innerHTML = `
      <p>${message}</p>
      <div class="dialog-actions">
        <button class="ghost" data-action="cancel">취소</button>
        <button class="danger" data-action="ok">삭제</button>
      </div>`;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));

    function remove(val) {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 200);
      resolve(val);
    }
    toast.querySelector("[data-action='ok']").addEventListener("click", () => remove(true));
    toast.querySelector("[data-action='cancel']").addEventListener("click", () => remove(false));
  });
}

// ── 인라인 댓글 입력 폼 ───────────────────────────────────────
function insertInlineCommentForm(container, type, itemId, parentCommentId = null) {
  // 이미 열려있으면 닫기
  const existing = container.querySelector(".inline-comment-form");
  if (existing) { existing.remove(); return; }

  const placeholder = parentCommentId ? "답글을 입력하세요." : "댓글을 입력하세요.";
  const formEl = document.createElement("form");
  formEl.className = "inline-comment-form";
  formEl.innerHTML = `
    <textarea placeholder="${placeholder}" rows="2" required></textarea>
    <div class="actions">
      <button type="submit" class="primary">등록</button>
      <button type="button" class="ghost cancel-inline">취소</button>
    </div>`;
  container.appendChild(formEl);
  formEl.querySelector("textarea").focus();

  formEl.querySelector(".cancel-inline").addEventListener("click", () => formEl.remove());

  formEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const content = formEl.querySelector("textarea").value.trim();
    if (!content) return;
    const base = type === "lesson" ? "lessons" : "posts";
    const body = { content };
    if (parentCommentId) body.parentCommentId = parentCommentId;
    try {
      await api(`/api/${base}/${itemId}/comments`, {
        method: "POST",
        body: JSON.stringify(body)
      });
      formEl.remove();
      await openThread(type, itemId);
      await refreshAll();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
async function openThread(type, itemId) {
  const endpoint = type === "lesson" ? `/api/lessons/${itemId}` : `/api/posts/${itemId}`;
  const { item } = await api(endpoint);
  const html = `
    <div class="thread">
      ${renderThread(item.comments || [], type, itemId)}
      <div class="thread-add-comment actions">
        <button data-comment-type="${type}" data-item-id="${itemId}" class="ghost">💬 댓글 작성</button>
      </div>
    </div>
  `;
  const list = type === "lesson" ? lessonList : postList;
  const card = [...list.querySelectorAll(`[data-open-type='${type}']`)].find(
    (x) => x.dataset.itemId === itemId
  )?.closest(".card");
  if (!card) return;
  card.querySelector(".thread")?.remove();
  card.insertAdjacentHTML("beforeend", html);
}

function bindListActions() {
  document.body.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target.dataset.openType) {
      await openThread(target.dataset.openType, target.dataset.itemId);
      return;
    }

    if (target.dataset.reactionType) {
      if (!requireLogin()) return;
      const base = target.dataset.reactionType === "lesson" ? "lessons" : "posts";
      try {
        await api(`/api/${base}/${target.dataset.itemId}/reactions`, {
          method: "POST",
          body: JSON.stringify({ emojiType: target.dataset.emoji })
        });
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 레슨 수정 — 모달
    if (target.dataset.editLessonId) {
      if (!requireLogin()) return;
      const lessonId = target.dataset.editLessonId;
      const { item } = await api(`/api/lessons/${lessonId}`);
      const updated = await openEditLessonDialog(item);
      if (!updated) return;
      try {
        await api(`/api/lessons/${lessonId}`, { method: "PATCH", body: JSON.stringify(updated) });
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 레슨 삭제 — 토스트 확인
    if (target.dataset.deleteLessonId) {
      if (!requireLogin()) return;
      const ok = await confirmDelete("레슨을 삭제할까요?");
      if (!ok) return;
      try {
        await api(`/api/lessons/${target.dataset.deleteLessonId}`, { method: "DELETE" });
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 게시글 수정 — 모달
    if (target.dataset.editPostId) {
      if (!requireLogin()) return;
      const postId = target.dataset.editPostId;
      const { item } = await api(`/api/posts/${postId}`);
      const updated = await openEditPostDialog(item);
      if (!updated) return;
      try {
        await api(`/api/posts/${postId}`, { method: "PATCH", body: JSON.stringify(updated) });
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 게시글 삭제 — 토스트 확인
    if (target.dataset.deletePostId) {
      if (!requireLogin()) return;
      const ok = await confirmDelete("게시글을 삭제할까요?");
      if (!ok) return;
      try {
        await api(`/api/posts/${target.dataset.deletePostId}`, { method: "DELETE" });
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 댓글 작성 — 인라인 폼
    if (target.dataset.commentType) {
      if (!requireLogin()) return;
      const type = target.dataset.commentType;
      const itemId = target.dataset.itemId;
      const list = type === "lesson" ? lessonList : postList;
      const addArea = [...list.querySelectorAll(`[data-comment-type='${type}']`)].find(
        (x) => x.dataset.itemId === itemId
      )?.closest(".thread-add-comment");
      if (addArea) insertInlineCommentForm(addArea, type, itemId, null);
      return;
    }

    // 답글 작성 — 인라인 폼
    if (target.dataset.replyType) {
      if (!requireLogin()) return;
      const type = target.dataset.replyType;
      const itemId = target.dataset.itemId;
      const commentId = target.dataset.commentId;
      const commentEl = target.closest(".comment");
      if (commentEl) insertInlineCommentForm(commentEl, type, itemId, commentId);
      return;
    }

    // 댓글 수정 — 텍스트 모달
    if (target.dataset.editCommentType) {
      if (!requireLogin()) return;
      const type = target.dataset.editCommentType;
      const itemId = target.dataset.itemId;
      const commentId = target.dataset.commentId;
      // 현재 댓글 내용 가져오기
      const currentContent = target.closest(".comment")?.querySelector("p")?.textContent || "";
      const content = await openTextDialog("댓글 수정", currentContent);
      if (!content) return;
      const base = type === "lesson" ? "lessons" : "posts";
      try {
        await api(`/api/${base}/${itemId}/comments/${commentId}`, {
          method: "PATCH",
          body: JSON.stringify({ content })
        });
        await openThread(type, itemId);
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    // 댓글 삭제 — 토스트 확인
    if (target.dataset.deleteCommentType) {
      if (!requireLogin()) return;
      const ok = await confirmDelete("댓글을 삭제할까요?");
      if (!ok) return;
      const type = target.dataset.deleteCommentType;
      const itemId = target.dataset.itemId;
      const commentId = target.dataset.commentId;
      const base = type === "lesson" ? "lessons" : "posts";
      try {
        await api(`/api/${base}/${itemId}/comments/${commentId}`, { method: "DELETE" });
        await openThread(type, itemId);
        await refreshAll();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }

    if (target.dataset.mode) {
      state.abilityMode = target.dataset.mode;
      document.querySelectorAll(".mode-button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.mode === state.abilityMode);
      });
      await loadAbility();
    }

    // 스코어 삭제
    if (target.dataset.deleteScoreId) {
      if (!requireLogin()) return;
      const ok = await confirmDelete("스코어 기록을 삭제할까요?");
      if (!ok) return;
      try {
        await api(`/api/scores/${target.dataset.deleteScoreId}`, { method: "DELETE" });
        await loadMeContents();
        await loadAbility();
      } catch (err) { showToast(err.message, "error"); }
      return;
    }
  });

  // ability user select
  document.getElementById("ability-user-select")?.addEventListener("change", async (e) => {
    state.abilityUserId = e.target.value;
    await loadAbility();
  });
}

async function refreshAll() {
  await Promise.all([loadLessons(), loadPosts(), loadHome(), loadAbility()]);
}

async function init() {
  bindTabEvents();
  bindToggleForms();
  bindFilterEvents();
  bindAuth();
  bindCreateForms();
  bindListActions();

  await loadUsers();
  await loadSession();
  renderAuthButton();
  renderMePanel();
  await refreshAll();
}

init().catch((error) => {
  console.error(error);
  alert("앱 초기화에 실패했습니다.");
});
