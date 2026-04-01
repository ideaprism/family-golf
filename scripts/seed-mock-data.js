import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcrypt";

const dataDir = path.resolve("data");
const dataFile = path.join(dataDir, "store.json");

const now = new Date();
const day = 24 * 60 * 60 * 1000;

function isoDaysAgo(days) {
  return new Date(now.getTime() - days * day).toISOString();
}

const SALT_ROUNDS = 10;

async function hashPw(pw) {
  return bcrypt.hash(pw, SALT_ROUNDS);
}

const users = [
  { id: "u-grandpa", username: "grandpa", password: await hashPw("golf80"), displayName: "할아버지" },
  { id: "u-grandma", username: "grandma", password: await hashPw("family1"), displayName: "할머니" },
  { id: "u-son1", username: "son1", password: await hashPw("family1"), displayName: "큰아들" },
  { id: "u-son2", username: "son2", password: await hashPw("family1"), displayName: "작은아들" },
  { id: "u-daughter", username: "daughter", password: await hashPw("family1"), displayName: "딸" },
  { id: "u-soninlaw", username: "soninlaw", password: await hashPw("family1"), displayName: "사위" },
  { id: "u-grandson", username: "grandson", password: await hashPw("family1"), displayName: "손자" }
];

const lessons = [
  {
    id: "lesson-1",
    authorId: "u-grandpa",
    title: "드라이버 슬라이스 줄이는 3가지 루틴",
    summary: "어드레스 각도, 체중 이동, 피니시 고정만 지켜도 구질이 안정됩니다.",
    description:
      "연습장에서 순서대로 따라하세요. 1) 어깨 정렬 점검 2) 백스윙 탑에서 1초 멈춤 3) 피니시 2초 유지.",
    youtubeUrl: "https://www.youtube.com/results?search_query=골프+드라이버+슬라이스+레슨",
    imageUrl: "https://picsum.photos/seed/golf-driver/960/540",
    tags: ["드라이버", "슬라이스", "초급"],
    createdAt: isoDaysAgo(6),
    updatedAt: isoDaysAgo(6),
    deletedAt: null
  },
  {
    id: "lesson-2",
    authorId: "u-grandpa",
    title: "퍼팅 거리감 맞추기 (3-6-9 연습법)",
    summary: "짧은 퍼팅부터 리듬을 일정하게 만들면 3퍼트가 크게 줄어듭니다.",
    description:
      "3m, 6m, 9m 순서로 같은 스트로크 템포를 유지하면서 거리만 조정하는 연습법입니다.",
    youtubeUrl: "https://www.youtube.com/results?search_query=골프+퍼팅+거리감+레슨",
    imageUrl: "https://picsum.photos/seed/golf-putting/960/540",
    tags: ["퍼팅", "거리감", "멘탈"],
    createdAt: isoDaysAgo(4),
    updatedAt: isoDaysAgo(4),
    deletedAt: null
  },
  {
    id: "lesson-3",
    authorId: "u-son1",
    title: "아이언 정확도 높이는 임팩트 체크",
    summary: "손목 각도와 체중 분배를 점검해 미스샷을 줄여보세요.",
    description:
      "공 먼저, 잔디 나중 원칙으로 임팩트 구간을 재현하는 드릴입니다. 하프스윙부터 시작하세요.",
    youtubeUrl: "https://www.youtube.com/results?search_query=골프+아이언+정확도+레슨",
    imageUrl: "https://picsum.photos/seed/golf-iron/960/540",
    tags: ["아이언", "정확도"],
    createdAt: isoDaysAgo(2),
    updatedAt: isoDaysAgo(2),
    deletedAt: null
  }
];

const posts = [
  {
    id: "post-1",
    authorId: "u-soninlaw",
    category: "equipment",
    title: "새 퍼터 자랑합니다",
    content: "오늘 도착한 퍼터입니다. 내일 스크린에서 바로 써볼게요.",
    imageUrl: "https://picsum.photos/seed/golf-putter/960/540",
    createdAt: isoDaysAgo(3),
    updatedAt: isoDaysAgo(3),
    deletedAt: null
  },
  {
    id: "post-2",
    authorId: "u-daughter",
    category: "review",
    title: "주말 라운딩 후기",
    content: "전반은 흔들렸는데 후반에 파 세이브가 늘었어요. 할아버지 조언 덕분입니다.",
    imageUrl: "https://picsum.photos/seed/golf-course/960/540",
    createdAt: isoDaysAgo(1),
    updatedAt: isoDaysAgo(1),
    deletedAt: null
  },
  {
    id: "post-3",
    authorId: "u-grandma",
    category: "question",
    title: "벙커샷이 자꾸 짧아요",
    content: "백스윙 크기를 얼마나 가져가야 할지 아직 감이 없어요. 팁 부탁해요.",
    imageUrl: "https://picsum.photos/seed/golf-bunker/960/540",
    createdAt: isoDaysAgo(0),
    updatedAt: isoDaysAgo(0),
    deletedAt: null
  }
];

