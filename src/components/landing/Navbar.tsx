import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cpu } from "lucide-react";

const Navbar = () => {
  const navigate = useNavigate();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 md:px-10">
      {/* Backdrop blur bar */}
      <div className="absolute inset-0 bg-background/70 backdrop-blur-xl border-b border-border/40" />

      {/* Logo */}
      <div className="relative flex items-center gap-2.5 cursor-pointer" onClick={() => navigate("/")}>
        <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center glow-cyan">
          <Cpu className="w-4 h-4 text-primary" />
        </div>
        <span className="font-display font-700 text-lg tracking-tight text-foreground">
          Sentient<span className="text-primary">AI</span>
        </span>
      </div>

      {/* Nav Actions */}
      <div className="relative flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground hover:bg-surface-hover text-sm font-medium"
        >
          Login
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="border-border/60 text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary text-sm font-medium transition-all duration-200"
        >
          Sign Up
        </Button>
        <Button
          size="sm"
          className="bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan text-sm font-semibold font-display transition-all duration-200"
          onClick={() => navigate("/chat")}
        >
          Get Started
        </Button>
      </div>
    </nav>
  );
};

export default Navbar;
