import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LessonPlayer } from "@/components/lesson/lesson-player";
import { getLessonForPlay } from "@/lib/db/queries";

export default async function LicaoPage({ params }: PageProps<"/licao/[id]">) {
  await connection();
  const id = Number((await params).id);
  const lesson = Number.isInteger(id) ? await getLessonForPlay(id) : null;
  if (!lesson || lesson.questions.length === 0) notFound();

  return <LessonPlayer lesson={lesson} />;
}
