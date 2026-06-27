import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

const HeroSection = () => {
  const navigate = useNavigate();

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Background: grid pattern */}
      <div className="absolute inset-0 bg-grid-pattern opacity-60" />

      {/* Ambient glow orbs */}
      <div
        className="absolute top-1/4 left-1/3 w-[600px] h-[600px] rounded-full animate-float-orb pointer-events-none"
        style={{
          background: "radial-gradient(ellipse, hsl(188 95% 50% / 0.12) 0%, transparent 70%)",
          filter: "blur(40px)",
        }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full animate-float-orb-2 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse, hsl(258 85% 68% / 0.1) 0%, transparent 70%)",
          filter: "blur(40px)",
        }}
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 50%, hsl(188 95% 50% / 0.07) 0%, transparent 65%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 text-center max-w-4xl mx-auto px-6 pt-20">
        {/* Badge */}
        <div className="animate-fade-in-up stagger-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/25 bg-primary/8 mb-8">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span className="font-mono-brand text-xs text-primary/90 tracking-widest uppercase">
            Memory-First AI Engineering
          </span>
        </div>

        {/* Headline */}
        <h1 className="animate-fade-in-up stagger-2 font-display text-6xl md:text-7xl lg:text-8xl font-800 leading-none tracking-tight mb-6">
          <span className="gradient-text-hero">The AI That</span>
          <br />
          <span className="gradient-text-hero">Never Forgets</span>
        </h1>

        {/* Subheading */}
        <p className="animate-fade-in-up stagger-3 text-muted-foreground text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed font-body font-300">
          Remembers decisions, learns from errors, and builds with experience.
          <br className="hidden md:block" />
          <span className="text-foreground/70"> Your engineering memory layer — always on.</span>
        </p>

        {/* CTA */}
        <div className="animate-fade-in-up stagger-4 flex items-center justify-center gap-4">
          <Button
            size="lg"
            className="relative bg-primary text-primary-foreground hover:bg-primary/90 font-display font-600 text-base px-8 py-6 rounded-xl glow-cyan transition-all duration-300 group"
            onClick={() => navigate("/chat")}
          >
            Get Started
            <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="text-muted-foreground hover:text-foreground font-body text-base px-6 py-6 hover:bg-surface-hover rounded-xl"
          >
            See how it works
          </Button>
        </div>

        {/* Trust indicators */}
        <div className="animate-fade-in-up stagger-5 mt-16 flex items-center justify-center gap-8 text-muted-foreground/60">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse-glow" />
            <span className="font-mono-brand text-xs tracking-wide">Long-term memory</span>
          </div>
          <div className="w-px h-4 bg-border/50" />
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-glow" />
            <span className="font-mono-brand text-xs tracking-wide">Error learning</span>
          </div>
          <div className="w-px h-4 bg-border/50" />
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary/70 animate-pulse-glow" />
            <span className="font-mono-brand text-xs tracking-wide">Context retrieval</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
