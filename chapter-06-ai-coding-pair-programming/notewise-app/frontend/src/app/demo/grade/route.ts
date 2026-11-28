import { demoQuestions, gradeDemo } from "@/lib/demo-lesson";

export async function POST(request: Request) {
  const selections: unknown = await request.json().catch(() => null);
  if (typeof selections !== "object" || selections === null || Array.isArray(selections)) {
    return Response.json({ detail: "Câu trả lời không hợp lệ." }, { status: 400 });
  }
  const answers = selections as Record<string, unknown>;
  if (!demoQuestions.every(({ id, options }) =>
    options.some((_, index) => index === answers[id])
  )) {
    return Response.json({ detail: "Hãy chọn đáp án cho cả ba câu." }, { status: 422 });
  }
  return Response.json(gradeDemo(answers));
}
