import "dotenv/config";
import { db, pool } from "./index";
import { households } from "./schema";

async function main() {
  await db.delete(households);
  console.log("Deleted all households and related data.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
