import { useState, useRef, useEffect } from 'react';
import { Globe, BookOpen, X, ArrowLeft, Info, LayoutGrid, Split } from 'lucide-react';
// Add global styles for motion sensitivity
if (typeof document !== 'undefined') {
  const styleId = 'accessease-motion-sensitivity-global';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      /* Motion sensitivity - disable animations globally when class is present */
      body.accessease-reduced-motion *,
      body.accessease-reduced-motion *::before,
      body.accessease-reduced-motion *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    `;
    document.head.appendChild(style);
  }
}
type ConditionCategory = 'color' | 'clarity' | 'reading' | 'motion';

interface Condition {
  id: string;
  name: string;
  category: ConditionCategory;
  description: string;
  learnContent: {
    explainer: string;
    checklist: string[];
  };
}

const conditions: Condition[] = [
  // Color & Visibility
  { 
    id: 'protanopia', 
    name: 'Red color difference', 
    category: 'color', 
    description: 'Red color blindness simulation', 
    learnContent: { 
      explainer: 'Protanopia is a form of color vision deficiency where individuals cannot distinguish red colors, affecting approximately 1% of males. Users with protanopia see red colors as grayish or desaturated, and red and green colors appear very similar, making it difficult to differentiate between them. This creates barriers when websites rely on color alone to convey information. This simulation uses RGB-based approximation matrices for educational purposes. Note: Individual experiences may vary.', 
      checklist: [
        'Never use color alone to convey information',
        'Use color + text/icons together for important elements',
        'Ensure 4.5:1 contrast ratio (WCAG AA standard)',
        'Test with color blindness simulators during design',
        'Provide alternative indicators (shapes, patterns, labels)',
        'Use high contrast between adjacent colors'
      ] 
    } 
  },
  { 
    id: 'deuteranopia', 
    name: 'Green color difference', 
    category: 'color', 
    description: 'Green color blindness simulation', 
    learnContent: { 
      explainer: 'Deuteranopia is a form of color vision deficiency where individuals cannot distinguish green colors, affecting approximately 1% of males. Similar to protanopia, red and green appear very similar, often appearing as muted or yellowish tones. This is the most common form of color blindness. This creates significant barriers when websites use red-green color coding to convey important information. This simulation uses RGB-based approximation matrices for educational purposes. Note: Individual experiences may vary.', 
      checklist: [
        'Avoid red-green color coding alone',
        'Use patterns or shapes with colors',
        'Provide text labels for color-coded items',
        'Test color combinations with simulators',
        'Ensure sufficient contrast between colors',
        'Consider deuteranopia when designing color schemes'
      ] 
    } 
  },
  { 
    id: 'tritanopia', 
    name: 'Blue color difference', 
    category: 'color', 
    description: 'Blue color blindness simulation', 
    learnContent: { 
      explainer: 'Tritanopia is a rare form of color vision deficiency where individuals cannot distinguish blue and yellow colors, affecting approximately 0.003% of the population. Users with tritanopia see blues as greenish-reddish, and the overall color spectrum shifts toward pink/red/green tones. This makes blue-yellow color combinations difficult to distinguish, creating accessibility barriers. This simulation uses RGB-based approximation matrices for educational purposes. Note: Individual experiences may vary.', 
      checklist: [
        'Avoid blue-yellow color combinations alone',
        'Use high contrast for important elements',
        'Test color combinations thoroughly',
        'Provide alternative visual indicators',
        'Consider tritanopia in comprehensive accessibility testing',
        'Use text labels alongside color coding'
      ] 
    } 
  },
  { id: 'low-contrast', name: 'Low Contrast Sensitivity', category: 'clarity', description: 'Shows how reduced contrast affects visibility', learnContent: { explainer: 'When contrast is reduced, it becomes harder to distinguish between similar colors and shades. Low contrast creates significant reading barriers, especially in poor lighting conditions or for people with vision impairments. Text and UI elements become difficult to see and interact with, making navigation and reading frustrating.', checklist: ['Maintain WCAG AA contrast (4.5:1)', 'Use bold text for better visibility', 'Avoid light gray text on white backgrounds', 'Test contrast in various lighting conditions'] } },
  
  // Clarity & Focus
  { id: 'blur', name: 'Visual Blur', category: 'clarity', description: 'Shows how blurred vision affects readability', learnContent: { explainer: 'Blurred vision makes text and elements hard to read and recognize. This is common in various vision conditions, including myopia, hyperopia, astigmatism, and age-related vision changes. Blurred text requires extra effort to decipher, causes eye strain, and significantly slows down reading and navigation.', checklist: ['Use larger font sizes (16px+)', 'Increase spacing between elements', 'Use clear, simple fonts', 'Test readability with blur filters'] } },
  // Reading Comfort
  { 
    id: 'reading_difficulty', 
    name: 'Reading Difficulty', 
    category: 'reading', 
    description: 'Simulates difficulty distinguishing letters and reading text', 
    learnContent: { 
      explainer: 'This simulation shows how text appears when letters are cramped together and hard to distinguish. People with reading difficulties struggle with similar-looking letters (like b/d, p/q) when spacing is tight. Cramped text makes words blend together, causes letters to appear to swap positions, and significantly increases reading time and cognitive load. This demonstrates the daily challenge faced by people with reading difficulties.', 
      checklist: [
        'Use 1.5x line height minimum (WCAG 2.1)',
        'Increase letter spacing (0.12em minimum)',
        'Use clear, sans-serif fonts',
        'Limit line length to 80 characters',
        'Provide adequate word spacing',
        'Test with reading difficulty enabled to understand the challenge'
      ] 
    } 
  },
  { id: 'small-text', name: 'Small Text', category: 'reading', description: 'Shows the challenge of reading small text', learnContent: { explainer: 'Small text (12px or smaller) makes everything difficult to read. It causes eye strain, requires users to squint or zoom, and creates barriers for people with vision impairments, especially on mobile devices or in poor lighting conditions. This demonstrates the frustration of trying to read tiny text and the physical discomfort it causes.', checklist: ['Use minimum 16px font size', 'Allow text zoom up to 200%', 'Use relative units (em, rem)', 'Test readability on mobile devices'] } },
  
  // Motion & Stability
  { 
    id: 'reduced-motion', 
    name: 'Motion Sensitivity', 
    category: 'motion', 
    description: 'Shows how animations cause discomfort and disorientation', 
    learnContent: { 
      explainer: 'Motion sensitivity affects people with vestibular disorders, migraines, or inner ear conditions. When this condition is enabled, animations remain ACTIVE to show how constant motion, auto-scrolling content, parallax effects, and transitions can cause dizziness, nausea, vertigo, loss of balance, headaches, and difficulty concentrating. This demonstrates the physical discomfort and disorientation that people with motion sensitivity experience when navigating websites with excessive animations.', 
      checklist: [
        'Use prefers-reduced-motion media query in CSS',
        'Provide static alternatives to all animations',
        'Avoid auto-playing videos and auto-scrolling content',
        'Let users control any motion (pause buttons, user-initiated scrolling)',
        'Test with motion sensitivity enabled to see the problem',
        'Keep animations subtle and brief if necessary',
        'Never use motion as the only way to convey information',
        'Test with motion sensitivity enabled to understand the impact'
      ] 
    } 
  },
];

const categoryLabels: Record<ConditionCategory, string> = {
  color: 'Color & Visibility',
  clarity: 'Clarity & Focus',
  reading: 'Reading Comfort',
  motion: 'Motion & Stability',
};

interface M4_SimulatorProps {
  onBack?: () => void;
  onNavigateToLearning?: (conditionId?: string) => void;
}

export function M4_Simulator({ onBack, onNavigateToLearning }: M4_SimulatorProps = {}) {
  const [url, setUrl] = useState('');
  const [loadedUrl, setLoadedUrl] = useState('');
  const [activeConditions, setActiveConditions] = useState<Set<string>>(new Set());
  
  // Listen for messages from iframe (demo page)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'navigateToLearning') {
        if (onNavigateToLearning) {
          onNavigateToLearning(); // Navigate directly to learning page
        } else if (onBack) {
          onBack(); // Fallback to dashboard
        }
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onBack, onNavigateToLearning]);
  const [selectedCondition, setSelectedCondition] = useState<Condition | null>(null);
  const [showLearn, setShowLearn] = useState(false);
  const [isCrossOrigin, setIsCrossOrigin] = useState(false);
  const [colorBlindnessWarning, setColorBlindnessWarning] = useState<string | null>(null);
  const [showCorsModal, setShowCorsModal] = useState(false);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [comparisonMode, setComparisonMode] = useState<'single' | 'side-by-side'>('single');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const normalIframeRef = useRef<HTMLIFrameElement>(null);

  const toggleCondition = (id: string) => {
    const isColorBlindness = ['protanopia', 'deuteranopia', 'tritanopia'].includes(id);
    const hasOtherColorBlindness = isColorBlindness && 
      Array.from(activeConditions).some(cId => 
        cId !== id && ['protanopia', 'deuteranopia', 'tritanopia'].includes(cId)
      );
    
    // If trying to enable a color blindness condition while another is active
    if (isColorBlindness && !activeConditions.has(id) && hasOtherColorBlindness) {
      setColorBlindnessWarning('Only one color blindness condition can be active at a time. Please disable the current one first.');
      setTimeout(() => setColorBlindnessWarning(null), 4000);
      return;
    }
    
    const newSet = new Set(activeConditions);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      // If enabling a color blindness condition, remove all other color blindness conditions
      if (isColorBlindness) {
        ['protanopia', 'deuteranopia', 'tritanopia'].forEach(cbId => {
          if (cbId !== id) newSet.delete(cbId);
        });
      }
      newSet.add(id);
    }
    setActiveConditions(newSet);
    setColorBlindnessWarning(null);
    
    // Check if we need to show CORS modal
    const corsRequiredConditions = ['reading_difficulty', 'small-text', 'reduced-motion'];
    const isCorsRequired = corsRequiredConditions.includes(id);
    if (isCorsRequired && isCrossOrigin && loadedUrl && newSet.has(id)) {
      setShowCorsModal(true);
    }
  };

  // - Based on common RGB approximation matrices used in web accessibility tools
  // - True color blindness simulation requires LMS color space conversion  (Brettel et al. 1997, Machado et al. 2009)
  // - Protanopia (red-blind): ~1% of males - Deuteranopia (green-blind): ~1% of males   - Tritanopia (blue-blind): ~0.003% of population (very rare)
  // Matrix format: 4 rows × 5 columns (R, G, B, A, offset) = 20 values
  const colorBlindnessMatrices = {
    protanopia: '0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0',
    deuteranopia: '0.625 0.375 0 0 0 0.7 0.3 0 0 0 0 0.3 0.7 0 0 0 0 0 1 0',
    tritanopia: '0.95 0.05 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0',
  };

  const getFilterStyle = (): React.CSSProperties => {
    const filters: string[] = [];
    
    // Color blindness filters (only one can be active at a time for accuracy)
    if (activeConditions.has('protanopia')) {
      filters.push('url(#protanopia-filter)');
    } else if (activeConditions.has('deuteranopia')) {
      filters.push('url(#deuteranopia-filter)');
    } else if (activeConditions.has('tritanopia')) {
      filters.push('url(#tritanopia-filter)');
    }
    
    // Other visual filters (can be combined)
    if (activeConditions.has('low-contrast')) {
      filters.push('contrast(0.5)'); // 50% contrast reduction - simulates low contrast sensitivity
    }
    if (activeConditions.has('blur')) {
      filters.push('blur(2px)'); // 2px blur - simulates visual acuity issues
    }
    
    return {
      filter: filters.length > 0 ? filters.join(' ') : 'none',
      width: '100%',
      height: '100%',
    };
  };

  const injectStyles = () => {
    if (!iframeRef.current || !loadedUrl) return;
    
    let iframeDoc: Document | null = null;
    
    try {
      const iframe = iframeRef.current;
      iframeDoc = iframe.contentDocument || iframe.contentWindow?.document || null;
    } catch (e) {
      // Cross-origin iframe - CSS injection not possible
      setIsCrossOrigin(true);
      console.log('[AccessEase] Cross-origin iframe detected - CSS injection limited');
      return;
    }

    if (!iframeDoc || !iframeDoc.body) {
      // If we can't access the document, it's cross-origin
      setIsCrossOrigin(true);
      return;
    }
    // Same-origin iframe - can inject CSS Double-check by comparing origins
    try {
      const iframeOrigin = new URL(loadedUrl).origin;
      const currentOrigin = window.location.origin;
      if (iframeOrigin !== currentOrigin) {
        setIsCrossOrigin(true);
        return;
      }
      setIsCrossOrigin(false);
    } catch (e) {
      setIsCrossOrigin(true);
      return;
    }
    
    let styleEl = iframeDoc.getElementById('accessease-simulator-styles');
    if (!styleEl) {
      styleEl = iframeDoc.createElement('style');
      styleEl.id = 'accessease-simulator-styles';
      iframeDoc.head.appendChild(styleEl);
    }
    
      let css = '';
      
      // Small text - reduce font size to simulate difficulty reading small text
      if (activeConditions.has('small-text')) {
        css += `
          body, body *, p, span, div, h1, h2, h3, h4, h5, h6, a, button, input, textarea, select, li, td, th {
            font-size: 12px !important;
            line-height: 1.4 !important;
          }
        `;
      }
      
      // Reading difficulty (dyslexia) 
      if (activeConditions.has('reading_difficulty')) {
        css += `
          body, body *, p, span, div, h1, h2, h3, h4, h5, h6, a, button, input, textarea, select, li, td, th {
            letter-spacing: -0.02em !important;  /* Reduced spacing - makes letters harder to distinguish */
            word-spacing: 0em !important;        /* Cramped words */
            line-height: 1.2 !important;         /* Tight line spacing */
            font-weight: normal !important;       /* Less distinction between letters */
          }
        `;
      }
      
      // Motion sensitivity - ENABLE animations to show the problem
      if (activeConditions.has('reduced-motion')) {
        // Add class to body to enable animations
        if (iframeDoc.body) {
          iframeDoc.body.classList.add('motion-sensitivity-active');
        }
        css += `
          /* Override default disabled animations - enable them to show the challenge */
          body.motion-sensitivity-active .animated-box {
            animation: bounce 2s infinite !important;
          }
          body.motion-sensitivity-active .spinning-box {
            animation: spin 3s linear infinite !important;
          }
          body.motion-sensitivity-active .sliding-text-content {
            animation: slide 10s linear infinite !important;
          }
          body.motion-sensitivity-active .parallax-bg {
            animation: parallaxMove 5s linear infinite !important;
          }
          body.motion-sensitivity-active .auto-scroll-content {
            animation: scrollContent 8s linear infinite !important;
          }
          body.motion-sensitivity-active .hover-card {
            transition: all 0.5s ease !important;
          }
          body.motion-sensitivity-active h1 {
            animation: fadeIn 1s ease-in !important;
          }
        `;
      } else {
        // Remove class when condition is disabled - animations will be disabled by default CSS
        if (iframeDoc.body) {
          iframeDoc.body.classList.remove('motion-sensitivity-active');
        }
      }
      styleEl.textContent = css;
  };
  // Motion sensitivity - show visual indicator of discomfort
  // Inject styles when iframe loads or conditions change
  useEffect(() => {
    if (!loadedUrl || !iframeRef.current) return;
    
    const iframe = iframeRef.current;
    const handleLoad = () => {
      // Check CORS and inject styles
      setTimeout(() => {
        // First check if we can access the iframe document
        try {
          const doc = iframe.contentDocument || iframe.contentWindow?.document;
          if (!doc) {
            setIsCrossOrigin(true);
            return;
          }
          // If we can access it, verify origin
          const iframeOrigin = new URL(loadedUrl).origin;
          const currentOrigin = window.location.origin;
          setIsCrossOrigin(iframeOrigin !== currentOrigin);
        } catch (e) {
          setIsCrossOrigin(true);
        }
        injectStyles();
      }, 100);
    };
    // If iframe is already loaded, check immediately
    try {
      if (iframe.contentDocument?.readyState === 'complete') {
        handleLoad();
      } else {
        iframe.addEventListener('load', handleLoad);
      }
    } catch (e) {
      // Can't access - definitely cross-origin
      setIsCrossOrigin(true);
    }
    // Also inject when conditions change (for already loaded iframe)
    const timeoutId = setTimeout(() => {      // Use a small delay to ensure iframe is ready
      try {
        if (iframe.contentDocument?.readyState === 'complete') {
          injectStyles();
        }
      } catch (e) {
        setIsCrossOrigin(true);
      }
    }, 50);
    
    return () => {
      iframe.removeEventListener('load', handleLoad);
      clearTimeout(timeoutId);
    };
  }, [loadedUrl, activeConditions]);

  const categories: ConditionCategory[] = ['color', 'clarity', 'reading', 'motion'];
  const groupedConditions = categories.map(cat => ({
    category: cat,
    label: categoryLabels[cat],
    items: conditions.filter(c => c.category === cat),
  }));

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
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors" >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </button>
          )}
        </div>
      </header>

      <section className="pt-20 pb-16 px-4">
        <div className="container mx-auto max-w-[1360px]">
          {/* Title + image */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-6">
            <div className="min-w-0">
              <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3">
                Usability Simulator
              </h1>
              <p className="text-lg text-muted-foreground max-w-3xl">
                Preview websites under real-world usability conditions to understand accessibility challenges
              </p>
              {/* Color Blindness Warning */}
            {colorBlindnessWarning && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 max-w-3xl mt-4 animate-slide-up">
                <p className="text-sm text-orange-800 flex items-center gap-2">
                  <strong>ℹ️ Note:</strong> {colorBlindnessWarning}
                </p>
              </div>
            )}
            </div>
          </div>

          {/* URL + Modes side by side, content vertically stacked */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-4 mb-4">
          {/* URL Input */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-4 flex flex-col gap-3">
            <label className="block text-sm font-medium text-foreground">Website URL</label>
            <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || !url) return;
                    const fullUrl = url.startsWith('http') ? url : `https://${url}`;
                    setLoadedUrl(fullUrl);
                    try {
                      const urlObj = new URL(fullUrl);
                      setIsCrossOrigin(urlObj.origin !== window.location.origin);
                    } catch (err) {
                      setIsCrossOrigin(true);
                    }
                  }}
                  placeholder="https://example.com"
                  className="w-full px-3 py-1.5 text-sm border-2 border-gray-400 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground"
                />
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (url) {
                    const fullUrl = url.startsWith('http') ? url : `https://${url}`;
                    setLoadedUrl(fullUrl);
                    try {
                      const urlObj = new URL(fullUrl);
                      const currentOrigin = window.location.origin;
                      setIsCrossOrigin(urlObj.origin !== currentOrigin);
                    } catch (e) {
                      setIsCrossOrigin(true);
                    }
                  }
                }}
                className="px-4 py-1.5 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all whitespace-nowrap">
                Load
              </button>
              <button
                onClick={() => {
                  const demoUrl = `${window.location.origin}/demo.html`;
                  setLoadedUrl(demoUrl);
                  setIsCrossOrigin(false);
                }}
                className="px-4 py-1.5 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all whitespace-nowrap">
                Load Demo Page
              </button>
              <button
                onClick={() => setComparisonMode(comparisonMode === 'single' ? 'side-by-side' : 'single')}
                className="px-4 py-1.5 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all whitespace-nowrap flex items-center gap-2"
                title={comparisonMode === 'single' ? 'Switch to side-by-side view' : 'Switch to single view'}>
                {comparisonMode === 'side-by-side' ? <LayoutGrid className="w-4 h-4" /> : <Split className="w-4 h-4" />}
                {comparisonMode === 'side-by-side' ? 'Single View' : 'Side-by-Side'}
              </button>
            </div>
            <button onClick={() => setShowDisclaimerModal(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-xl text-sm font-medium text-foreground transition-colors whitespace-nowrap w-fit mt-3">
              <Info className="w-4 h-4" />
              Educational Tool - Important Disclaimers
            </button>
          </div>
          {/* Conditions - Accessibility Modes */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-400 p-4 flex flex-col gap-4">
            <div className="flex flex-col gap-4">
              {/* First Row */}
              <div className="flex items-center gap-3 flex-wrap">
                {groupedConditions.filter(g => g.category === 'color').map((group) => (
                  <div key={group.category} className="flex items-center gap-3 flex-shrink-0">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      {group.label}:
                    </h4>
                    <div className="flex items-center gap-3">
                      {group.items.map((condition) => {
                      const isColorBlindness = ['protanopia', 'deuteranopia', 'tritanopia'].includes(condition.id);
                      const hasOtherColorBlindness = isColorBlindness && 
                        Array.from(activeConditions).some(id => 
                          id !== condition.id && ['protanopia', 'deuteranopia', 'tritanopia'].includes(id)
                        );
                      const isActive = activeConditions.has(condition.id);
                      const isDisabled = isColorBlindness && hasOtherColorBlindness && !isActive;
                      
                      return (
                        <div
                          key={condition.id}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 transition-all whitespace-nowrap ${
                            isActive  ? 'border-primary bg-primary/5' : isDisabled ? 'border-gray-400 bg-gray-50 opacity-60'  : 'border-gray-400 hover:border-gray-500'   }`}  >
                          <div className="flex flex-col items-center gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleCondition(condition.id);
                              }}
                              disabled={isDisabled}
                              className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2`}
                              style={{
                                filter: 'none !important',
                                backgroundColor: isActive ? '#4f46e5' : isDisabled ? '#e5e7eb' : '#9ca3af',
                                border: isActive ? '1px solid #4338ca' : isDisabled ? '1px solid #d1d5db' : '1px solid #6b7280',
                                position: 'relative',
                                isolation: 'isolate',
                                opacity: isDisabled ? 0.5 : 1,
                                cursor: isDisabled ? 'not-allowed' : 'pointer'
                              }}
                              aria-label={`Toggle ${condition.name}`}
                              title={isDisabled ? 'Only one color blindness condition can be active at a time' : undefined} >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}
                                style={{
                                  filter: 'none !important',
                                  transform: isActive ? 'translateX(16px)' : 'translateX(2px)',
                                  border: '1px solid #9ca3af',
                                  isolation: 'isolate'
                                }}  />
                            </button>
                          </div>
                          <span className={`text-sm font-medium ${
                            isDisabled ? 'text-muted-foreground' : 'text-foreground'
                          }`}>
                            {condition.name}
                          </span>
                          <button onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCondition(condition);
                              setShowLearn(true);   }}
                            className="p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                            aria-label={`Learn about ${condition.name}`}  title="Learn more">  <Info className="w-4 h-4" />  </button>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                ))}
              </div>
              {/* Second Row: Clarity, Reading, Motion + image */}
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="flex items-center gap-4 flex-wrap flex-1 min-w-0">
                {groupedConditions.filter(g => g.category === 'clarity' || g.category === 'motion' || g.category === 'reading').map((group) => (
                  <div key={group.category} className="flex items-center gap-3 flex-shrink-0">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      {group.label}:
                    </h4>
                    <div className="flex items-center gap-3">
                      {group.items.map((condition) => {
                        const isColorBlindness = ['protanopia', 'deuteranopia', 'tritanopia'].includes(condition.id);
                        const hasOtherColorBlindness = isColorBlindness && 
                          Array.from(activeConditions).some(id => 
                            id !== condition.id && ['protanopia', 'deuteranopia', 'tritanopia'].includes(id)
                          );
                        const isActive = activeConditions.has(condition.id);
                        const isDisabled = isColorBlindness && hasOtherColorBlindness && !isActive;
                        
                        return (
                          <div
                            key={condition.id}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 transition-all whitespace-nowrap ${
                              isActive  ? 'border-primary bg-primary/5'  : isDisabled  ? 'border-gray-400 bg-gray-50 opacity-60'  : 'border-gray-400 hover:border-gray-500' }`} >
                            <div className="flex flex-col items-center gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCondition(condition.id);
                                }}
                                disabled={isDisabled}
                                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2`}
                                style={{
                                  filter: 'none !important',
                                  backgroundColor: isActive ? '#4f46e5' : isDisabled ? '#e5e7eb' : '#9ca3af',
                                  border: isActive ? '1px solid #4338ca' : isDisabled ? '1px solid #d1d5db' : '1px solid #6b7280',
                                  position: 'relative',
                                  isolation: 'isolate',
                                  opacity: isDisabled ? 0.5 : 1,
                                  cursor: isDisabled ? 'not-allowed' : 'pointer'
                                }}
                                aria-label={`Toggle ${condition.name}`}
                                title={isDisabled ? 'Only one color blindness condition can be active at a time' : undefined}>
                                <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}
                                  style={{
                                    filter: 'none !important',
                                    transform: isActive ? 'translateX(16px)' : 'translateX(2px)',
                                    border: '1px solid #9ca3af',
                                    isolation: 'isolate'}} />
                              </button>
                            </div>
                            <span className={`text-sm font-medium ${
                              isDisabled ? 'text-muted-foreground' : 'text-foreground' }`}>
                              {condition.name} </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCondition(condition);
                                setShowLearn(true);
                              }}
                              className="p-1 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                              aria-label={`Learn about ${condition.name}`}
                              title="Learn more"  >
                              <Info className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex-shrink-0 flex items-center justify-center lg:justify-end">
                <img src="/sim_img.png" alt="" className="max-h-32 md:max-h-40 w-auto object-contain rounded-3xl" />
              </div>
            </div>
          </div>
          </div>
          </div>

          {/* Preview Area - Full Width */}
          <div className="w-full">
              <div className="bg-white rounded-2xl shadow-md border border-gray-400 overflow-hidden relative">
                {/* SVG Filters for Color Blindness - Research-based approximations */}
                <svg style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}>
                  <defs>
                    <filter id="protanopia-filter" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values={colorBlindnessMatrices.protanopia} />
                    </filter>
                    <filter id="deuteranopia-filter" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values={colorBlindnessMatrices.deuteranopia} />
                    </filter>
                    <filter id="tritanopia-filter" colorInterpolationFilters="sRGB">
                      <feColorMatrix type="matrix" values={colorBlindnessMatrices.tritanopia} />
                    </filter>
                  </defs>
                </svg>

                {loadedUrl ? (
                  comparisonMode === 'side-by-side' ? (
                    <div className="grid grid-cols-2 gap-0 border border-gray-400 rounded-lg overflow-hidden">
                      {/* Normal View */}
                      <div className="relative bg-gray-100">
                        <div className="bg-gray-50 px-3 py-1.5 text-xs text-gray-600 border-b border-gray-400">
                          Normal View
                        </div>
                        <iframe
                          ref={normalIframeRef}
                          src={loadedUrl}
                          className="w-full h-[800px] border-0"
                          title="Normal View" />
                      </div>
                      {/* Simulated View */}
                      <div className="relative bg-gray-100 border-l border-gray-400">
                        <div className="bg-indigo-50 px-3 py-1.5 text-xs text-indigo-700 border-b border-gray-400 flex items-center justify-between">
                          <span>Simulated View</span>
                          <div className="flex items-center gap-2">
                            {isCrossOrigin ? (
                              <span className="text-yellow-600 text-xs">⚠ Cross-origin</span>
                            ) : (
                              <span className="text-green-600 text-xs">✓ Same-origin</span>
                            )}
                            {activeConditions.size > 0 && (
                              <span className="bg-primary/80 px-2 py-0.5 rounded text-xs text-white">
                                {activeConditions.size} condition{activeConditions.size > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                        </div>
                        <iframe
                          key={loadedUrl}
                          ref={iframeRef}
                          src={loadedUrl}
                          className="w-full h-[800px] border-0"
                          style={getFilterStyle()}
                          title="Simulated View" />
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-full h-[800px] bg-gray-100">
                      {/* Status bar */}
                      <div className="absolute top-0 left-0 right-0 bg-gray-800/90 text-white px-4 py-2 text-xs flex items-center justify-between z-30">
                        <div className="flex items-center gap-3">
                          <div className="flex gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                            <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                          </div>
                          <span className="text-gray-300">{loadedUrl.endsWith('/demo.html') || loadedUrl.includes('demo.html') ? 'Demo page' : loadedUrl}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {isCrossOrigin ? (
                            <span className="text-yellow-400">⚠ Cross-origin</span>
                          ) : (
                            <span className="text-green-400">✓ Same-origin</span>
                          )}
                          {activeConditions.size > 0 && (
                            <span className="bg-primary/80 px-2 py-0.5 rounded">
                              {activeConditions.size} condition{activeConditions.size > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <iframe
                        key={loadedUrl}
                        ref={iframeRef}
                        src={loadedUrl}
                        className="w-full h-full border-0"
                        style={getFilterStyle()}
                        title="Website Preview" />
                    </div>
                  )
                ) : (
                  <div className="h-[800px] flex items-start justify-center pt-24 text-muted-foreground">
                    <div className="text-center max-w-md px-4">
                      <Globe className="w-14 h-14 mx-auto mb-3 opacity-50" />
                      <p className="text-base font-semibold mb-2">Enter a URL and click Load to preview</p>
                      <p className="text-sm">
                        Or click <strong>Load Demo Page</strong> above to try the simulator.
                      </p>
                    </div>
                  </div>
                )}
              </div>
          </div>
          {/* Disclaimer Modal */}
          {showDisclaimerModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-md animate-fade-in" onClick={() => setShowDisclaimerModal(false)} />
              <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden animate-slide-up border border-gray-200">
                <div className="p-4 border-b border-gray-200 bg-gray-50/80">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Info className="w-5 h-5 text-primary" />
                      </div>
                      <h2 className="text-base font-bold text-foreground">Educational Tool - Important Disclaimers</h2>
                    </div>
                    <button
                      onClick={() => setShowDisclaimerModal(false)}
                      className="p-2 rounded-lg hover:bg-gray-100 transition-colors text-muted-foreground hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
                  <div className="bg-white border-2 border-gray-200 rounded-xl p-3 mb-3 shadow-sm">
                    <ul className="text-sm text-muted-foreground space-y-2 leading-relaxed">
                      <li><span className="font-semibold text-foreground">Color Blindness Simulations:</span> Use RGB-based approximation matrices. These provide reasonable visual approximations but may not perfectly match individual experiences. True color blindness simulation requires LMS color space conversion (Brettel et al. 1997, Machado et al. 2009).
                      </li>
                      <li><span className="font-semibold text-foreground">Visual Effects:</span> Blur and contrast use standard CSS filters for demonstration purposes.</li>
                      <li><span className="font-semibold text-foreground">Purpose:</span> These simulations help developers understand accessibility challenges and the importance of accessible design.</li>
                      <li><span className="font-semibold text-foreground">Limitations:</span> Individual experiences vary. Monitor displays and color perception differ between people.</li>
                      <li><span className="font-semibold text-foreground">Best Practice:</span> For production accessibility testing, always validate with real users who have these conditions.</li>
                    </ul>
                  </div>
                  <p className="text-xs text-muted-foreground italic">
                    This tool is designed for educational purposes to promote empathy and understanding of accessibility challenges.
                  </p>
                </div>
              </div>
            </div>
          )}
          {/* CORS Modal */}
          {showCorsModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-md animate-fade-in" onClick={() => setShowCorsModal(false)} />
              <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-slide-up border border-gray-200">
                <div className="p-4 border-b border-gray-200 bg-gray-50/80">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
                        <span className="text-xl">⚠️</span>
                      </div>
                      <h2 className="text-base font-bold text-foreground">Cross-Origin Limitation</h2>
                    </div>
                    <button
                      onClick={() => setShowCorsModal(false)}
                      className="p-2 rounded-lg hover:bg-gray-100 transition-colors text-muted-foreground hover:text-foreground" >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    This website is cross-origin, so CSS injection is blocked by browser security policies.
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-sm text-foreground mb-3">
                    The condition you selected requires CSS injection to work properly, which is not possible on cross-origin websites.
                  </p>
                  <div className="bg-white border-2 border-gray-200 rounded-xl p-3 mb-3 shadow-sm">
                    <p className="text-sm font-semibold text-foreground mb-1.5">Recommended Solution:</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Use the <strong>"Load Demo Page"</strong> button to test this condition on a same-origin page. 
                      This will demonstrate how websites appear to people with different accessibility needs.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!(loadedUrl.endsWith('/demo.html') || loadedUrl.includes('demo.html')) && (
                      <button
                        onClick={() => {
                          const demoUrl = `${window.location.origin}/demo.html`;
                          setLoadedUrl(demoUrl);
                          setIsCrossOrigin(false);
                          setShowCorsModal(false);
                        }}
                        className="flex-1 px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all" >
                        Load Demo Page
                      </button>
                    )}
                    <button
                      onClick={() => setShowCorsModal(false)}
                      className={`px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-200 transition-all ${(loadedUrl.endsWith('/demo.html') || loadedUrl.includes('demo.html')) ? 'flex-1' : ''}`} >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Learn Panel */}
          {showLearn && selectedCondition && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setShowLearn(false)} />
              <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[80vh] overflow-hidden border border-gray-200">
                <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/80">
                  <div>
                    <h2 className="text-base font-bold text-foreground">{selectedCondition.name}</h2>
                    <p className="text-sm text-muted-foreground mt-1">{selectedCondition.description}</p>
                  </div>
                  <button
                    onClick={() => setShowLearn(false)}
                    className="p-2 rounded-lg hover:bg-gray-100 transition-colors" >
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                </div>
                <div className="p-4 overflow-y-auto max-h-[calc(80vh-120px)]">
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <BookOpen className="w-5 h-5 text-primary" />
                      <h3 className="text-base font-bold text-foreground">Understanding</h3>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {selectedCondition.learnContent.explainer}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-gray-200 flex justify-end">
                    <button
                      onClick={() => {
                        setShowLearn(false);
                        if (onNavigateToLearning) {
                          onNavigateToLearning(selectedCondition.id); // Navigate to learning page with this condition
                        } else if (onBack) {
                          onBack(); // Fallback to dashboard
                        }
                      }}
                      className="px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      Learn More
                    </button>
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

