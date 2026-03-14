import { useState, useEffect } from 'react';
import { ArrowLeft, FileText, Download, Clock, TrendingUp, TrendingDown, Minus, Globe, AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface ScanReport {
  id: string;
  url: string | null;
  timestamp: string;
  totalIssues: number;
  score: number;
  issuesBySeverity?: {
    critical?: number;
    high?: number;
    medium?: number;
    low?: number;
  };
  issuesByCategory?: {
    images?: number;
    contrast?: number;
    structure?: number;
    forms?: number;
    navigation?: number;
    other?: number;
  };
  issues?: any[];
  project_label?: string | null;
  source_url?: string | null;
}

interface LocalhostProject {
  id: string;
  name: string;
  origin: string;
}

interface M3_ReportsProps {
  onBack?: () => void;
  userId?: string;
}

export function M3_Reports({ onBack, userId }: M3_ReportsProps = {}) {
  const [reports, setReports] = useState<ScanReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [groupedReports, setGroupedReports] = useState<Record<string, ScanReport[]>>({});
  const [expandedUrls, setExpandedUrls] = useState<Set<string>>(new Set());
  const [localhostProjects, setLocalhostProjects] = useState<LocalhostProject[]>([]);

  useEffect(() => {
    if (userId) {
      loadReports();
    }
  }, [userId]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('ae_localhost_projects');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setLocalhostProjects(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to load localhost projects for reports', e);
    }
  }, []);

  const getOriginFromUrl = (input: string | null | undefined) => {
    if (!input) return '';
    const trimmed = input.toString().trim();
    if (!trimmed) return '';
    try {
      const hasProtocol = /^https?:\/\//i.test(trimmed);
      const urlObj = new URL(hasProtocol ? trimmed : `http://${trimmed}`);
      return `${urlObj.protocol}//${urlObj.hostname}${urlObj.port ? `:${urlObj.port}` : ''}`;
    } catch {
      return '';
    }
  };

  const getDisplayKeyForReport = (report: ScanReport) => {
    const rawUrl = report.url || report.source_url || '';
    const origin = getOriginFromUrl(rawUrl);
    const isLocalhost =
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('0.0.0.0');

    if (report.project_label) {
      return report.project_label;
    }

    if (isLocalhost) {
      const project = localhostProjects.find((p) => p.origin === origin);
      if (project) {
        return `localhost - ${project.name}`;
      }
    }

    return rawUrl || 'Unknown URL';
  };

  const loadReports = async () => {
    try {
      const response = await fetch(`http://localhost:8000/user/${userId}/scans`);
      if (response.ok) {
        const data = await response.json();
        const allReports = data.scans || [];
        setReports(allReports);
        
        // Group reports by URL and sort by timestamp (most recent first)
        const grouped: Record<string, ScanReport[]> = {};
        allReports.forEach((report: ScanReport) => {
          const key = getDisplayKeyForReport(report);
          if (!grouped[key]) {
            grouped[key] = [];
          }
          grouped[key].push(report);
        });
        // Sort each group by timestamp (most recent first)
        Object.keys(grouped).forEach(url => {
          grouped[url].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        });
        setGroupedReports(grouped);
      }
    } catch (error) {
      console.error('Failed to load reports', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPDF = async (report: ScanReport) => {
    try {
      // Get full scan result
      const fullResult = {
        url: report.url,
        timestamp: report.timestamp,
        totalIssues: report.totalIssues,
        score: report.score,
        issuesBySeverity: report.issuesBySeverity || {},
        issuesByCategory: report.issuesByCategory || {},
        issues: report.issues || []
      };

      const response = await fetch('http://localhost:8000/scan/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanResult: fullResult })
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
      const dateStr = new Date(report.timestamp).toISOString().split('T')[0];
      a.download = `accessibility-report-${report.url.replace(/https?:\/\//, '').replace(/\//g, '-')}-${dateStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 100);
    } catch (error) {
      console.error('PDF export error:', error);
      alert(`Failed to export PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const toggleUrlExpansion = (url: string) => {
    const newExpanded = new Set(expandedUrls);
    if (newExpanded.has(url)) {
      newExpanded.delete(url);
    } else {
      newExpanded.add(url);
    }
    setExpandedUrls(newExpanded);
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 90) return 'bg-green-100 border-green-300';
    if (score >= 70) return 'bg-yellow-100 border-yellow-300';
    return 'bg-red-100 border-red-300';
  };

  const compareScores = (reports: ScanReport[]) => {
    if (reports.length < 2) return null;
    const sorted = [...reports].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const latest = sorted[0];
    const previous = sorted[1];
    const scoreDiff = latest.score - previous.score;
    const issuesDiff = latest.totalIssues - previous.totalIssues;
    
    // Compare severity counts
    const latestCritical = latest.issuesBySeverity?.critical || 0;
    const previousCritical = previous.issuesBySeverity?.critical || 0;
    const criticalDiff = latestCritical - previousCritical;
    
    const latestHigh = latest.issuesBySeverity?.high || 0;
    const previousHigh = previous.issuesBySeverity?.high || 0;
    const highDiff = latestHigh - previousHigh;
    
    return { 
      scoreDiff, 
      issuesDiff, 
      criticalDiff, 
      highDiff,
      latest, 
      previous 
    };
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen gradient-hero flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading reports...</p>
        </div>
      </div>
    );
  }

  const urls = Object.keys(groupedReports).sort((a, b) => {
    const aLatest = groupedReports[a][0].timestamp;
    const bLatest = groupedReports[b][0].timestamp;
    return new Date(bLatest).getTime() - new Date(aLatest).getTime();
  });

  return (
    <div className="min-h-screen gradient-hero">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto max-w-[1360px] px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
              <FileText className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Scan Reports</span>
          </div>
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">
              <ArrowLeft className="w-4 h-4" />Back to Dashboard
            </button>
          )}
        </div>
      </header>

      <section className="pt-20 pb-12 px-4">
        <div className="container mx-auto max-w-[1360px]">
          {/* Title */}
          <div className="mb-6">
            <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-2">Accessibility Reports</h1>
            <p className="text-lg text-muted-foreground">View and download scan reports. Compare multiple scans to track improvements.</p>
          </div>

          {urls.length === 0 ? (
            <div className="bg-white rounded-xl shadow-md border border-gray-400 p-8 text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-foreground mb-1">No Reports Yet</h3>
              <p className="text-sm text-muted-foreground">Start scanning websites to generate your first accessibility report.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {urls.map((url) => {
                const urlReports = groupedReports[url];
                const isExpanded = expandedUrls.has(url);
                const hasMultiple = urlReports.length > 1;
                const comparison = compareScores(urlReports);
                const latestReport = urlReports[0];

                return (
                  <div key={url} className="bg-white rounded-xl shadow-md border border-gray-400 overflow-hidden">
                    {/* URL Header */}
                    <div className="p-4 border-b border-gray-400">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <Globe className="w-4 h-4 text-primary flex-shrink-0" />
                            <h3 className="text-base font-bold text-foreground break-all">{url}</h3>
                            {hasMultiple && (
                              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold flex-shrink-0">
                                {urlReports.length} scans
                              </span>
                            )}
                          </div>
                          {comparison && (
                            <div className="mt-2 space-y-1.5">
                              {/* Score Comparison */}
                              <div className={`flex items-center gap-2 px-2 py-1 rounded ${comparison.scoreDiff > 0 ? 'bg-green-50 text-green-700 border border-green-200' : comparison.scoreDiff < 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-gray-50 text-gray-700 border border-gray-200'}`}>
                                {comparison.scoreDiff > 0 ? (
                                  <><TrendingUp className="w-3.5 h-3.5" /><span className="text-xs font-semibold">Score +{comparison.scoreDiff}%</span></>
                                ) : comparison.scoreDiff < 0 ? (
                                  <><TrendingDown className="w-3.5 h-3.5" /><span className="text-xs font-semibold">Score {comparison.scoreDiff}%</span></>
                                ) : (
                                  <><Minus className="w-3.5 h-3.5" /><span className="text-xs font-semibold">Score unchanged</span></>
                                )}
                                <span className="text-xs text-muted-foreground ml-auto">({comparison.latest.score}% vs {comparison.previous.score}%)</span>
                              </div>
                              
                              {/* Issues Count Comparison */}
                              <div className="flex items-center gap-3 px-2 py-1 rounded bg-blue-50 border border-blue-200">
                                <FileText className="w-3.5 h-3.5 text-blue-600" />
                                <span className="text-xs font-semibold text-blue-700">Issues:</span>
                                <span className={`text-xs font-bold ${comparison.issuesDiff < 0 ? 'text-green-600' : comparison.issuesDiff > 0 ? 'text-red-600' : 'text-blue-700'}`}>
                                  {comparison.issuesDiff < 0 ? `↓${Math.abs(comparison.issuesDiff)}` : comparison.issuesDiff > 0 ? `↑+${comparison.issuesDiff}` : '='}
                                </span>
                                <span className="text-xs text-blue-600">({comparison.latest.totalIssues} vs {comparison.previous.totalIssues})</span>
                              </div>
                              
                              {/* Critical/High Issues Comparison */}
                              {(comparison.criticalDiff !== 0 || comparison.highDiff !== 0) && (
                                <div className="flex items-center gap-3 px-2 py-1 rounded bg-orange-50 border border-orange-200">
                                  {comparison.criticalDiff !== 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                                      <span className="text-xs font-semibold text-orange-700">Critical:</span>
                                      <span className={`text-xs font-bold ${comparison.criticalDiff < 0 ? 'text-green-600' : 'text-red-600'}`}>
                                        {comparison.criticalDiff < 0 ? `↓${Math.abs(comparison.criticalDiff)}` : `↑+${comparison.criticalDiff}`}
                                      </span>
                                    </div>
                                  )}
                                  {comparison.highDiff !== 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />
                                      <span className="text-xs font-semibold text-orange-700">High:</span>
                                      <span className={`text-xs font-bold ${comparison.highDiff < 0 ? 'text-green-600' : 'text-red-600'}`}>
                                        {comparison.highDiff < 0 ? `↓${Math.abs(comparison.highDiff)}` : `↑+${comparison.highDiff}`}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        {hasMultiple && (
                          <button
                            onClick={() => toggleUrlExpansion(url)}
                            className="px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 rounded-lg transition-colors whitespace-nowrap flex-shrink-0"
                          >
                            {isExpanded ? 'Latest Only' : 'Show All'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Reports List */}
                    <div className="divide-y divide-gray-400">
                      {(isExpanded ? urlReports : [latestReport]).map((report, index) => {
                        const isLatest = index === 0;
                        return (
                          <div key={report.id} className={`p-4 ${isLatest ? 'bg-primary/5' : ''}`}>
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                  <Clock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                                  <span className="text-xs text-muted-foreground">{formatDate(report.timestamp)}</span>
                                  {isLatest && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold">Latest</span>
                                  )}
                                </div>

                                {/* Compact Summary */}
                                <div className="flex items-center gap-3 flex-wrap">
                                  <div className={`px-3 py-1.5 rounded-lg border ${getScoreBgColor(report.score)}`}>
                                    <div className="text-xs font-semibold text-muted-foreground mb-0.5">Score</div>
                                    <div className={`text-lg font-bold ${getScoreColor(report.score)}`}>{report.score}%</div>
                                  </div>
                                  <div className="px-3 py-1.5 rounded-lg border border-gray-400 bg-gray-50">
                                    <div className="text-xs font-semibold text-muted-foreground mb-0.5">Issues</div>
                                    <div className="text-lg font-bold text-foreground">{report.totalIssues}</div>
                                  </div>
                                  {/* Severity badges */}
                                  {report.issuesBySeverity && (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {Object.entries(report.issuesBySeverity).map(([severity, count]) => (
                                        count > 0 && (
                                          <div key={severity} className="px-2 py-0.5 rounded bg-gray-100">
                                            <span className="text-xs font-semibold text-foreground capitalize">{severity}:</span>
                                            <span className="text-xs font-bold text-foreground ml-1">{count}</span>
                                          </div>
                                        )
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <button
                                onClick={() => handleDownloadPDF(report)}
                                className="px-3 py-1.5 gradient-primary text-primary-foreground rounded-lg font-semibold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
                              >
                                <Download className="w-3.5 h-3.5" />PDF
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

