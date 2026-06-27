import { Cpu } from "lucide-react";

const Footer = () => {
  return (
    <footer className="relative border-t border-border/40 py-10 px-6">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-primary/15 border border-primary/30 flex items-center justify-center">
            <Cpu className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="font-display font-600 text-sm text-foreground/80">
            Sentient<span className="text-primary">AI</span>
          </span>
        </div>

        {/* Links */}
        <div className="flex items-center gap-6 text-xs text-muted-foreground font-body">
          <span className="hover:text-foreground cursor-pointer transition-colors">Privacy</span>
          <span className="hover:text-foreground cursor-pointer transition-colors">Terms</span>
          <span className="hover:text-foreground cursor-pointer transition-colors">Documentation</span>
        </div>

        {/* Copyright */}
        <p className="font-mono-brand text-xs text-muted-foreground/50">
          © 2026 SentientAI. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
