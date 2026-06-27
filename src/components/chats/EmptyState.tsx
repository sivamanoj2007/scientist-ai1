import { motion } from 'framer-motion';
import { Cpu, FlaskConical, Microscope, Dna, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

const SUGGESTED_PROMPTS = [
  {
    icon: Dna,
    title: 'Analyze previous findings',
    prompt: 'What are the key findings from my last research session on this project?',
  },
  {
    icon: Microscope,
    title: 'Compare methods',
    prompt: 'Compare the methodologies I\'ve tried and their results so far.',
  },
  {
    icon: BarChart3,
    title: 'Review benchmarks',
    prompt: 'Summarize my benchmark results and highlight any anomalies.',
  },
  {
    icon: FlaskConical,
    title: 'Surface related bugs',
    prompt: 'What bugs or issues have I encountered in this project?',
  },
];

interface EmptyStateProps {
  projectName?: string;
  onPromptSelect: (prompt: string) => void;
}

const EmptyState = ({ projectName, onPromptSelect }: EmptyStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-lg"
      >
        {/* Logo mark */}
        <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center mb-6">
          <Cpu className="w-7 h-7 text-primary" />
        </div>

        <h2 className="text-xl font-semibold text-foreground mb-2">
          {projectName ? `Research on "${projectName}"` : 'New conversation'}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-8">
          ScientistAI remembers everything from your previous sessions. Ask anything — I'll
          recall relevant findings, bugs, decisions, and context automatically.
        </p>

        {/* Suggested prompts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
          {SUGGESTED_PROMPTS.map((prompt) => {
            const Icon = prompt.icon;
            return (
              <motion.button
                key={prompt.title}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onPromptSelect(prompt.prompt)}
                className={cn(
                  'flex items-start gap-3 p-3.5 rounded-xl text-left',
                  'bg-card border border-border/50 hover:border-primary/30 hover:bg-surface-elevated',
                  'transition-all duration-150 group'
                )}
              >
                <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:bg-primary/15 transition-colors">
                  <Icon className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground mb-0.5">{prompt.title}</p>
                  <p className="text-xs text-muted-foreground leading-snug line-clamp-2">{prompt.prompt}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};

export default EmptyState;
