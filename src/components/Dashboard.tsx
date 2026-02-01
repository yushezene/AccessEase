import { Globe, ScanSearch, Eye, Brain, Settings, FileText, Sparkles, BookOpen, User as UserIcon } from 'lucide-react';
import { User } from '../services/api';

interface DashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate?: (view: string) => void;
}

export function Dashboard({ user, onLogout, onNavigate }: DashboardProps) {
  const isDeveloper = user.role === 'developer';

  const developerSections = [
    {
      heading: 'TOOLS',
      tools: [
        { icon: Brain, title: 'AI Assistant', desc: 'Usability-focused text transformation' },
      ],
    },
    {
      heading: 'AUDIT & ANALYSIS',
      tools: [
        { icon: ScanSearch, title: 'Scanner', desc: 'Run a WCAG 2.1 accessibility audit' },
        { icon: FileText, title: 'Reports', desc: 'View and export scan reports' },
      ],
    },
    {
      heading: 'SIMULATE & LEARN',
      tools: [
        { icon: Eye, title: 'Simulator', desc: 'Preview accessibility conditions' },
        { icon: BookOpen, title: 'Learning', desc: 'Accessibility guides and resources' },
      ],
    },
  ];

  const userSections = [
    {
      heading: 'TOOLS',
      tools: [
        { icon: Brain, title: 'AI Assistant', desc: 'Usability-focused text transformation' },
      ],
    },
  ];

  const sections = isDeveloper ? developerSections : userSections;

  return (
    <div className="min-h-screen gradient-hero">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto max-w-[1360px] px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
              <Globe className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">AccessEase</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground capitalize">{user.role.replace('_', ' ')}</span>
            <button onClick={onLogout} className="px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <section className="pt-20 pb-20 px-4">
        <div className="container mx-auto max-w-[1360px] flex flex-col gap-6 xl:gap-8">
          {/* Two-column row: Left cards + Right image */}
          <div className="flex flex-col xl:flex-row xl:items-stretch gap-6 xl:gap-8">
            {/* Left: Welcome + Cards (no your profile here) */}
            <div className="flex-1 min-w-0 flex flex-col">
              {/* Welcome Section */}
              <div className="mb-8 animate-slide-up">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
                  <Sparkles className="w-4 h-4" />Welcome back, {user.email.split('@')[0]}
                </div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-4">
                  {isDeveloper ? 'Developer Dashboard' : 'Accessibility Center'}
                </h1>
                <p className="text-lg text-muted-foreground max-w-3xl">
                  {isDeveloper 
                    ? 'Full access to scanning, simulation, reports, and usability enhancement tools.'
                    : 'Access to usability enhancement tools and personalized preferences.'}
                </p>
              </div>

              {/* Tools by section - TOOLS, AUDIT, SIMULATE & LEARN only */}
              <div className="space-y-6 flex-1 w-full max-w-full min-w-0">
                {sections.map((section, sIdx) => (
                  <div key={sIdx} className="animate-slide-up" style={{ animationDelay: `${sIdx * 50}ms` }}>
                    <h2 className="text-xs font-bold tracking-wider text-foreground uppercase mb-3">
                      {section.heading}
                    </h2>
                    <div className={`grid gap-3 ${section.tools.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                      {section.tools.map((tool, i) => (
                        <div
                          key={i}
                          onClick={() => {
                            if (tool.title === 'AI Assistant' && onNavigate) onNavigate('ai_assistant');
                            else if (tool.title === 'Scanner' && onNavigate) onNavigate('scanner');
                            else if (tool.title === 'Reports' && onNavigate) onNavigate('reports');
                            else if (tool.title === 'Simulator' && onNavigate) onNavigate('simulator');
                            else if (tool.title === 'Learning' && onNavigate) onNavigate('learning');
                            else if (tool.title === 'Preferences' && onNavigate) onNavigate('preferences');
                          }}
                          className="group flex items-start gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-400 hover:shadow-md hover:border-primary/20 transition-all duration-200 cursor-pointer">
                          <div className="shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                            <tool.icon className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
<h3 className="text-base font-bold text-foreground mb-1">
                            {tool.title}
                          </h3>
                          <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                            {tool.desc}
                          </p>
                          <span className="text-sm font-semibold text-primary group-hover:underline">
                            Open
                          </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* your profile - below tools (general user only) */}
              {!isDeveloper && (
                <div className="animate-slide-up w-full shrink-0">
                  <h2 className="text-xs font-bold tracking-wider text-foreground uppercase mb-3">
                    your profile </h2>
                  <div className="flex items-stretch gap-3 w-full">
                    <div className="shrink-0 w-24 min-h-[88px] rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center self-stretch">
                      <UserIcon className="w-14 h-14 text-primary" strokeWidth={1.5} />
                    </div>
                    <div
                      onClick={() => onNavigate?.('preferences')}  className="group flex-1 min-w-0 flex items-start gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-400 hover:shadow-md hover:border-primary/20 transition-all duration-200 cursor-pointer" >
                      <div className="shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Settings className="w-5 h-5 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-foreground mb-1">Preferences</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed mb-3">Accessibility settings</p>
                        <span className="text-sm font-semibold text-primary group-hover:underline">Open</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            {/* Right: Image + your profile below (developer only) */}
            <div className={`xl:flex-1 xl:min-h-0 flex flex-col gap-4 xl:gap-6 w-full ${!isDeveloper ? 'xl:min-w-[560px] xl:max-w-[60%]' : 'xl:min-w-[480px] xl:max-w-[55%]'}`}>
              <div className={`w-full rounded-2xl overflow-hidden bg-[#eef2f7] flex-1 flex items-center justify-center shrink-0 ${!isDeveloper ? 'min-h-[380px] xl:min-h-0 xl:max-h-[calc(100vh-120px)]' : 'min-h-[280px] xl:min-h-0 xl:max-h-[calc(100%-190px)]'}`}>
                <img  src="/img.png"  alt="AccessEase"  className="max-w-full max-h-full w-auto h-auto object-contain object-center rounded-2xl" />
              </div>
              {isDeveloper && (
                <div className="animate-slide-up w-full shrink-0">
                  <h2 className="text-xs font-bold tracking-wider text-foreground uppercase mb-3">
                    your profile</h2>
                  <div className="flex items-stretch gap-3 w-full">
                    <div className="shrink-0 w-24 min-h-[88px] rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center self-stretch">
                      <UserIcon className="w-14 h-14 text-primary" strokeWidth={1.5} />
                    </div>
                    <div
                      onClick={() => onNavigate?.('preferences')}
                      className="group flex-1 min-w-0 flex items-start gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-400 hover:shadow-md hover:border-primary/20 transition-all duration-200 cursor-pointer">
                      <div className="shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Settings className="w-5 h-5 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-foreground mb-1">Preferences</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed mb-3">Accessibility settings</p>
                        <span className="text-sm font-semibold text-primary group-hover:underline">Open</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

