import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cpu,
  Plus,
  Search,
  ChevronDown,
  MessageSquare,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useChatStore, type DemoProject } from '@/store/chat.store';

// ─── Project Selector ──────────────────────────────────────────────────────

interface ProjectSelectorProps {
  projects: DemoProject[];
  activeId: string;
  onSelect: (id: string) => void;
}

const ProjectSelector = ({ projects, activeId, onSelect }: ProjectSelectorProps) => {
  const [open, setOpen] = useState(false);
  const active = projects.find((p) => p.id === activeId);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl',
          'bg-surface-elevated border transition-all duration-150 text-left',
          open ? 'border-primary/40' : 'border-border/40 hover:border-border/70'
        )}
      >
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: active?.color }}
        />
        <span className="flex-1 text-sm font-medium text-foreground truncate">
          {active?.name ?? 'Select project'}
        </span>
        <ChevronDown
          className={cn(
            'w-3.5 h-3.5 text-muted-foreground transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-full left-0 right-0 mt-1.5 z-20 rounded-xl border border-border/60 bg-popover shadow-lg overflow-hidden py-1"
          >
            {projects.map((project) => (
              <li key={project.id}>
                <button
                  role="option"
                  aria-selected={project.id === activeId}
                  onClick={() => {
                    onSelect(project.id);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors duration-100',
                    project.id === activeId
                      ? 'bg-primary/10 text-foreground'
                      : 'text-foreground/80 hover:bg-surface-hover'
                  )}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: project.color }}
                  />
                  <span className="truncate font-medium">{project.name}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

// ─── Conversation Item ─────────────────────────────────────────────────────

interface ConversationItemProps {
  id: string;
  title: string;
  preview: string;
  isActive: boolean;
  onClick: () => void;
}

const ConversationItem = ({ title, preview, isActive, onClick }: ConversationItemProps) => (
  <button
    onClick={onClick}
    className={cn(
      'w-full text-left px-3 py-2.5 rounded-xl transition-all duration-100 group',
      isActive
        ? 'bg-primary/10 border-l-2 border-primary pl-2.5'
        : 'hover:bg-surface-elevated border-l-2 border-transparent pl-2.5'
    )}
  >
    <div className="flex items-start gap-2 min-w-0">
      <MessageSquare
        className={cn(
          'w-3.5 h-3.5 flex-shrink-0 mt-0.5',
          isActive ? 'text-primary' : 'text-muted-foreground/40 group-hover:text-muted-foreground/70'
        )}
      />
      <div className="min-w-0">
        <p
          className={cn(
            'text-xs font-medium leading-snug truncate',
            isActive ? 'text-foreground' : 'text-foreground/75 group-hover:text-foreground/90'
          )}
        >
          {title}
        </p>
        {!isActive && (
          <p className="text-xs text-muted-foreground/45 truncate mt-0.5 leading-snug">
            {preview}
          </p>
        )}
      </div>
    </div>
  </button>
);

// ─── Chat Sidebar ──────────────────────────────────────────────────────────

const ChatSidebar = () => {
  const {
    projects,
    activeProjectId,
    activeConversationId,
    sidebarCollapsed,
    searchQuery,
    setActiveProject,
    setActiveConversation,
    newConversation,
    toggleSidebar,
    setSearchQuery,
    getConversationGroups,
  } = useChatStore();

  const groups = getConversationGroups();

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 0 : 260 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      className="flex-shrink-0 overflow-hidden border-r border-border/40 bg-sidebar"
    >
      {/* Inner content — always 260px wide, clipped by the animated width */}
      <div className="w-[260px] h-full flex flex-col">
        {/* Logo + Collapse */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/30">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-primary" />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground tracking-tight">ScientistAI</span>
              <span className="text-xs font-mono text-primary/60 block leading-none">v2.0</span>
            </div>
          </div>
          <button
            onClick={toggleSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-all duration-150"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="px-3 py-3">
          <button
            onClick={newConversation}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/15 border border-primary/20 hover:border-primary/35 text-primary text-sm font-semibold transition-all duration-150"
          >
            <Plus className="w-4 h-4" />
            New conversation
          </button>
        </div>

        {/* Project Selector */}
        <div className="px-3 mb-3">
          <ProjectSelector
            projects={projects}
            activeId={activeProjectId}
            onSelect={setActiveProject}
          />
        </div>

        {/* Search */}
        <div className="px-3 mb-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-elevated border border-border/40 focus-within:border-primary/30 transition-colors duration-150">
            <Search className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/40 outline-none"
              aria-label="Search conversations"
            />
          </div>
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {groups.length === 0 ? (
            <p className="text-xs text-muted-foreground/40 text-center py-8 font-mono">
              No conversations yet
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-2">
                <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest font-mono">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((conv) => (
                    <ConversationItem
                      key={conv.id}
                      id={conv.id}
                      title={conv.title}
                      preview={conv.preview}
                      isActive={conv.id === activeConversationId}
                      onClick={() => setActiveConversation(conv.id)}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border/30">
          <p className="text-xs text-muted-foreground/30 font-mono">
            Memory-augmented research AI
          </p>
        </div>
      </div>
    </motion.aside>
  );
};

// ─── Collapsed Toggle Button ───────────────────────────────────────────────

export const SidebarToggle = () => {
  const { sidebarCollapsed, toggleSidebar } = useChatStore();

  if (!sidebarCollapsed) return null;

  return (
    <button
      onClick={toggleSidebar}
      className="absolute top-3 left-3 z-10 w-8 h-8 rounded-xl flex items-center justify-center bg-surface-elevated border border-border/50 text-muted-foreground hover:text-foreground hover:border-border transition-all duration-150 shadow-lg"
      aria-label="Expand sidebar"
    >
      <PanelLeft className="w-4 h-4" />
    </button>
  );
};

export default ChatSidebar;
