import { create } from 'zustand';
import type { BootstrappedServices } from '@/lib/bootstrap';
import type { ChatTurn } from '@/types/chat.types';
import { detectIntent } from '@/memory/retrieval/intent.detector';

// ─── Types ────────────────────────────────────────────────────────────────

export type MemoryType = 'knowledge' | 'bug' | 'task' | 'state';
export type MemoryAction = 'CREATE' | 'UPDATE' | 'IGNORE';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  memoryStored?: boolean;
}

export interface MemoryEvent {
  id: string;
  type: MemoryType;
  action: MemoryAction;
  summary: string;
  project: string;
  timestamp: Date;
}

export interface DemoProject {
  id: string;
  name: string;
  bank_id: string;
  color: string;
}

export interface DemoConversation {
  id: string;
  project_id: string;
  title: string;
  preview: string;
  updated_at: Date;
  messageCount: number;
}

// ─── Demo Data ────────────────────────────────────────────────────────────

export const DEMO_PROJECTS: DemoProject[] = [
  { id: 'proj-1', name: 'Protein Folding Study', bank_id: 'demo::proj-1', color: '#6B5EF5' },
  { id: 'proj-2', name: 'LLM Benchmark Suite', bank_id: 'demo::proj-2', color: '#4DABF7' },
  { id: 'proj-3', name: 'Climate Model Analysis', bank_id: 'demo::proj-3', color: '#3ECF8E' },
];

export const DEMO_CONVERSATIONS: DemoConversation[] = [
  {
    id: 'conv-1', project_id: 'proj-1',
    title: 'AlphaFold3 accuracy benchmarks',
    preview: 'Compare prediction accuracy on CASP15 test set...',
    updated_at: new Date(Date.now() - 2 * 60 * 1000), messageCount: 12,
  },
  {
    id: 'conv-2', project_id: 'proj-1',
    title: 'GPU memory optimization for MD',
    preview: 'CUDA OOM error at batch size > 32...',
    updated_at: new Date(Date.now() - 60 * 60 * 1000), messageCount: 8,
  },
  {
    id: 'conv-3', project_id: 'proj-1',
    title: 'RoseTTAFold2 vs AlphaFold3',
    preview: 'Performance on multi-chain complexes...',
    updated_at: new Date(Date.now() - 3 * 60 * 60 * 1000), messageCount: 6,
  },
  {
    id: 'conv-4', project_id: 'proj-2',
    title: 'MMLU vs HellaSwag scoring',
    preview: 'Why does GPT-4o underperform on HellaSwag...',
    updated_at: new Date(Date.now() - 24 * 60 * 60 * 1000), messageCount: 15,
  },
  {
    id: 'conv-5', project_id: 'proj-2',
    title: 'Evaluating reasoning benchmarks',
    preview: 'ARC-Challenge vs GPQA Diamond...',
    updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), messageCount: 9,
  },
  {
    id: 'conv-6', project_id: 'proj-3',
    title: 'CMIP6 model ensembles',
    preview: 'Averaging strategies for multi-model predictions...',
    updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), messageCount: 11,
  },
];

const DEMO_INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    content: "What's the current accuracy of AlphaFold3 on the CASP15 benchmark compared to our previous results?",
    timestamp: new Date(Date.now() - 10 * 60 * 1000),
  },
  {
    id: 'msg-2',
    role: 'assistant',
    content: `Based on your research notes and memories from the past 3 weeks, here's what I found:

**AlphaFold3 CASP15 Performance (your recorded results)**

Your benchmark run on July 8 showed:
- **TM-score**: 0.924 (vs 0.887 from our October run)
- **GDT_TS**: 91.2% on the 70-protein test set
- **Multi-chain accuracy**: 83.4% (significant improvement over RoseTTAFold2's 71.1%)

I also found a relevant bug memory: your October run had a preprocessing error in the MSA pipeline that artificially lowered scores by ~4%. The corrected baseline was 0.891, so the actual improvement is closer to **+3.3 TM-score points**.

\`\`\`python
# From your notes — corrected evaluation script
results = evaluate_casp15(
    model="alphafold3",
    test_set="casp15_targets",
    msa_tool="colabfold",  # Fixed: was using mmseqs2 which caused the bug
    use_templates=True,
    n_recycles=20
)
print(f"TM-score: {results.tm_score:.3f}")  # → 0.924
\`\`\`

**Recommendation:** The accuracy improvement is statistically significant (p < 0.01). Worth updating the methods section of your paper with the corrected baseline.

Want me to pull up the full comparison table across all CASP15 targets?`,
    timestamp: new Date(Date.now() - 9 * 60 * 1000),
    memoryStored: true,
  },
];

