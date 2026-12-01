import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SprintGame } from "@/components/sprint/sprint-game";
import { getStats } from "@/lib/db/queries";
import { getSprintData } from "@/lib/db/sprint";

export default async function SprintPage({ params, searchParams }: PageProps<"/trilha/[id]/sprint">) {
  await connection();
  const courseId = Number((await params).id);
  const unitId = Number((await searchParams).unidade);
  if (!Number.isInteger(courseId) || !Number.isInteger(unitId)) notFound();

  const data = await getSprintData(courseId, unitId);
  if (!data) notFound();
  const { bestSprintScore } = await getStats();

  return <SprintGame data={data} bestScore={bestSprintScore} />;
}
