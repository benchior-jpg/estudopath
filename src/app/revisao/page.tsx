import { ReviewSession } from "@/components/lesson/review-session";

export default async function ReviewPage({ searchParams }: PageProps<"/revisao">) {
  const trilha = Number((await searchParams).trilha);
  return <ReviewSession courseId={Number.isInteger(trilha) && trilha > 0 ? trilha : undefined} />;
}