const DEMO_MEMORY_EVENTS: MemoryEvent[] = [
  {
    id: 'mem-1',
    type: 'knowledge',
    action: 'CREATE',
    summary: 'AlphaFold3 TM-score: 0.924 on CASP15 (corrected baseline)',
    project: 'Protein Folding Study',
    timestamp: new Date(Date.now() - 9 * 60 * 1000),
  },
  {
    id: 'mem-2',
    type: 'bug',
    action: 'UPDATE',
    summary: 'MSA preprocessing error resolved — was using mmseqs2, switched to colabfold',
    project: 'Protein Folding Study',
    timestamp: new Date(Date.now() - 9 * 60 * 1000 + 2000),
  },
  {
    id: 'mem-3',
    type: 'task',
    action: 'CREATE',
    summary: 'Update methods section with corrected AlphaFold3 baseline (0.891 → 0.924)',
    project: 'Protein Folding Study',
    timestamp: new Date(Date.now() - 8 * 60 * 1000),
  },
];

const DEMO_STREAMING_RESPONSE = `I've searched your research memories for this project.

**Finding relevant context...**

Based on your previous sessions, I can see you've been working on GPU memory optimization for molecular dynamics simulations. Here's what I found:

- Your last benchmark used a batch size of 16 with sequences up to 512 residues
- The CUDA OOM error was traced to attention matrix allocation in the self-attention layers
- You noted that **gradient checkpointing** reduced memory by ~40% at the cost of 15% speed

**Suggested approach:**

\`\`\`python
# Apply mixed-precision + gradient checkpointing
model = ESMFold.from_pretrained("esm2_t36_3B_UR50D")
model = model.half()  # FP16 — saves ~50% VRAM

from torch.utils.checkpoint import checkpoint_sequential
# Chunk the transformer layers for checkpointing
chunks = 4
model.esm.encoder.layer = checkpoint_sequential(
    model.esm.encoder.layer, chunks
)
\`\`\`

This should let you run batch size 32 with sequences up to 1024 residues on an A100 80GB. Want me to look up your previous timing benchmarks for comparison?`;

// ─── Intent → Memory Type Mapping ────────────────────────────────────────
// Maps RetrievalEngine intents to realistic memory types for demo mode.
// This makes the Memory Activity Panel accurate even without a real backend.

function intentToMemoryType(intent: string): MemoryType {
  const map: Record<string, MemoryType> = {
    architecture_question: 'knowledge',
    bug_investigation: 'bug',
    task_status: 'task',
    project_progress: 'task',
    research_question: 'knowledge',
    code_question: 'knowledge',
    comparative_analysis: 'knowledge',
    user_preference: 'state',
    unknown: 'knowledge',
  };
  return map[intent] ?? 'knowledge';
}

