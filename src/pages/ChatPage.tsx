import { motion, AnimatePresence } from 'framer-motion';
import { Brain } from 'lucide-react';
import { useChatStore } from '@/store/chat.store';
import ChatSidebar, { SidebarToggle } from '@/components/chats/ChatSidebar';
import ChatMainArea from '@/components/chats/ChatMainArea';
import MemoryActivityPanel from '@/components/chats/MemoryActivityPanel';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const ChatPage = () => {
  const { memoryEvents, memoryPanelOpen, toggleMemoryPanel, sidebarCollapsed } = useChatStore();

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen w-screen bg-background overflow-hidden relative">
        {/* Sidebar */}
        <ChatSidebar />

        {/* Sidebar collapsed toggle */}
        {sidebarCollapsed && <SidebarToggle />}

        {/* Center chat area */}
        <div className={cn('flex-1 flex flex-col min-w-0 relative', sidebarCollapsed && 'pl-12')}>
          <ChatMainArea />

          {/* Memory panel toggle button in top-right of chat area */}
          <div className="absolute top-2.5 right-3 z-10">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={toggleMemoryPanel}
                  className={cn(
                    'w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-150',
                    memoryPanelOpen
                      ? 'bg-primary/15 border border-primary/30 text-primary'
                      : 'bg-surface-elevated border border-border/50 text-muted-foreground hover:text-foreground hover:border-border'
                  )}
                  aria-label="Toggle memory panel"
                >
                  <Brain className="w-4 h-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left" className="text-xs">
                {memoryPanelOpen ? 'Hide memory panel' : 'Show memory panel'}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Right panel — Memory Activity */}
        <AnimatePresence>
          {memoryPanelOpen && (
            <motion.div
              initial={{ x: 280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 280, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex-shrink-0"
            >
              <MemoryActivityPanel
                events={memoryEvents}
                onClose={toggleMemoryPanel}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </TooltipProvider>
  );
};

export default ChatPage;
