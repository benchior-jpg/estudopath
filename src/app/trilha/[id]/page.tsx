import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { CourseMenu } from "@/components/path/course-menu";
import { CoursePath } from "@/components/path/course-path";
import { getCourseMap } from "@/lib/db/queries";
import { listDueReviews } from "@/lib/db/reviews";

export default async function TrilhaPage({ params }: PageProps<"/trilha/[id]">) {
  await connection();
  const id = Number((await params).id);
  const course = Number.isInteger(id) ? await getCourseMap(id) : null;
  if (!course) notFound();
  const { count: dueReviews } = await listDueReviews({ courseId: id, limit: 1 });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm font-extrabold uppercase text-mute hover:text-info">
        <ArrowLeft className="size-4" /> Minhas Trilhas
      </Link>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-black text-ink">{course.title}</h1>
          {course.description && <p className="mt-1 text-soft">{course.description}</p>}
        </div>
        <CourseMenu courseId={course.id} dueReviews={dueReviews} />
      </div>
      <CoursePath course={course} />
    </main>
  );
}
