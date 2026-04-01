import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";
import bcrypt from "bcrypt";

import { computeAverageAbilityFromScoreEntries } from "./services/ability-service.js";
import {
  clearSession,
  createSession,
  getUserIdFromToken,
  readBearerToken
} from "./lib/auth.js";
import { loadStore, makeId, saveStore } from "./lib/store.js";

const publicDir = path.resolve("public");
const port = Number(process.env.PORT || 3000);

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        if (!raw) return resolve({});
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function withUser(req, store) {
  const token = readBearerToken(req.headers);
  if (!token) return null;
  const userId = getUserIdFromToken(token);
  if (!userId) return null;
  return store.users.find((u) => u.id === userId) || null;
}

function denyIfNoUser(res, user) {
  if (user) return false;
  sendJson(res, 401, { error: "로그인이 필요합니다." });
  return true;
}

function publicUser(userId, store) {
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  return { id: user.id, username: user.username, displayName: user.displayName };
}

function enrichThread(comments, userLookupKey, store) {
  const roots = [];
  const byParent = new Map();

  for (const c of comments.filter((x) => !x.deletedAt)) {
    const node = {
      ...c,
      author: publicUser(c[userLookupKey], store),
      replies: []
    };
    if (!node.parentCommentId) {
      roots.push(node);
    } else {
      if (!byParent.has(node.parentCommentId)) byParent.set(node.parentCommentId, []);
      byParent.get(node.parentCommentId).push(node);
    }
  }

  for (const root of roots) {
    root.replies = byParent.get(root.id) || [];
  }

  return roots.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function parseStatic(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".js") return "application/javascript; charset=utf-8";
  if (ext === ".json") return "application/json; charset=utf-8";
  return "application/octet-stream";
}

function aggregateReactions(rows) {
  const out = {};
  for (const row of rows) {
    out[row.emojiType] = (out[row.emojiType] || 0) + 1;
  }
  return out;
}

