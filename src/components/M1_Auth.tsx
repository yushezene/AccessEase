import { useState } from 'react';
import { Shield, Brain, ScanSearch, Eye, Puzzle, UserCog, ArrowRight, Sparkles, CheckCircle2, Globe, X, Mail, Lock, User as UserIcon, Menu } from 'lucide-react';
import { api, User } from '../services/api';

const modules = [
  { icon: Shield, title: "Authentication & Role Management", desc: "Secure session management with role-based permissions for developers and general users." },
  { icon: Brain, title: "AI Accessibility Assistant", desc: "AI-powered text rewriting with Enhanced Readability, Focus Mode, and Cognitive Load Reduction." },
  { icon: ScanSearch, title: "Rule-Based Scanner", desc: "Automated WCAG 2.1 compliance auditing with severity-ranked issues and exportable reports." },
  { icon: Eye, title: "Usability Simulator", desc: "Preview websites under real-world conditions including color blindness and motion sensitivity." },
  { icon: Puzzle, title: "Browser Extension", desc: "Manifest V3 extension for usability overlays, AI text rewriting, and visual enhancements." },
  { icon: UserCog, title: "Preference Manager", desc: "Create personalized accessibility profiles synced across the web platform and extension." }
];

interface M1_AuthProps {
  onAuthSuccess?: (user: User) => void;
}

