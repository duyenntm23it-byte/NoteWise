export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
}

export function isConversation(value: unknown): value is ConversationSummary {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" &&
    "title" in value && typeof value.title === "string" &&
    "updated_at" in value && typeof value.updated_at === "string";
}

export function ChatHistory({ conversations, activeId, openingId, loading, error, disabled, onNew, onOpen, onRetry }: {
  conversations: ConversationSummary[];
  activeId: string | null;
  openingId: string | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onRetry: () => void;
}) {
  return (
    <aside aria-labelledby="chat-history-title"
      className="flex min-h-0 max-h-64 shrink-0 flex-col rounded-lg border border-line bg-white shadow-sm lg:max-h-[48%]">
      <div className="border-b border-line p-4">
        <h2 id="chat-history-title" className="font-semibold text-ink">Lịch sử trò chuyện</h2>
        <button type="button" disabled={disabled} onClick={onNew}
          className="mt-3 w-full rounded-md bg-indigo-50 px-3 py-2 text-left text-sm font-semibold text-brand hover:bg-indigo-100 disabled:opacity-50">
          <span aria-hidden="true">＋ </span>Cuộc trò chuyện mới
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain px-2 py-2">
        {loading && <p className="px-2 py-1 text-sm text-slate-500" role="status">Đang tải lịch sử…</p>}
        {error && (
          <div className="px-2 py-1 text-sm">
            <p role="alert" className="text-rose-700">{error}</p>
            <button type="button" disabled={disabled} onClick={onRetry}
              className="mt-1 font-semibold text-brand hover:underline">Tải lại lịch sử</button>
          </div>
        )}
        {!loading && !error && conversations.length === 0 && (
          <p className="px-2 py-1 text-sm text-slate-500">Chưa có cuộc trò chuyện.</p>
        )}
        {conversations.length > 0 && (
          <ul className="space-y-1">
            {conversations.map(({ id, title }) => (
              <li key={id}>
                <button type="button" aria-current={id === activeId ? "true" : undefined} disabled={disabled}
                  aria-busy={id === openingId} title={title}
                  className={`block w-full truncate rounded-md px-3 py-2 text-left text-sm text-ink transition hover:bg-indigo-50 disabled:opacity-60 ${id === activeId ? "bg-indigo-50 font-semibold" : ""}`}
                  onClick={() => onOpen(id)}>
                  {title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
