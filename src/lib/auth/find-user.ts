import { desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

/** Finds a user by email or phone, ignoring surrounding spaces and email letter case. */
export async function findUserByIdentity(identity: unknown) {
  const value = String(identity ?? "").trim();
  if (!value) return undefined;

  const [user] = await db
    .select()
    .from(users)
    .where(or(sql`lower(${users.email}) = ${value.toLowerCase()}`, eq(users.phone, value)))
    // If old data holds two emails differing only in case, the exact one wins
    .orderBy(desc(sql`${users.email} = ${value}`))
    .limit(1);
  return user;
}
