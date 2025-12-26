import { Globe, ScanSearch, Eye, Brain, Settings, FileText, BarChart3, Sparkles, BookOpen } from 'lucide-react';
import { User } from '../services/api';

interface DashboardProps {
  user: User;
  onLogout: () => void;
  onNavigate?: (view: string) => void;
}

export function Dashboard({ user, onLogout, onNavigate }: DashboardProps) {
  const isDeveloper = user.role === 'developer';

  const developerTools = [
    { icon: ScanSearch, title: 'Scanner', desc: 'WCAG 2.1 compliance auditing', color: 'from-blue-500 to-blue-600' },
    { icon: Eye, title: 'Simulator', desc: 'Preview accessibility conditions', color: 'from-purple-500 to-purple-600' },
    { icon: FileText, title: 'Reports', desc: 'View and export scan reports', color: 'from-green-500 to-green-600' },
    { icon: Brain, title: 'AI Assistant', desc: 'Text simplification tools', color: 'from-teal-500 to-teal-600' },
    { icon: BookOpen, title: 'Learning', desc: 'Accessibility guides and resources', color: 'from-indigo-500 to-indigo-600' },
    { icon: Settings, title: 'Preferences', desc: 'Accessibility settings', color: 'from-orange-500 to-orange-600' },
  ];

  const userTools = [
    { icon: Brain, title: 'AI Assistant', desc: 'Text simplification tools', color: 'from-teal-500 to-teal-600' },
    { icon: Settings, title: 'Preferences', desc: 'Personalized settings', color: 'from-orange-500 to-orange-600' },
  ];

  const tools = isDeveloper ? developerTools : userTools;

  return (
    <div className="min-h-screen gradient-hero">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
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
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto max-w-6xl">
          {/* Welcome Section */}
          <div className="mb-12 animate-slide-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
              <Sparkles className="w-4 h-4" />Welcome back, {user.email.split('@')[0]}
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-foreground mb-4">
              {isDeveloper ? 'Developer Dashboard' : 'Accessibility Center'}
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              {isDeveloper 
                ? 'Full access to scanning, simulation, reports, and usability enhancement tools.'
                : 'Access to usability enhancement tools and personalized preferences.'}
            </p>
          </div>

          {/* Tools Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tools.map((tool, i) => (
              <div
                key={i}
                onClick={() => {
                  if (tool.title === 'Simulator' && onNavigate) {
                    onNavigate('simulator');
                  } else if (tool.title === 'Learning' && onNavigate) {
                    onNavigate('learning');
                  }
                }}
                className="group relative bg-white rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border border-gray-200/50 hover:border-primary/30 overflow-hidden cursor-pointer"
              >
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
                <div className="relative pb-2">
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center mb-5 shadow-md group-hover:shadow-lg transition-shadow`}>
                    <tool.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2">
                    {tool.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed mb-4">
                    {tool.desc}
                  </p>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary/50 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
                </div>
              </div>
            ))}
          </div>

          {/* Quick Stats (Developer Only) */}
          {isDeveloper && (
            <div className="mt-12 grid md:grid-cols-3 gap-6">
              <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-200/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                    <BarChart3 className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-foreground mb-1">0</p>
                <p className="text-sm text-muted-foreground">Total Scans</p>
              </div>
              <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-200/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-red-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-foreground mb-1">0</p>
                <p className="text-sm text-muted-foreground">Reports Generated</p>
              </div>
              <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-200/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                    <Eye className="w-6 h-6 text-green-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-foreground mb-1">0</p>
                <p className="text-sm text-muted-foreground">Simulations Run</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