const lessonComments = [
  {
    id: "lc-1",
    lessonId: "lesson-1",
    userId: "u-son1",
    parentCommentId: null,
    content: "이번 주말에 이 루틴으로 연습해볼게요.",
    createdAt: isoDaysAgo(5),
    updatedAt: isoDaysAgo(5),
    deletedAt: null
  },
  {
    id: "lc-2",
    lessonId: "lesson-1",
    userId: "u-grandpa",
    parentCommentId: "lc-1",
    content: "좋다. 피니시 멈춤을 꼭 지켜보자.",
    createdAt: isoDaysAgo(5),
    updatedAt: isoDaysAgo(5),
    deletedAt: null
  },
  {
    id: "lc-3",
    lessonId: "lesson-2",
    userId: "u-grandson",
    parentCommentId: null,
    content: "3-6-9 연습법 영상 링크 더 있으면 공유해주세요!",
    createdAt: isoDaysAgo(3),
    updatedAt: isoDaysAgo(3),
    deletedAt: null
  }
];

const postComments = [
  {
    id: "pc-1",
    postId: "post-1",
    userId: "u-grandpa",
    parentCommentId: null,
    content: "좋은 퍼터다. 스트로크 길이 일정하게만 해라.",
    createdAt: isoDaysAgo(3),
    updatedAt: isoDaysAgo(3),
    deletedAt: null
  },
  {
    id: "pc-2",
    postId: "post-1",
    userId: "u-soninlaw",
    parentCommentId: "pc-1",
    content: "네, 내일 라운드 전에 연습하고 갈게요.",
    createdAt: isoDaysAgo(2),
    updatedAt: isoDaysAgo(2),
    deletedAt: null
  },
  {
    id: "pc-3",
    postId: "post-3",
    userId: "u-grandpa",
    parentCommentId: null,
    content: "벙커는 공 뒤 2cm를 지나간다고 생각하고 쳐보자.",
    createdAt: isoDaysAgo(0),
    updatedAt: isoDaysAgo(0),
    deletedAt: null
  }
];

const lessonReactions = [
  { id: "lr-1", lessonId: "lesson-1", userId: "u-son1", emojiType: "clap", createdAt: isoDaysAgo(5) },
  { id: "lr-2", lessonId: "lesson-1", userId: "u-daughter", emojiType: "thanks", createdAt: isoDaysAgo(5) },
  { id: "lr-3", lessonId: "lesson-2", userId: "u-grandson", emojiType: "like", createdAt: isoDaysAgo(3) },
  { id: "lr-4", lessonId: "lesson-3", userId: "u-grandpa", emojiType: "fire", createdAt: isoDaysAgo(1) }
];

const postReactions = [
  { id: "pr-1", postId: "post-1", userId: "u-son1", emojiType: "fire", createdAt: isoDaysAgo(3) },
  { id: "pr-2", postId: "post-1", userId: "u-daughter", emojiType: "clap", createdAt: isoDaysAgo(3) },
  { id: "pr-3", postId: "post-2", userId: "u-grandpa", emojiType: "thanks", createdAt: isoDaysAgo(1) },
  { id: "pr-4", postId: "post-3", userId: "u-grandma", emojiType: "like", createdAt: isoDaysAgo(0) }
];

const scores = [
  {
    id: "score-1",
    userId: "u-son1",
    playType: "screen",
    parTotal: 72,
    scoreTotal: 78,
    eagleCount: 0,
    birdieCount: 2,
    parCount: 9,
    bogey1Count: 5,
    bogey2Count: 2,
    bogey3plusCount: 0,
    playedAt: new Date(now.getTime() - 9 * day).toISOString().slice(0, 10),
    createdAt: isoDaysAgo(9),
    updatedAt: isoDaysAgo(9)
  },
  {
    id: "score-2",
    userId: "u-son1",
    playType: "field",
    parTotal: 72,
    scoreTotal: 84,
    eagleCount: 0,
    birdieCount: 1,
    parCount: 7,
    bogey1Count: 6,
    bogey2Count: 4,
    bogey3plusCount: 0,
    playedAt: new Date(now.getTime() - 4 * day).toISOString().slice(0, 10),
    createdAt: isoDaysAgo(4),
    updatedAt: isoDaysAgo(4)
  },
  {
    id: "score-3",
    userId: "u-grandson",
    playType: "screen",
    parTotal: 72,
    scoreTotal: 88,
    eagleCount: 0,
    birdieCount: 0,
    parCount: 5,
    bogey1Count: 7,
    bogey2Count: 4,
    bogey3plusCount: 2,
    playedAt: new Date(now.getTime() - 2 * day).toISOString().slice(0, 10),
    createdAt: isoDaysAgo(2),
    updatedAt: isoDaysAgo(2)
  }
];

const payload = {
  users,
  lessons,
  lessonReactions,
  lessonComments,
  posts,
  postReactions,
  postComments,
  scores
};

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

fs.writeFileSync(dataFile, JSON.stringify(payload, null, 2), "utf8");
console.log("Mock data seeded:", dataFile);
