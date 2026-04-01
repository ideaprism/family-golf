import bcrypt from "bcrypt";
import fs from "node:fs";
import path from "node:path";

const dataFile = path.resolve("data/store.json");
const store = JSON.parse(fs.readFileSync(dataFile, "utf8"));

const SALT_ROUNDS = 10;
let changed = 0;

for (const user of store.users) {
  // 이미 bcrypt 해시면 스킵
  if (!user.password.startsWith("$2")) {
    user.password = await bcrypt.hash(user.password, SALT_ROUNDS);
    changed++;
    console.log(`Hashed password for ${user.username}`);
  }
}

if (changed > 0) {
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2), "utf8");
  console.log(`Done. ${changed} passwords hashed.`);
} else {
  console.log("All passwords already hashed.");
}
