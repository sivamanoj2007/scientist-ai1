import { memo } from 'react';
import { motion } from 'framer-motion';
import { Cpu, User, Brain } from 'lucide-react';
import { cn } from '@/lib/utils';
import MarkdownRenderer from './MarkdownRenderer';
import type { ChatMessage } from '@/store/chat.store';

// ─── Streaming Cursor ──────────────────────────────────────────────────────

const StreamingCursor = () => (
  <span
    className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-blink align-middle"
    aria-hidden="true"
  />
);

// ─── Message Bubble ────────────────────────────────────────────────────────

interface MessageBubbleProps {
  message: ChatMessage;
  index: number;
}

const MessageBubble = memo(({ message, index }: MessageBubbleProps) => {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.2,
        ease: [0.16, 1, 0.3, 1],
        delay: index === 0 ? 0 : 0,
      }}
      className={cn('flex gap-3 group', isUser ? 'justify-end' : 'justify-start')}
    >
      {/* AI Avatar */}
      {!isUser && (
        <div className="flex-shrink-0 mt-0.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center">
            <Cpu className="w-3.5 h-3.5 text-primary" />
          </div>
        </div>
      )}

      {/* Content */}
      <div className={cn('min-w-0', isUser ? 'max-w-[72%]' : 'flex-1 max-w-[88%]')}>
        {/* Memory stored badge (assistant only) */}
        {!isUser && message.memoryStored && (
          <div className="flex items-center gap-1.5 mb-2">
            <Brain className="w-3 h-3 text-accent" />
            <span className="memory-tag text-accent/80">Memory stored</span>
          </div>
        )}

        {/* Bubble */}
        <div
          className={cn(
            'rounded-2xl text-sm leading-relaxed',
            isUser
              ? 'px-4 py-2.5 bg-secondary/80 border border-border/50 text-foreground rounded-tr-sm'
              : 'text-foreground'
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="relative">
              <MarkdownRenderer content={message.content} />
              {message.isStreaming && <StreamingCursor />}
            </div>
          )}
        </div>

        {/* Timestamp */}
        <div
          className={cn(
            'mt-1.5 text-xs text-muted-foreground/40 font-mono',
            isUser ? 'text-right' : 'text-left'
          )}
        >
          {message.timestamp.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="flex-shrink-0 mt-0.5">
          <div className="w-7 h-7 rounded-lg bg-secondary/80 border border-border/50 flex items-center justify-center">
            <User className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
        </div>
      )}
    </motion.div>
  );
});
MessageBubble.displayName = 'MessageBubble';

export default MessageBubble;
