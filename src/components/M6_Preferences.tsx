import { useState, useEffect } from 'react';
import { ArrowLeft, Settings, Eye, Type, Palette, Zap, Save, RotateCw, CheckCircle2, Info } from 'lucide-react';

interface UserPreferences {
  accessibility_preset: string;
  high_contrast: boolean;
  high_luminance_boost: boolean;
  colorblind_deutan: boolean;
  colorblind_protan: boolean;
  colorblind_tritan: boolean;
  readability_font: boolean;
  text_spacing: boolean;
  cognitive_focus: boolean;
  reduced_motion: boolean;
  visual_focus_mask: boolean;
  reading_contrast_sepia: boolean;
  enhanced_readability_mode: boolean;
  larger_text: boolean;
  ai_mode: string;
}

interface M6_PreferencesProps {
  onBack?: () => void;
  userId?: string;
}

const API_BASE = 'http://localhost:8000';

export function M6_Preferences({ onBack, userId }: M6_PreferencesProps = {}) {
  const [preferences, setPreferences] = useState<UserPreferences>({
    accessibility_preset: 'none',
    high_contrast: false,
    high_luminance_boost: false,
    colorblind_deutan: false,
    colorblind_protan: false,
    colorblind_tritan: false,
    readability_font: false,
    text_spacing: false,
    cognitive_focus: false,
    reduced_motion: false,
    visual_focus_mask: false,
    reading_contrast_sepia: false,
    enhanced_readability_mode: false,
    larger_text: false,
    ai_mode: 'enhanced_readability'
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [userEmail, setUserEmail] = useState<string>('');

  useEffect(() => {
    if (userId) {
      loadPreferences();
    } else {
      setIsLoading(false);
    }
  }, [userId]);

  const loadPreferences = async () => {
    try {
      const response = await fetch(`${API_BASE}/user/${userId}/preferences`);
      if (response.ok) {
        const data = await response.json();
        setPreferences(data.preferences || preferences);
      }
      // Try to get user info for welcome message
      const userResponse = await fetch(`${API_BASE}/auth/me/${userId}`);
      if (userResponse.ok) {
        const userData = await userResponse.json();
        setUserEmail(userData.user?.email || '');
      }
    } catch (error) {
      console.error('Failed to load preferences', error);
    } finally {
      setIsLoading(false);
    }
  };

  const savePreferences = async () => {
    if (!userId) {
      alert('Please log in to save preferences');
      return;
    }

    setIsSaving(true);
    setSaveStatus('idle');
    try {
      const response = await fetch(`${API_BASE}/user/${userId}/preferences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences })
      });

      if (response.ok) {
        setSaveStatus('success');
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      console.error('Failed to save preferences', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const checkPresetMatch = (prefs: UserPreferences): string => {
    // Check if current preferences match any preset exactly
    const presets = {
      none: {
        accessibility_preset: 'none',
        high_contrast: false,
        high_luminance_boost: false,
        colorblind_deutan: false,
        colorblind_protan: false,
        colorblind_tritan: false,
        readability_font: false,
        text_spacing: false,
        cognitive_focus: false,
        reduced_motion: false,
        visual_focus_mask: false,
        reading_contrast_sepia: false,
        enhanced_readability_mode: false,
        larger_text: false,
        ai_mode: 'enhanced_readability'
      },
      enhanced_visibility: {
        accessibility_preset: 'enhanced_visibility',
        high_contrast: true,
        high_luminance_boost: true,
        colorblind_deutan: false,
        colorblind_protan: false,
        colorblind_tritan: false,
        readability_font: false,
        text_spacing: false,
        cognitive_focus: false,
        reduced_motion: false,
        visual_focus_mask: true,
        reading_contrast_sepia: false,
        enhanced_readability_mode: false,
        larger_text: false,
        ai_mode: 'enhanced_readability'
      },
      reading_support: {
        accessibility_preset: 'reading_support',
        high_contrast: false,
        high_luminance_boost: false,
        colorblind_deutan: false,
        colorblind_protan: false,
        colorblind_tritan: false,
        readability_font: true,
        text_spacing: true,
        cognitive_focus: false,
        reduced_motion: false,
        visual_focus_mask: false,
        reading_contrast_sepia: false,
        enhanced_readability_mode: true,
        larger_text: true,
        ai_mode: 'enhanced_readability'
      },
      focus_mode: {
        accessibility_preset: 'focus_mode',
        high_contrast: false,
        high_luminance_boost: false,
        colorblind_deutan: false,
        colorblind_protan: false,
        colorblind_tritan: false,
        readability_font: false,
        text_spacing: false,
        cognitive_focus: true,
        reduced_motion: true,
        visual_focus_mask: true,
        reading_contrast_sepia: false,
        enhanced_readability_mode: false,
        larger_text: false,
        ai_mode: 'enhanced_readability'
      },
      motor_accessibility: {
        accessibility_preset: 'motor_accessibility',
        high_contrast: true,
        high_luminance_boost: false,
        colorblind_deutan: false,
        colorblind_protan: false,
        colorblind_tritan: false,
        readability_font: false,
        text_spacing: false,
        cognitive_focus: false,
        reduced_motion: false,
        visual_focus_mask: false,
        reading_contrast_sepia: false,
        enhanced_readability_mode: false,
        larger_text: true,
        ai_mode: 'enhanced_readability'
      },
    };

    // Compare current prefs with each preset (excluding accessibility_preset and ai_mode for comparison)
    for (const [presetName, presetConfig] of Object.entries(presets)) {
      let matches = true;
      for (const key in presetConfig) {
        if (key === 'accessibility_preset' || key === 'ai_mode') continue;
        if (prefs[key as keyof UserPreferences] !== presetConfig[key as keyof typeof presetConfig]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return presetName;
      }
    }
    return 'none'; // Custom configuration
  };

  const updatePreference = (key: keyof UserPreferences, value: any) => {
    setPreferences(prev => {
      const updated = { ...prev, [key]: value };
      // If user manually changes a setting (not accessibility_preset itself), check if it matches a preset
      if (key !== 'accessibility_preset') {
        const matchedPreset = checkPresetMatch(updated);
        updated.accessibility_preset = matchedPreset;
      }
      return updated;
    });
  };

  const applyPreset = (presetValue: string) => {
    // Preserve current AI mode when applying presets
    const currentAiMode = preferences.ai_mode;
    
    const defaultPrefs: UserPreferences = {
      accessibility_preset: presetValue,
      high_contrast: false,
      high_luminance_boost: false,
      colorblind_deutan: false,
      colorblind_protan: false,
      colorblind_tritan: false,
      readability_font: false,
      text_spacing: false,
      cognitive_focus: false,
      reduced_motion: false,
      visual_focus_mask: false,
      reading_contrast_sepia: false,
      enhanced_readability_mode: false,
      larger_text: false,
      ai_mode: currentAiMode // Preserve current AI mode
    };

    switch (presetValue) {
      case 'none':
        setPreferences(defaultPrefs);
        break;
      case 'enhanced_visibility':
        setPreferences({
          ...defaultPrefs,
          accessibility_preset: presetValue,
          high_contrast: true,
          high_luminance_boost: true,
          visual_focus_mask: true
        });
        break;
      case 'reading_support':
        setPreferences({
          ...defaultPrefs,
          accessibility_preset: presetValue,
          readability_font: true,
          text_spacing: true,
          larger_text: true,
          enhanced_readability_mode: true
        });
        break;
      case 'focus_mode':
        setPreferences({
          ...defaultPrefs,
          accessibility_preset: presetValue,
          cognitive_focus: true,
          reduced_motion: true,
          visual_focus_mask: true
        });
        break;
      case 'motor_accessibility':
        setPreferences({
          ...defaultPrefs,
          accessibility_preset: presetValue,
          larger_text: true,
          high_contrast: true
        });
        break;
      default:
        setPreferences(defaultPrefs);
    }
  };

  const resetToDefaults = () => {
    applyPreset('none');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen gradient-hero flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading preferences...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen gradient-hero">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
              <Settings className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Preferences</span>
          </div>
          <div className="flex items-center gap-3">
            {userEmail && (
              <div className="text-sm text-muted-foreground hidden md:block">
                Welcome, <span className="font-semibold text-foreground">{userEmail.split('@')[0]}</span>
              </div>
            )}
            {saveStatus === 'success' && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>Saved!</span>
              </div>
            )}
            {saveStatus === 'error' && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-sm">
                <Info className="w-4 h-4" />
                <span>Save failed</span>
              </div>
            )}
            <button
              onClick={resetToDefaults}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold text-sm shadow-md hover:bg-gray-200 transition-all flex items-center gap-2"
            >
              <RotateCw className="w-4 h-4" />Reset Preferences
            </button>
            <button
              onClick={savePreferences}
              disabled={isSaving}
              className="px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Save className="w-4 h-4" />{isSaving ? 'Saving...' : 'Save Preferences'}
            </button>
            {onBack && (
              <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors">
                <ArrowLeft className="w-4 h-4" />Back
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-7xl">
          {/* Title */}
          <div className="mb-6">
            <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-2">Accessibility Preferences</h1>
            <p className="text-sm text-muted-foreground">Customize your accessibility settings. These preferences will sync across the web platform and browser extension.</p>
          </div>

          {/* Accessibility Presets */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                <h2 className="text-base font-bold text-foreground">Quick Visual Presets</h2>
              </div>
              <button
                onClick={() => applyPreset('none')}
                className={`px-4 py-2 rounded-lg border-2 transition-all text-sm font-semibold ${
                  preferences.accessibility_preset === 'none'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-gray-200 hover:border-primary/50 text-foreground'
                }`}
              >
                None
              </button>
            </div>
            <p className="text-base text-muted-foreground mb-3">Choose a preset to quickly configure multiple settings, or customize individual options below.</p>
            <div className="grid md:grid-cols-2 gap-3">
              {[
                { value: 'enhanced_visibility', label: 'Enhanced Visibility', desc: 'High contrast and clarity' },
                { value: 'reading_support', label: 'Reading Support', desc: 'Optimized for text clarity' },
                { value: 'focus_mode', label: 'Focus Mode', desc: 'Reduced distractions' },
                { value: 'motor_accessibility', label: 'Motor Accessibility', desc: 'Easier interaction' }
              ].map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => applyPreset(preset.value)}
                  className={`px-4 py-3 rounded-lg border-2 transition-all text-left ${
                    preferences.accessibility_preset === preset.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <div className="font-semibold text-base">{preset.label}</div>
                  <div className="text-base text-muted-foreground mt-1">{preset.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {/* Left Column */}
            <div className="space-y-4">
              {/* Visual Comfort Settings */}
              <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Eye className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-bold text-foreground">Visual Comfort Settings</h2>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'high_contrast', label: 'High Contrast', desc: 'Better visibility' },
                    { key: 'high_luminance_boost', label: 'Luminance Boost', desc: 'Brighten content' },
                    { key: 'visual_focus_mask', label: 'Focus Mask', desc: 'Highlight focus' },
                    { key: 'reading_contrast_sepia', label: 'Sepia Tone', desc: 'Comfortable reading' }
                  ].map(({ key, label, desc }) => (
                    <div key={key} className="p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="font-semibold text-base text-foreground truncate">{label}</div>
                          <div className="text-base text-muted-foreground mt-0.5">{desc}</div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={preferences[key as keyof UserPreferences] as boolean}
                            onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Color Vision Support */}
              <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Palette className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-bold text-foreground">Color Vision Support</h2>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    { key: 'colorblind_deutan', label: 'Deuteranopia', desc: 'Green color support' },
                    { key: 'colorblind_protan', label: 'Protanopia', desc: 'Red color support' },
                    { key: 'colorblind_tritan', label: 'Tritanopia', desc: 'Blue color support' }
                  ].map(({ key, label, desc }) => (
                    <div key={key} className="p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="font-semibold text-base text-foreground">{label}</div>
                          <div className="text-base text-muted-foreground mt-0.5">{desc}</div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={preferences[key as keyof UserPreferences] as boolean}
                            onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              {/* Readability Preferences */}
              <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Type className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-bold text-foreground">Readability Preferences</h2>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'readability_font', label: 'Readability Font', desc: 'Optimized fonts' },
                    { key: 'text_spacing', label: 'Text Spacing', desc: 'Letter & word spacing' },
                    { key: 'larger_text', label: 'Larger Text', desc: 'Increase font size' },
                    { key: 'enhanced_readability_mode', label: 'Enhanced Mode', desc: 'Full enhancements' }
                  ].map(({ key, label, desc }) => (
                    <div key={key} className="p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="font-semibold text-base text-foreground truncate">{label}</div>
                          <div className="text-base text-muted-foreground mt-0.5">{desc}</div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={preferences[key as keyof UserPreferences] as boolean}
                            onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Motion & Focus Settings */}
              <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <RotateCw className="w-4 h-4 text-primary" />
                  <h2 className="text-base font-bold text-foreground">Motion & Focus Settings</h2>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    { key: 'reduced_motion', label: 'Reduced Motion', desc: 'Minimize animations' },
                    { key: 'cognitive_focus', label: 'Cognitive Focus', desc: 'Reduce distractions' }
                  ].map(({ key, label, desc }) => (
                    <div key={key} className="p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="font-semibold text-base text-foreground truncate">{label}</div>
                          <div className="text-base text-muted-foreground mt-0.5">{desc}</div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={preferences[key as keyof UserPreferences] as boolean}
                            onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Content Rewrite Mode */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200/50 p-4 mb-4">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-4 h-4 text-primary" />
              <h2 className="text-base font-bold text-foreground">Content Rewrite Mode</h2>
            </div>
            <p className="text-base text-muted-foreground mb-3">Select an AI-powered content rewrite mode. These preferences will sync with the browser extension.</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'enhanced_readability', label: 'Enhanced Readability Mode', desc: 'Improve text clarity and comprehension' },
                { value: 'distraction_reduced_focus', label: 'Distraction-Reduced Focus Mode', desc: 'Minimize distractions for better focus' },
                { value: 'simplified_language', label: 'Simplified Language Mode', desc: 'Simplify complex language and terminology' },
                { value: 'cognitive_load_reduction', label: 'Cognitive Load Reduction Mode', desc: 'Reduce mental effort required to process content' },
                { value: 'visual_comfort_clarity', label: 'Visual Comfort & Clarity Mode', desc: 'Optimize visual presentation for comfort' }
              ].map((mode) => (
                <button
                  key={mode.value}
                  onClick={() => updatePreference('ai_mode', mode.value)}
                  className={`px-5 py-4 rounded-lg border-2 transition-all text-left ${
                    preferences.ai_mode === mode.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                >
                  <div className="font-semibold text-base mb-1">{mode.label}</div>
                  <div className="text-base text-muted-foreground">{mode.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Footer Note */}
          <div className="text-center">
            <div className="text-xs text-muted-foreground">
              Preferences are stored securely and sync across devices
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