function intentToAction(intent: string, content: string): MemoryAction {
  // Detect UPDATE signals in the message content
  const updateSignals = /\b(fixed|resolved|completed|done|updated|changed|switched|replaced)\b/i;
  if (intent === 'task_status' && updateSignals.test(content)) return 'UPDATE';
  if (intent === 'bug_investigation' && updateSignals.test(content)) return 'UPDATE';
  return 'CREATE';
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function groupConversationsByDate(conversations: DemoConversation[]): {
  label: string;
  items: DemoConversation[];
}[] {
  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  const today = conversations.filter(
    (c) => now - c.updated_at.getTime() < oneDayMs
  );
  const yesterday = conversations.filter(
    (c) =>
      now - c.updated_at.getTime() >= oneDayMs &&
      now - c.updated_at.getTime() < 2 * oneDayMs
  );
  const older = conversations.filter(
    (c) => now - c.updated_at.getTime() >= 2 * oneDayMs
  );

  const groups = [];
  if (today.length) groups.push({ label: 'Today', items: today });
  if (yesterday.length) groups.push({ label: 'Yesterday', items: yesterday });
  if (older.length) groups.push({ label: 'Previous 7 Days', items: older });
  return groups;
}

// Maps a real Project from the DB to the DemoProject shape used by the store.
function mapProject(p: { id: string; name: string; hindsight_bank_id: string }): DemoProject {
  // Cycle through a fixed palette of colors by project index
  const colors = ['#6B5EF5', '#4DABF7', '#3ECF8E', '#F59E0B', '#EC4899'];
  return {
    id: p.id,
    name: p.name,
    bank_id: p.hindsight_bank_id,
    color: colors[Math.abs(p.id.charCodeAt(0)) % colors.length],
  };
}

// Maps a real Conversation to the DemoConversation shape.
function mapConversation(c: {
  id: string;
  project_id: string;
  title: string;
  message_count: number;
  last_message_at: string | null;
  updated_at: string;
}): DemoConversation {
  return {
    id: c.id,
    project_id: c.project_id,
    title: c.title,
    preview: '',
    updated_at: new Date(c.last_message_at ?? c.updated_at),
    messageCount: c.message_count,
  };
}

// Maps a real Message to the ChatMessage shape.
function mapMessage(m: {
  id: string;
  role: string;
  content: string;
  memory_stored: boolean;
  created_at: string;
}): ChatMessage {
  return {
    id: m.id,
    role: m.role as 'user' | 'assistant',
    content: m.content,
    timestamp: new Date(m.created_at),
    memoryStored: m.memory_stored,
  };
}

// ─── Service Registry ─────────────────────────────────────────────────────
// Set once by initChatStore() called from main.tsx after bootstrapServices().

let _services: BootstrappedServices | null = null;

/**
 * Called from main.tsx after bootstrapServices() resolves.
 * Null = demo mode; services = real backend mode.
 */
export function initChatStore(services: BootstrappedServices | null): void {
  _services = services;
  if (services) {
    // Trigger loading real projects when services are available
    useChatStore.getState().loadProjects();
  }
}

// ─── Store Interface ──────────────────────────────────────────────────────

interface ChatState {
  isRealMode: boolean;
  userId: string | null;
  projects: DemoProject[];
  activeProjectId: string;
  conversations: DemoConversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingContent: string;
  memoryEvents: MemoryEvent[];
  sidebarCollapsed: boolean;
  memoryPanelOpen: boolean;
  searchQuery: string;
  isLoadingProjects: boolean;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
}

interface ChatActions {
  // Data loading (real mode)
  loadProjects: () => Promise<void>;
  loadConversations: (projectId: string) => Promise<void>;
  loadMessages: (conversationId: string) => Promise<void>;
  // Navigation
  setActiveProject: (id: string) => void;
  setActiveConversation: (id: string | null) => void;
  // Conversation management
  newConversation: () => void;
  // Chat
  sendMessage: (content: string) => Promise<void>;
  stopStreaming: () => void;
  // Memory
  addMemoryEvent: (event: MemoryEvent) => void;
  // UI
  toggleSidebar: () => void;
  toggleMemoryPanel: () => void;
  setSearchQuery: (q: string) => void;
  // Derived
  getFilteredConversations: () => DemoConversation[];
  getConversationGroups: () => { label: string; items: DemoConversation[] }[];
}

// ─── Store ────────────────────────────────────────────────────────────────

export const useChatStore = create<ChatState & ChatActions>((set, get) => ({
  // State
  isRealMode: false,
  userId: null,
  projects: DEMO_PROJECTS,
  activeProjectId: DEMO_PROJECTS[0].id,
  conversations: DEMO_CONVERSATIONS,
  activeConversationId: 'conv-1',
  messages: DEMO_INITIAL_MESSAGES,
  isStreaming: false,
  streamingContent: '',
  memoryEvents: DEMO_MEMORY_EVENTS,
  sidebarCollapsed: false,
  memoryPanelOpen: true,
  searchQuery: '',
  isLoadingProjects: false,
  isLoadingConversations: false,
  isLoadingMessages: false,

  // ── Data Loading (Real Mode) ───────────────────────────────────────────

  loadProjects: async () => {
    const services = _services;
    if (!services) return;

    set({ isLoadingProjects: true });
    try {
      let projects = await services.projectRepo.findAllByUser(services.userId);

      // Auto-create a default project if the user has none yet
      if (projects.length === 0) {
        const defaultProject = await services.projectRepo.create(services.userId, {
          name: 'My Research',
          description: 'Default research project',
        });
        projects = [defaultProject];
      }

      const mappedProjects = projects.map(mapProject);
      set({
        isRealMode: true,
        userId: services.userId,
        projects: mappedProjects,
        activeProjectId: mappedProjects[0].id,
        isLoadingProjects: false,
      });

      // Load conversations for the first project
      await get().loadConversations(mappedProjects[0].id);
    } catch (err) {
      console.error('[ChatStore] Failed to load projects:', err);
      set({ isLoadingProjects: false });
    }
  },

  loadConversations: async (projectId) => {
    const services = _services;
    if (!services) return;

    set({ isLoadingConversations: true, conversations: [], messages: [] });
    try {
      const conversations = await services.conversationRepo.findAllByProject(
        projectId,
        services.userId
      );
      const mapped = conversations.map(mapConversation);
      set({
        conversations: mapped,
        activeConversationId: mapped[0]?.id ?? null,
        isLoadingConversations: false,
      });

      if (mapped[0]) {
        await get().loadMessages(mapped[0].id);
      }
    } catch (err) {
      console.error('[ChatStore] Failed to load conversations:', err);
      set({ isLoadingConversations: false });
    }
  },

  loadMessages: async (conversationId) => {
    const services = _services;
    if (!services) return;

    set({ isLoadingMessages: true });
    try {
      const convo = await services.conversationRepo.findWithMessages(
        conversationId,
        services.userId
      );
      const messages = convo.messages
        .filter((m) => m.role !== 'system')
        .map(mapMessage);

      set({ messages, isLoadingMessages: false });
    } catch (err) {
      console.error('[ChatStore] Failed to load messages:', err);
      set({ isLoadingMessages: false });
    }
  },

  // ── Navigation ─────────────────────────────────────────────────────────

  setActiveProject: (id) => {
    if (_services) {
      set({ activeProjectId: id, memoryEvents: [] });
      get().loadConversations(id);
    } else {
      // Demo mode
      const projectConvs = get().conversations.filter((c) => c.project_id === id);
      set({
        activeProjectId: id,
        activeConversationId: projectConvs[0]?.id ?? null,
        messages: projectConvs[0]?.id === 'conv-1' ? DEMO_INITIAL_MESSAGES : [],
        memoryEvents: id === 'proj-1' ? DEMO_MEMORY_EVENTS : [],
      });
    }
  },

  setActiveConversation: (id) => {
    if (_services && id) {
      set({ activeConversationId: id, messages: [] });
      get().loadMessages(id);
    } else {
      // Demo mode
      set({
        activeConversationId: id,
        messages: id === 'conv-1' ? DEMO_INITIAL_MESSAGES : [],
        memoryEvents: id === 'conv-1' ? DEMO_MEMORY_EVENTS : [],
      });
    }
  },

  // ── Conversation Management ────────────────────────────────────────────

  newConversation: () => {
    if (_services) {
      const { activeProjectId, userId } = get();
      if (!userId) return;

      // Create in DB asynchronously, optimistically add to list immediately
      const tempId = `temp-${Date.now()}`;
      const tempConv: DemoConversation = {
        id: tempId,
        project_id: activeProjectId,
        title: 'New Research Session',
        preview: '',
        updated_at: new Date(),
        messageCount: 0,
      };
      set((state) => ({
        conversations: [tempConv, ...state.conversations],
        activeConversationId: tempId,
        messages: [],
        memoryEvents: [],
      }));

      // Replace temp with real conversation from DB
      _services!.chatService
        .createConversation(userId, { project_id: activeProjectId })
        .then((real) => {
          const realConv: DemoConversation = {
            id: real.id,
            project_id: real.project_id,
            title: real.title,
            preview: '',
            updated_at: new Date(real.last_message_at ?? real.updated_at),
            messageCount: real.message_count,
          };
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c.id === tempId ? realConv : c
            ),
            activeConversationId: real.id,
          }));
        })
        .catch((err) => {
          console.error('[ChatStore] Failed to create conversation:', err);
          // Remove the optimistic temp entry
          set((state) => ({
            conversations: state.conversations.filter((c) => c.id !== tempId),
            activeConversationId: state.conversations[1]?.id ?? null,
          }));
        });
    } else {
      // Demo mode
      const newConv: DemoConversation = {
        id: `conv-${Date.now()}`,
        project_id: get().activeProjectId,
        title: 'New conversation',
        preview: '',
        updated_at: new Date(),
        messageCount: 0,
      };
      set((state) => ({
        conversations: [newConv, ...state.conversations],
        activeConversationId: newConv.id,
        messages: [],
        memoryEvents: [],
      }));
    }
  },

  // ── Send Message ───────────────────────────────────────────────────────

  sendMessage: async (content) => {
    if (get().isStreaming) return;

    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    };

    const streamingId = `msg-ai-${Date.now()}`;

    set((state) => ({
      messages: [
        ...state.messages,
        userMsg,
        {
          id: streamingId,
          role: 'assistant',
          content: '',
          timestamp: new Date(),
          isStreaming: true,
        },
      ],
      isStreaming: true,
      streamingContent: '',
    }));

    if (_services) {
      // ── Real Mode: stream from ChatService ────────────────────────────
      const { chatService, userId } = _services;
      const state = get();
      const activeConv = state.conversations.find(
        (c) => c.id === state.activeConversationId
      );
      const activeProject = state.projects.find(
        (p) => p.id === state.activeProjectId
      );

      if (!activeConv || !activeProject || !userId) {
        set({ isStreaming: false });
        return;
      }

      // If conversation is a temp ID (optimistic), wait briefly
      if (activeConv.id.startsWith('temp-')) {
        await new Promise((r) => setTimeout(r, 500));
        const updated = get().conversations.find(
          (c) => c.id === get().activeConversationId
        );
        if (!updated || updated.id.startsWith('temp-')) {
          set({ isStreaming: false });
          return;
        }
      }

      const turn: ChatTurn = {
        user_message: content,
        conversation_id: get().activeConversationId!,
        project_id: activeProject.id,
        user_id: userId,
        bank_id: activeProject.bank_id,
      };

      let accumulated = '';

      try {
        const generator = chatService.streamChatTurn(turn);

        for await (const event of generator) {
          if (!get().isStreaming) break;

          if (event.type === 'token') {
            const token = (event.data as { token: string }).token;
            accumulated += token;
            const current = accumulated;
            set((s) => ({
              messages: s.messages.map((m) =>
                m.id === streamingId ? { ...m, content: current } : m
              ),
            }));
          } else if (event.type === 'done') {
            const finalContent = accumulated;
            set((s) => ({
              isStreaming: false,
              streamingContent: '',
              messages: s.messages.map((m) =>
                m.id === streamingId
                  ? { ...m, content: finalContent, isStreaming: false }
                  : m
              ),
            }));
          }
        }
      } catch (err) {
        console.error('[ChatStore] Stream error:', err);
        const finalContent = accumulated || 'An error occurred. Please try again.';
        set((s) => ({
          isStreaming: false,
          streamingContent: '',
          messages: s.messages.map((m) =>
            m.id === streamingId
              ? { ...m, content: finalContent, isStreaming: false }
              : m
          ),
        }));
      }
    } else {
      // ── Demo Mode: simulate streaming + intelligent memory classification
      const responseText = DEMO_STREAMING_RESPONSE;
      let accumulated = '';
      const words = responseText.split(' ');

      for (let i = 0; i < words.length; i++) {
        if (!get().isStreaming) break;

        accumulated += (i === 0 ? '' : ' ') + words[i];
        const current = accumulated;

        set((state) => ({
          streamingContent: current,
          messages: state.messages.map((m) =>
            m.id === streamingId ? { ...m, content: current } : m
          ),
        }));

        await new Promise((r) => setTimeout(r, 20 + Math.random() * 30));
      }

      const finalContent = get().streamingContent || responseText;

      set((state) => ({
        isStreaming: false,
        streamingContent: '',
        messages: state.messages.map((m) =>
          m.id === streamingId
            ? { ...m, content: finalContent, isStreaming: false, memoryStored: true }
            : m
        ),
      }));

      // Use RetrievalEngine intent detection to pick a realistic memory type
      // (pure function — no API calls needed, works without a real backend)
      const { intent } = detectIntent(content);
      const memType = intentToMemoryType(intent);
      const memAction = intentToAction(intent, content);

      // Skip memory event for general conversation (same as real backend would do)
      if (intent !== 'general_conversation') {
        setTimeout(() => {
          const project =
            get().projects.find((p) => p.id === get().activeProjectId)?.name ?? '';
          get().addMemoryEvent({
            id: `mem-${Date.now()}`,
            type: memType,
            action: memAction,
            summary: content.slice(0, 100) + (content.length > 100 ? '...' : ''),
            project,
            timestamp: new Date(),
          });
        }, 800);
      }
    }
  },

  stopStreaming: () => {
    set({ isStreaming: false });
  },

  // ── Memory ─────────────────────────────────────────────────────────────

  addMemoryEvent: (event) => {
    set((state) => ({
      memoryEvents: [event, ...state.memoryEvents].slice(0, 30),
    }));
  },

  // ── UI ─────────────────────────────────────────────────────────────────

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleMemoryPanel: () => set((s) => ({ memoryPanelOpen: !s.memoryPanelOpen })),
  setSearchQuery: (q) => set({ searchQuery: q }),

  // ── Derived ────────────────────────────────────────────────────────────

  getFilteredConversations: () => {
    const { conversations, activeProjectId, searchQuery } = get();
    return conversations
      .filter((c) => c.project_id === activeProjectId)
      .filter(
        (c) =>
          !searchQuery ||
          c.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
  },

  getConversationGroups: () => {
    return groupConversationsByDate(get().getFilteredConversations());
  },
}));
