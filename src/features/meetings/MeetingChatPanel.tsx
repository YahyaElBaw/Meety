import { useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';

export interface MeetingChatItem {
  id: string;
  senderIdentity: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface MeetingChatPanelProps {
  messages: MeetingChatItem[];
  localIdentity: string;
  onSend: (text: string) => void;
  onClose: () => void;
}

export function MeetingChatPanel({
  messages,
  localIdentity,
  onSend,
  onClose,
}: MeetingChatPanelProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSend(text);
  };

  return (
    <div className="flex h-full flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <div className="flex items-center justify-between bg-[var(--color-surface)] px-4 py-3">
        <h2 className="text-[16px] font-semibold">{strings.calls.chatButton}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.common.cancel}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-subtle)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {messages.map((m) => {
          const isOwn = m.senderIdentity === localIdentity;
          return (
            <div
              key={m.id}
              className={`flex max-w-[85%] flex-col gap-0.5 ${
                isOwn ? 'ms-auto items-end' : 'me-auto items-start'
              }`}
            >
              {!isOwn ? (
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  {m.senderName}
                </span>
              ) : null}
              <div
                className={`rounded-[18px] px-3.5 py-2 text-[14px] ${
                  isOwn
                    ? 'bg-[var(--color-cobalt)] text-white'
                    : 'bg-[var(--color-surface)] text-[var(--color-text)]'
                }`}
              >
                {m.body}
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 bg-[var(--color-surface)] p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={strings.chat.messagePlaceholder}
          className="min-h-[44px] flex-1 rounded-full bg-[var(--color-surface-subtle)] px-4 text-[16px] focus:outline-none"
        />
        <Button
          type="submit"
          aria-label={strings.chat.send}
          disabled={!draft.trim()}
          className="h-11 w-11 rounded-full p-0"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
