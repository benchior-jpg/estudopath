import Link from "next/link";
import { connection } from "next/server";
import { DailyQuests } from "@/components/dashboard/daily-quests";
import { CourseCard } from "@/components/path/course-card";
import { CourseCreator } from "@/components/upload/course-creator";
import { CourseImport } from "@/components/upload/course-import";
import { getAiStatus } from "@/lib/ai/provider";
import { getDailyQuests } from "@/lib/gamification/quests";
import { listCoursesWithProgress } from "@/lib/db/queries";

export default async function Home() {
  await connection();
  const [courses, quests] = await Promise.all([listCoursesWithProgress(), getDailyQuests()]);

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-6 lg:grid-cols-[1fr_400px]">
      <section id="trilhas" className="scroll-mt-24 lg:row-span-2">
        <h1 className="mb-4 text-2xl font-black text-ink">Minhas Trilhas</h1>
        {courses.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
            <p className="text-lg font-extrabold text-ink">Nenhuma trilha ainda</p>
            <p className="mt-1 text-soft">Crie a primeira a partir de um tema ou PDF, ou teste com a Trilha Demo.</p>
          </div>
        ) : (
          <ul className="grid gap-4">
            {courses.map((c) => (
              <li key={c.id}>
                <CourseCard course={c} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="criar" className="scroll-mt-24">
        <CourseCreator aiStatus={await getAiStatus()} />
        <CourseImport />
      </section>

      <DailyQuests quests={quests} />

      <footer className="flex gap-4 text-sm font-bold text-mute lg:col-span-2">
        <Link href="/privacidade" className="hover:text-info">
          Privacidade
        </Link>
        <Link href="/termos" className="hover:text-info">
          Termos de Uso
        </Link>
      </footer>
    </main>
  );
}
