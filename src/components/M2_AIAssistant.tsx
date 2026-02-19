import { useState } from 'react';
import { ArrowLeft, Wand2, Copy, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { User } from '../services/api';

const API_BASE = 'http://localhost:8000';

// Simple Markdown renderer
function renderMarkdown(text: string): string {
  if (!text) return '';
  
  const lines = text.split('\n');
  let html = '';
  let inList = false;
  let listType = '';
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) {
      if (inList) {
        html += `</${listType}>\n`;
        inList = false;
      }
      html += '<br>';
      continue;
    }
    
    // Escape HTML
    line = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Headings
    if (line.match(/^### /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h3 class="text-lg font-bold mt-4 mb-2">${line.substring(4)}</h3>\n`;
    } else if (line.match(/^## /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h2 class="text-xl font-bold mt-5 mb-3">${line.substring(3)}</h2>\n`;
    } else if (line.match(/^# /)) {
      if (inList) { html += `</${listType}>\n`; inList = false; }
      html += `<h1 class="text-2xl font-bold mt-6 mb-4">${line.substring(2)}</h1>\n`;
    }
    // Unordered lists
    else if (line.match(/^[\*\-\+] /)) {
      if (!inList || listType !== 'ul') {
        if (inList) html += `</${listType}>\n`;
        html += '<ul class="list-disc ml-6 my-2">\n';
        inList = true;
        listType = 'ul';
      }
      const content = line.replace(/^[\*\-\+] /, '');
      html += `<li class="mb-1">${content}</li>\n`;
    }
    // Ordered lists
    else if (line.match(/^\d+\. /)) {
      if (!inList || listType !== 'ol') {
        if (inList) html += `</${listType}>\n`;
        html += '<ol class="list-decimal ml-6 my-2">\n';
        inList = true;
        listType = 'ol';
      }
      const content = line.replace(/^\d+\. /, '');
      html += `<li class="mb-1">${content}</li>\n`;
    }
    // Regular paragraph
    else {
      if (inList) {
        html += `</${listType}>\n`;
        inList = false;
      }
      html += `<p class="mb-3">${line}</p>\n`;
    }
  }
  
  if (inList) html += `</${listType}>\n`;
  
  // Process bold and italic
  html = html.replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
  html = html.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em>$1</em>');
  
  return html;
}

type AIMode =
  | 'simplified_language'
  | 'enhanced_readability'
  | 'cognitive_load_reduction'
  | 'distraction_reduced_focus'
  | 'visual_comfort_clarity';

const MODE_DETAILS: Record<AIMode, { label: string; goal: string; summary: string }> = {
  simplified_language: {
    label: 'Simplified Language Mode',
    goal: 'Replace difficult vocabulary or jargon with simpler wording.',
    summary: 'Short, familiar words and clear phrasing without losing meaning.'
  },
  enhanced_readability: {
    label: 'Enhanced Readability Mode',
    goal: 'Shorten long or complex sentences for easy reading.',
    summary: 'Breaks dense paragraphs into shorter sentences and clean flow.'
  },
  cognitive_load_reduction: {
    label: 'Cognitive Load Reduction Mode',
    goal: 'Remove unnecessary details and focus on key ideas.',
    summary: 'Prioritizes essential points and reduces mental effort.'
  },
  distraction_reduced_focus: {
    label: 'Distraction-Reduced Focus Mode',
    goal: 'Improve structure and formatting for calm scanning.',
    summary: 'Adds headings, bullets, and spacing for focused reading.'
  },
  visual_comfort_clarity: {
    label: 'Visual Comfort & Clarity Mode',
    goal: 'Improve visual readability with spacing and layout cues.',
    summary: 'Comfortable line length, spacing, and visual rhythm.'
  }
};

const MODE_ORDER: AIMode[] = [
  'simplified_language',
  'enhanced_readability',
  'cognitive_load_reduction',
  'distraction_reduced_focus',
  'visual_comfort_clarity'
];

interface M2_AIAssistantProps {
  onBack?: () => void;
  user?: User;
}

export function M2_AIAssistant({ onBack, user }: M2_AIAssistantProps = {}) {
  const [selectedMode, setSelectedMode] = useState<AIMode>('enhanced_readability');
  const [originalText, setOriginalText] = useState('');
  const [rewrittenText, setRewrittenText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [originalScore, setOriginalScore] = useState<number | null>(null);
  const [newScore, setNewScore] = useState<number | null>(null);
  const [improvementPercent, setImprovementPercent] = useState<number | null>(null);

  const handleRewrite = async () => {
    if (!originalText.trim()) {
      setError('Please add text before rewriting.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    setRewrittenText('');
    setOriginalScore(null);
    setNewScore(null);
    setImprovementPercent(null);

    try {
      const response = await fetch(`${API_BASE}/ai/rewrite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: originalText,
          mode: selectedMode,
          user_id: user?.user_id
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to rewrite text');
      }

      const data = await response.json();
      setRewrittenText(data.rewritten || '');
      setOriginalScore(typeof data.original_score === 'number' ? data.original_score : null);
      setNewScore(typeof data.new_score === 'number' ? data.new_score : null);
      setImprovementPercent(typeof data.improvement_percent === 'number' ? data.improvement_percent : null);
      setSuccessMessage('Rewritten text generated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rewrite text. Check backend setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSuccessMessage('Copied to clipboard.');
      setTimeout(() => setSuccessMessage(null), 2000);
    } catch (err) {
      setError('Failed to copy text. Please try again.');
    }
  };

  const handleReset = () => {
    setOriginalText('');
    setRewrittenText('');
    setError(null);
    setSuccessMessage(null);
    setOriginalScore(null);
    setNewScore(null);
    setImprovementPercent(null);
  };

  return (
    <div className="min-h-screen gradient-hero">
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto max-w-[1360px] px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
              <Wand2 className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">AI Website Accessibility Assistant</span>
          </div>
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">
              <ArrowLeft className="w-4 h-4" />Back to Dashboard
            </button>
          )}
        </div>
      </header>

      <section className="pt-24 pb-20 px-4">
        <div className="container mx-auto max-w-[1360px] space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-start gap-6 -my-3">
            <div className="min-w-0 lg:max-w-xl space-y-4">
              <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-4">
                Usability-Focused AI Text Transformation
              </h1>
              <div className="flex flex-col sm:flex-row items-start gap-1">
                <div className="flex flex-col gap-1.5 text-sm">
                  <span className="px-3 py-1.5 bg-primary/10 rounded-full text-foreground font-medium w-fit">✓ Live Web Selection</span>
                  <span className="px-3 py-1.5 bg-primary/10 rounded-full text-foreground font-medium w-fit">✓ Multi-Mode Profiles</span>
                  <span className="px-3 py-1.5 bg-primary/10 rounded-full text-foreground font-medium w-fit">✓ Human-Centered Output</span>
                  <img src="/ai_image.png" alt="" className="max-h-48 w-auto object-contain block -mt-0.5 rounded-3xl" />
                </div>
                <img src="/ai_image.png" alt="" className="max-h-80 md:max-h-[22rem] w-auto object-contain block flex-shrink-0 -mt-16 rounded-3xl" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-5 space-y-4">
                <h2 className="text-xl font-bold text-foreground">Usability Enhancement Modes</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                  {MODE_ORDER.map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setSelectedMode(mode)}
                      className={`text-left p-4 rounded-xl border-2 transition-all ${
                        selectedMode === mode
                          ? 'border-primary bg-primary/5 shadow-md'
                          : 'border-gray-200 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-sm text-foreground">{MODE_DETAILS[mode].label}</span>
                        {selectedMode === mode && (
                          <span className="text-sm font-semibold text-primary">✓</span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{MODE_DETAILS[mode].summary}</p>
                    </button>
                  ))}
                  <div className="text-left p-4 rounded-xl border-2 border-gray-200 bg-gray-50/50 cursor-default">
                    <span className="font-semibold text-sm text-foreground block mb-0.5">Use via browser extension</span>
                    <p className="text-sm text-muted-foreground mt-1">
                      Select text on any live website using the browser extension. The assistant generates a preview overlay
                      so users can review and optionally apply the rewritten version.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-[1.2fr_1fr] gap-6">
            <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-foreground">Original Text</h2>
                {originalText && (
                  <button onClick={() => handleCopy(originalText)} className="text-xs px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded text-gray-700 font-semibold transition-colors">
                    Copy
                  </button>
                )}
              </div>
              <textarea
                value={originalText}
                onChange={(e) => setOriginalText(e.target.value)}
                placeholder="Paste or type text from any website..."
                className="w-full h-72 px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary resize-none text-foreground"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleRewrite}
                  disabled={loading || !originalText.trim()}
                  className="flex-1 px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Rewriting...' : 'Generate Accessible Version'}
                </button>
                <button
                  onClick={handleReset}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-300 transition-colors flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />Reset
                </button>
              </div>
              {error && (
                <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                  <AlertCircle className="w-4 h-4 mt-0.5" />{error}
                </div>
              )}
              {successMessage && (
                <div className="flex items-start gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl p-3">
                  <CheckCircle2 className="w-4 h-4 mt-0.5" />{successMessage}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-foreground">Accessibility-Optimized Output</h2>
                {rewrittenText && (
                  <button onClick={() => handleCopy(rewrittenText)} className="text-xs px-3 py-1 bg-green-100 hover:bg-green-200 rounded text-green-700 font-semibold transition-colors flex items-center gap-1">
                    <Copy className="w-3 h-3" />Copy
                  </button>
                )}
              </div>
              <div className="min-h-[240px] max-h-[600px] overflow-y-auto border border-gray-200 rounded-xl bg-gray-50 p-4 text-sm text-foreground leading-relaxed">
                {(originalScore !== null || newScore !== null || improvementPercent !== null) && (
                  <div className="mb-3 p-3 rounded-xl border bg-white flex items-center justify-between gap-4">
                    <div className="text-sm">
                      <div className="font-semibold">Usability Optimization Score</div>
                      <div className="mt-1"><strong>Original:</strong> {originalScore ?? '—'}</div>
                      <div><strong>Rewritten:</strong> {newScore ?? '—'}</div>
                    </div>
                    <div className="text-sm text-right">
                      <div style={{ color: (improvementPercent ?? 0) > 0 ? 'green' : 'red' }}>
                        <strong>Improvement (%):</strong> {improvementPercent ?? 0}%
                      </div>
                    </div>
                  </div>
                )}
                {rewrittenText ? (
                  <div 
                    className="prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(rewrittenText) }}
                  />
                ) : (
                  <div className="text-muted-foreground italic">
                    {loading ? 'Generating rewrite...' : 'Your rewritten text will appear here.'}
                  </div>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Mode applied: <span className="font-semibold text-foreground">{MODE_DETAILS[selectedMode].label}</span>
              </p>
            </div>
          </div>

          <p className="w-full max-w-5xl mx-auto text-base text-muted-foreground text-center px-4 py-0 -mt-6">
            Automatically rewrite, reformat, or restyle text for clarity and comfort. These modes improve accessibility and are optimized using WCAG writing standards and plain-language corpora along with the data collected by real users.
          </p>
        </div>
      </section>
    </div>
  );
}