function handleStatic(req, res, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.join(publicDir, requested);
  if (!filePath.startsWith(publicDir)) {
    sendText(res, 403, "접근이 거부되었습니다.");
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendText(res, 404, "페이지를 찾을 수 없습니다.");
    return;
  }
  res.writeHead(200, { "Content-Type": parseStatic(filePath) });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const method = req.method || "GET";
  const requestUrl = new URL(req.url || "/", `http://${req.headers.host}`);
  const pathname = requestUrl.pathname;
  const store = loadStore();
  const user = withUser(req, store);

  try {
    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await readBody(req);
      const found = store.users.find((u) => u.username === body.username);
      if (!found) return sendJson(res, 401, { error: "아이디 또는 비밀번호가 올바르지 않습니다." });
      const match = found.password.startsWith("$2")
        ? await bcrypt.compare(String(body.password || ""), found.password)
        : found.password === body.password; // 미해시 fallback
      if (!match) return sendJson(res, 401, { error: "아이디 또는 비밀번호가 올바르지 않습니다." });
      const token = createSession(found.id);
      return sendJson(res, 200, {
        token,
        user: publicUser(found.id, store)
      });
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      const token = readBearerToken(req.headers);
      if (token) clearSession(token);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/me" && method === "GET") {
      if (!user) return sendJson(res, 200, { user: null });
      return sendJson(res, 200, { user: publicUser(user.id, store) });
    }

    if (pathname === "/api/lessons" && method === "GET") {
      const lessons = store.lessons
        .filter((x) => !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((lesson) => {
          const reactions = store.lessonReactions.filter((r) => r.lessonId === lesson.id);
          const comments = store.lessonComments.filter(
            (c) => c.lessonId === lesson.id && !c.deletedAt
          );
          return {
            ...lesson,
            author: publicUser(lesson.authorId, store),
            reactionSummary: aggregateReactions(reactions),
            commentCount: comments.length
          };
        });
      return sendJson(res, 200, { items: lessons });
    }

    if (pathname.startsWith("/api/lessons/") && method === "GET") {
      const id = pathname.split("/")[3];
      const lesson = store.lessons.find((x) => x.id === id && !x.deletedAt);
      if (!lesson) return sendJson(res, 404, { error: "레슨을 찾을 수 없습니다." });
      const reactions = store.lessonReactions.filter((r) => r.lessonId === lesson.id);
      const comments = store.lessonComments.filter((c) => c.lessonId === lesson.id);
      return sendJson(res, 200, {
        item: {
          ...lesson,
          author: publicUser(lesson.authorId, store),
          reactionSummary: aggregateReactions(reactions),
          comments: enrichThread(comments, "userId", store)
        }
      });
    }

    if (pathname === "/api/lessons" && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const body = await readBody(req);
      const row = {
        id: makeId("lesson"),
        authorId: user.id,
        title: String(body.title || "").trim(),
        summary: String(body.summary || "").trim(),
        description: String(body.description || "").trim(),
        youtubeUrl: String(body.youtubeUrl || "").trim(),
        imageUrl: String(body.imageUrl || "").trim(),
        tags: Array.isArray(body.tags) ? body.tags : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null
      };
      if (!row.title || !row.youtubeUrl) {
        return sendJson(res, 400, { error: "제목과 유튜브 URL은 필수입니다." });
      }
      store.lessons.push(row);
      saveStore(store);
      return sendJson(res, 201, { item: row });
    }

    if (pathname.startsWith("/api/lessons/") && method === "PATCH") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const row = store.lessons.find((x) => x.id === id && !x.deletedAt);
      if (!row) return sendJson(res, 404, { error: "레슨을 찾을 수 없습니다." });
      if (row.authorId !== user.id) return sendJson(res, 403, { error: "작성자만 수정할 수 있습니다." });
      const body = await readBody(req);
      row.title = String(body.title ?? row.title).trim();
      row.summary = String(body.summary ?? row.summary).trim();
      row.description = String(body.description ?? row.description).trim();
      row.youtubeUrl = String(body.youtubeUrl ?? row.youtubeUrl).trim();
      row.imageUrl = String(body.imageUrl ?? row.imageUrl ?? "").trim();
      row.tags = Array.isArray(body.tags) ? body.tags : row.tags;
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { item: row });
    }

    if (pathname.startsWith("/api/lessons/") && method === "DELETE") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const row = store.lessons.find((x) => x.id === id && !x.deletedAt);
      if (!row) return sendJson(res, 404, { error: "레슨을 찾을 수 없습니다." });
      if (row.authorId !== user.id) return sendJson(res, 403, { error: "작성자만 삭제할 수 있습니다." });
      row.deletedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname.match(/^\/api\/lessons\/[^/]+\/reactions$/) && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const lessonId = pathname.split("/")[3];
      const body = await readBody(req);
      const emojiType = String(body.emojiType || "").trim() || "like";
      const exists = store.lessonReactions.find(
        (x) => x.lessonId === lessonId && x.userId === user.id && x.emojiType === emojiType
      );
      if (!exists) {
        store.lessonReactions.push({
          id: makeId("lr"),
          lessonId,
          userId: user.id,
          emojiType,
          createdAt: new Date().toISOString()
        });
        saveStore(store);
      }
      return sendJson(res, 201, { ok: true });
    }

    if (pathname.match(/^\/api\/lessons\/[^/]+\/comments$/) && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const lessonId = pathname.split("/")[3];
      const body = await readBody(req);
      const content = String(body.content || "").trim();
      const parentCommentId = body.parentCommentId ? String(body.parentCommentId) : null;
      if (!content) return sendJson(res, 400, { error: "댓글 내용은 필수입니다." });
      if (parentCommentId) {
        const parent = store.lessonComments.find((x) => x.id === parentCommentId);
        if (!parent || parent.parentCommentId) {
          return sendJson(res, 400, { error: "대댓글은 1단계까지만 허용됩니다." });
        }
      }
      store.lessonComments.push({
        id: makeId("lc"),
        lessonId,
        userId: user.id,
        parentCommentId,
        content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null
      });
      saveStore(store);
      return sendJson(res, 201, { ok: true });
    }

    if (pathname === "/api/posts" && method === "GET") {
      const posts = store.posts
        .filter((x) => !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((post) => {
          const reactions = store.postReactions.filter((r) => r.postId === post.id);
          const comments = store.postComments.filter((c) => c.postId === post.id && !c.deletedAt);
          return {
            ...post,
            author: publicUser(post.authorId, store),
            reactionSummary: aggregateReactions(reactions),
            commentCount: comments.length
          };
        });
      return sendJson(res, 200, { items: posts });
    }

    if (pathname.startsWith("/api/posts/") && method === "GET") {
      const id = pathname.split("/")[3];
      const post = store.posts.find((x) => x.id === id && !x.deletedAt);
      if (!post) return sendJson(res, 404, { error: "게시글을 찾을 수 없습니다." });
      const reactions = store.postReactions.filter((r) => r.postId === post.id);
      const comments = store.postComments.filter((c) => c.postId === post.id);
      return sendJson(res, 200, {
        item: {
          ...post,
          author: publicUser(post.authorId, store),
          reactionSummary: aggregateReactions(reactions),
          comments: enrichThread(comments, "userId", store)
        }
      });
    }

    if (pathname === "/api/posts" && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const body = await readBody(req);
      const row = {
        id: makeId("post"),
        authorId: user.id,
        category: String(body.category || "knowhow"),
        title: String(body.title || "").trim(),
        content: String(body.content || "").trim(),
        imageUrl: String(body.imageUrl || "").trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null
      };
      if (!row.title || !row.content) {
        return sendJson(res, 400, { error: "제목과 내용은 필수입니다." });
      }
      store.posts.push(row);
      saveStore(store);
      return sendJson(res, 201, { item: row });
    }

    if (pathname.startsWith("/api/posts/") && method === "PATCH") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const row = store.posts.find((x) => x.id === id && !x.deletedAt);
      if (!row) return sendJson(res, 404, { error: "게시글을 찾을 수 없습니다." });
      if (row.authorId !== user.id) return sendJson(res, 403, { error: "작성자만 수정할 수 있습니다." });
      const body = await readBody(req);
      row.category = String(body.category ?? row.category);
      row.title = String(body.title ?? row.title).trim();
      row.content = String(body.content ?? row.content).trim();
      row.imageUrl = String(body.imageUrl ?? row.imageUrl ?? "").trim();
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { item: row });
    }

    if (pathname.startsWith("/api/posts/") && method === "DELETE") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const row = store.posts.find((x) => x.id === id && !x.deletedAt);
      if (!row) return sendJson(res, 404, { error: "게시글을 찾을 수 없습니다." });
      if (row.authorId !== user.id) return sendJson(res, 403, { error: "작성자만 삭제할 수 있습니다." });
      row.deletedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname.match(/^\/api\/posts\/[^/]+\/reactions$/) && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const postId = pathname.split("/")[3];
      const body = await readBody(req);
      const emojiType = String(body.emojiType || "").trim() || "like";
      const exists = store.postReactions.find(
        (x) => x.postId === postId && x.userId === user.id && x.emojiType === emojiType
      );
      if (!exists) {
        store.postReactions.push({
          id: makeId("pr"),
          postId,
          userId: user.id,
          emojiType,
          createdAt: new Date().toISOString()
        });
        saveStore(store);
      }
      return sendJson(res, 201, { ok: true });
    }

    if (pathname.match(/^\/api\/posts\/[^/]+\/comments$/) && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const postId = pathname.split("/")[3];
      const body = await readBody(req);
      const content = String(body.content || "").trim();
      const parentCommentId = body.parentCommentId ? String(body.parentCommentId) : null;
      if (!content) return sendJson(res, 400, { error: "댓글 내용은 필수입니다." });
      if (parentCommentId) {
        const parent = store.postComments.find((x) => x.id === parentCommentId);
        if (!parent || parent.parentCommentId) {
          return sendJson(res, 400, { error: "대댓글은 1단계까지만 허용됩니다." });
        }
      }
      store.postComments.push({
        id: makeId("pc"),
        postId,
        userId: user.id,
        parentCommentId,
        content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null
      });
      saveStore(store);
      return sendJson(res, 201, { ok: true });
    }

    if (pathname.match(/^\/api\/lessons\/[^/]+\/comments\/[^/]+$/) && method === "PATCH") {
      if (denyIfNoUser(res, user)) return;
      const lessonId = pathname.split("/")[3];
      const commentId = pathname.split("/")[5];
      const row = store.lessonComments.find(
        (x) => x.id === commentId && x.lessonId === lessonId && !x.deletedAt
      );
      if (!row) return sendJson(res, 404, { error: "댓글을 찾을 수 없습니다." });
      if (row.userId !== user.id) return sendJson(res, 403, { error: "작성자만 수정할 수 있습니다." });
      const body = await readBody(req);
      const content = String(body.content || "").trim();
      if (!content) return sendJson(res, 400, { error: "댓글 내용은 필수입니다." });
      row.content = content;
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { item: row });
    }

    if (pathname.match(/^\/api\/lessons\/[^/]+\/comments\/[^/]+$/) && method === "DELETE") {
      if (denyIfNoUser(res, user)) return;
      const lessonId = pathname.split("/")[3];
      const commentId = pathname.split("/")[5];
      const row = store.lessonComments.find(
        (x) => x.id === commentId && x.lessonId === lessonId && !x.deletedAt
      );
      if (!row) return sendJson(res, 404, { error: "댓글을 찾을 수 없습니다." });
      if (row.userId !== user.id) return sendJson(res, 403, { error: "작성자만 삭제할 수 있습니다." });
      row.deletedAt = new Date().toISOString();
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname.match(/^\/api\/posts\/[^/]+\/comments\/[^/]+$/) && method === "PATCH") {
      if (denyIfNoUser(res, user)) return;
      const postId = pathname.split("/")[3];
      const commentId = pathname.split("/")[5];
      const row = store.postComments.find(
        (x) => x.id === commentId && x.postId === postId && !x.deletedAt
      );
      if (!row) return sendJson(res, 404, { error: "댓글을 찾을 수 없습니다." });
      if (row.userId !== user.id) return sendJson(res, 403, { error: "작성자만 수정할 수 있습니다." });
      const body = await readBody(req);
      const content = String(body.content || "").trim();
      if (!content) return sendJson(res, 400, { error: "댓글 내용은 필수입니다." });
      row.content = content;
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { item: row });
    }

    if (pathname.match(/^\/api\/posts\/[^/]+\/comments\/[^/]+$/) && method === "DELETE") {
      if (denyIfNoUser(res, user)) return;
      const postId = pathname.split("/")[3];
      const commentId = pathname.split("/")[5];
      const row = store.postComments.find(
        (x) => x.id === commentId && x.postId === postId && !x.deletedAt
      );
      if (!row) return sendJson(res, 404, { error: "댓글을 찾을 수 없습니다." });
      if (row.userId !== user.id) return sendJson(res, 403, { error: "작성자만 삭제할 수 있습니다." });
      row.deletedAt = new Date().toISOString();
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/scores" && method === "POST") {
      if (denyIfNoUser(res, user)) return;
      const body = await readBody(req);
      const row = {
        id: makeId("score"),
        userId: user.id,
        playType: String(body.playType || "screen"),
        parTotal: Number(body.parTotal || 0),
        scoreTotal: Number(body.scoreTotal || 0),
        eagleCount: Number(body.eagleCount || 0),
        birdieCount: Number(body.birdieCount || 0),
        parCount: Number(body.parCount || 0),
        bogey1Count: Number(body.bogey1Count || 0),
        bogey2Count: Number(body.bogey2Count || 0),
        bogey3plusCount: Number(body.bogey3plusCount || 0),
        playedAt: String(body.playedAt || new Date().toISOString().slice(0, 10)),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      store.scores.push(row);
      saveStore(store);
      return sendJson(res, 201, { item: row });
    }

    if (pathname === "/api/scores" && method === "GET") {
      if (denyIfNoUser(res, user)) return;
      const scores = store.scores.filter((x) => x.userId === user.id)
        .sort((a, b) => b.playedAt.localeCompare(a.playedAt));
      return sendJson(res, 200, { items: scores });
    }

    if (pathname.startsWith("/api/scores/") && method === "PATCH") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const row = store.scores.find((x) => x.id === id);
      if (!row) return sendJson(res, 404, { error: "기록을 찾을 수 없습니다." });
      if (row.userId !== user.id) return sendJson(res, 403, { error: "본인 기록만 수정할 수 있습니다." });
      const body = await readBody(req);
      row.playType = String(body.playType ?? row.playType);
      row.parTotal = Number(body.parTotal ?? row.parTotal);
      row.scoreTotal = Number(body.scoreTotal ?? row.scoreTotal);
      row.eagleCount = Number(body.eagleCount ?? row.eagleCount);
      row.birdieCount = Number(body.birdieCount ?? row.birdieCount);
      row.parCount = Number(body.parCount ?? row.parCount);
      row.bogey1Count = Number(body.bogey1Count ?? row.bogey1Count);
      row.bogey2Count = Number(body.bogey2Count ?? row.bogey2Count);
      row.bogey3plusCount = Number(body.bogey3plusCount ?? row.bogey3plusCount);
      row.playedAt = String(body.playedAt ?? row.playedAt);
      row.updatedAt = new Date().toISOString();
      saveStore(store);
      return sendJson(res, 200, { item: row });
    }

    if (pathname.startsWith("/api/scores/") && method === "DELETE") {
      if (denyIfNoUser(res, user)) return;
      const id = pathname.split("/")[3];
      const idx = store.scores.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "기록을 찾을 수 없습니다." });
      if (store.scores[idx].userId !== user.id) return sendJson(res, 403, { error: "본인 기록만 삭제할 수 있습니다." });
      store.scores.splice(idx, 1);
      saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/abilities" && method === "GET") {
      const userId = requestUrl.searchParams.get("userId");
      const playType = requestUrl.searchParams.get("playType") || "merged";
      const all = store.scores.filter((x) => (userId ? x.userId === userId : true));
      const filtered =
        playType === "merged" ? all : all.filter((x) => x.playType === playType);
      const ability = computeAverageAbilityFromScoreEntries(filtered);
      return sendJson(res, 200, {
        userId: userId || null,
        playType,
        ability,
        count: filtered.length
      });
    }

    if (pathname === "/api/users" && method === "GET") {
      if (denyIfNoUser(res, user)) return;
      return sendJson(res, 200, {
        items: store.users.map((u) => publicUser(u.id, store))
      });
    }

    if (pathname === "/api/me/contents" && method === "GET") {
      if (!user) return sendJson(res, 401, { error: "로그인이 필요합니다." });
      const myLessons = store.lessons
        .filter((x) => x.authorId === user.id && !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((x) => ({ ...x, author: publicUser(x.authorId, store) }));
      const myPosts = store.posts
        .filter((x) => x.authorId === user.id && !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((x) => ({ ...x, author: publicUser(x.authorId, store) }));
      const myLessonComments = store.lessonComments
        .filter((x) => x.userId === user.id && !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const myPostComments = store.postComments
        .filter((x) => x.userId === user.id && !x.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return sendJson(res, 200, {
        lessons: myLessons,
        posts: myPosts,
        lessonComments: myLessonComments,
        postComments: myPostComments
      });
    }

    if (pathname.startsWith("/api/")) {
      return sendJson(res, 404, { error: "API 경로를 찾을 수 없습니다." });
    }

    return handleStatic(req, res, pathname);
  } catch (error) {
    console.error(error);
    return sendJson(res, 500, { error: "서버 내부 오류가 발생했습니다." });
  }
});

server.listen(port, () => {
  console.log(`Family Golf app running at http://localhost:${port}`);
});
