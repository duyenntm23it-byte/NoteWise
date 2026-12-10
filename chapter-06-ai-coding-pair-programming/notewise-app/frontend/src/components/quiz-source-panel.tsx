"use client";

import { useEffect, useRef, useState } from "react";
import { getStoredAccessToken } from "@/components/auth-provider";

export type QuizSource = {
  questionId: string;
  documentId: string;
  title: string;
  page: number | null;
  chunk: number | null;
};

type Chunk = { chunk_index: number; content: string };
type Preview = { url: string } | { chunks: Chunk[] };

export function QuizSourcePanel({ source, onClose }: { source: QuizSource; onClose: () => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  const target = useRef<HTMLParagraphElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const { documentId, title, page, chunk } = source;
  const isPdf = page !== null && /\.pdf$/i.test(title);
  const pdfPage = page ?? 1;

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    async function load() {
      const token = getStoredAccessToken();
      if (!token) throw new Error();
      const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
      const filePath = `${api}/api/v1/materials/${encodeURIComponent(documentId)}`;
      const response = await fetch(filePath + (isPdf ? "/pdf" : "/transcript"), {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      if (isPdf) {
        const file = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(file);
        setPreview({ url: objectUrl + "#page=" + pdfPage });
      } else {
        const chunks: Chunk[] = await response.json();
        if (!chunks.some((item) => item.chunk_index === chunk)) throw new Error();
        if (!controller.signal.aborted) setPreview({ chunks });
      }
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId, isPdf, pdfPage, chunk]);

  useEffect(() => {
    if (target.current && transcript.current) transcript.current.scrollTop = target.current.offsetTop - 16;
  }, [preview]);

  return (
    <aside id="quiz-source-panel" aria-label="Tài liệu nguồn"
      className="fixed inset-x-3 bottom-3 z-40 flex h-[72dvh] min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-white shadow-lg xl:sticky xl:top-4 xl:z-auto xl:h-[calc(100dvh-2rem)] xl:self-start">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line p-4">
        <div className="min-w-0">
          <h2 className="break-words font-bold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{isPdf ? "Trang " + pdfPage : "Bản xem văn bản · Đoạn " + ((chunk ?? 0) + 1)}</p>
        </div>
        <button type="button" onClick={onClose} className="shrink-0 rounded-md px-2 py-1 text-sm font-semibold text-brand hover:bg-indigo-50">
          Đóng nguồn
        </button>
      </header>
      {failed ? <p role="alert" className="p-4 text-sm">Không mở được tài liệu nguồn.</p>
        : !preview ? <p role="status" className="p-4 text-sm">Đang mở tài liệu…</p>
        : "url" in preview ? <>
          <a href={preview.url} target="_blank" rel="noreferrer" className="shrink-0 px-4 py-2 text-sm font-medium text-brand underline">
            Mở trang {pdfPage} trong tab mới
          </a>
          <iframe src={preview.url} title={"PDF nguồn · Trang " + pdfPage} className="min-h-0 w-full flex-1 border-t border-line" />
        </> : <div ref={transcript} className="relative min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          {preview.chunks.map(({ chunk_index, content }) => (
            <p key={chunk_index} ref={chunk_index === chunk ? target : undefined}
              aria-current={chunk_index === chunk ? "location" : undefined}
              className={`whitespace-pre-wrap break-words rounded-md p-3 text-sm leading-6 ${chunk_index === chunk ? "bg-indigo-100 text-brand" : "text-slate-700"}`}>
              {content}
            </p>
          ))}
        </div>}
    </aside>
  );
}
