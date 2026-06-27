import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routers } from "./router.tsx";
import { bootstrapServices } from "@/lib/bootstrap";
import { initChatStore, useChatStore } from "@/store/chat.store";

const queryClient = new QueryClient();
const router = createBrowserRouter(routers);

const App = () => {
  useEffect(() => {
    // Bootstrap backend services on mount.
    // Returns null when Enter Cloud is not configured → demo mode.
    bootstrapServices((event) => {
      useChatStore.getState().addMemoryEvent(event);
    })
      .then((services) => {
        initChatStore(services);
      })
      .catch(() => {
        initChatStore(null);
      });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;

