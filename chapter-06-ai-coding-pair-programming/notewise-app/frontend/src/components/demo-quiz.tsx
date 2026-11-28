"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import type { DemoQuestion, DemoResult } from "@/lib/demo-lesson";

export function DemoQuiz({ questions, pdf }: { questions: DemoQuestion[]; pdf: string }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [results, setResults] = useState<DemoResult[] | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const response = await fetch("/demo/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      });
      if (!response.ok) throw new Error("Chưa chấm được bài. Hãy kiểm tra đáp án và thử lại.");
      setResults(await response.json() as DemoResult[]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không chấm được bài.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="mt-7" onSubmit={submit}>
      <h2 className="text-xl font-semibold">Quiz dùng thử</h2>
      {questions.map(({ id, prompt, options }, index) => {
        const result = results?.find((item) => item.id === id);
        return (
          <fieldset key={id} disabled={sending || Boolean(results)} className="mt-5 rounded-2xl border border-slate-200 bg-white px-5 pb-4">
            <legend className="px-2 font-semibold">{index + 1}. {prompt}</legend>
            <div className="mt-2 grid gap-2">
              {options.map((option, optionIndex) => (
                <label key={option} className="flex min-h-10 items-center gap-3 rounded-lg px-2 hover:bg-slate-50">
                  <input required type="radio" name={id} checked={answers[id] === optionIndex}
                    onChange={() => setAnswers((previous) => ({ ...previous, [id]: optionIndex }))} />
                  {option}
                </label>
              ))}
            </div>
            {result && (
              <p className="mt-2 border-t border-slate-100 pt-3 text-sm leading-6">
                <strong>{result.correct ? "Đúng." : `Đáp án: ${options[result.answer]}.`}</strong>{" "}
                {result.explanation}{" "}
                <a className="text-brand underline" href={`${pdf}#page=${result.page}`} target="_blank" rel="noreferrer">
                  Trang {result.page}
                </a>
              </p>
            )}
          </fieldset>
        );
      })}
      {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
      {results ? (
        <section className="mt-6 rounded-2xl bg-indigo-50 p-5">
          <h2 aria-live="polite" className="text-xl font-semibold">Kết quả {results.filter((item) => item.correct).length}/{questions.length}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Link href="/register" className="rounded-xl bg-brand px-4 py-2 text-white">Ôn với tài liệu của bạn</Link>
            <button type="button" onClick={() => { setAnswers({}); setResults(null); }} className="font-semibold text-brand">
              Làm lại
            </button>
          </div>
        </section>
      ) : (
        <button type="submit" disabled={sending} className="mt-6 rounded-xl bg-brand px-5 py-3 font-semibold text-white disabled:opacity-50">
          {sending ? "Đang chấm…" : "Nộp bài"}
        </button>
      )}
    </form>
  );
}
