import { Suspense } from "react";
import type { Metadata } from "next";

import { ChatWorkspace } from "@/components/chat-workspace";

export const metadata: Metadata = {
  title: "Hỏi đáp tài liệu",
  description: "Hỏi đáp và mở trích dẫn từ tài liệu đã chọn.",
};

export default function DashboardChatPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-96 place-items-center">
          <p className="text-sm font-medium text-slate-500" role="status">
            Đang mở hỏi đáp…
          </p>
        </main>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}
