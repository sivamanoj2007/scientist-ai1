import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Brain, Bug, CheckSquare, Activity, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MemoryEvent, MemoryType } from '@/store/chat.store';

// ─── Memory Type Config ────────────────────────────────────────────────────

const TYPE_CONFIG: Record<MemoryType, {
  icon: typeof Brain;
  label: string;
  colorClass: string;
  borderClass: string;
  bgClass: string;
}> = {
  knowledge: {
    icon: Brain,
    label: 'Knowledge',
    colorClass: 'text-memory-knowledge',
    borderClass: 'border-l-memory-knowledge',
    bgClass: 'bg-memory-knowledge/5',
  },
  bug: {
    icon: Bug,
    label: 'Bug',
    colorClass: 'text-memory-bug',
    borderClass: 'border-l-memory-bug',
    bgClass: 'bg-memory-bug/5',
  },
  task: {
    icon: CheckSquare,
    label: 'Task',
    colorClass: 'text-memory-task',
    borderClass: 'border-l-memory-task',
    bgClass: 'bg-memory-task/5',
  },
  state: {
    icon: Activity,
    label: 'State',
    colorClass: 'text-memory-state',
    borderClass: 'border-l-memory-state',
    bgClass: 'bg-memory-state/5',
  },
};

function formatTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

// ─── Memory Event Card ─────────────────────────────────────────────────────

const MemoryEventCard = memo(({ event }: { event: MemoryEvent }) => {
  const config = TYPE_CONFIG[event.type];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'rounded-xl p-3 border border-border/50 border-l-2 transition-all duration-150 cursor-default group',
        config.borderClass,
        config.bgClass,
        'hover:border-border/80'
      )}
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className={cn('w-3 h-3 flex-shrink-0', config.colorClass)} />
          <span className={cn('memory-tag font-semibold', config.colorClass)}>
            {config.label}
          </span>
          <span className="memory-tag text-muted-foreground/50 font-normal">
            {event.action}
          </span>
        </div>
        <span className="font-mono text-xs text-muted-foreground/40 flex-shrink-0">
          {formatTime(event.timestamp)}
        </span>
      </div>

      {/* Summary */}
      <p className="text-xs text-foreground/80 leading-snug line-clamp-2">
        {event.summary}
      </p>

      {/* Project */}
      <p className="mt-1.5 text-xs text-muted-foreground/50 font-mono truncate">
        {event.project}
      </p>
    </motion.div>
  );
});
MemoryEventCard.displayName = 'MemoryEventCard';

// ─── Memory Activity Panel ─────────────────────────────────────────────────

interface MemoryActivityPanelProps {
  events: MemoryEvent[];
  onClose: () => void;
}

const MemoryActivityPanel = ({ events, onClose }: MemoryActivityPanelProps) => {
  return (
    <div className="flex flex-col h-full border-l border-border/40 bg-surface w-72 flex-shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'w-2 h-2 rounded-full',
              events.length > 0
                ? 'bg-accent animate-pulse-glow'
                : 'bg-muted-foreground/30'
            )}
          />
          <span className="text-sm font-semibold text-foreground">Memory Activity</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-all duration-150"
          aria-label="Close memory panel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Stats bar */}
      <div className="px-4 py-2.5 border-b border-border/30 bg-background/20">
        <div className="flex items-center justify-between text-xs text-muted-foreground/70 font-mono">
          <span>{events.length} event{events.length !== 1 ? 's' : ''} this session</span>
          {events.length > 0 && (
            <span className="text-accent/80">
              {events.filter((e) => e.action === 'CREATE').length} new
            </span>
          )}
        </div>
      </div>

      {/* Events list */}
      <div className="flex-1 overflow-y-auto py-3 px-3 space-y-2">
        <AnimatePresence mode="popLayout">
          {events.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="w-10 h-10 rounded-xl bg-surface-elevated border border-border/40 flex items-center justify-center mb-3">
                <Brain className="w-5 h-5 text-muted-foreground/40" />
              </div>
              <p className="text-xs text-muted-foreground/50 leading-relaxed">
                Memory events will appear here as ScientistAI processes your conversations.
              </p>
            </motion.div>
          ) : (
            events.map((event) => (
              <MemoryEventCard key={event.id} event={event} />
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Legend */}
      <div className="p-3 border-t border-border/40">
        <p className="text-xs text-muted-foreground/40 font-mono mb-2 uppercase tracking-wider">Legend</p>
        <div className="grid grid-cols-2 gap-1">
          {(Object.entries(TYPE_CONFIG) as [MemoryType, typeof TYPE_CONFIG[MemoryType]][]).map(
            ([type, config]) => {
              const Icon = config.icon;
              return (
                <div key={type} className="flex items-center gap-1.5">
                  <Icon className={cn('w-3 h-3', config.colorClass)} />
                  <span className={cn('text-xs font-mono', config.colorClass)}>
                    {config.label}
                  </span>
                </div>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
};

export default MemoryActivityPanel;
