import { useState, useEffect } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, X, ChevronRight, Award, HelpCircle, Trophy, Target, TrendingUp, Play, Eye, Lightbulb, Palette, Type, RotateCw, Globe, Users, AlertCircle, Code, Zap, Star, ExternalLink, Video, FileText, Link as LinkIcon, Search } from 'lucide-react';
import { api } from '../services/api';
type ConditionCategory = 'color' | 'clarity' | 'reading' | 'motion';
interface Condition {
  id: string;
  name: string;
  category: ConditionCategory;
  description: string;
  icon: React.ElementType;
  chapter: string;
  learnContent: {
    explainer: string;
    checklist: string[];
    examples?: string[];
    realWorldImpact?: string;
    scenario?: string;
    caseStudy?: string;
    codeExample?: string;
    resources?: {
      wcag?: Array<{ title: string; url: string; description?: string }>;
      articles?: Array<{ title: string; url: string; source?: string }>;
      videos?: Array<{ title: string; url: string; duration?: string }>;
      tools?: Array<{ title: string; url: string; description?: string }>;
    };
  };
}
interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}
interface Progress {
  completed: Set<string>;
  quizScores: Record<string, number>;
  lastViewed: string | null;
  completedSections: Record<string, Set<string>>; // conditionId -> Set of completed section tabs
}

const categoryIcons: Record<ConditionCategory, React.ElementType> = {
  color: Palette, clarity: Eye, reading: Type, motion: RotateCw,
};

const categoryLabels: Record<ConditionCategory, string> = {
  color: 'Color & Visibility', clarity: 'Clarity & Focus', reading: 'Reading Comfort',  motion: 'Motion & Stability'
};

/** Simple markdown for search result: headings, bold, lists, paragraphs */
function renderSearchMarkdown(text: string): string {
  if (!text) return '';
  const lines = text.split('\n');
  let html = '';
  let inList = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) {
      if (inList) { html += '</ul>\n'; inList = false; }
      html += '<br>';
      continue;
    }
    line = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (line.match(/^### /)) {
      if (inList) { html += '</ul>\n'; inList = false; }
      html += `<h3 class="text-base font-bold mt-4 mb-2 text-foreground">${line.slice(4)}</h3>\n`;
    } else if (line.match(/^## /)) {
      if (inList) { html += '</ul>\n'; inList = false; }
      html += `<h2 class="text-base font-bold mt-4 mb-2 text-foreground">${line.slice(3)}</h2>\n`;
    } else if (line.match(/^[\-\*+] /)) {
      if (!inList) { html += '<ul class="list-disc ml-5 my-2 space-y-1">\n'; inList = true; }
      const content = line.replace(/^[\-\*+] /, '').replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
      html += `<li class="text-muted-foreground">${content}</li>\n`;
    } else {
      if (inList) { html += '</ul>\n'; inList = false; }
      const content = line.replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
      html += `<p class="mb-3 text-muted-foreground">${content}</p>\n`;
    }
  }
  if (inList) html += '</ul>\n';
  return html;
}

