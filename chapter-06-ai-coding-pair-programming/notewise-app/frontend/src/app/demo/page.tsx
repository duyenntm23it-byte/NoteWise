import type { Metadata } from "next";
import Link from "next/link";

import { DemoQuiz } from "@/components/demo-quiz";
import { demoQuestions } from "@/lib/demo-lesson";

export const metadata: Metadata = { title: "Học thử" };

const pdf = "/demo/phuong-phap-on-tap.pdf";

export default function DemoPage() {
  return (
    <main lang="vi" className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="font-semibold text-brand">← NoteWise</Link>
        <header className="mt-7 rounded-3xl bg-indigo-950 px-6 py-8 text-white sm:px-9">
          <h1 className="text-3xl font-bold sm:text-4xl">Học thử với bài giảng mẫu</h1>
          <p className="mt-3 max-w-xl text-indigo-100">
            Đọc bài Phương pháp ôn tập, đối chiếu một câu trả lời với trang nguồn rồi làm quiz ba câu.
          </p>
          <a href={pdf} target="_blank" rel="noreferrer"
            className="mt-5 inline-block rounded-xl bg-white px-4 py-2 font-semibold text-indigo-950">
            Mở PDF mẫu
          </a>
        </header>
        <section className="mt-7 border-b border-slate-200 px-1 pb-7" aria-labelledby="sample-answer">
          <h2 id="sample-answer" className="text-xl font-semibold">Bài giảng gợi ý ôn vào những ngày nào?</h2>
          <p className="mt-2 leading-7">Tài liệu minh họa ôn vào ngày 1, ngày 3 và ngày 7 sau buổi học.</p>
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold text-brand">Xem trích dẫn trang 2</summary>
            <blockquote className="my-3 border-l-2 border-indigo-300 pl-4 text-slate-600">
              “Ví dụ trong bài này dùng ba mốc sau buổi học: ngày 1, ngày 3 và ngày 7.”
            </blockquote>
            <a className="text-brand underline" href={pdf + "#page=2"} target="_blank" rel="noreferrer">
              Mở trang 2 trong PDF
            </a>
          </details>
        </section>
        <DemoQuiz questions={demoQuestions} pdf={pdf} />
      </div>
    </main>
  );
}
