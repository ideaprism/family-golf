import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve("data");
const dataFile = path.join(dataDir, "store.json");

const defaultData = {
  users: [
    { id: "u-grandpa", username: "grandpa", password: "$2b$10$xPTfHlbcCsMJ8OMPUb4Af.FYl4KDQP0Z1bEUoXUBnC/enffTm/lpC", displayName: "할아버지" },
    { id: "u-grandma", username: "grandma", password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "할머니" },
    { id: "u-son1",    username: "son1",    password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "큰아들" },
    { id: "u-son2",    username: "son2",    password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "작은아들" },
    { id: "u-daughter",username: "daughter",password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "딸" },
    { id: "u-soninlaw",username: "soninlaw",password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "사위" },
    { id: "u-grandson",username: "grandson",password: "$2b$10$Wu9jMdKSgO7puTKcKwQZBeEykOqu1eGEsn.s8FINS2tLO8/7pnh/C", displayName: "손자" }
  ],
  lessons: [],
  lessonReactions: [],
  lessonComments: [],
  posts: [],
  postReactions: [],
  postComments: [],
  scores: []
};

function ensureStoreFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(defaultData, null, 2), "utf8");
  }
}

export function loadStore() {
  ensureStoreFile();
  const raw = fs.readFileSync(dataFile, "utf8");
  return JSON.parse(raw);
}

export function saveStore(data) {
  ensureStoreFile();
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), "utf8");
}

export function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
