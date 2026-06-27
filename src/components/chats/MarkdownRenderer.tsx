import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Code Block ───────────────────────────────────────────────────────────

const CodeBlock = memo(({ language, children }: { language: string; children: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-border/60">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-surface border-b border-border/40">
        <span className="font-mono text-xs text-muted-foreground/70 tracking-wide">
          {language || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className={cn(
            'flex items-center gap-1.5 text-xs font-mono transition-all duration-150',
            copied ? 'text-accent' : 'text-muted-foreground hover:text-foreground'
          )}
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code */}
      <SyntaxHighlighter
        language={language || 'text'}
        style={vscDarkPlus}
        customStyle={{
          margin: 0,
          padding: '1rem',
          background: 'hsl(231 21% 7%)',
          fontSize: '0.8125rem',
          lineHeight: '1.6',
          borderRadius: 0,
        }}
        codeTagProps={{ style: { fontFamily: 'IBM Plex Mono, monospace' } }}
        wrapLongLines={false}
      >
        {children}
      </SyntaxHighlighter>
    </div>
  );
});
CodeBlock.displayName = 'CodeBlock';

// ─── Markdown Renderer ────────────────────────────────────────────────────

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

const MarkdownRenderer = memo(({ content, className }: MarkdownRendererProps) => {
  return (
    <div className={cn('markdown-body text-sm text-foreground', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
      components={{
        code({ className: cls, children }) {
          const match = /language-(\w+)/.exec(cls || '');
          const isBlock = match !== null;
          const codeStr = String(children).replace(/\n$/, '');

          if (isBlock) {
            return <CodeBlock language={match[1]}>{codeStr}</CodeBlock>;
          }
          return (
            <code className="font-mono">
              {children}
            </code>
          );
        },
        pre({ children }) {
          // Prevent react-markdown from wrapping <pre> around our custom CodeBlock
          return <>{children}</>;
        },
        p({ children }) {
          return <p className="mb-3 last:mb-0">{children}</p>;
        },
        ul({ children }) {
          return <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>;
        },
        ol({ children }) {
          return <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>;
        },
        li({ children }) {
          return <li className="leading-relaxed">{children}</li>;
        },
        h1({ children }) {
          return <h1 className="text-lg font-semibold mt-4 mb-2 first:mt-0">{children}</h1>;
        },
        h2({ children }) {
          return <h2 className="text-base font-semibold mt-3 mb-1.5 first:mt-0">{children}</h2>;
        },
        h3({ children }) {
          return <h3 className="text-sm font-semibold mt-2 mb-1 first:mt-0">{children}</h3>;
        },
        strong({ children }) {
          return <strong className="font-semibold text-foreground">{children}</strong>;
        },
        blockquote({ children }) {
          return (
            <blockquote className="border-l-2 border-primary/40 pl-3 my-2 text-muted-foreground italic">
              {children}
            </blockquote>
          );
        },
        a({ href, children }) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary/90 underline underline-offset-2 decoration-primary/30 hover:text-primary"
            >
              {children}
            </a>
          );
        },
        hr() {
          return <hr className="border-border/40 my-4" />;
        },
        table({ children }) {
          return (
            <div className="overflow-x-auto my-3">
              <table className="min-w-full text-xs border-collapse">{children}</table>
            </div>
          );
        },
        th({ children }) {
          return (
            <th className="border border-border/40 px-3 py-1.5 bg-surface font-semibold text-left">
              {children}
            </th>
          );
        },
        td({ children }) {
          return (
            <td className="border border-border/40 px-3 py-1.5">{children}</td>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
    </div>
  );
});
MarkdownRenderer.displayName = 'MarkdownRenderer';

export default MarkdownRenderer;