export function M1_Auth({ onAuthSuccess }: M1_AuthProps) {
  const [authOpen, setAuthOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('developer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = mode === 'login' 
        ? await api.login(email, password)
        : await api.register(email, password, role);
      setUser(res.user);
      setAuthOpen(false);
      if (onAuthSuccess) {
        onAuthSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => { setUser(null); setEmail(''); setPassword(''); setAuthOpen(false); };
  const closeAuth = () => { setAuthOpen(false); setError(''); };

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
          <nav className="hidden md:flex items-center gap-8">
            {['Modules', 'About'].map(item => (
              <a key={item} href={`#${item.toLowerCase()}`} className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">{item}</a>
            ))}
          </nav>
           <div className="hidden md:flex items-center gap-3">
             {user ? (
               <button onClick={logout} className="px-5 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">Logout ({user.email.split('@')[0]})</button>
             ) : (
              <>
                <button onClick={() => { setAuthOpen(true); setMode('login'); }} className="px-5 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">Sign In</button>
                <button onClick={() => { setAuthOpen(true); setMode('register'); }} className="px-5 py-2.5 text-sm font-semibold gradient-primary text-primary-foreground rounded-lg shadow-md hover:shadow-glow transition-all">Get Started</button>
              </>
            )}
          </div>
          <button className="md:hidden p-2 text-foreground" onClick={() => setMobileMenu(!mobileMenu)}>
            {mobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        {mobileMenu && (
          <div className="md:hidden bg-card border-t border-border p-4 space-y-4 animate-slide-up">
            {['Modules', 'About'].map(item => <a key={item} href={`#${item.toLowerCase()}`} className="block text-foreground font-medium py-2">{item}</a>)}
            <button onClick={() => { setAuthOpen(true); setMobileMenu(false); }} className="w-full gradient-primary text-primary-foreground font-semibold py-3 rounded-lg">Get Started</button>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto max-w-6xl grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-slide-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />Context-Aware Accessibility Auditor
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground leading-tight mb-6">
              Building an <span className="text-gradient">Inclusive Web</span> for Everyone
            </h1>
            <p className="text-lg text-muted-foreground mb-8 leading-relaxed max-w-lg">
              AccessEase combines AI-powered text transformation, WCAG compliance scanning, and empathy-driven simulations to make web accessibility effortless.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 mb-10">
              <button onClick={() => setAuthOpen(true)} className="inline-flex items-center justify-center gap-2 px-8 py-4 text-lg font-semibold gradient-primary text-primary-foreground rounded-xl shadow-lg hover:shadow-glow transition-all">
                Start Free Audit <ArrowRight className="w-5 h-5" />
              </button>
              <button className="px-8 py-4 text-lg font-semibold border-2 border-primary/20 bg-card/50 backdrop-blur-sm text-foreground rounded-xl hover:border-primary transition-all">Watch Demo</button>
            </div>
            <div className="flex flex-wrap gap-4">
              {['WCAG 2.1 Compliance', 'AI Text Simplification', 'Real-time Overlays'].map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="w-4 h-4 text-primary" />{f}</div>
              ))}
            </div>
          </div>
          <div className="relative animate-slide-up" style={{ animationDelay: '200ms' }}>
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 relative z-10">
              {/* Window controls */}
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <div className="w-3 h-3 rounded-full bg-green-500" />
              </div>
              
              {/* URL input with scanning button */}
              <div className="mb-4">
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <Globe className="w-5 h-5 text-primary flex-shrink-0" />
                  <span className="text-sm font-medium text-gray-800 flex-1">example.com</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-lg text-xs font-medium">Scanning...</span>
                </div>
              </div>
              
              {/* Progress bar */}
              <div className="mb-4 space-y-2">
                <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all" 
                    style={{ 
                      width: '75%', 
                      background: 'linear-gradient(to right, #14b8a6, #0d9488)',
                      display: 'block'
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Checking WCAG 2.1 criteria</span>
                  <span className="font-medium">75%</span>
                </div>
              </div>
              
              {/* Results cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-4 bg-white border-2 border-red-100 rounded-xl">
                  <p className="text-3xl font-bold text-red-500 mb-1">3</p>
                  <p className="text-xs font-medium text-gray-600">Errors</p>
                </div>
                <div className="text-center p-4 bg-white border-2 border-amber-100 rounded-xl">
                  <p className="text-3xl font-bold text-amber-500 mb-1">8</p>
                  <p className="text-xs font-medium text-gray-600">Warnings</p>
                </div>
                <div className="text-center p-4 bg-white border-2 border-primary/20 rounded-xl">
                  <p className="text-3xl font-bold text-primary mb-1">42</p>
                  <p className="text-xs font-medium text-gray-600">Passed</p>
                </div>
              </div>
            </div>
            
            {/* Decorative shapes */}
            <div className="absolute -top-4 -right-4 w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-primary/80 shadow-lg opacity-20 animate-float" />
            <div className="absolute -bottom-4 -left-4 w-16 h-16 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 shadow-lg opacity-20 animate-float" style={{ animationDelay: '1s' }} />
          </div>
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="py-20 px-4 bg-secondary/30">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">Comprehensive Accessibility Toolkit</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">Six integrated modules working together to audit, simulate, and enhance web accessibility.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modules.map((m, i) => (
              <div key={i} className="group relative bg-card rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-500 border border-border/50 hover:border-primary/30 overflow-hidden">
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
                <div className="relative w-14 h-14 rounded-xl gradient-primary flex items-center justify-center mb-5 shadow-md group-hover:shadow-glow transition-shadow duration-500">
                  <m.icon className="w-6 h-6 text-primary-foreground" />
                </div>
                <h3 className="relative text-lg font-bold text-foreground mb-3 group-hover:text-primary transition-colors duration-300">{m.title}</h3>
                <p className="relative text-muted-foreground text-sm leading-relaxed">{m.desc}</p>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary/50 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <div className="relative bg-card rounded-3xl shadow-xl border border-border overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 gradient-primary opacity-10 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 gradient-accent opacity-10 rounded-full blur-3xl" />
            <div className="relative p-10 md:p-14 text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">Ready to Make Your Web Accessible?</h2>
              <p className="text-muted-foreground mb-8 max-w-xl mx-auto">Join thousands of developers building inclusive digital experiences.</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button onClick={() => setAuthOpen(true)} className="inline-flex items-center justify-center gap-2 px-8 py-4 text-lg font-semibold gradient-primary text-primary-foreground rounded-xl shadow-lg hover:shadow-glow transition-all">Get Started Free <ArrowRight className="w-5 h-5" /></button>
                <button className="px-8 py-4 text-lg font-semibold border-2 border-primary text-primary rounded-xl hover:bg-primary hover:text-primary-foreground transition-all">View Docs</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-4 border-t border-border">
        <div className="container mx-auto max-w-6xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center"><Globe className="w-4 h-4 text-primary-foreground" /></div>
            <span className="font-semibold text-foreground">AccessEase</span>
          </div>
          <p className="text-sm text-muted-foreground">© 2025 AccessEase. Building an inclusive web for everyone.</p>
        </div>
      </footer>

       {/* Auth Modal */}
       {authOpen && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-black/30 backdrop-blur-lg animate-fade-in" onClick={closeAuth} />
           <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-slide-up border border-gray-200/50">
            <button onClick={closeAuth} className="absolute top-4 right-4 z-10 p-2 rounded-full hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            {user ? (
              <div className="p-8">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 rounded-full gradient-primary flex items-center justify-center mx-auto mb-4 shadow-glow"><CheckCircle2 className="w-8 h-8 text-primary-foreground" /></div>
                  <h2 className="text-2xl font-bold text-foreground">Welcome!</h2>
                  <p className="text-muted-foreground mt-2">You're logged in</p>
                </div>
                <div className="space-y-3 mb-6">
                  <div className="p-4 bg-secondary rounded-xl"><p className="text-sm text-muted-foreground">Email</p><p className="font-semibold text-foreground">{user.email}</p></div>
                  <div className="p-4 bg-secondary rounded-xl"><p className="text-sm text-muted-foreground">Role</p><p className="font-semibold text-foreground capitalize">{user.role.replace('_', ' ')}</p></div>
                </div>
                <button onClick={logout} className="w-full gradient-primary text-primary-foreground font-semibold py-3 rounded-xl shadow-md hover:shadow-glow transition-all">Logout</button>
              </div>
            ) : (
              <div className="p-8">
                 <div className="flex items-center gap-3 mb-2">
                   <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md"><UserIcon className="w-5 h-5 text-primary-foreground" /></div>
                   <h2 className="text-2xl font-bold text-foreground">{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
                 </div>
                <p className="text-muted-foreground mb-6">{mode === 'login' ? 'Sign in to access your tools' : 'Join AccessEase to start auditing'}</p>
                {error && <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl text-sm">{error}</div>}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">Email</label>
                    <div className="relative mt-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="w-full pl-11 pr-4 py-3 bg-card border-2 border-input rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-foreground placeholder:text-muted-foreground" />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Password</label>
                    <div className="relative mt-1">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="w-full pl-11 pr-4 py-3 bg-card border-2 border-input rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-foreground placeholder:text-muted-foreground" />
                    </div>
                  </div>
                  {mode === 'register' && (
                    <div>
                      <label className="text-sm font-medium text-gray-800 mb-2 block">Role</label>
                      <div className="grid grid-cols-2 gap-3">
                        {[{ v: 'developer', l: 'Developer', d: 'Full tool access' }, { v: 'accessibility_user', l: 'General User', d: 'Usability tools' }].map(r => (
                          <button 
                            key={r.v} 
                            type="button" 
                            onClick={() => setRole(r.v)} 
                            className={`p-3 rounded-xl text-left transition-all ${
                              role === r.v 
                                ? 'bg-blue-50 shadow-md ring-2 ring-primary/30' 
                                : 'border-2 border-gray-200 bg-white hover:border-gray-300'
                            }`}
                            style={role === r.v ? { borderWidth: '3px', borderColor: '#0d9488' } : {}}
                          >
                            <p className={`font-semibold text-sm mb-1 ${role === r.v ? 'text-gray-900' : 'text-gray-800'}`}>{r.l}</p>
                            <p className="text-xs text-gray-500">{r.d}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="submit" disabled={loading} className="w-full gradient-primary text-primary-foreground font-semibold py-3 rounded-xl shadow-md hover:shadow-glow disabled:opacity-50 transition-all">
                    {loading ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </form>
                <div className="text-center mt-6">
                  <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="text-primary hover:text-primary/80 text-sm font-medium transition-colors">
                    {mode === 'login' ? "Don't have an account? Register" : 'Already have an account? Login'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
