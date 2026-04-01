const state = {
  token: localStorage.getItem("familyGolfToken"),
  user: null,
  users: [],
  abilityMode: "merged"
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
    <article class="card">
      ${cardTitleRow("레슨", `${data.lessonCount}개`)}
      <p>레슨 탭에서 이모티콘, 댓글, 대댓글로 반응해보세요.</p>
    </article>
    <article class="card">
      ${cardTitleRow("게시판", `${data.postCount}개`)}
      <p>장비 자랑, 노하우, 라운딩 후기를 가족과 공유하세요.</p>
    </article>
    <article class="card">
      ${cardTitleRow("능력치", `${data.scoreCount}개 기록`)}
      <p>스크린/필드 기록을 겹쳐보며 성장 흐름을 확인하세요.</p>
    </article>
  `;
}

function renderMePanel() {
  if (!state.user) {
    mePanel.innerHTML = `
      <p>게스트로 열람 중입니다. 작성/수정/삭제는 로그인 후 가능합니다.</p>
      <p class="meta">예시 계정: grandpa / golf80</p>
    `;
    return;
  }
  mePanel.innerHTML = `
    <p><strong>${state.user.displayName}</strong> (${state.user.username})</p>
    <p>로그인 사용자는 콘텐츠 작성/수정/삭제가 가능합니다.</p>
  `;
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

async function loadLessons() {
  const { items } = await api("/api/lessons");
  lessonList.innerHTML = items
    .map(
      (item) => `
      <article class="card">
        ${cardTitleRow(item.title, `${item.author?.displayName || "알 수 없음"} | ${item.tags.join(", ") || "태그 없음"}`)}
        ${item.imageUrl ? `<img src="${item.imageUrl}" alt="레슨 이미지" class="post-image" loading="lazy" />` : ""}
        <p>${item.summary || ""}</p>
        <a href="${item.youtubeUrl}" target="_blank" rel="noreferrer">유튜브 열기</a>
        <p class="meta">반응: ${formatReactionSummary(item.reactionSummary) || "없음"} | 댓글: ${item.commentCount}</p>
        <div class="actions">
          ${reactionButtons("lesson", item.id)}
          <button data-open-type="lesson" data-item-id="${item.id}">대화 열기</button>
          ${
            canEditAuthor(item.author)
              ? `<button data-edit-lesson-id="${item.id}">수정</button>
                 <button data-delete-lesson-id="${item.id}">삭제</button>`
              : ""
          }
        </div>
      </article>
    `
    )
    .join("");
}

async function loadPosts() {
  const { items } = await api("/api/posts");
  postList.innerHTML = items
    .map(
      (item) => `
      <article class="card">
        ${cardTitleRow(item.title, `${categoryLabel(item.category)} | ${item.author?.displayName || "알 수 없음"}`)}
        ${item.imageUrl ? `<img src="${item.imageUrl}" alt="게시글 이미지" class="post-image" loading="lazy" />` : ""}
        <p>${item.content}</p>
        <p class="meta">반응: ${formatReactionSummary(item.reactionSummary) || "없음"} | 댓글: ${item.commentCount}</p>
        <div class="actions">
          ${reactionButtons("post", item.id)}
          <button data-open-type="post" data-item-id="${item.id}">대화 열기</button>
          ${
            canEditAuthor(item.author)
              ? `<button data-edit-post-id="${item.id}">수정</button>
                 <button data-delete-post-id="${item.id}">삭제</button>`
              : ""
          }
        </div>
      </article>
    `
    )
    .join("");
}

function renderAbilityBars(ability, label) {
  const keys = [
    ["scoreManagement", "스코어 관리력"],
    ["stability", "안정성"],
    ["birdieProductivity", "버디 생산력"],
    ["riskControl", "위기관리력"],
    ["aggressiveness", "공격성"]
  ];
  return `
    <h3>${label}</h3>
    ${keys
      .map(
        ([key, title]) => `
          <div class="bar">
            <div class="label"><span>${title}</span><span>${ability[key]}</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${ability[key]}%"></div></div>
          </div>
        `
      )
      .join("")}
  `;
}

async function loadAbility() {
  const userId = state.user?.id || state.users[0]?.id || "";
  const { ability, count } = await api(
    `/api/abilities?userId=${encodeURIComponent(userId)}&playType=${state.abilityMode}`
  );
  const modeText =
    state.abilityMode === "screen"
      ? "스크린"
      : state.abilityMode === "field"
        ? "필드"
        : "겹쳐보기";
  abilityChart.innerHTML = `
    ${renderAbilityBars(ability, `보기 모드: ${modeText}`)}
    <p class="meta">활용된 스코어 기록: ${count}개</p>
  `;
}

async function loadHome() {
  const [lessonRes, postRes] = await Promise.all([api("/api/lessons"), api("/api/posts")]);
  const userId = state.user?.id || state.users[0]?.id || "";
  const abilityRes = await api(
    `/api/abilities?userId=${encodeURIComponent(userId)}&playType=merged`
  );
  renderHomeSummary({
    lessonCount: lessonRes.items.length,
    postCount: postRes.items.length,
    scoreCount: abilityRes.count
  });
}

async function loadUsers() {
  const { items } = await api("/api/users");
  state.users = items;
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

async function openThread(type, itemId) {
  const endpoint = type === "lesson" ? `/api/lessons/${itemId}` : `/api/posts/${itemId}`;
  const { item } = await api(endpoint);
  const html = `
    <div class="thread">
      ${renderThread(item.comments || [], type, itemId)}
      <div class="actions">
        <button data-comment-type="${type}" data-item-id="${itemId}">댓글 작성</button>
      </div>
    </div>
  `;
  if (type === "lesson") {
    const card = [...lessonList.querySelectorAll("[data-open-type='lesson']")].find(
      (x) => x.dataset.itemId === itemId
    )?.closest(".card");
    if (!card) return;
    card.querySelector(".thread")?.remove();
    card.insertAdjacentHTML("beforeend", html);
  } else {
    const card = [...postList.querySelectorAll("[data-open-type='post']")].find(
      (x) => x.dataset.itemId === itemId
    )?.closest(".card");
    if (!card) return;
    card.querySelector(".thread")?.remove();
    card.insertAdjacentHTML("beforeend", html);
  }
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
      await api(`/api/${base}/${target.dataset.itemId}/reactions`, {
        method: "POST",
        body: JSON.stringify({ emojiType: target.dataset.emoji })
      });
      await refreshAll();
      return;
    }

    if (target.dataset.editLessonId) {
      if (!requireLogin()) return;
      const lessonId = target.dataset.editLessonId;
      const { item } = await api(`/api/lessons/${lessonId}`);
      const title = prompt("레슨 제목 수정", item.title);
      if (title == null) return;
      const summary = prompt("레슨 요약 수정", item.summary || "");
      if (summary == null) return;
      await api(`/api/lessons/${lessonId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, summary })
      });
      await refreshAll();
      return;
    }

    if (target.dataset.deleteLessonId) {
      if (!requireLogin()) return;
      if (!confirm("레슨을 삭제할까요?")) return;
      await api(`/api/lessons/${target.dataset.deleteLessonId}`, { method: "DELETE" });
      await refreshAll();
      return;
    }

    if (target.dataset.editPostId) {
      if (!requireLogin()) return;
      const postId = target.dataset.editPostId;
      const { item } = await api(`/api/posts/${postId}`);
      const title = prompt("게시글 제목 수정", item.title);
      if (title == null) return;
      const content = prompt("게시글 내용 수정", item.content || "");
      if (content == null) return;
      await api(`/api/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, content })
      });
      await refreshAll();
      return;
    }

    if (target.dataset.deletePostId) {
      if (!requireLogin()) return;
      if (!confirm("게시글을 삭제할까요?")) return;
      await api(`/api/posts/${target.dataset.deletePostId}`, { method: "DELETE" });
      await refreshAll();
      return;
    }

    if (target.dataset.commentType) {
      if (!requireLogin()) return;
      const content = prompt("댓글을 입력하세요.");
      if (!content) return;
      const base = target.dataset.commentType === "lesson" ? "lessons" : "posts";
      await api(`/api/${base}/${target.dataset.itemId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content })
      });
      await openThread(target.dataset.commentType, target.dataset.itemId);
      await refreshAll();
      return;
    }

    if (target.dataset.replyType) {
      if (!requireLogin()) return;
      const content = prompt("답글을 입력하세요.");
      if (!content) return;
      const base = target.dataset.replyType === "lesson" ? "lessons" : "posts";
      await api(`/api/${base}/${target.dataset.itemId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          content,
          parentCommentId: target.dataset.commentId
        })
      });
      await openThread(target.dataset.replyType, target.dataset.itemId);
      await refreshAll();
      return;
    }

    if (target.dataset.editCommentType) {
      if (!requireLogin()) return;
      const content = prompt("댓글 내용을 수정하세요.");
      if (!content) return;
      const base = target.dataset.editCommentType === "lesson" ? "lessons" : "posts";
      await api(
        `/api/${base}/${target.dataset.itemId}/comments/${target.dataset.commentId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ content })
        }
      );
      await openThread(target.dataset.editCommentType, target.dataset.itemId);
      await refreshAll();
      return;
    }

    if (target.dataset.deleteCommentType) {
      if (!requireLogin()) return;
      if (!confirm("댓글을 삭제할까요?")) return;
      const base = target.dataset.deleteCommentType === "lesson" ? "lessons" : "posts";
      await api(
        `/api/${base}/${target.dataset.itemId}/comments/${target.dataset.commentId}`,
        { method: "DELETE" }
      );
      await openThread(target.dataset.deleteCommentType, target.dataset.itemId);
      await refreshAll();
      return;
    }

    if (target.dataset.mode) {
      state.abilityMode = target.dataset.mode;
      document.querySelectorAll(".mode-button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.mode === state.abilityMode);
      });
      await loadAbility();
    }
  });
}

async function refreshAll() {
  await Promise.all([loadLessons(), loadPosts(), loadHome(), loadAbility()]);
}

async function init() {
  bindTabEvents();
  bindToggleForms();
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
