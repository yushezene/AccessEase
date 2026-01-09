import { useState, useEffect } from 'react';
import { ArrowLeft, ScanSearch, Loader2, AlertCircle, CheckCircle2, AlertTriangle, Info, FileText, Download, Clock, X, Code, ChevronRight, Search } from 'lucide-react';

type Severity = 'critical' | 'high' | 'medium' | 'low';
type IssueCategory = 'images' | 'contrast' | 'structure' | 'forms' | 'navigation' | 'other';

interface AccessibilityIssue {
  id: string;
  type: string;
  severity: Severity;
  category: IssueCategory;
  message: string;
  element: string;
  selector: string;
  wcagLevel: string;
  wcagCriteria: string;
  beforeCode?: string;
  afterCode?: string;
  recommendation: string;
}

interface ScanResult {
  url: string;
  timestamp: string;
  totalIssues: number;
  issuesBySeverity: Record<Severity, number>;
  issuesByCategory: Record<IssueCategory, number>;
  issues: AccessibilityIssue[];
  score: number;
}

interface ScanHistory {
  id: string;
  url: string;
  timestamp: string;
  totalIssues: number;
  score: number;
}

interface M3_ScannerProps {
  onBack?: () => void;
  userId?: string;
}

const severityColors: Record<Severity, string> = {
  critical: 'bg-red-100 text-red-800 border-red-300',
  high: 'bg-orange-100 text-orange-800 border-orange-300',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  low: 'bg-blue-100 text-blue-800 border-blue-300'
};

const severityIcons: Record<Severity, React.ElementType> = {
  critical: AlertCircle,
  high: AlertTriangle,
  medium: Info,
  low: Info
};

const categoryLabels: Record<IssueCategory, string> = {
  images: 'Images & Media',
  contrast: 'Color & Contrast',
  structure: 'Structure & Headings',
  forms: 'Forms & Labels',
  navigation: 'Navigation & Links',
  other: 'Other Issues'
};

