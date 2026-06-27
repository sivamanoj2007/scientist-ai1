import { Brain, Bug, CheckSquare, Activity, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Memory {
  id: string;
  title: string;
  type: "decision" | "error" | "experience";
  project: string;
  time: string;
  excerpt: string;
  relevance: number;
  active: boolean;
}

const memories: Memory[] = [
  {
    id: "1",
    title: "PostgreSQL Decision",
    type: "decision",
    project: "Backend API",
    time: "6w ago",
    excerpt: "Chose Postgres over MongoDB for ACID compliance and relational data requirements.",
    relevance: 98,
    active: true,
  },
  {
    id: "2",
    title: "JWT Error Fix",
    type: "error",
    project: "Auth System",
    time: "3mo ago",
    excerpt: "Token versioning pattern to invalidate all tokens on logout without a blacklist.",
    relevance: 95,
    active: true,
  },
  {
    id: "3",
    title: "Deployment Lesson",
    type: "experience",
    project: "Deploy Pipeline",
    time: "2mo ago",
    excerpt: "Docker healthchecks must come before service dependencies. Learned after 4h debug.",
    relevance: 72,
    active: true,
  },
  {
    id: "4",
    title: "Prisma Schema Patterns",
    type: "decision",
    project: "Frontend Dashboard",
    time: "5w ago",
    excerpt: "Soft deletes via deletedAt field preferred over hard deletes for audit trails.",
    relevance: 61,
    active: false,
  },
  {
    id: "5",
    title: "Redis Cache Bug",
    type: "error",
    project: "Backend API",
    time: "4w ago",
    excerpt: "Cache invalidation after user update was missing. Added event-driven purge.",
    relevance: 44,
    active: false,
  },
];

const typeConfig = {
  decision: {
    icon: Brain,
    label: "Decision",
    color: "hsl(188 95% 50%)",
    bg: "hsl(188 95% 50% / 0.1)",
    border: "hsl(188 95% 50% / 0.2)",
  },
  error: {
    icon: Bug,
    label: "Error Fix",
    color: "hsl(15 90% 60%)",
    bg: "hsl(15 90% 60% / 0.1)",
    border: "hsl(15 90% 60% / 0.2)",
  },
  experience: {
    icon: Activity,
    label: "Lesson",
    color: "hsl(258 85% 68%)",
    bg: "hsl(258 85% 68% / 0.1)",
    border: "hsl(258 85% 68% / 0.2)",
  },
};

interface MemoryPanelProps {
  onOpenExplorer: () => void;
}

const MemoryPanel = ({ onOpenExplorer }: MemoryPanelProps) => {
  return (
    <div className="w-72 h-full flex flex-col border-l border-border/40 bg-surface">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/40">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse-glow" />
            <span className="font-display font-600 text-sm text-foreground">Memory Panel</span>
          </div>
          <button
            onClick={onOpenExplorer}
            className="text-xs text-primary/70 hover:text-primary font-mono-brand flex items-center gap-0.5 transition-colors"
          >
            All
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <p className="font-mono-brand text-xs text-muted-foreground">
          5 memories retrieved for this context
        </p>
      </div>

      {/* Relevance bar */}
      <div className="px-4 py-2.5 border-b border-border/30 bg-background/30">
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-mono-brand text-xs text-muted-foreground/70 uppercase tracking-wider">Relevance Score</span>
          <span className="font-mono-brand text-xs text-primary">98%</span>
        </div>
        <div className="w-full h-1 rounded-full bg-border/40 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-1000"
            style={{ width: "98%" }}
          />
        </div>
      </div>

      {/* Memory items */}
      <div className="flex-1 overflow-y-auto py-3 px-3 space-y-2">
        {memories.map((memory) => {
          const config = typeConfig[memory.type];
          const Icon = config.icon;

          return (
            <div
              key={memory.id}
              className={cn(
                "rounded-xl p-3 border transition-all duration-200 cursor-pointer group",
                memory.active
                  ? "border-border/60 bg-card/60 hover:border-primary/30 hover:bg-card"
                  : "border-border/30 bg-surface/40 opacity-60 hover:opacity-80"
              )}
            >
              {/* Top row */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                    style={{ background: config.bg, border: `1px solid ${config.border}` }}
                  >
                    <Icon className="w-2.5 h-2.5" style={{ color: config.color }} />
                  </div>
                  <span className="text-xs font-display font-600 text-foreground truncate">{memory.title}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {memory.active && (
                    <div className="w-1.5 h-1.5 rounded-full bg-primary/80" />
                  )}
                  <span
                    className="font-mono-brand text-xs font-500"
                    style={{ color: config.color }}
                  >
                    {memory.relevance}%
                  </span>
                </div>
              </div>

              {/* Tags */}
              <div className="flex items-center gap-1.5 mb-2">
                <span
                  className="memory-tag px-1.5 py-0.5 rounded-full"
                  style={{ background: config.bg, color: config.color, border: `1px solid ${config.border}` }}
                >
                  {config.label}
                </span>
                <span className="memory-tag text-muted-foreground/50">{memory.project}</span>
                <span className="memory-tag text-muted-foreground/40 ml-auto">{memory.time}</span>
              </div>

              {/* Excerpt */}
              <p className="text-xs text-muted-foreground/70 leading-relaxed line-clamp-2 font-body">
                {memory.excerpt}
              </p>
            </div>
          );
        })}
      </div>

      {/* Footer action */}
      <div className="p-3 border-t border-border/40">
        <button
          onClick={onOpenExplorer}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-primary/5 text-muted-foreground hover:text-primary transition-all duration-200 text-xs font-mono-brand"
        >
          <CheckSquare className="w-3.5 h-3.5" />
          Open Memory Explorer
        </button>
      </div>
    </div>
  );
};

export default MemoryPanel;
