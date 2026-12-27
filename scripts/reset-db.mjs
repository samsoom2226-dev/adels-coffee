// Deletes the local JSON database; it is re-seeded automatically on the next request.
import fs from "fs";
import path from "path";
const file = process.env.DATA_FILE || path.join(process.cwd(), "data", "db.json");
fs.rmSync(file, { force: true });
console.log(`Reset ${file} — seed data will be recreated on next request.`);