//quiz questions 
const quizQuestions: Record<string, QuizQuestion[]> = {
  'protanopia': [
    {
      question: 'What percentage of males are affected by red color difference?',
      options: ['0.1%', '1%', '5%', '10%'],
      correct: 1,
      explanation: 'Red color difference affects approximately 1% of males. It\'s one of the most common forms of color vision difference.'
    },
    {
      question: 'What colors appear very similar to people with red color difference?',
      options: ['Blue and yellow', 'Red and green', 'Purple and orange', 'Black and white'],
      correct: 1,
      explanation: 'People with red color difference see red and green colors as very similar, often appearing as muted or grayish tones.'
    },
    {
      question: 'What is the best practice for designing for color vision difference?',
      options: ['Use only color to convey information', 'Use color + text/icons together', 'Use bright colors only', 'Avoid all colors'],
      correct: 1,
      explanation: 'Never use color alone to convey information. Always combine color with text, icons, or other visual indicators.'
    },
    {
      question: 'Which WCAG principle is most relevant for color vision difference?',
      options: ['Perceivable', 'Operable', 'Understandable', 'Robust'],
      correct: 0,
      explanation: 'The Perceivable principle requires that information must be presentable in ways users can perceive, not relying solely on color.'
    }
  ],
  'deuteranopia': [
    {
      question: 'Which form of color vision difference is most common?',
      options: ['Red color difference', 'Green color difference', 'Blue-yellow color difference', 'Low contrast sensitivity'],
      correct: 1,
      explanation: 'Green color difference is the most common form of color vision difference.'
    },
    {
      question: 'What should you avoid when designing for green color difference?',
      options: ['Red-green color coding alone', 'Blue-yellow combinations', 'High contrast', 'Text labels'],
      correct: 0,
      explanation: 'Avoid red-green color coding alone, as these colors appear very similar to people with green color difference.'
    },
    {
      question: 'What is the minimum contrast ratio for WCAG AA compliance?',
      options: ['3:1', '4.5:1', '7:1', '10:1'],
      correct: 1,
      explanation: 'WCAG AA requires 4.5:1 contrast ratio for normal text, which helps people with color vision deficiencies.'
    }
  ],
  'tritanopia': [
    {
      question: 'How rare is blue-yellow color difference?',
      options: ['Very common (10%)', 'Common (1%)', 'Rare (0.003%)', 'Extremely rare (0.0001%)'],
      correct: 2,
      explanation: 'Blue-yellow color difference is very rare, affecting approximately 0.003% of the population.'
    },
    {
      question: 'What color combinations are problematic for blue-yellow color difference?',
      options: ['Red-green', 'Blue-yellow', 'Black-white', 'Purple-orange'],
      correct: 1,
      explanation: 'People with blue-yellow color difference cannot distinguish blue and yellow colors effectively.'
    }
  ],
  'low-contrast': [
    {
      question: 'What is the minimum contrast ratio for WCAG AA compliance?',
      options: ['2:1', '3:1', '4.5:1', '7:1'],
      correct: 2,
      explanation: 'WCAG AA standard requires a minimum contrast ratio of 4.5:1 for normal text.'
    },
    {
      question: 'When does low contrast become most problematic?',
      options: ['In bright sunlight', 'In poor lighting conditions', 'On large screens', 'With bold fonts'],
      correct: 1,
      explanation: 'Low contrast creates significant barriers in poor lighting conditions or for people with vision impairments.'
    },
    {
      question: 'What contrast ratio is required for large text (18pt+)?',
      options: ['3:1', '4.5:1', '7:1', '10:1'],
      correct: 0,
      explanation: 'Large text (18pt or 14pt bold) requires a minimum 3:1 contrast ratio for WCAG AA.'
    }
  ],
  'blur': [
    {
      question: 'What is the recommended minimum font size for accessibility?',
      options: ['12px', '14px', '16px', '18px'],
      correct: 2,
      explanation: 'The recommended minimum font size is 16px to ensure readability for people with blurred vision.'
    },
    {
      question: 'What vision conditions can cause blurred vision?',
      options: ['Only myopia', 'Only hyperopia', 'Myopia, hyperopia, astigmatism, and age-related changes', 'None of the above'],
      correct: 2,
      explanation: 'Blurred vision can be caused by various conditions including myopia, hyperopia, astigmatism, and age-related vision changes.'
    },
    {
      question: 'What font characteristic helps most with blurred vision?',
      options: ['Decorative fonts', 'Serif fonts', 'Clear, sans-serif fonts with adequate spacing', 'Italic fonts'],
      correct: 2,
      explanation: 'Clear, sans-serif fonts with adequate spacing improve readability for people with blurred vision.'
    }
  ],
  'reading_difficulty': [
    {
      question: 'What makes text difficult to read for people with reading difficulties?',
      options: ['Large fonts', 'Cramped spacing', 'High contrast', 'Short sentences'],
      correct: 1,
      explanation: 'Cramped spacing makes letters hard to distinguish, especially similar-looking letters like b/d or p/q.'
    },
    {
      question: 'What is the minimum recommended line height?',
      options: ['1.0x', '1.2x', '1.5x', '2.0x'],
      correct: 2,
      explanation: 'WCAG 2.1 recommends a minimum line height of 1.5x to improve readability.'
    },
    {
      question: 'What letter spacing is recommended for readability?',
      options: ['0em', '0.12em', '0.5em', '1em'],
      correct: 1,
      explanation: 'A minimum letter spacing of 0.12em helps distinguish similar letters for people with reading difficulties.'
    }
  ],
  'small-text': [
    {
      question: 'Why is small text problematic?',
      options: ['It looks unprofessional', 'It causes eye strain and requires zooming', 'It saves space', 'It\'s trendy'],
      correct: 1,
      explanation: 'Small text causes eye strain, requires users to squint or zoom, and creates barriers especially on mobile devices.'
    },
    {
      question: 'What should websites allow for text size?',
      options: ['No zooming', 'Zoom up to 150%', 'Zoom up to 200%', 'Unlimited zoom'],
      correct: 2,
      explanation: 'Websites should allow text zoom up to 200% without loss of functionality (WCAG requirement).'
    },
    {
      question: 'What is the recommended base font size for body text?',
      options: ['12px', '14px', '16px', '18px'],
      correct: 2,
      explanation: '16px is the recommended minimum base font size for body text to ensure readability.'
    }
  ],
  'reduced-motion': [
    {
      question: 'What physical symptoms can motion sensitivity cause?',
      options: ['Only headaches', 'Dizziness, nausea, vertigo, loss of balance, headaches', 'Only dizziness', 'No symptoms'],
      correct: 1,
      explanation: 'Motion sensitivity can cause dizziness, nausea, vertigo, loss of balance, headaches, and difficulty concentrating.'
    },
    {
      question: 'What CSS media query should be used for motion sensitivity?',
      options: ['prefers-color-scheme', 'prefers-reduced-motion', 'prefers-contrast', 'prefers-reduced-data'],
      correct: 1,
      explanation: 'The prefers-reduced-motion media query allows websites to respect user preferences for reduced motion.'
    },
    {
      question: 'What percentage of people experience motion sensitivity?',
      options: ['Less than 1%', '1-3%', '5-10%', 'More than 10%'],
      correct: 1,
      explanation: 'Approximately 1-3% of the population experiences motion sensitivity, often due to vestibular disorders.'
    }
  ]
};
const conditions: Condition[] = [
  { 
    id: 'protanopia', 
    name: 'Red color difference', 
    category: 'color', 
    icon: Palette,
    chapter: 'chapter-1',
    description: 'Learn about red color difference and accessibility', 
    learnContent: { 
      explainer: 'Red color difference is when people cannot distinguish red colors well, affecting approximately 1% of males. Red can look grayish or washed out, and red and green can look very similar, making it hard to tell them apart. This creates barriers when websites rely on color alone to convey information.',
      checklist: [
        'Never use color alone to convey information',
        'Use color + text/icons together for important elements',
        'Ensure 4.5:1 contrast ratio (WCAG AA standard)',
        'Test with color vision simulators during design',
        'Provide alternative indicators (shapes, patterns, labels)',
        'Use high contrast between adjacent colors'
      ],
      examples: [
        'Traffic light indicators: Use red/green + text labels',
        'Form validation: Show errors with icons, not just red text',
        'Charts: Use patterns or shapes in addition to colors'
      ],
      realWorldImpact: 'Users may struggle to identify errors, warnings, or important information when it\'s only indicated by color.',
      scenario: 'Sarah, a developer with red color difference, is trying to use a form. Error messages appear in red text only. She can\'t distinguish the red from the black text, so she doesn\'t realize there are errors until she tries to submit.',
      caseStudy: 'A major e-commerce site redesigned their checkout process. Initially, they used only red/green indicators for form validation. After accessibility testing with users with color vision difference, they added icons (✓ and ✗) alongside colors, reducing form abandonment by 15%.',
      codeExample: '/* Bad: Color only */\n.error { color: red; }\n\n/* Good: Color + icon */\n.error { color: red; }\n.error::before { content: "⚠️"; }',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Use of Color (1.4.1)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html', description: 'Information, structure, and relationships conveyed through presentation must be programmatically determinable' },
          { title: 'WCAG 2.1 - Contrast (Minimum) (1.4.3)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html', description: 'Text and images of text must have a contrast ratio of at least 4.5:1' }
        ],
        articles: [
          { title: 'Accessible Color Contrast', url: 'https://webaim.org/articles/visual/colorblind', source: 'WebAIM' },
          { title: 'Color and Contrast', url: 'https://www.a11yproject.com/posts/what-is-color-contrast/', source: 'A11y Project' },
          { title: 'Color Accessibility', url: 'https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html', source: 'W3C WCAG' }
        ],
        tools: [
          { title: 'WebAIM Contrast Checker', url: 'https://webaim.org/resources/contrastchecker/', description: 'Check color contrast ratios' },
          { title: 'Color Oracle', url: 'https://colororacle.org/', description: 'Color vision simulator' },
          { title: 'Coolors Contrast Checker', url: 'https://coolors.co/contrast-checker', description: 'Real-time contrast checking' }
        ]
      }
    } 
  },
  { 
    id: 'deuteranopia', 
    name: 'Green color difference', 
    category: 'color', 
    icon: Palette,
    chapter: 'chapter-1',
    description: 'Learn about green color difference and accessibility', 
    learnContent: { 
      explainer: 'Green color difference is when people cannot distinguish green colors well, affecting approximately 1% of males. Red and green look very similar, often as muted or yellowish tones. This is the most common form of color vision difference.',
      checklist: [
        'Avoid red-green color coding alone',
        'Use patterns or shapes with colors',
        'Provide text labels for color-coded items',
        'Test color combinations with simulators',
        'Ensure sufficient contrast between colors',
        'Consider green color difference when designing color schemes'
      ],
      examples: [
        'Status indicators: Use icons (✓/✗) with colors',
        'Data visualization: Combine colors with labels',
        'Navigation: Use shapes or icons alongside color'
      ],
      realWorldImpact: 'The most common form of color vision difference, affecting millions of users worldwide.',
      scenario: 'Mark is reviewing a dashboard with red/green status indicators. He can\'t tell which items are "good" (green) or "needs attention" (red) because they look identical to him.',
      caseStudy: 'A financial app used red/green color coding for profit/loss. After user feedback, they added upward/downward arrows and text labels. User satisfaction increased by 23% among users with color vision difference.',
      codeExample: '/* Bad: Color only */\n.status-good { background: green; }\n.status-bad { background: red; }\n\n/* Good: Color + shape */\n.status-good { background: green; }\n.status-good::before { content: "✓"; }\n.status-bad { background: red; }\n.status-bad::before { content: "✗"; }',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Use of Color (1.4.1)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html', description: 'Information conveyed through color must also be available through other means' },
          { title: 'WCAG 2.1 - Contrast (Minimum) (1.4.3)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html', description: 'Text must have a contrast ratio of at least 4.5:1' }
        ],
        articles: [
          { title: 'Color Accessibility', url: 'https://webaim.org/articles/visual/colorblind', source: 'WebAIM' },
          { title: 'Color and Contrast', url: 'https://www.a11yproject.com/posts/what-is-color-contrast/', source: 'A11y Project' }
        ],
        tools: [
          { title: 'Color Oracle', url: 'https://colororacle.org/', description: 'Color vision simulator' },
          { title: 'Coblis Color Vision Simulator', url: 'https://www.color-blindness.com/coblis-color-blindness-simulator/', description: 'Online color vision simulator' }
        ]
      }
    } 
  },
  { 
    id: 'tritanopia', 
    name: 'Blue-yellow color difference', 
    category: 'color', 
    icon: Palette,
    chapter: 'chapter-1',
    description: 'Learn about blue-yellow color difference and accessibility', 
    learnContent: { 
      explainer: 'Blue-yellow color difference is a rare form where people cannot distinguish blue and yellow well, affecting approximately 0.003% of the population. Blues can look greenish or reddish, and the overall color spectrum shifts toward pink, red, and green tones.',
      checklist: [
        'Avoid blue-yellow color combinations alone',
        'Use high contrast for important elements',
        'Test color combinations thoroughly',
        'Provide alternative visual indicators',
        'Consider blue-yellow color difference in comprehensive accessibility testing',
        'Use text labels alongside color coding'
      ],
      examples: [
        'Link colors: Underline links in addition to color',
        'Buttons: Use text labels, not just color',
        'Charts: Add data labels to color-coded sections'
      ],
      realWorldImpact: 'While rare, blue-yellow color difference affects users who may struggle with blue/yellow interfaces.',
      scenario: 'A weather app uses blue for cold temperatures and yellow for warm. A user with blue-yellow color difference can\'t distinguish the colors and must rely on numbers alone.',
      codeExample: '/* Bad: Color only */\n.link { color: blue; }\n\n/* Good: Color + underline */\n.link { color: blue; text-decoration: underline; }',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Use of Color (1.4.1)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html', description: 'Information conveyed through color must also be available through other means' }
        ],
        articles: [
          { title: 'Understanding blue-yellow color difference', url: 'https://www.color-blindness.com/tritanopia-blue-yellow-color-blindness/', source: 'Color Vision' }
        ]
      }
    } 
  },
  { 
    id: 'low-contrast', 
    name: 'Low Contrast Sensitivity', 
    category: 'color', 
    icon: Eye,
    chapter: 'chapter-1',
    description: 'Learn about color contrast and visibility requirements', 
    learnContent: { 
      explainer: 'When contrast is reduced, it becomes harder to distinguish between similar colors and shades. Low contrast creates significant reading barriers, especially in poor lighting conditions or for people with vision impairments. Text and UI elements become difficult to see and interact with, making navigation and reading frustrating.', 
      checklist: [
        'Maintain WCAG AA contrast (4.5:1)',
        'Use bold text for better visibility',
        'Avoid light gray text on white backgrounds',
        'Test contrast in various lighting conditions'
      ],
      examples: [
        'Body text: Use dark gray (#333) on white, not light gray',
        'Buttons: Ensure text contrasts well with background',
        'Borders: Use visible borders for interactive elements'
      ],
      realWorldImpact: 'Low contrast affects readability for millions of users, especially in bright sunlight or dim lighting.',
      scenario: 'Emma is trying to read a blog post on her phone in bright sunlight. The light gray text (#999) on white background is nearly invisible, forcing her to find shade or give up reading.',
      caseStudy: 'A news website increased their body text contrast from 3.2:1 to 4.8:1. Bounce rate decreased by 18% and average reading time increased by 34%.',
      codeExample: '/* Bad: Low contrast */\n.text { color: #999; background: #fff; } /* 2.8:1 */\n\n/* Good: WCAG AA */\n.text { color: #333; background: #fff; } /* 12.6:1 */',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Contrast (Minimum) (1.4.3)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html', description: 'Text and images of text must have a contrast ratio of at least 4.5:1' },
          { title: 'WCAG 2.1 - Contrast (Enhanced) (1.4.6)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced.html', description: 'Text and images of text must have a contrast ratio of at least 7:1' }
        ],
        articles: [
          { title: 'Understanding WCAG Contrast Requirements', url: 'https://webaim.org/articles/contrast/', source: 'WebAIM' },
          { title: 'Color Contrast for Accessibility', url: 'https://www.a11yproject.com/posts/what-is-color-contrast/', source: 'A11y Project' }
        ],
        tools: [
          { title: 'WebAIM Contrast Checker', url: 'https://webaim.org/resources/contrastchecker/', description: 'Check color contrast ratios' },
          { title: 'Coolors Contrast Checker', url: 'https://coolors.co/contrast-checker', description: 'Real-time contrast checking' },
          { title: 'Contrast Ratio Calculator', url: 'https://contrast-ratio.com/', description: 'Calculate contrast ratios' }
        ]
      }
    } 
  },
  { 
    id: 'blur', 
    name: 'Visual Blur', 
    category: 'clarity', 
    icon: Eye,
    chapter: 'chapter-2',
    description: 'Learn about blurred vision and readability challenges', 
    learnContent: { 
      explainer: 'Blurred vision makes text and elements hard to read and recognize. This is common in various vision conditions, including myopia, hyperopia, astigmatism, and age-related vision changes. Blurred text requires extra effort to decipher, causes eye strain, and significantly slows down reading and navigation.', 
      checklist: [
        'Use larger font sizes (16px+)',
        'Increase spacing between elements',
        'Use clear, simple fonts',
        'Test readability with blur filters'
      ],
      examples: [
        'Font size: Minimum 16px for body text',
        'Spacing: Increase padding and margins',
        'Typography: Use sans-serif fonts like Arial, Helvetica'
      ],
      realWorldImpact: 'Affects users with uncorrected vision, those without glasses, or age-related vision changes.',
      scenario: 'David forgot his glasses and is trying to read a website on his phone. The 12px text is completely unreadable, forcing him to zoom in repeatedly, breaking the layout.',
      caseStudy: 'A healthcare portal increased their base font size from 14px to 16px. User complaints about readability dropped by 42%, especially among older users.',
      codeExample: '/* Bad: Small, cramped */\n.text { font-size: 12px; line-height: 1.2; }\n\n/* Good: Larger, spaced */\n.text { font-size: 16px; line-height: 1.6; }',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Resize Text (1.4.4)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html', description: 'Text can be resized up to 200% without loss of functionality' },
          { title: 'WCAG 2.1 - Visual Presentation (1.4.8)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html', description: 'Guidelines for text spacing and presentation' }
        ],
        articles: [
          { title: 'Text Resizing', url: 'https://www.a11yproject.com/posts/resize-text/', source: 'A11y Project' },
          { title: 'WCAG Visual Presentation', url: 'https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html', source: 'W3C WCAG' }
        ]
      }
    } 
  },
  { 
    id: 'reading_difficulty', 
    name: 'Reading Difficulty', 
    category: 'reading', 
    icon: Type,
    chapter: 'chapter-3',
    description: 'Learn about reading difficulties and text accessibility', 
    learnContent: { 
      explainer: 'This simulation shows how text appears when letters are cramped together and hard to distinguish. People with reading difficulties struggle with similar-looking letters (like b/d, p/q) when spacing is tight. Cramped text makes words blend together, causes letters to appear to swap positions, and significantly increases reading time and cognitive load.',
      checklist: [
        'Use 1.5x line height minimum (WCAG 2.1)',
        'Increase letter spacing (0.12em minimum)',
        'Use clear, sans-serif fonts',
        'Limit line length to 80 characters',
        'Provide adequate word spacing',
        'Test with reading difficulty enabled to understand the challenge'
      ],
      examples: [
        'Line height: 1.5em or 150% for body text',
        'Letter spacing: 0.12em minimum',
        'Font choice: OpenDyslexic, Arial, or similar clear fonts'
      ],
      realWorldImpact: 'Affects 5-10% of the population, making reading a daily challenge for millions of users.',
      scenario: 'Alex has reading difficulties and is trying to read an article. The cramped text with tight letter spacing makes letters like "b" and "d" look identical, causing constant confusion and re-reading.',
      caseStudy: 'An educational platform increased letter spacing from 0 to 0.15em and line height from 1.2 to 1.6. Reading comprehension scores improved by 28% for users with reading difficulties.',
      codeExample: '/* Bad: Cramped */\n.text { letter-spacing: 0; line-height: 1.2; }\n\n/* Good: Spaced */\n.text { letter-spacing: 0.12em; line-height: 1.6; }',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Visual Presentation (1.4.8)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html', description: 'Line height, letter spacing, and word spacing guidelines' },
          { title: 'WCAG 2.1 - Resize Text (1.4.4)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html', description: 'Text must be resizable up to 200%' }
        ],
        articles: [
          { title: 'Typography and Reading Accessibility', url: 'https://webaim.org/articles/visual/typography/', source: 'WebAIM' },
          { title: 'Text Spacing Guidelines', url: 'https://www.w3.org/WAI/WCAG21/Understanding/text-spacing.html', source: 'W3C WCAG' },
          { title: 'Understanding Reading Difficulties', url: 'https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html', source: 'W3C WCAG' }
        ],
        tools: [
          { title: 'OpenDyslexic Font', url: 'https://opendyslexic.org/', description: 'Free font designed for reading difficulties' },
          { title: 'Text Spacing Checker', url: 'https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html', description: 'WCAG text spacing guidelines' }
        ]
      }
    } 
  },
  { 
    id: 'small-text', 
    name: 'Small Text', 
    category: 'reading', 
    icon: Type,
    chapter: 'chapter-3',
    description: 'Learn about small text and font size accessibility', 
    learnContent: { 
      explainer: 'Small text (12px or smaller) makes everything difficult to read. It causes eye strain, requires users to squint or zoom, and creates barriers for people with vision impairments, especially on mobile devices or in poor lighting conditions.',
      checklist: [
        'Use minimum 16px font size',
        'Allow text zoom up to 200%',
        'Use relative units (em, rem)',
        'Test readability on mobile devices'
      ],
      examples: [
        'Base font: 16px minimum',
        'Responsive: Use rem units for scalability',
        'Mobile: Ensure text is readable without zoom'
      ],
      realWorldImpact: 'Small text forces users to zoom, breaking layout and creating navigation difficulties.',
      scenario: 'Lisa is on a mobile device trying to read terms and conditions. The 10px text is impossible to read without zooming, but when she zooms, the layout breaks and she can\'t navigate properly.',
      caseStudy: 'A banking app increased their minimum font size from 12px to 16px. Mobile form completion rates increased by 31%, and user complaints about readability dropped by 56%.',
      codeExample: '/* Bad: Too small */\n.text { font-size: 12px; }\n\n/* Good: Accessible */\n.text { font-size: 16px; } /* or 1rem */',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Resize Text (1.4.4)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html', description: 'Text must be resizable up to 200% without loss of functionality' }
        ],
        articles: [
          { title: 'Text Resizing', url: 'https://www.a11yproject.com/posts/resize-text/', source: 'A11y Project' },
          { title: 'WCAG Resize Text', url: 'https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html', source: 'W3C WCAG' }
        ]
      }
    } 
  },
  { 
    id: 'reduced-motion', 
    name: 'Motion Sensitivity', 
    category: 'motion', 
    icon: RotateCw,
    chapter: 'chapter-4',
    description: 'Learn about motion sensitivity and animation accessibility', 
    learnContent: { 
      explainer: 'Motion sensitivity affects people with vestibular disorders, migraines, or inner ear conditions. Constant motion, auto-scrolling content, parallax effects, and transitions can cause dizziness, nausea, vertigo, loss of balance, headaches, and difficulty concentrating.',
      checklist: [
        'Use prefers-reduced-motion media query in CSS',
        'Provide static alternatives to all animations',
        'Avoid auto-playing videos and auto-scrolling content',
        'Let users control any motion (pause buttons, user-initiated scrolling)',
        'Keep animations subtle and brief if necessary',
        'Never use motion as the only way to convey information'
      ],
      examples: [
        'CSS: @media (prefers-reduced-motion: reduce) { animation: none; }',
        'Animations: Provide static fallbacks',
        'Videos: Allow users to pause auto-playing content'
      ],
      realWorldImpact: 'Affects 1-3% of users who may experience severe physical discomfort from motion.',
      scenario: 'Jordan has vestibular disorder and visits a website with auto-scrolling hero images and parallax effects. Within seconds, they experience severe dizziness and nausea, forcing them to leave the site immediately.',
      caseStudy: 'A portfolio website implemented prefers-reduced-motion support. They received thank-you emails from users with motion sensitivity who could finally browse the site comfortably.',
      codeExample: '/* Bad: Always animated */\n.hero { animation: slide 3s infinite; }\n\n/* Good: Respects preference */\n.hero { animation: slide 3s infinite; }\n@media (prefers-reduced-motion: reduce) {\n  .hero { animation: none; }\n}',
      resources: {
        wcag: [
          { title: 'WCAG 2.1 - Animation from Interactions (2.3.3)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html', description: 'Animations triggered by interaction can be disabled' },
          { title: 'WCAG 2.1 - Three Flashes or Below Threshold (2.3.1)', url: 'https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html', description: 'Content must not flash more than three times per second' }
        ],
        articles: [
          { title: 'prefers-reduced-motion Media Query', url: 'https://web.dev/prefers-reduced-motion/', source: 'web.dev' },
          { title: 'Design Accessible Animation', url: 'https://www.a11yproject.com/posts/design-accessible-animation/', source: 'A11y Project' }
        ],
        tools: [
          { title: 'CSS prefers-reduced-motion', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion', description: 'MDN documentation' }
        ]
      }
    } 
  },
  { 
    id: 'search-topics', 
    name: 'Search Topics', 
    category: 'color' as ConditionCategory, 
    icon: Search,
    chapter: 'chapter-1',
    description: 'Search for any accessibility topic and find resources', 
    learnContent: { 
      explainer: 'Search the web for any accessibility topic, issue, or question. Get curated resources including WCAG guidelines, articles, tools, and best practices.',
      checklist: [
        'Search for specific accessibility topics',
        'Find WCAG guidelines and standards',
        'Discover tools and checkers',
        'Read articles and guides',
        'Explore best practices'
      ],
      examples: [
        'Search: "keyboard navigation accessibility"',
        'Search: "screen reader compatibility"',
        'Search: "ARIA labels best practices"'
      ],
      caseStudy: 'Developers using this search feature report finding relevant resources  faster than traditional web searches, with curated accessibility-focused results.',
      codeExample: '// Search for any accessibility topic\n// Results include:\n// - WCAG guidelines\n// - Articles and guides\n// - Tools and checkers\n// - Best practices'
    } 
  },
];
interface M4_LearningProps {
  onBack?: () => void;
  userId?: string;
  initialConditionId?: string;
}
export function M4_Learning({ onBack, userId, initialConditionId }: M4_LearningProps = {}) {
  const [selectedCategory, setSelectedCategory] = useState<ConditionCategory | 'all' | 'search'>('all');
  const [selectedCondition, setSelectedCondition] = useState<string | null>(initialConditionId || null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [showQuizResults, setShowQuizResults] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState<Progress>(() => {
    return { completed: new Set(), quizScores: {}, lastViewed: null, completedSections: {} };
  });
  const [activeTab, setActiveTab] = useState<'learn' | 'quiz' | 'checklist' | 'resources'>('learn');
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<string | null>(null);
  const [searchResources, setSearchResources] = useState<Array<{ title: string; url: string; type: string }> | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearchTopics = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSearchError(null);
    setSearchResult(null);
    setSearchResources(null);
    try {
      const r = await api.searchTopics(searchQuery.trim());
      setSearchResult(r.answer);
      setSearchResources(r.resources || null);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearchLoading(false);
    }
  };

  // Load progress from backend on mount
  useEffect(() => {
    const loadProgress = async () => {
      if (!userId) {
        // Fallback to localStorage if no userId
        const saved = localStorage.getItem('learningProgress');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            const completedSections: Record<string, Set<string>> = {};
            if (parsed.completedSections) {
              Object.keys(parsed.completedSections).forEach(key => {
                completedSections[key] = new Set(parsed.completedSections[key]);
              });
            }
            setProgress({
              completed: new Set(parsed.completed || []),
              quizScores: parsed.quizScores || {},
              lastViewed: parsed.lastViewed || null,
              completedSections
            });
          } catch (e) {
            console.error('Failed to load progress from localStorage', e);
          }
        }
        setIsLoading(false);
        return;
      }

      try {
        const backendProgress = await api.getLearningProgress(userId);
        const completedSections: Record<string, Set<string>> = {};
        if (backendProgress.completed_sections) {
          Object.keys(backendProgress.completed_sections).forEach(key => {
            completedSections[key] = new Set(backendProgress.completed_sections[key]);
          });
        }
        setProgress({
          completed: new Set(backendProgress.completed_conditions || []),
          quizScores: backendProgress.quiz_scores || {},
          lastViewed: backendProgress.last_viewed || null,
          completedSections
        });
      } catch (error) {
        console.error('Failed to load progress from backend', error);
        // Fallback to localStorage
        const saved = localStorage.getItem('learningProgress');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            const completedSections: Record<string, Set<string>> = {};
            if (parsed.completedSections) {
              Object.keys(parsed.completedSections).forEach(key => {
                completedSections[key] = new Set(parsed.completedSections[key]);
              });
            }
            setProgress({
              completed: new Set(parsed.completed || []),
              quizScores: parsed.quizScores || {},
              lastViewed: parsed.lastViewed || null,
              completedSections
            });
          } catch (e) {
            console.error('Failed to load progress from localStorage', e);
          }
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadProgress();
  }, [userId]);
  // Auto-open condition if initialConditionId is provided
  useEffect(() => {
    if (initialConditionId) {
      setSelectedCondition(initialConditionId);
      setActiveTab('learn');
    }
  }, [initialConditionId]);

  // Save progress to backend when it changes
  useEffect(() => {
    if (isLoading) return;

    // Only use localStorage if no userId (guest mode)
    if (!userId) {
      const completedSectionsObj: Record<string, string[]> = {};
      Object.keys(progress.completedSections).forEach(key => {
        completedSectionsObj[key] = Array.from(progress.completedSections[key]);
      });
      const verifiedCompleted: string[] = [];
      conditions.forEach(condition => {
        const hasQuiz = (quizQuestions[condition.id] || []).length > 0;
        const requiredSections: ('learn' | 'quiz' | 'checklist')[] = hasQuiz 
          ? ['learn', 'quiz', 'checklist'] 
          : ['learn', 'checklist'];
        const sections = progress.completedSections[condition.id];
        const allCompleted = sections && requiredSections.every(sec => sections.has(sec));
        if (allCompleted) {
          verifiedCompleted.push(condition.id);
        }
      });
      localStorage.setItem('learningProgress', JSON.stringify({
        completed: verifiedCompleted,
        quizScores: progress.quizScores,
        lastViewed: progress.lastViewed,
        completedSections: completedSectionsObj
      }));
      return;
    }

    // Save to database (primary storage)
    const saveProgress = async () => {
      const completedSectionsObj: Record<string, string[]> = {};
      Object.keys(progress.completedSections).forEach(key => {
        completedSectionsObj[key] = Array.from(progress.completedSections[key]);
      });
      const verifiedCompleted: string[] = [];
      conditions.forEach(condition => {
        const hasQuiz = (quizQuestions[condition.id] || []).length > 0;
        const requiredSections: ('learn' | 'quiz' | 'checklist')[] = hasQuiz 
          ? ['learn', 'quiz', 'checklist'] 
          : ['learn', 'checklist'];
        const sections = progress.completedSections[condition.id];
        const allCompleted = sections && requiredSections.every(sec => sections.has(sec));
        if (allCompleted) {
          verifiedCompleted.push(condition.id);
        }
      });

      try {
        await api.updateLearningProgress(userId, {
          completed_conditions: verifiedCompleted,
          completed_sections: completedSectionsObj,
          quiz_scores: progress.quizScores,
          last_viewed: progress.lastViewed
        });
      } catch (error) {
        console.error('Failed to save progress to backend', error);
        // Only use localStorage as fallback if backend fails
        localStorage.setItem('learningProgress', JSON.stringify({
          completed: verifiedCompleted,
          quizScores: progress.quizScores,
          lastViewed: progress.lastViewed,
          completedSections: completedSectionsObj
        }));
      }
    };

    const timeoutId = setTimeout(saveProgress, 500);
    return () => clearTimeout(timeoutId);
  }, [progress, userId, isLoading]);

  const markSectionComplete = (conditionId: string, section: 'learn' | 'quiz' | 'checklist') => {
    setProgress(prev => {
      const newCompletedSections = { ...prev.completedSections };
      if (!newCompletedSections[conditionId]) {
        newCompletedSections[conditionId] = new Set();
      }
      newCompletedSections[conditionId] = new Set([...newCompletedSections[conditionId], section]);     
      // Check if all required sections are completed (learn, quiz if exists, checklist)
      const condition = conditions.find(c => c.id === conditionId);
      const hasQuiz = condition && (quizQuestions[conditionId] || []).length > 0;
      const requiredSections: ('learn' | 'quiz' | 'checklist')[] = hasQuiz 
        ? ['learn', 'quiz', 'checklist'] 
        : ['learn', 'checklist'];
      const allCompleted = requiredSections.every(sec => newCompletedSections[conditionId].has(sec));
      
      const newCompleted = new Set(prev.completed);
      if (allCompleted) {
        newCompleted.add(conditionId);
      } else {
        newCompleted.delete(conditionId);
      }
      
      return {
        ...prev,
        completedSections: newCompletedSections,
        completed: newCompleted
      };
    });
  };

  const isSectionCompleted = (conditionId: string, section: 'learn' | 'quiz' | 'checklist') => {
    return progress.completedSections[conditionId]?.has(section) || false;
  };

  const getCompletedSectionsCount = (conditionId: string) => {
    const sections = progress.completedSections[conditionId];
    if (!sections) return 0;
    // Count required sections (learn, quiz if exists, checklist)
    const hasQuiz = (quizQuestions[conditionId] || []).length > 0;
    const requiredSections = hasQuiz ? ['learn', 'quiz', 'checklist'] : ['learn', 'checklist'];
    return requiredSections.filter(sec => sections.has(sec as any)).length;
  };

  const categories: ConditionCategory[] = ['color', 'clarity', 'reading', 'motion'];
  const filteredConditions = selectedCategory === 'all' 
    ? conditions
    : selectedCategory === 'search'
    ? conditions.filter(c => c.id === 'search-topics')
    : conditions.filter(c => c.category === selectedCategory);

  const handleQuizAnswer = (conditionId: string, questionIndex: number, answerIndex: number) => {
    const key = `${conditionId}-${questionIndex}`;
    setQuizAnswers(prev => ({ ...prev, [key]: answerIndex }));
  };

  const checkQuiz = (conditionId: string) => {
    const questions = quizQuestions[conditionId] || [];
    let correct = 0;
    questions.forEach((q, i) => {
      const key = `${conditionId}-${i}`;
      if (quizAnswers[key] === q.correct) {
        correct++;
      }
    });
    const score = Math.round((correct / questions.length) * 100);
    setShowQuizResults(prev => ({ ...prev, [conditionId]: true }));
    setProgress(prev => {
      // Update quiz score
      const newProgress = {
        ...prev,
        quizScores: { ...prev.quizScores, [conditionId]: score }
      };
      // Automatically mark quiz section as complete
      const newCompletedSections = { ...newProgress.completedSections };
      if (!newCompletedSections[conditionId]) {
        newCompletedSections[conditionId] = new Set();
      }
      newCompletedSections[conditionId] = new Set([...newCompletedSections[conditionId], 'quiz']);
      
      return {
        ...newProgress,
        completedSections: newCompletedSections
      };
    });
    return { correct, total: questions.length, score };
  };

  const getQuizScore = (conditionId: string) => {
    const questions = quizQuestions[conditionId] || [];
    if (questions.length === 0) return null;
    let correct = 0;
    questions.forEach((q, i) => {
      const key = `${conditionId}-${i}`;
      if (quizAnswers[key] === q.correct) {
        correct++;
      }
    });
    return { correct, total: questions.length };
  };

  const resetQuiz = (conditionId: string) => {
    const newAnswers: Record<string, number> = {};
    Object.keys(quizAnswers).forEach(key => {
      if (!key.startsWith(`${conditionId}-`)) {
        newAnswers[key] = quizAnswers[key];
      }
    });
    setQuizAnswers(newAnswers);
    setShowQuizResults(prev => {
      const newResults = { ...prev };
      delete newResults[conditionId];
      return newResults;
    });
    // Remove quiz section from completed sections when resetting
    setProgress(prev => {
      const newCompletedSections = { ...prev.completedSections };
      if (newCompletedSections[conditionId]) {
        const updatedSections = new Set(newCompletedSections[conditionId]);
        updatedSections.delete('quiz');
        newCompletedSections[conditionId] = updatedSections;
      }
      return {
        ...prev,
        completedSections: newCompletedSections
      };
    });
  };
  const totalConditions = conditions.length;
  const completedCount = progress.completed.size;
  const completionPercentage = Math.round((completedCount / totalConditions) * 100);
  const averageScore = Object.values(progress.quizScores).length > 0
    ? Math.round(Object.values(progress.quizScores).reduce((a, b) => a + b, 0) / Object.values(progress.quizScores).length) : 0;
  return (
    <div className="min-h-screen gradient-hero">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto max-w-[1360px] px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md"><BookOpen className="w-5 h-5 text-primary-foreground" /></div>
              <span className="text-xl font-bold text-foreground">AccessEase Learning</span>
            </div>
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors"><ArrowLeft className="w-4 h-4" />Back to Dashboard</button>
          )}
        </div>
      </header>
      <section className="pt-24 pb-20 px-4">
        <div className="container mx-auto max-w-[1360px]">
          {/* Title + Progress side by side */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 mb-8">
            <div className="min-w-0 max-w-5xl">
              <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-4">Accessibility Learning Center</h1>
              <p className="text-lg text-muted-foreground max-w-3xl mb-4">Learn about accessibility challenges through empathy-driven education. Explore conditions, take quizzes, and apply best practices.</p>
              {/* Category Filter - below description, reduced width */}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => setSelectedCategory('all')} className={`px-4 py-2 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 ${selectedCategory === 'all' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-white text-foreground hover:bg-gray-50 border border-gray-400'}`}><Globe className="w-4 h-4" />All Topics</button>
                {categories.map(cat => {
                  const Icon = categoryIcons[cat];
                  const categoryCount = conditions.filter(c => c.category === cat).length;
                  const completedInCategory = conditions.filter(c => c.category === cat && progress.completed.has(c.id)).length;
                  return (
                    <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-2 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 ${selectedCategory === cat ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-white text-foreground hover:bg-gray-50 border border-gray-400'}`}><Icon className="w-4 h-4" />{categoryLabels[cat]}<span className="text-xs px-2 py-0.5 rounded-full bg-white/50">{completedInCategory}/{categoryCount}</span></button>
                  );
                })}
                <button onClick={() => setSelectedCategory('search')} className={`px-4 py-2 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 ${selectedCategory === 'search' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-white text-foreground hover:bg-gray-50 border border-gray-400'}`}><Search className="w-4 h-4" />Search Topics</button>
              </div>
            </div>
            <div className="flex-shrink-0 w-full lg:w-auto lg:min-w-[280px] -m-2">
              <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold text-foreground flex items-center gap-2"><TrendingUp className="w-4 h-4 text-primary" />Your Progress</h2>
                  {completionPercentage === 100 && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yellow-100 text-yellow-800">
                      <Trophy className="w-3 h-3" />
                      <span className="text-xs font-semibold">Master Achieved!</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                      <Target className="w-5 h-5 text-primary" />
                    </div>
                    <div><p className="text-base font-bold text-foreground">{completedCount}/{totalConditions}</p><p className="text-xs text-muted-foreground">Topics Completed</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5 text-green-600" />
                    </div>
                    <div><p className="text-base font-bold text-foreground">{averageScore}%</p><p className="text-xs text-muted-foreground">Average Quiz Score</p></div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-0.5"><p className="text-xs text-muted-foreground">Overall Progress</p><p className="text-xs font-semibold text-foreground">{completionPercentage}%</p></div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div 
                        className="gradient-primary h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${completionPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Conditions Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {filteredConditions.map((condition) => {
              const quiz = quizQuestions[condition.id] || [];
              const score = progress.quizScores[condition.id];
              const isCompleted = progress.completed.has(condition.id);
              const ConditionIcon = condition.icon;
              const completedSectionsCount = getCompletedSectionsCount(condition.id);
              const totalRequiredSections = quiz.length > 0 ? 3 : 2; // learn, quiz (if exists), checklist
              return (
                <div
                  key={condition.id}
                  className={`group relative bg-white rounded-2xl shadow-md border-2 transition-all cursor-pointer overflow-hidden ${
                    isCompleted   ? 'border-green-300 bg-green-50/30'  : 'border-gray-400 hover:border-primary/50'  } hover:shadow-xl`}
                  onClick={() => {
                    setSelectedCondition(selectedCondition === condition.id ? null : condition.id);
                    setActiveTab('learn');
                    setProgress(prev => ({ ...prev, lastViewed: condition.id }));
                  }} >
                  <div className="p-3">
                    <div className="flex items-start justify-between mb-2">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md ${
                        isCompleted ? 'bg-green-100' : 'bg-primary/10'
                      }`}>
                        <ConditionIcon className={`w-5 h-5 ${isCompleted ? 'text-green-600' : 'text-primary'}`} />
                      </div>
                      {isCompleted && (
                        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-green-100">
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                          {score !== undefined && (
                            <span className="text-xs font-semibold text-green-700">{score}%</span>
                          )}
                        </div>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-foreground mb-1">{condition.name}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-2">{condition.description}</p>
                    {/* Progress Indicator */}
                    {!isCompleted && completedSectionsCount > 0 && (
                      <div className="mb-2">
                        <div className="flex items-center justify-between text-xs mb-0.5"><span className="text-muted-foreground">Progress</span><span className="font-semibold text-foreground">{completedSectionsCount}/{totalRequiredSections} sections</span></div>
                        <div className="w-full bg-gray-200 rounded-full h-1.5">
                          <div  className="gradient-primary h-1.5 rounded-full transition-all duration-300"  style={{ width: `${(completedSectionsCount / totalRequiredSections) * 100}%` }} />
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="w-4 h-4" /><span>Learn More</span><ChevronRight className="w-4 h-4" /></div>
                  </div>
                  {isCompleted && <div className="absolute top-0 right-0 w-0 h-0 border-t-[20px] border-r-[20px] border-t-green-500 border-r-transparent" />}
                </div>
              );
            })}
          </div>
          {/* Detailed Learning Panel */}
          {selectedCondition && (() => {
            const condition = conditions.find(c => c.id === selectedCondition);
            if (!condition) return null;
            const quiz = quizQuestions[condition.id] || [];
            const score = showQuizResults[condition.id] ? getQuizScore(condition.id) : null;
            const savedScore = progress.quizScores[condition.id];
            const ConditionIcon = condition.icon;
            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-black/40 backdrop-blur-md animate-fade-in" onClick={() => setSelectedCondition(null)} />
                <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden animate-slide-up border border-gray-200">
                  <div className="p-4 border-b border-gray-200 bg-gray-50/80">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                          <ConditionIcon className="w-7 h-7 text-primary" />
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-foreground">{condition.name}</h2><p className="text-sm text-muted-foreground mt-1">{condition.description}</p>
                        </div>
                      </div>
                      <button onClick={() => setSelectedCondition(null)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
                    </div>
                    {/* Tabs */}
                    <div className="flex gap-2 mt-3">
                      {condition.id === 'search-topics' ? (
                        <button onClick={() => setActiveTab('learn')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'learn' ? 'gradient-primary text-primary-foreground shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'}`}><Search className="w-4 h-4" />Search</button>
                      ) : (
                        <>
                          <button onClick={() => setActiveTab('learn')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'learn' ? 'gradient-primary text-primary-foreground shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'}`}><BookOpen className="w-4 h-4" />Understanding</button>
                          {quiz.length > 0 && (
                            <button onClick={() => setActiveTab('quiz')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'quiz' ? 'gradient-primary text-primary-foreground shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'}`}><HelpCircle className="w-4 h-4" />Quiz ({quiz.length}){savedScore !== undefined && <span className="px-2 py-0.5 rounded-full bg-white/50 text-xs">{savedScore}%</span>}</button>
                          )}
                          <button onClick={() => setActiveTab('checklist')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'checklist' ? 'gradient-primary text-primary-foreground shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'}`}><CheckCircle2 className="w-4 h-4" />Best Practices</button>
                          <button onClick={() => setActiveTab('resources')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'resources' ? 'gradient-primary text-primary-foreground shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'}`}><LinkIcon className="w-4 h-4" />Resources</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="p-4 overflow-y-auto max-h-[calc(90vh-240px)]">
                    {/* Search Topics Special UI */}
                    {condition.id === 'search-topics' && activeTab === 'learn' && (
                      <div className="space-y-4">
                        <div><h3 className="text-base font-bold text-foreground mb-2 flex items-center gap-2"><Search className="w-5 h-5 text-primary" />Search Accessibility Topics</h3><p className="text-sm text-muted-foreground leading-relaxed mb-4">{condition.learnContent.explainer}</p></div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setSearchError(null); setSearchResult(null); setSearchResources(null); }}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearchTopics()}
                            placeholder="e.g. keyboard navigation, ARIA labels, contrast ratio"
                            className="flex-1 px-4 py-2 rounded-xl border-2 border-gray-400 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                            disabled={searchLoading}
                          />
                          <button
                            onClick={handleSearchTopics}
                            disabled={searchLoading || !searchQuery.trim()}
                            className="px-4 py-2 rounded-xl font-semibold gradient-primary text-primary-foreground shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {searchLoading ? 'Searching…' : 'Search'}
                          </button>
                        </div>

                        {searchError && <div className="p-3 rounded-xl bg-red-50 border-2 border-red-200 text-red-800 text-sm">{searchError}</div>}
                        {searchResult && (
                          <div className="space-y-4">
                            <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                              <div className="flex items-center gap-2 mb-2">
                                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                  <Lightbulb className="w-5 h-5 text-primary" />
                                </div>
                                <h4 className="text-base font-bold text-foreground">Core understanding</h4>
                              </div>
                              <div className="pl-10 text-sm leading-relaxed prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: renderSearchMarkdown(searchResult.replace(/^###\s*CORE\s+UNDERSTANDING\s*\n?/i, '').trim()) }} />
                            </div>
                            {searchResources && searchResources.length > 0 && (
                              <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                                <div className="flex items-center gap-2 mb-2">
                                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                    <LinkIcon className="w-5 h-5 text-primary" />
                                  </div>
                                  <h4 className="text-base font-bold text-foreground">Suggested resources</h4>
                                </div>
                                <ul className="space-y-2">
                                  {searchResources.map((item, i) => (
                                    <li key={i} className="bg-gray-50 rounded-lg p-2.5 border border-gray-200 hover:border-gray-300 transition-colors">
                                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-3 group">
                                        <div className="flex-1">
                                          <h5 className="text-sm font-semibold text-foreground group-hover:text-primary mb-1 flex items-center gap-2">
                                            {item.title}
                                            <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                                          </h5>
                                          <p className="text-xs text-muted-foreground">{item.type === 'wcag' ? 'WCAG / W3C' : item.type === 'tool' ? 'Tool' : 'Article'}</p>
                                        </div>
                                        <ExternalLink className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Understanding Tab (skip for search-topics; that panel has its own content above) */}
                    {activeTab === 'learn' && condition.id !== 'search-topics' && (
                      <div className="space-y-3">
                        {/* Section 1: Core Understanding */}
                        <div className="bg-white border-2 border-gray-200 rounded-xl p-2.5 shadow-sm">
                          <div className="flex items-center gap-2 mb-1.5"><div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Lightbulb className="w-5 h-5 text-primary" /></div><h3 className="text-base font-bold text-foreground">Core Understanding</h3></div>
                          <div className="pl-10"><p className="text-sm text-muted-foreground leading-relaxed">{condition.learnContent.explainer}</p></div>
                        </div>
                        {/* Section 2: Real-World Impact */}
                        {condition.learnContent.realWorldImpact && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-2.5 shadow-sm">
                            <div className="flex items-center gap-2 mb-1.5">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <AlertCircle className="w-5 h-5 text-primary" />
                              </div>
                              <h3 className="text-base font-bold text-foreground">Real-World Impact</h3>
                            </div>
                            <div className="pl-10"><p className="text-sm text-muted-foreground leading-relaxed">{condition.learnContent.realWorldImpact}</p></div>
                          </div>
                        )}
                        {/* Section 3: User Scenario */}
                        {condition.learnContent.scenario && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-2.5 shadow-sm">
                            <div className="flex items-center gap-2 mb-1.5">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <Users className="w-5 h-5 text-primary" />
                              </div>
                              <h3 className="text-base font-bold text-foreground">Real User Scenario</h3>
                            </div>
                            <div className="pl-10"><div className="bg-gray-50 rounded-lg p-2 border border-gray-200"><p className="text-sm text-muted-foreground leading-relaxed italic">"{condition.learnContent.scenario}"</p></div></div>
                          </div>
                        )}
                        {/* Section 4: Case Study */}
                        {condition.learnContent.caseStudy && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-2.5 shadow-sm">
                            <div className="flex items-center gap-2 mb-1.5">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <Star className="w-5 h-5 text-primary" />
                              </div>
                              <h3 className="text-base font-bold text-foreground">Case Study</h3>
                            </div>
                            <div className="pl-10">
                              <div className="bg-gray-50 rounded-lg p-2 border border-gray-200"><p className="text-sm text-muted-foreground leading-relaxed">{condition.learnContent.caseStudy}</p></div>
                            </div>
                          </div>
                        )}
                        {/* Section 5: Practical Examples */}
                        {condition.learnContent.examples && condition.learnContent.examples.length > 0 && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-2.5 shadow-sm">
                            <div className="flex items-center gap-2 mb-1.5">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <Play className="w-5 h-5 text-primary" />
                              </div>
                              <h3 className="text-base font-bold text-foreground">Practical Examples</h3>
                            </div>
                            <div className="pl-10">
                              <ul className="space-y-2">
                                {condition.learnContent.examples.map((example, i) => (
                                  <li key={i} className="flex items-start gap-3 bg-gray-50 rounded-lg p-2.5 border border-gray-200">
                                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                                      {i + 1}
                                    </div>
                                    <span className="text-sm text-muted-foreground leading-relaxed">{example}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                        {/* Section 6: Code Example */}
                        {condition.learnContent.codeExample && (
                          <div className="bg-gray-900 border-2 border-gray-600 rounded-xl p-3 shadow-sm">
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center border border-gray-600">
                                  <Code className="w-4 h-4 text-gray-300" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-100">Code Example</h3>
                              </div>
                              <button
                                onClick={(e) => {
                                  if (condition.learnContent.codeExample) {
                                    navigator.clipboard.writeText(condition.learnContent.codeExample);
                                    // Show feedback
                                    const btn = e.currentTarget;
                                    const originalHTML = btn.innerHTML;
                                    btn.innerHTML = '<span class="text-green-400 text-xs">✓ Copied!</span>';
                                    setTimeout(() => {
                                      btn.innerHTML = originalHTML;
                                    }, 2000);
                                  }
                                }}
                                className="px-3 py-1.5 text-xs bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 hover:text-white transition-all flex items-center gap-1.5 border border-gray-600 hover:border-blue-400/50 font-semibold">
                                <Zap className="w-3 h-3" />
                                Copy Code
                              </button>
                            </div>
                            <div className="bg-gray-800 rounded-lg p-2.5 border border-gray-600 shadow-inner">
                              <pre className="text-xs text-gray-100 overflow-x-auto font-mono leading-relaxed">
                                <code className="whitespace-pre-wrap break-words">{condition.learnContent.codeExample}</code>
                              </pre>
                            </div>
                          </div>
                        )}
                        {/* Complete Button */}
                        <div className="pt-3 border-t border-gray-400">
                          {isSectionCompleted(condition.id, 'learn') ? (
                            <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 rounded-xl text-green-700">
                              <CheckCircle2 className="w-5 h-5" />
                              <span className="font-semibold">Learn Section Completed</span>
                            </div>
                          ) : (
                            <button onClick={() => markSectionComplete(condition.id, 'learn')} className="w-full px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />Mark Learn Section as Complete</button>
                          )}
                        </div>
                      </div>
                    )}
                    {/* Quiz Tab */}
                    {activeTab === 'quiz' && quiz.length > 0 && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <HelpCircle className="w-4 h-4 text-primary" />
                            <h3 className="text-base font-bold text-foreground">Interactive Quiz</h3>
                          </div>
                          {savedScore !== undefined && (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10">
                              <Award className="w-4 h-4 text-primary" />
                              <span className="text-sm font-semibold text-primary">Best Score: {savedScore}%</span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-4">
                          {quiz.map((q, qIndex) => {
                            const key = `${condition.id}-${qIndex}`;
                            const selectedAnswer = quizAnswers[key];
                            const isCorrect = selectedAnswer === q.correct;
                            const showResult = showQuizResults[condition.id];
                            return (
                              <div key={qIndex} className="bg-white rounded-xl p-3 border-2 border-gray-200 shadow-sm">
                                <h4 className="text-sm font-bold text-foreground mb-1.5 flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">{qIndex + 1}</span>
                                  <span className="text-sm">{q.question}</span>
                                </h4>
                                <div className="space-y-2 mb-1.5">
                                  {q.options.map((option, oIndex) => {
                                    const isSelected = selectedAnswer === oIndex;
                                    let borderColor = 'border-gray-300';
                                    if (showResult) {
                                      if (oIndex === q.correct) {
                                        borderColor = 'border-green-500 bg-green-50';
                                      } else if (isSelected && !isCorrect) {
                                        borderColor = 'border-red-500 bg-red-50';
                                      }
                                    } else if (isSelected) {
                                      borderColor = 'border-primary bg-primary/5';
                                    }

                                    return (
                                      <button key={oIndex} onClick={() => !showResult && handleQuizAnswer(condition.id, qIndex, oIndex)} disabled={showResult} className={`w-full text-left p-2 rounded-lg border-2 ${borderColor} transition-all shadow-sm text-sm ${!showResult ? 'hover:border-primary/50 hover:shadow-md cursor-pointer' : 'cursor-default'}`}><div className="flex items-center gap-2"><span className="font-medium text-foreground text-sm">{option}</span>{showResult && oIndex === q.correct && <CheckCircle2 className="w-5 h-5 text-green-600 ml-auto" />}{showResult && isSelected && !isCorrect && <X className="w-5 h-5 text-red-600 ml-auto" />}</div></button>
                                    );
                                  })}
                                </div>
                                {showResult && (
                                  <div className={`p-2 rounded-lg border border-gray-200 ${
                                    isCorrect ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'
                                  }`}>
                                    <p className="text-xs font-semibold text-foreground mb-0.5">{isCorrect ? '✓ Correct!' : 'Explanation:'}</p><p className="text-xs text-muted-foreground leading-relaxed">{q.explanation}</p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between">
                          {!showQuizResults[condition.id] ? (
                            <button onClick={() => checkQuiz(condition.id)} disabled={quiz.some((_, i) => quizAnswers[`${condition.id}-${i}`] === undefined)} className="px-4 py-2 text-sm gradient-primary text-primary-foreground rounded-xl font-semibold shadow-sm hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed">Check Answers</button>
                          ) : (
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-2">
                                <Award className="w-4 h-4 text-primary" />
                                <span className="text-sm font-semibold text-foreground">Score: {score?.correct}/{score?.total} ({savedScore}%)</span>
                              </div>
                              <button onClick={() => resetQuiz(condition.id)} className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all">Retake Quiz</button>
                            </div>
                          )}
                        </div>
                        {/* Quiz Completion Status */}
                        {showQuizResults[condition.id] && isSectionCompleted(condition.id, 'quiz') && (
                          <div className="pt-3 border-t border-gray-200">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-xl text-primary">
                              <CheckCircle2 className="w-4 h-4" />
                              <span className="text-sm font-semibold">Quiz Section Completed</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Checklist Tab */}
                    {activeTab === 'checklist' && (
                      <div>
                          <h3 className="text-base font-bold text-foreground mb-3 flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-primary" />Best Practices Checklist</h3>
                        <ul className="space-y-2 mb-4">
                          {condition.learnContent.checklist.map((item, i) => (
                            <li key={i} className="flex items-start gap-3 bg-white rounded-lg p-3 border border-gray-200 hover:border-gray-300 transition-colors">
                              <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                              <span className="text-sm text-muted-foreground leading-relaxed">{item}</span>
                            </li>
                          ))}
                        </ul>
                        {/* Complete Button */}
                        <div className="pt-3 border-t border-gray-200">
                          {isSectionCompleted(condition.id, 'checklist') ? (
                            <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-xl text-primary font-semibold">
                              <CheckCircle2 className="w-5 h-5" />
                              <span className="font-semibold">Best Practices Completed</span>
                            </div>
                          ) : (
                            <button onClick={() => markSectionComplete(condition.id, 'checklist')} className="w-full px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />Mark Best Practices as Complete</button>
                          )}
                        </div>
                      </div>
                    )}
                    {/* Resources Tab */}
                    {activeTab === 'resources' && (
                      <div className="space-y-4">
                        <div>
                          <h3 className="text-base font-bold text-foreground mb-3 flex items-center gap-2"><LinkIcon className="w-5 h-5 text-primary" />Learning Resources</h3>
                          <p className="text-sm text-muted-foreground mb-4">Explore WCAG guidelines, articles, videos, and tools to deepen your understanding of {condition.name}.</p>
                        </div>
                        {/* WCAG Guidelines */}
                        {condition.learnContent.resources?.wcag && condition.learnContent.resources.wcag.length > 0 && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><FileText className="w-5 h-5 text-primary" /></div>
                              <h4 className="text-base font-bold text-foreground">WCAG Guidelines</h4>
                            </div>
<ul className="space-y-2">
                            {condition.learnContent.resources.wcag.map((item, i) => (
                                <li key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200 hover:border-gray-300 transition-colors"><a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-3 group"><div className="flex-1"><h5 className="text-sm font-semibold text-foreground group-hover:text-primary mb-1 flex items-center gap-2">{item.title}<ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" /></h5>{item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}</div><ExternalLink className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" /></a></li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {/* Articles */}
                        {condition.learnContent.resources?.articles && condition.learnContent.resources.articles.length > 0 && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><BookOpen className="w-5 h-5 text-primary" /></div>
                              <h4 className="text-base font-bold text-foreground">Articles & Guides</h4>
                            </div>
                            <ul className="space-y-2">
                              {condition.learnContent.resources.articles.map((item, i) => (
                                <li key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200 hover:border-gray-300 transition-colors"><a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-3 group"><div className="flex-1"><h5 className="text-sm font-semibold text-foreground group-hover:text-primary mb-1 flex items-center gap-2">{item.title}<ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" /></h5>{item.source && <p className="text-sm text-muted-foreground">Source: {item.source}</p>}</div><ExternalLink className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" /></a></li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {/* Videos */}
                        {condition.learnContent.resources?.videos && condition.learnContent.resources.videos.length > 0 && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Video className="w-5 h-5 text-primary" /></div>
                              <h4 className="text-base font-bold text-foreground">Videos & Tutorials</h4>
                            </div>
                            <ul className="space-y-2">
                              {condition.learnContent.resources.videos.map((item, i) => (
                                <li key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200 hover:border-gray-300 transition-colors"><a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-3 group"><div className="flex-1"><h5 className="text-sm font-semibold text-foreground group-hover:text-primary mb-1 flex items-center gap-2">{item.title}<ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" /></h5>{item.duration && <p className="text-sm text-muted-foreground">Duration: {item.duration}</p>}</div><Video className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" /></a></li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {/* Tools */}
                        {condition.learnContent.resources?.tools && condition.learnContent.resources.tools.length > 0 && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Zap className="w-5 h-5 text-primary" /></div>
                              <h4 className="text-base font-bold text-foreground">Tools & Checkers</h4>
                            </div>
                            <ul className="space-y-2">
                              {condition.learnContent.resources.tools.map((item, i) => (
                                <li key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200 hover:border-gray-300 transition-colors"><a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-3 group"><div className="flex-1"><h5 className="text-sm font-semibold text-foreground group-hover:text-primary mb-1 flex items-center gap-2">{item.title}<ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" /></h5>{item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}</div><ExternalLink className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" /></a></li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {/* Default Resources if none specified */}
                        {!condition.learnContent.resources && (
                          <div className="bg-white border-2 border-gray-200 rounded-xl p-3 shadow-sm">
                            <div className="text-center py-8">
                              <LinkIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                              <p className="text-gray-600 mb-4">Resources coming soon for this topic.</p>
                              <div className="space-y-3 text-left max-w-md mx-auto">
                                <a href="https://www.w3.org/WAI/WCAG21/quickref/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:text-primary/80 transition-colors"><ExternalLink className="w-4 h-4" /><span>WCAG 2.1 Quick Reference</span></a>
                                <a href="https://webaim.org/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:text-primary/80 transition-colors"><ExternalLink className="w-4 h-4" /><span>WebAIM Resources</span></a>
                                <a href="https://www.a11yproject.com/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:text-primary/80 transition-colors"><ExternalLink className="w-4 h-4" /><span>A11y Project</span></a>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>
    </div>
  );
}
