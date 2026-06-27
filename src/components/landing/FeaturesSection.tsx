import { Brain, Bug, Layers, ArrowRight } from "lucide-react";

const features = [
  {
    icon: Brain,
    label: "Long-Term Memory",
    tagline: "PERSIST",
    headline: "Remembers what you decided — and why",
    description:
      "Every architectural decision, technology choice, and design rationale is stored and indexed. Ask about a decision made 3 months ago and get full context instantly.",
    accentColor: "hsl(188 95% 50%)",
    accentBg: "hsl(188 95% 50% / 0.08)",
    accentBorder: "hsl(188 95% 50% / 0.2)",
    stats: [
      { value: "∞", label: "Memory depth" },
      { value: "<50ms", label: "Retrieval time" },
    ],
  },
  {
    icon: Bug,
    label: "Error Memory",
    tagline: "LEARN",
    headline: "Never make the same mistake twice",
    description:
      "When you hit a bug, the fix is remembered forever. Next time a similar error surfaces — in any project — Sentient retrieves the exact solution from your error history.",
    accentColor: "hsl(15 90% 60%)",
    accentBg: "hsl(15 90% 60% / 0.08)",
    accentBorder: "hsl(15 90% 60% / 0.2)",
    stats: [
      { value: "100%", label: "Error retention" },
      { value: "Cross-project", label: "Error matching" },
    ],
  },
  {
    icon: Layers,
    label: "Context-Aware Retrieval",
    tagline: "RETRIEVE",
    headline: "The right memory at the right moment",
    description:
      "Semantic search across all memories — decisions, errors, and task history — surfaces relevant context automatically as you type, before you even ask.",
    accentColor: "hsl(258 85% 68%)",
    accentBg: "hsl(258 85% 68% / 0.08)",
    accentBorder: "hsl(258 85% 68% / 0.2)",
    stats: [
      { value: "Semantic", label: "Search engine" },
      { value: "Auto", label: "Context injection" },
    ],
  },
];

const FeaturesSection = () => {
  return (
    <section className="relative py-24 md:py-36 px-6 overflow-hidden">
      {/* Faint separator glow */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px"
        style={{
          background: "linear-gradient(90deg, transparent, hsl(188 95% 50% / 0.3), transparent)",
        }}
      />

      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 md:mb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border/60 bg-surface mb-6">
            <span className="font-mono-brand text-xs text-muted-foreground tracking-widest uppercase">
              Core Capabilities
            </span>
          </div>
          <h2 className="font-display text-3xl md:text-5xl font-700 text-foreground mb-4 tracking-tight">
            Built different.{" "}
            <span className="gradient-text-primary">Works smarter.</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto font-body leading-relaxed">
            Three memory systems that make Sentient more than an AI assistant —
            it's an engineering companion that grows with every project.
          </p>
        </div>

        {/* Feature cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {features.map((feature, i) => (
            <div
              key={feature.label}
              className="animate-fade-in-up card-glow-hover relative rounded-2xl p-6 card-glass group cursor-default"
              style={{
                animationDelay: `${0.1 + i * 0.1}s`,
                border: `1px solid ${feature.accentBorder}`,
                background: `linear-gradient(145deg, hsl(220 60% 7%), hsl(220 55% 8%))`,
              }}
            >
              {/* Top accent line */}
              <div
                className="absolute top-0 left-6 right-6 h-px rounded-full opacity-70 group-hover:opacity-100 transition-opacity"
                style={{
                  background: `linear-gradient(90deg, transparent, ${feature.accentColor}, transparent)`,
                }}
              />

              {/* Icon */}
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-5"
                style={{
                  background: feature.accentBg,
                  border: `1px solid ${feature.accentBorder}`,
                }}
              >
                <feature.icon
                  className="w-5 h-5"
                  style={{ color: feature.accentColor }}
                />
              </div>

              {/* Tag */}
              <div className="mb-3">
                <span
                  className="font-mono-brand text-xs tracking-[0.15em] uppercase font-500"
                  style={{ color: feature.accentColor }}
                >
                  {feature.tagline}
                </span>
              </div>

              {/* Label */}
              <h3 className="font-display text-lg font-600 text-foreground mb-2 tracking-tight">
                {feature.label}
              </h3>

              {/* Headline */}
              <p className="text-sm font-medium text-foreground/70 mb-3 leading-snug">
                {feature.headline}
              </p>

              {/* Description */}
              <p className="text-sm text-muted-foreground leading-relaxed mb-6 font-body">
                {feature.description}
              </p>

              {/* Stats */}
              <div className="flex gap-6 pt-4 border-t border-border/40">
                {feature.stats.map((stat) => (
                  <div key={stat.label}>
                    <div
                      className="font-display text-base font-700 mb-0.5"
                      style={{ color: feature.accentColor }}
                    >
                      {stat.value}
                    </div>
                    <div className="font-mono-brand text-xs text-muted-foreground/70 tracking-wide">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Hover: learn more */}
              <div className="mt-4 flex items-center gap-1 text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                style={{ color: feature.accentColor }}>
                <span>Explore feature</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
