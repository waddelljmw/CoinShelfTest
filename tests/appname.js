// Step 52n: one app name everywhere a person sees it; internal names unchanged so old saves and backups still work.
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const name = read("app.js").match(/const APP_NAME = "([^"]+)"/)[1];
const man = JSON.parse(read("manifest.webmanifest"));
ok("manifest name matches APP_NAME", man.name === name);
ok("page title matches APP_NAME", read("index.html").includes(`<title>${name}</title>`));
ok("home screen label is the short one", man.short_name === "Coin Collection");
const left = fs.readdirSync(root).filter((f) => /\.(js|html|webmanifest)$/.test(f) && /Coin Cabinet/.test(read(f)));
ok("old name is gone from the app files " + left.join(" "), !left.length);
ok("backup kind unchanged, so old backups restore", read("backup.js").includes('BACKUP_KIND = "coin-cabinet-backup"'));
ok("phone storage name unchanged", read("local.js").includes('LOCAL_DB_NAME = "coin-cabinet"'));
