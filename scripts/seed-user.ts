import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { hashPassword } from "better-auth/crypto";
import { account, user } from "../src/db/schema";

const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
const name = process.env.OWNER_NAME?.trim();
const password = process.env.OWNER_PASSWORD;

if (!email || !name) {
  console.error("Missing OWNER_EMAIL or OWNER_NAME in .env");
  process.exit(1);
}
if (!password || password.length < 8) {
  console.error("Missing or too short OWNER_PASSWORD in .env (min 8 chars)");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL in .env");
  process.exit(1);
}

const client = postgres(process.env.DATABASE_URL);
const db = drizzle(client);

const userId = crypto.randomUUID();
const passwordHash = await hashPassword(password);

const seeded = await db
  .insert(user)
  .values({ id: userId, name, email, emailVerified: true })
  .onConflictDoNothing({ target: user.email })
  .returning({ id: user.id });

const targetUserId = seeded.length > 0 ? seeded[0].id : null;

if (targetUserId) {
  await db
    .insert(account)
    .values({
      id: crypto.randomUUID(),
      accountId: targetUserId,
      providerId: "credential",
      userId: targetUserId,
      password: passwordHash,
    })
    .onConflictDoNothing({ target: [account.userId, account.providerId] });
  console.log(`Seeded user: ${email} (id: ${targetUserId})`);
} else {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));

  await db
    .insert(account)
    .values({
      id: crypto.randomUUID(),
      accountId: existing.id,
      providerId: "credential",
      userId: existing.id,
      password: passwordHash,
    })
    .onConflictDoNothing({ target: [account.userId, account.providerId] });

  console.log(`Linked credential account to existing user: ${email}`);
}

await client.end();