export function M3_Scanner({ onBack, userId }: M3_ScannerProps = {}) {
  const [url, setUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanHistory[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<AccessibilityIssue | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<IssueCategory | 'all'>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<Severity | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Load scan history
  useEffect(() => {
    if (userId) {
      loadScanHistory();
    }
  }, [userId]);

  const loadScanHistory = async () => {
    try {
      const response = await fetch(`http://localhost:8000/user/${userId}/scans`);
      if (response.ok) {
        const data = await response.json();
        setScanHistory(data.scans || []);
      }
    } catch (error) {
      console.error('Failed to load scan history', error);
    }
  };

  const handleScan = async () => {
    if (!url.trim()) return;

    setIsScanning(true);
    setScanResult(null);

    try {
      // Handle URL protocol - support localhost with http://
      let fullUrl = url.trim();
      if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
        // Check if it's localhost or 127.0.0.1 - use http://
        if (fullUrl.startsWith('localhost') || fullUrl.startsWith('127.0.0.1') || fullUrl.startsWith('0.0.0.0')) {
          fullUrl = `http://${fullUrl}`;
        } else {
          // For public sites, default to https://
          fullUrl = `https://${fullUrl}`;
        }
      }
      
      // Check if it's localhost - use browser-based scanning
      const isLocalhost = fullUrl.includes('localhost') || fullUrl.includes('127.0.0.1') || fullUrl.includes('0.0.0.0');
      
      let requestBody: any;
      if (isLocalhost) {
        // For localhost, fetch HTML from browser (which can access localhost)
        try {
          const htmlResponse = await fetch(fullUrl, { 
            method: 'GET',
            mode: 'cors',
            credentials: 'omit'
          });
          if (!htmlResponse.ok) {
            throw new Error(`Failed to fetch ${fullUrl}: ${htmlResponse.status}`);
          }
          const htmlContent = await htmlResponse.text();
          requestBody = { 
            html_content: htmlContent, 
            source_url: fullUrl,
            user_id: userId 
          };
        } catch (fetchError: any) {
          // If browser fetch fails, try server-side scan anyway (only works if backend is local)
          console.warn('Browser fetch failed, trying server-side scan:', fetchError);
          const errorMsg = fetchError.message || 'Unknown error';
          if (errorMsg.includes('CORS') || errorMsg.includes('Failed to fetch')) {
            // CORS or network error - server-side won't work if backend is deployed
            alert(`Cannot access ${fullUrl}. This may be due to CORS restrictions. Please ensure your local server allows CORS or use a tunnel service.`);
          }
          requestBody = { url: fullUrl, user_id: userId };
        }
      } else {
        // For public URLs, use server-side scanning
        requestBody = { url: fullUrl, user_id: userId };
      }
      
      const response = await fetch('http://localhost:8000/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error('Scan failed');
      }

      const data = await response.json();
      setScanResult(data);
      if (userId) {
        loadScanHistory();
      }
    } catch (error) {
      console.error('Scan error:', error);
      alert('Failed to scan website. Please check the URL and try again.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleExportPDF = async () => {
    if (!scanResult) return;
    try {
      const response = await fetch('http://localhost:8000/scan/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanResult })
      });
      
      if (!response.ok) {
        const errorText = await response.text().catch(() => `HTTP ${response.status}`);
        throw new Error(errorText || `Server returned ${response.status}`);
      }
      
      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error('Received empty PDF file');
      }
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `accessibility-report-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 100);
    } catch (error) {
      console.error('PDF export error:', error);
      alert(`Failed to export PDF: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  };

  const filteredIssues = scanResult?.issues.filter(issue => {
    const categoryMatch = selectedCategory === 'all' || issue.category === selectedCategory;
    const severityMatch = selectedSeverity === 'all' || issue.severity === selectedSeverity;
    const searchMatch = !searchQuery || 
      issue.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.wcagCriteria.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.recommendation.toLowerCase().includes(searchQuery.toLowerCase());
    return categoryMatch && severityMatch && searchMatch;
  }) || [];

  // Group issues by type
  const groupedIssues = filteredIssues.reduce((groups, issue) => {
    const key = `${issue.type}-${issue.severity}-${issue.category}`;
    if (!groups[key]) {
      groups[key] = {
        type: issue.type,
        severity: issue.severity,
        category: issue.category,
        wcagLevel: issue.wcagLevel,
        wcagCriteria: issue.wcagCriteria,
        recommendation: issue.recommendation,
        issues: []
      };
    }
    groups[key].issues.push(issue);
    return groups;
  }, {} as Record<string, {
    type: string;
    severity: Severity;
    category: IssueCategory;
    wcagLevel: string;
    wcagCriteria: string;
    recommendation: string;
    issues: AccessibilityIssue[];
  }>);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupKey)) {
        newSet.delete(groupKey);
      } else {
        newSet.add(groupKey);
      }
      return newSet;
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    if (score >= 50) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div className="min-h-screen gradient-hero">
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
              <ScanSearch className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Accessibility Scanner</span>
          </div>
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">
              <ArrowLeft className="w-4 h-4" />Back to Dashboard
            </button>
          )}
        </div>
      </header>

      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl font-extrabold text-foreground mb-4">WCAG 2.1 Compliance Scanner</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mb-4">Automatically audit websites against WCAG 2.1 standards with actionable fixes</p>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="px-3 py-1 bg-primary/10 rounded-full text-foreground font-medium">✓ 18+ Technical Checks</span>
              <span className="px-3 py-1 bg-primary/10 rounded-full text-foreground font-medium">✓ Structural Analysis</span>
              <span className="px-3 py-1 bg-primary/10 rounded-full text-foreground font-medium">✓ Code Examples</span>
              <span className="px-3 py-1 bg-primary/10 rounded-full text-foreground font-medium">✓ PDF Reports</span>
            </div>
          </div>

          {/* URL Input */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6 mb-6">
            <label className="block text-sm font-medium text-foreground mb-2">Website URL</label>
            {(url.includes('localhost') || url.includes('127.0.0.1') || url.includes('0.0.0.0')) && (
              <div className="mb-3 p-3 rounded-lg bg-green-50 border border-green-200">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <div className="text-xs text-green-800">
                    <p className="font-semibold mb-1">Localhost Scanning Enabled:</p>
                    <p>Your browser will fetch the page content, so localhost scanning works even with deployed backends. Ensure your local dev server is running.</p>
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleScan()}
                placeholder="https://example.com or localhost:3000"
                className="flex-1 px-4 py-2 border-2 border-gray-400 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground"
                disabled={isScanning}
              />
              <button
                onClick={handleScan}
                disabled={isScanning || !url.trim()}
                className="px-6 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border-2 border-gray-400"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />Scanning...
                  </>
                ) : (
                  <>
                    <ScanSearch className="w-5 h-5" />Scan Website
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Scan History */}
          {scanHistory.length > 0 && !scanResult && (
            <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6 mb-6">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-primary" />Recent Scans</h2>
              <div className="space-y-2">
                {scanHistory.slice(0, 3).map((scan) => (
                  <div key={scan.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full ${scan.score >= 90 ? 'bg-green-500' : scan.score >= 70 ? 'bg-yellow-500' : 'bg-red-500'}`} />
                      <span className="text-sm font-medium text-foreground">{scan.url}</span>
                      <span className="text-xs text-muted-foreground">{new Date(scan.timestamp).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className={`text-sm font-semibold ${getScoreColor(scan.score)}`}>{scan.score}%</span>
                      <span className="text-xs text-muted-foreground">{scan.totalIssues} issues</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scan Results */}
          {scanResult && (
            <div className="space-y-6">
              {/* Summary Card */}
              <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground mb-2">Scan Results</h2>
                    <p className="text-sm text-muted-foreground break-all">{scanResult.url}</p>
                    <p className="text-xs text-muted-foreground mt-1">{new Date(scanResult.timestamp).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <div className={`text-5xl font-bold ${getScoreColor(scanResult.score)} mb-1`}>{scanResult.score}%</div>
                    <p className="text-sm text-muted-foreground">Compliance Score</p>
                    <p className="text-xs text-muted-foreground mt-1">{scanResult.totalIssues} issue{scanResult.totalIssues !== 1 ? 's' : ''} found</p>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  {Object.entries(scanResult.issuesBySeverity).map(([severity, count]) => {
                    const Icon = severityIcons[severity as Severity];
                    return (
                      <div key={severity} className={`p-4 rounded-xl border-2 ${severityColors[severity as Severity]}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <Icon className="w-5 h-5" />
                          <span className="font-semibold capitalize">{severity}</span>
                        </div>
                        <div className="text-2xl font-bold">{count}</div>
                        <div className="text-xs mt-1 opacity-75">
                          {count > 0 ? `${Math.round((count / scanResult.totalIssues) * 100)}% of issues` : 'No issues'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3">
                  <button onClick={handleExportPDF} className="px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all flex items-center gap-2">
                    <Download className="w-4 h-4" />Export PDF Report
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-4">
                <div className="flex flex-wrap gap-3 items-center">
                  <div className="flex-1 min-w-[200px]">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search issues by type, message, or WCAG criteria..."
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-muted-foreground">Category:</span>
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value as IssueCategory | 'all')}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                    >
                      <option value="all">All Categories</option>
                      {Object.entries(categoryLabels).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-muted-foreground">Severity:</span>
                    <select
                      value={selectedSeverity}
                      onChange={(e) => setSelectedSeverity(e.target.value as Severity | 'all')}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                    >
                      <option value="all">All Severities</option>
                      {Object.keys(severityColors).map(severity => (
                        <option key={severity} value={severity}>{severity.charAt(0).toUpperCase() + severity.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                  {(searchQuery || selectedCategory !== 'all' || selectedSeverity !== 'all') && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                        setSelectedSeverity('all');
                      }}
                      className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>

              {/* Issues List */}
              <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-foreground">
                    Detected Issues ({filteredIssues.length} total, {Object.keys(groupedIssues).length} unique types)
                  </h3>
                  {filteredIssues.length === 0 && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 rounded-lg text-green-700">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-sm font-semibold">No issues found in this filter</span>
                    </div>
                  )}
                </div>
                {filteredIssues.length > 0 ? (
                  <div className="space-y-3">
                    {Object.entries(groupedIssues).map(([groupKey, group]) => {
                      const Icon = severityIcons[group.severity];
                      const isExpanded = expandedGroups.has(groupKey);
                      const displayCount = 1; // Show first 1 example when collapsed
                      const hasMore = group.issues.length > displayCount;
                      // When expanded, show all; when collapsed, show only first one
                      const displayIssues = isExpanded ? group.issues : group.issues.slice(0, displayCount);
                      
                      return (
                        <div
                          key={groupKey}
                          className={`rounded-xl border-2 overflow-hidden ${severityColors[group.severity]}`}
                        >
                          {/* Group Header */}
                          <div className="p-4">
                            <div className="flex items-start gap-3 mb-3">
                              <Icon className="w-5 h-5 mt-0.5 flex-shrink-0" />
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                  <span className="font-semibold text-foreground">{group.type}</span>
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/70 font-medium">{categoryLabels[group.category]}</span>
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/70 font-medium">{group.wcagLevel}</span>
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/70 font-medium">{group.wcagCriteria}</span>
                                  <span className="text-xs px-2 py-1 rounded-full bg-white/90 font-bold">
                                    {group.issues.length} {group.issues.length === 1 ? 'instance' : 'instances'}
                                  </span>
                                </div>
                                <p className="text-sm text-muted-foreground leading-relaxed">{group.issues[0].message}</p>
                              </div>
                            </div>
                            
                            {/* Show instances (collapsed: first 2, expanded: all) */}
                            <div className="space-y-2 mb-3">
                              {displayIssues.map((issue, idx) => (
                                <div
                                  key={issue.id}
                                  onClick={() => setSelectedIssue(issue)}
                                  className="p-2.5 bg-white/40 rounded-lg cursor-pointer hover:bg-white/60 transition-colors border border-white/30"
                                >
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                      {!isExpanded && hasMore && idx === displayCount - 1 && (
                                        <p className="text-xs text-muted-foreground mb-1">
                                          Showing {displayCount} of {group.issues.length} instances
                                        </p>
                                      )}
                                      {issue.selector && (
                                        <p className="text-xs font-mono text-foreground bg-white/70 px-2 py-1 rounded break-all">
                                          {issue.selector.length > 80 ? `${issue.selector.substring(0, 80)}...` : issue.selector}
                                        </p>
                                      )}
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-2" />
                                  </div>
                                </div>
                              ))}
                            </div>
                            
                            {/* Expand/Collapse and View Details */}
                            <div className="flex items-center gap-3">
                              {hasMore && (
                                <button
                                  onClick={() => toggleGroup(groupKey)}
                                  className="text-xs font-medium text-foreground hover:text-primary transition-colors flex items-center gap-1"
                                >
                                  {isExpanded ? (
                                    <>Show less <ChevronRight className="w-3 h-3 rotate-90" /></>
                                  ) : (
                                    <>Show all {group.issues.length} instances <ChevronRight className="w-3 h-3" /></>
                                  )}
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedIssue(group.issues[0])}
                                className="text-xs font-medium text-foreground hover:text-primary transition-colors flex items-center gap-1 ml-auto"
                              >
                                View details & recommendations <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
                    <p className="font-semibold">No issues match your current filters</p>
                    <p className="text-sm mt-1">Try adjusting the category or severity filters above</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Issue Detail Modal */}
          {selectedIssue && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setSelectedIssue(null)} />
              <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden border-2 border-gray-400">
                <div className="p-6 border-b border-gray-400 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
                  <div className="flex items-center gap-3">
                    {(() => {
                      const Icon = severityIcons[selectedIssue.severity];
                      return <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${severityColors[selectedIssue.severity]}`}><Icon className="w-6 h-6" /></div>;
                    })()}
                    <div>
                      <h2 className="text-2xl font-bold text-foreground">{selectedIssue.type}</h2>
                      <p className="text-sm text-muted-foreground">{selectedIssue.wcagCriteria}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedIssue(null)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
                </div>
                <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)] space-y-6">
                  <div className="bg-blue-50 border-2 border-blue-400 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-5 h-5 text-blue-600" />
                      <h3 className="font-semibold text-foreground">Issue Description</h3>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{selectedIssue.message}</p>
                  </div>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-xl p-4 border-2 border-gray-400">
                      <h3 className="font-semibold text-foreground mb-2 text-sm">WCAG Criteria</h3>
                      <p className="text-sm text-muted-foreground mb-1"><span className="font-semibold">Level:</span> {selectedIssue.wcagLevel}</p>
                      <p className="text-sm text-muted-foreground"><span className="font-semibold">Criteria:</span> {selectedIssue.wcagCriteria}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 border-2 border-gray-400">
                      <h3 className="font-semibold text-foreground mb-2 text-sm">Element Location</h3>
                      <p className="text-xs font-mono bg-white p-2 rounded border-2 border-gray-400 break-all mb-2">{selectedIssue.selector}</p>
                      <details className="text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground font-semibold">View HTML</summary>
                        <pre className="mt-2 text-xs bg-gray-900 text-gray-100 p-3 rounded-lg border-2 border-gray-700 overflow-x-auto max-h-32 font-mono"><code>{selectedIssue.element}</code></pre>
                      </details>
                    </div>
                  </div>
                  
                  {selectedIssue.beforeCode && selectedIssue.afterCode && (
                    <div>
                      <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2"><Code className="w-5 h-5 text-primary" />Code Fix Example</h3>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <X className="w-4 h-4 text-red-600" />
                              <span className="text-sm font-semibold text-red-600">Before (Inaccessible)</span>
                            </div>
                            <button
                              onClick={() => navigator.clipboard.writeText(selectedIssue.beforeCode || '')}
                              className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors border border-red-300"
                            >
                              Copy
                            </button>
                          </div>
                          <pre className="text-sm bg-gray-900 text-gray-100 border-2 border-red-500/30 rounded-lg p-4 overflow-x-auto font-mono shadow-lg"><code>{selectedIssue.beforeCode}</code></pre>
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                              <span className="text-sm font-semibold text-green-600">After (Accessible)</span>
                            </div>
                            <button
                              onClick={() => navigator.clipboard.writeText(selectedIssue.afterCode || '')}
                              className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors border border-green-300"
                            >
                              Copy
                            </button>
                          </div>
                          <pre className="text-sm bg-gray-900 text-gray-100 border-2 border-green-500/30 rounded-lg p-4 overflow-x-auto font-mono shadow-lg"><code>{selectedIssue.afterCode}</code></pre>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="bg-blue-50 border-2 border-blue-400 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-5 h-5 text-blue-600" />
                      <h3 className="font-semibold text-foreground">Recommendation</h3>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{selectedIssue.recommendation}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

