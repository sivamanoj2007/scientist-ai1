import { Cpu } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TypingIndicatorProps {
  label?: string;
  className?: string;
}

const TypingIndicator = ({ label = 'Thinking...', className }: TypingIndicatorProps) => {
  return (
    <div className={cn('flex gap-3 items-start', className)}>
      <div className="flex-shrink-0 mt-0.5">
        <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center">
          <Cpu className="w-3.5 h-3.5 text-primary animate-pulse" />
        </div>
      </div>
      <div className="rounded-2xl rounded-tl-sm px-4 py-2.5 bg-card border border-border/40 flex items-center gap-2">
        <div className="flex gap-1">
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-primary/50 block" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-primary/50 block" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-primary/50 block" />
        </div>
        <span className="font-mono text-xs text-muted-foreground/60">{label}</span>
      </div>
    </div>
  );
};

export default TypingIndicator;
