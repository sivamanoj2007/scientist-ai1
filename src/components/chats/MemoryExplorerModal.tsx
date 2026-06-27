import { useState } from "react";
import { X, Brain, Bug, CheckSquare, Activity, Search, Calendar, Tag, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MemoryExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabKey = "long-term" | "error" | "task" | "state";

const tabs: { key: TabKey; label: string; icon: React.ElementType; count: number }[] = [
  { key: "long-term", label: "Long-Term Memory", icon: Brain, count: 14 },
  { key: "error", label: "Error Memory", icon: Bug, count: 7 },
  { key: "task", label: "Task Memory", icon: CheckSquare, count: 9 },
  { key: "state", label: "State Memory", icon: Activity, count: 4 },
];

const memoryData: Record<TabKey, { id: string; title: string; project: string; date: string; tags: string[]; excerpt: string; severity?: string }[]> = {
  "long-term": [
    { id: "lt1", title: "PostgreSQL over MongoDB", project: "Backend API", date: "Apr 12", tags: ["database", "architecture"], excerpt: "Chose PostgreSQL for ACID compliance, complex queries, and existing team familiarity. MongoDB evaluated but rejected due to data consistency requirements." },
    { id: "lt2", title: "Prisma as ORM", project: "Frontend Dashboard", date: "Apr 18", tags: ["orm", "database"], excerpt: "Prisma selected over TypeORM and Sequelize for type safety, auto-generated types, and excellent DX. Migration system also more predictable." },
    { id: "lt3", title: "JWT + Refresh Token Auth", project: "Auth System", date: "May 2", tags: ["auth", "security"], excerpt: "Stateless JWT for access tokens (15min expiry) + refresh tokens stored in httpOnly cookies. Refresh tokens versioned in DB for invalidation." },
    { id: "lt4", title: "Docker Compose for Local Dev", project: "Deploy Pipeline", date: "May 8", tags: ["devops", "docker"], excerpt: "All services containerized from day 1. Healthchecks required before service startup. Documented in CONTRIBUTING.md." },
    { id: "lt5", title: "Soft Delete Pattern", project: "Backend API", date: "May 15", tags: ["database", "pattern"], excerpt: "All entities use deletedAt timestamp instead of hard deletes. Enables audit trails and accidental deletion recovery." },
  ],
  "error": [
    { id: "e1", title: "JWT Token Not Invalidated on Logout", project: "Auth System", date: "May 3", tags: ["auth", "bug"], severity: "high", excerpt: "Token versioning pattern: increment tokenVersion in DB on logout. Validate on each request. Solved stateless JWT invalidation without blacklist." },
    { id: "e2", title: "Redis Cache Not Invalidated After Update", project: "Backend API", date: "May 19", tags: ["cache", "bug"], severity: "medium", excerpt: "Cache invalidation was missing post user.update(). Fixed with event-driven cache purge using EventEmitter after DB write." },
    { id: "e3", title: "Docker Healthcheck Ordering", project: "Deploy Pipeline", date: "May 9", tags: ["docker", "bug"], severity: "low", excerpt: "Services starting before dependencies were ready. Fixed: added healthcheck to postgres/redis, used depends_on with condition: service_healthy." },
    { id: "e4", title: "Prisma Migration Race Condition", project: "Backend API", date: "May 22", tags: ["database", "bug"], severity: "high", excerpt: "Multiple instances running migrations simultaneously caused duplicate column errors. Fixed with advisory locks and migration pre-check." },
  ],
  "task": [
    { id: "t1", title: "User Authentication Flow", project: "Auth System", date: "May 1-5", tags: ["auth", "completed"], excerpt: "Implemented registration, login, logout, refresh, and password reset. All endpoints tested with Jest + Supertest." },
    { id: "t2", title: "Database Schema Design", project: "Backend API", date: "Apr 15-20", tags: ["database", "completed"], excerpt: "Designed 12 tables. Users, organizations, projects, tasks, tags, comments, files, audit_logs, sessions, memberships, invitations, notifications." },
    { id: "t3", title: "CI/CD Pipeline Setup", project: "Deploy Pipeline", date: "May 10-14", tags: ["devops", "completed"], excerpt: "GitHub Actions: lint, test, build, deploy. Staging auto-deploy on merge to dev. Production deploy on tag push. Rollback in 2 clicks." },
    { id: "t4", title: "API Rate Limiting", project: "Backend API", date: "May 20", tags: ["security", "in-progress"], excerpt: "Implementing per-user rate limits using Redis sliding window. 100 req/min default, 1000 req/min for premium tier." },
  ],
  "state": [
    { id: "s1", title: "Current Sprint: Backend API v2", project: "Backend API", date: "Ongoing", tags: ["sprint", "active"], excerpt: "Sprint goal: Complete file upload, search indexing, and webhooks. 12/18 tasks done. Blockers: S3 CORS config pending DevOps." },
    { id: "s2", title: "Tech Debt Queue", project: "All Projects", date: "Ongoing", tags: ["tech-debt"], excerpt: "8 items tracked. Priority: Migrate to Bun runtime, upgrade Prisma v5, add OpenTelemetry tracing, improve test coverage to 80%." },
    { id: "s3", title: "Team Decisions Log", project: "All Projects", date: "Ongoing", tags: ["team", "decisions"], excerpt: "6 architectural decisions logged with ADR format. Latest: move to monorepo with Turborepo. Vote: 3-1 in favor." },
    { id: "s4", title: "Open Investigations", project: "Backend API", date: "Ongoing", tags: ["investigation"], excerpt: "2 open: (1) Intermittent 502 errors under load — suspect Nginx keepalive. (2) Memory leak in file processor worker." },
  ],
};

const severityColor: Record<string, string> = {
  high: "hsl(0 72% 51%)",
  medium: "hsl(35 90% 55%)",
  low: "hsl(188 95% 50%)",
};

const MemoryExplorerModal = ({ isOpen, onClose }: MemoryExplorerModalProps) => {
  const [activeTab, setActiveTab] = useState<TabKey>("long-term");
  const [search, setSearch] = useState("");

  if (!isOpen) return null;

  const filtered = memoryData[activeTab].filter(
    (m) =>
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      m.excerpt.toLowerCase().includes(search.toLowerCase()) ||
      m.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "hsl(222 71% 3% / 0.85)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-border/60 shadow-card-elevated animate-fade-in"
        style={{ background: "hsl(220 60% 7%)" }}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/40">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <div className="w-5 h-5 rounded-md bg-primary/15 border border-primary/30 flex items-center justify-center">
                <Brain className="w-3 h-3 text-primary" />
              </div>
              <h2 className="font-display font-semibold text-base text-foreground">Memory Explorer</h2>
            </div>
            <p className="font-mono-brand text-xs text-muted-foreground">
              Browse and search all stored memories across projects
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="w-8 h-8 text-muted-foreground hover:text-foreground hover:bg-surface-hover"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Search bar */}
        <div className="px-6 py-3 border-b border-border/30">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface border border-border/50 focus-within:border-primary/40 transition-colors">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search memories, tags, projects..."
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none font-body"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-6 py-2 border-b border-border/30 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-150",
                  activeTab === tab.key
                    ? "bg-primary/15 text-primary border border-primary/25"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-hover"
                )}
              >
                <Icon className="w-3 h-3" />
                {tab.label}
                <span
                  className={cn(
                    "font-mono-brand text-xs px-1 rounded",
                    activeTab === tab.key ? "bg-primary/20 text-primary" : "bg-surface text-muted-foreground"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Memory list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground font-mono-brand text-sm">
              No memories match your search.
            </div>
          ) : (
            filtered.map((memory) => (
              <div
                key={memory.id}
                className="group rounded-xl p-4 border border-border/40 bg-surface/60 hover:border-primary/25 hover:bg-surface transition-all duration-150 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <h3 className="text-sm font-display font-semibold text-foreground">{memory.title}</h3>
                      {memory.severity && (
                        <span
                          className="memory-tag px-1.5 py-0.5 rounded-full border"
                          style={{
                            color: severityColor[memory.severity],
                            background: `${severityColor[memory.severity]}18`,
                            borderColor: `${severityColor[memory.severity]}30`,
                          }}
                        >
                          {memory.severity}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed mb-3 font-body">{memory.excerpt}</p>

                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-1 text-muted-foreground/50">
                        <Tag className="w-3 h-3" />
                        <div className="flex gap-1">
                          {memory.tags.map((tag) => (
                            <span key={tag} className="memory-tag text-muted-foreground/60 bg-surface px-1.5 py-0.5 rounded border border-border/40">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground/40 font-mono-brand text-xs ml-auto">
                        <Calendar className="w-3 h-3" />
                        {memory.date}
                        <span className="ml-2 text-muted-foreground/40">{memory.project}</span>
                      </div>
                    </div>
                  </div>

                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-primary/50 transition-colors shrink-0 mt-0.5" />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border/30 flex items-center justify-between">
          <span className="font-mono-brand text-xs text-muted-foreground/50">
            {filtered.length} of {memoryData[activeTab].length} memories
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MemoryExplorerModal;
