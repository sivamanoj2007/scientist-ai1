import { FormEvent, useCallback, useRef, useState } from 'react';
import { useChatStore } from '@/store/chat.store';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import EmptyState from './EmptyState';
import { cn } from '@/lib/utils';

const ChatMainArea = () => {
  const {
    messages,
    isStreaming,
    sendMessage,
    stopStreaming,
    activeProjectId,
    activeConversationId,
  } = useChatStore();

  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const onSubmit = useCallback(async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    await sendMessage(trimmed);
  }, [input, sendMessage]);

  // Auto-scroll when messages change
  const scrollToBottom = () => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  // Keep simple: scroll on render/update
  // eslint-disable-next-line react-hooks/rules-of-hooks
  (function () { setTimeout(scrollToBottom, 0); })();

  if (!activeConversationId) {
    return (
      <div className="flex-1 min-w-0 flex flex-col">
        <EmptyState projectName={undefined} onPromptSelect={(p) => setInput(p)} />
      </div>
    );
  }

  return (
    <div className={cn('flex-1 min-w-0 flex flex-col relative')}>
      <div ref={listRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
        {messages.map((m, idx) => (
          <MessageBubble key={m.id} message={m} index={idx} />
        ))}

        {isStreaming && <TypingIndicator />}
      </div>

      <form onSubmit={onSubmit} className="px-4 py-3 border-t border-border/30 bg-surface-elevated">
        <div className="flex items-center gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 resize-none rounded-xl px-3 py-2 text-sm bg-transparent border border-border/40 focus:border-primary outline-none"
            rows={2}
            placeholder="Ask about your research or paste a snippet..."
            aria-label="Message input"
          />

          {!isStreaming ? (
            <button type="submit" className="ml-2 px-4 py-2 rounded-xl bg-primary text-white text-sm">Send</button>
          ) : (
            <button type="button" onClick={stopStreaming} className="ml-2 px-4 py-2 rounded-xl bg-rose-500 text-white text-sm">Stop</button>
          )}
        </div>
      </form>
    </div>
  );
};

export default ChatMainArea;
