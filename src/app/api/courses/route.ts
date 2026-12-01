import { desc } from "drizzle-orm";
import { serverError } from "@/lib/api";
import { db } from "@/lib/db";
import { courses } from "@/lib/db/schema";

export const runtime = "nodejs";

export async function GET() {
  try {
    const list = await db.select().from(courses).orderBy(desc(courses.createdAt), desc(courses.id));
    return Response.json({ courses: list });
  } catch (e) {
    return serverError("courses", e);
  }
}
