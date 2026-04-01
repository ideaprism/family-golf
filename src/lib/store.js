import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve("data");
const dataFile = path.join(dataDir, "store.json");

const defaultData = {
  users: [
    {
      id: "u-grandpa",
      username: "grandpa",
      password: "golf80",
      displayName: "Grandpa"
    },
    {
      id: "u-grandma",
      username: "grandma",
      password: "family1",
      displayName: "Grandma"
    },
    { id: "u-son1", username: "son1", password: "family1", displayName: "Son 1" },
    { id: "u-son2", username: "son2", password: "family1", displayName: "Son 2" },
    {
      id: "u-daughter",
      username: "daughter",
      password: "family1",
      displayName: "Daughter"
    },
    {
      id: "u-soninlaw",
      username: "soninlaw",
      password: "family1",
      displayName: "Son-in-law"
    },
    {
      id: "u-grandson",
      username: "grandson",
      password: "family1",
      displayName: "Grandson"
    }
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
