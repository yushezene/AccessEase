import { useState, useEffect } from 'react';
import { ArrowLeft, Settings, Eye, Type, Palette, Zap, Save, RotateCw, CheckCircle2, Info, User, Plus, Trash2, Sparkles, Lightbulb, X, ChevronDown, ChevronUp } from 'lucide-react';

interface UserPreferences {
  accessibility_preset: string;
  high_contrast: boolean;
  high_luminance_boost: boolean;
  color_clarity: boolean;
  readability_font: boolean;
  text_spacing: boolean;
  cognitive_focus: boolean;
  reduced_motion: boolean;
  reading_contrast_sepia: boolean;
  enhanced_readability_mode: boolean;
  larger_text: boolean;
  ai_mode: string;
}

interface PreferenceProfile {
  id: string;
  name: string;
  preferences: UserPreferences;
  createdAt: string;
}

interface UsageAnalytics {
  textResizeCount: number;
  aiRewriteCount: number;
  highContrastUsage: number;
  reducedMotionUsage: number;
  largerTextUsage: number;
  lastUpdated: string;
}

interface Recommendation {
  type: 'profile' | 'mode' | 'setting';
  title: string;
  description: string;
  action: () => void;
  confidence: 'high' | 'medium' | 'low';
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
    color_clarity: false,
    readability_font: false,
    text_spacing: false,
    cognitive_focus: false,
    reduced_motion: false,
    reading_contrast_sepia: false,
    enhanced_readability_mode: false,
    larger_text: false,
    ai_mode: 'enhanced_readability'
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [userEmail, setUserEmail] = useState<string>('');
  const [profiles, setProfiles] = useState<PreferenceProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [activeTab, setActiveTab] = useState<'profiles' | 'visual' | 'readability' | 'ai'>('profiles');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [presetChangeMessage, setPresetChangeMessage] = useState<string | null>(null);

  useEffect(() => {
    if (userId) {
      loadPreferences();
    } else {
      setIsLoading(false);
    }
  }, [userId]);

  const loadPreferences = async () => {
    try {
      // Load profiles first
      const profilesResponse = await fetch(`${API_BASE}/user/${userId}/profiles`);
      let loadedProfiles: PreferenceProfile[] = [];
      if (profilesResponse.ok) {
        const profilesData = await profilesResponse.json();
        loadedProfiles = profilesData.profiles || [];
        setProfiles(loadedProfiles);
      }
      
      // Load preferences
      const response = await fetch(`${API_BASE}/user/${userId}/preferences`);
      if (response.ok) {
        const data = await response.json();
        const loadedActiveProfileId = data.active_profile_id || null;
        setActiveProfileId(loadedActiveProfileId);
        
        // If a profile is active, load its preferences, otherwise use saved preferences
        if (loadedActiveProfileId) {
          const activeProfile = loadedProfiles.find((p: PreferenceProfile) => p.id === loadedActiveProfileId);
          if (activeProfile) {
            setPreferences(activeProfile.preferences);
          } else {
            setPreferences(data.preferences || preferences);
          }
        } else {
          setPreferences(data.preferences || preferences);
        }
      }
      
      // Load usage analytics and generate recommendations
      const analyticsResponse = await fetch(`${API_BASE}/user/${userId}/usage-analytics`);
      const analyticsData = analyticsResponse.ok ? await analyticsResponse.json() : null;
      generateRecommendations(analyticsData);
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

  const generateRecommendations = (analytics: UsageAnalytics | null) => {
    const recs: Recommendation[] = [];
    
    // Analyze preferences to generate recommendations
    const hasTextFeatures = preferences.larger_text || preferences.readability_font || preferences.text_spacing;
    const hasVisualFeatures = preferences.high_contrast || preferences.high_luminance_boost;
    const hasFocusFeatures = preferences.cognitive_focus || preferences.reduced_motion;
    const hasReadingFeatures = preferences.enhanced_readability_mode || preferences.reading_contrast_sepia;
    
    // If user has multiple text-related settings -> suggest Reading Profile
    if ((hasTextFeatures && !preferences.enhanced_readability_mode) || (analytics && (analytics.textResizeCount > 5 || analytics.largerTextUsage > 3))) {
      recs.push({ type: 'profile', title: 'Reading Profile', description: 'You use text enhancements. Reading profile optimizes all reading settings.', action: () => { applyPreset('reading_support'); setShowRecommendations(false); }, confidence: 'high' });
    }
    
    // If user has visual settings but not full profile -> suggest Enhanced Visibility
    if ((hasVisualFeatures && !preferences.high_luminance_boost) || (analytics && analytics.highContrastUsage > 5)) {
      recs.push({ type: 'profile', title: 'Enhanced Visibility Profile', description: 'You use visual enhancements. This profile optimizes all visibility settings.', action: () => { applyPreset('enhanced_visibility'); setShowRecommendations(false); }, confidence: 'medium' });
    }
    
    // If user has focus settings -> suggest Focus Mode
    if ((hasFocusFeatures && !preferences.cognitive_focus) || (analytics && analytics.reducedMotionUsage > 3)) {
      recs.push({ type: 'profile', title: 'Focus Mode Profile', description: 'You prefer reduced distractions. Focus Mode optimizes focus settings.', action: () => { applyPreset('focus_mode'); setShowRecommendations(false); }, confidence: 'medium' });
    }
    
    // If AI mode is not optimized for reading but user has reading features
    if (preferences.ai_mode !== 'enhanced_readability' && hasReadingFeatures) {
      recs.push({ type: 'mode', title: 'Enhanced Readability Mode', description: 'Switch AI mode to Enhanced Readability for better text processing.', action: () => { updatePreference('ai_mode', 'enhanced_readability'); setShowRecommendations(false); }, confidence: 'high' });
    }
    
    // If user has many individual settings enabled -> suggest creating a profile
    const enabledCount = Object.values(preferences).filter(v => v === true).length;
    if (enabledCount > 3 && activeProfileId === null && preferences.accessibility_preset === 'none') {
      recs.push({ type: 'profile', title: 'Save as Profile', description: `You have ${enabledCount} settings enabled. Save them as a custom profile for quick access.`, action: () => { setShowProfileModal(true); setShowRecommendations(false); }, confidence: 'medium' });
    }
    
    // If analytics show high AI usage
    if (analytics && analytics.aiRewriteCount > 10 && preferences.ai_mode !== 'enhanced_readability') {
      recs.push({ type: 'mode', title: 'Enhanced Readability Mode', description: 'You use AI rewriting often. Enhanced Readability mode is optimized for this.', action: () => { updatePreference('ai_mode', 'enhanced_readability'); setShowRecommendations(false); }, confidence: 'high' });
    }
    
    setRecommendations(recs);
  };

  const saveProfile = async () => {
    if (!newProfileName.trim() || !userId) return;
    
    const newProfile: PreferenceProfile = {
      id: Date.now().toString(),
      name: newProfileName.trim(),
      preferences: { ...preferences },
      createdAt: new Date().toISOString()
    };
    
    try {
      const response = await fetch(`${API_BASE}/user/${userId}/profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: newProfile })
      });
      
      if (response.ok) {
        setProfiles([...profiles, newProfile]);
        setNewProfileName('');
        setShowProfileModal(false);
        setActiveProfileId(newProfile.id);
        
        // Save the active profile ID to preferences
        await fetch(`${API_BASE}/user/${userId}/preferences`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            preferences: newProfile.preferences,
            active_profile_id: newProfile.id
          })
        });
      }
    } catch (error) {
      console.error('Failed to save profile', error);
    }
  };

  const loadProfile = async (profileId: string) => {
    const profile = profiles.find(p => p.id === profileId);
    if (profile) {
      setPreferences(profile.preferences);
      setActiveProfileId(profileId);
      if (userId) {
        try {
          // Save the active profile ID and preferences to database
          await fetch(`${API_BASE}/user/${userId}/preferences`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              preferences: profile.preferences,
              active_profile_id: profileId
            })
          });
        } catch (error) {
          console.error('Failed to save active profile', error);
        }
      }
    }
  };

  const deleteProfile = async (profileId: string) => {
    if (!userId) return;
    
    try {
      const response = await fetch(`${API_BASE}/user/${userId}/profiles/${profileId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setProfiles(profiles.filter(p => p.id !== profileId));
        if (activeProfileId === profileId) {
          setActiveProfileId(null);
        }
      }
    } catch (error) {
      console.error('Failed to delete profile', error);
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
      // Save preferences
      const response = await fetch(`${API_BASE}/user/${userId}/preferences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          preferences,
          active_profile_id: activeProfileId
        })
      });

      if (response.ok) {
        // If a profile is active, update that profile with current preferences
        if (activeProfileId) {
          const profileIndex = profiles.findIndex(p => p.id === activeProfileId);
          if (profileIndex !== -1) {
            const updatedProfile = {
              ...profiles[profileIndex],
              preferences: { ...preferences }
            };
            
            // Update profile in database
            await fetch(`${API_BASE}/user/${userId}/profiles/${activeProfileId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ profile: updatedProfile })
            });
            
            // Update local state
            setProfiles(profiles.map(p => p.id === activeProfileId ? updatedProfile : p));
          }
        }
        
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

  const trackAnalytics = async (key: string, value: any) => {
    if (!userId) return;
    const updates: any = {};
    if (key === 'larger_text' && value) updates.largerTextUsage = 1;
    if (key === 'high_contrast' && value) updates.highContrastUsage = 1;
    if (key === 'reduced_motion' && value) updates.reducedMotionUsage = 1;
    if (Object.keys(updates).length > 0) {
      try { await fetch(`${API_BASE}/user/${userId}/usage-analytics`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) }); } catch (e) {}
    }
  };

  const updatePreference = (key: keyof UserPreferences, value: any) => {
    trackAnalytics(key, value);
    setPreferences(prev => {
      const updated = { ...prev, [key]: value };
      if (key !== 'accessibility_preset') {
        const previousPreset = prev.accessibility_preset;
        const matchedPreset = checkPresetMatch(updated);
        updated.accessibility_preset = matchedPreset;
        const hadActiveProfile = activeProfileId !== null;
        if (hadActiveProfile) {
          const activeProfile = profiles.find(p => p.id === activeProfileId);
          setActiveProfileId(null);
          if (userId) {
            fetch(`${API_BASE}/user/${userId}/preferences`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ preferences: updated, active_profile_id: null }) });
          }
          setPresetChangeMessage(`Profile "${activeProfile?.name || 'Active'}" cleared (custom settings)`);
          setTimeout(() => setPresetChangeMessage(null), 4000);
        } else {
          if (previousPreset !== 'none' && matchedPreset === 'none') {
            setPresetChangeMessage(`Preset changed to "None" (custom settings)`);
            setTimeout(() => setPresetChangeMessage(null), 4000);
          }
        }
      }
      return updated;
    });
    // Regenerate recommendations after preference change
    setTimeout(() => {
      fetch(`${API_BASE}/user/${userId}/usage-analytics`).then(r => r.json()).then(data => generateRecommendations(data)).catch(() => generateRecommendations(null));
    }, 100);
  };

  const applyPreset = (presetValue: string) => {
    // Clear active profile when applying a preset (they're mutually exclusive)
    if (activeProfileId) {
      setActiveProfileId(null);
    }
    
    // Preserve current AI mode when applying presets
    const currentAiMode = preferences.ai_mode;
    
    const defaultPrefs: UserPreferences = {
      accessibility_preset: presetValue,
      high_contrast: false,
      high_luminance_boost: false,
      color_clarity: false,
      readability_font: false,
      text_spacing: false,
      cognitive_focus: false,
      reduced_motion: false,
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
          high_luminance_boost: true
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
          reduced_motion: true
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
    // Regenerate recommendations after preset change
    setTimeout(() => {
      if (userId) {
        fetch(`${API_BASE}/user/${userId}/usage-analytics`).then(r => r.json()).then(data => generateRecommendations(data)).catch(() => generateRecommendations(null));
      }
    }, 100);
  };

  const resetToDefaults = () => {
    applyPreset('none');
  };

  const toggleSection = (section: string) => {
    setCollapsedSections(prev => ({ ...prev, [section]: !prev[section] }));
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
    <div className="min-h-screen gradient-hero" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 1 }}>
      <header className="fixed top-0 left-0 right-0 z-40 glass">
        <div className="container mx-auto max-w-[1360px] px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md"><Settings className="w-5 h-5 text-primary-foreground" /></div>
            <span className="text-xl font-bold text-foreground">Preferences</span>
          </div>
          <div className="flex items-center gap-3">
            {userEmail && <div className="text-sm text-muted-foreground hidden md:block">Welcome, <span className="font-semibold text-foreground">{userEmail.split('@')[0]}</span></div>}
            {saveStatus === 'success' && <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm"><CheckCircle2 className="w-4 h-4" /><span>Saved!</span></div>}
            {saveStatus === 'error' && <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-sm"><Info className="w-4 h-4" /><span>Save failed</span></div>}
            <button onClick={resetToDefaults} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold text-sm shadow-md hover:bg-gray-200 transition-all flex items-center gap-2"><RotateCw className="w-4 h-4" />Reset Preferences</button>
            <button onClick={savePreferences} disabled={isSaving} className="px-4 py-2 gradient-primary text-primary-foreground rounded-xl font-semibold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"><Save className="w-4 h-4" />{isSaving ? 'Saving...' : 'Save Preferences'}</button>
            {onBack && <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground hover:text-primary transition-colors"><ArrowLeft className="w-4 h-4" />Back</button>}
          </div>
        </div>
      </header>

      <section className="pt-20 pb-8 px-4">
        <div className="container mx-auto max-w-[1360px]">
          <div className="mb-4">
            <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-1">Accessibility Preferences</h1>
            <p className="text-sm text-muted-foreground">Customize your accessibility settings. These preferences will sync across the web platform and browser extension.</p>
          </div>

          {/* Tab Navigation */}
          <div className="sticky top-16 z-30 bg-[#eef2f7] backdrop-blur-sm border-b border-gray-200 mb-4 -mx-4 px-4">
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              <button onClick={() => setActiveTab('profiles')} className={`px-4 py-2 rounded-t-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-2 ${activeTab === 'profiles' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><User className="w-4 h-4" />Profiles</button>
              <button onClick={() => setActiveTab('visual')} className={`px-4 py-2 rounded-t-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-2 ${activeTab === 'visual' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><Eye className="w-4 h-4" />Visual</button>
              <button onClick={() => setActiveTab('readability')} className={`px-4 py-2 rounded-t-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-2 ${activeTab === 'readability' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><Type className="w-4 h-4" />Readability</button>
              <button onClick={() => setActiveTab('ai')} className={`px-4 py-2 rounded-t-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-2 ${activeTab === 'ai' ? 'gradient-primary text-primary-foreground shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><Zap className="w-4 h-4" />AI Modes</button>
            </div>
          </div>

          {/* Preset Change Notification */}
          {presetChangeMessage && (
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-3 mb-3 flex items-center justify-between animate-fade-in">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-semibold text-blue-900">{presetChangeMessage}</span>
              </div>
              <button onClick={() => setPresetChangeMessage(null)} className="p-1 hover:bg-blue-100 rounded transition-colors"><X className="w-4 h-4 text-blue-600" /></button>
            </div>
          )}

          {/* Recommendations - Always visible at top */}
          {recommendations.length > 0 && (
            <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-lg shadow-md border border-primary/20 p-3 mb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Smart Recommendations</h2></div>
                <button onClick={() => setShowRecommendations(!showRecommendations)} className="text-xs text-primary hover:text-primary/80 font-semibold">{showRecommendations ? 'Hide' : 'Show'} ({recommendations.length})</button>
            </div>
              {showRecommendations && (
                <div className="space-y-2 mt-2">
                  {recommendations.map((rec, idx) => (
                    <div key={idx} className={`bg-white rounded-lg p-2 border-2 ${rec.confidence === 'high' ? 'border-primary/50' : 'border-gray-200'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Lightbulb className={`w-3 h-3 ${rec.confidence === 'high' ? 'text-primary' : 'text-gray-500'}`} />
                            <h3 className="font-semibold text-base text-foreground">{rec.title}</h3>
                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${rec.confidence === 'high' ? 'bg-primary/20 text-primary' : 'bg-gray-100 text-gray-600'}`}>{rec.confidence}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{rec.description}</p>
                        </div>
                        <button onClick={rec.action} className="px-2 py-1 gradient-primary text-primary-foreground rounded text-xs font-semibold hover:shadow-md transition-all whitespace-nowrap">Apply</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
          )}

          {/* Tab Content */}
          {activeTab === 'profiles' && (
            <div className="space-y-3">
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2"><User className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Preference Profiles</h2></div>
                  <button onClick={() => setShowProfileModal(true)} className="px-2 py-1 bg-primary/10 text-primary rounded text-xs font-semibold hover:bg-primary/20 transition-all flex items-center gap-1"><Plus className="w-3 h-3" />New</button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {/* Current Status Card */}
                  <div className={`p-2 rounded-lg border-2 transition-all ${activeProfileId === null ? 'border-primary bg-primary/10' : 'border-gray-400 bg-gray-50'}`}>
                    <div className="text-sm font-semibold text-foreground mb-1">Currently</div>
                    {activeProfileId === null ? (
                      <div className="text-xs text-primary font-medium">None</div>
                    ) : (
                      <div className="text-xs text-muted-foreground">Profile Active</div>
                    )}
                    {preferences.accessibility_preset !== 'none' && activeProfileId === null && (
                      <div className="text-xs text-muted-foreground mt-1">Using Preset</div>
                    )}
                  </div>
                  {/* User Profiles */}
                  {profiles.map((profile) => (
                    <div key={profile.id} onClick={() => loadProfile(profile.id)} className={`p-2 rounded-lg border-2 transition-all cursor-pointer ${activeProfileId === profile.id ? 'border-primary bg-primary/10' : 'border-gray-400 hover:border-primary/50'}`}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex-1 font-semibold text-sm text-foreground truncate">{profile.name}</div>
                        <button type="button" onClick={(e) => { e.stopPropagation(); deleteProfile(profile.id); }} className="p-0.5 hover:bg-red-100 rounded text-red-600 transition-colors" title="Delete"><Trash2 className="w-3 h-3" /></button>
                      </div>
                      {activeProfileId === profile.id && <div className="text-sm text-primary font-medium">Active</div>}
                    </div>
                  ))}
                </div>
                {profiles.length === 0 && (
                  <div className="text-center py-2 text-sm text-muted-foreground mt-2">No custom profiles yet. Create one to save your settings.</div>
                )}
              </div>
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <button onClick={() => toggleSection('presets')} className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2"><Zap className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Quick Presets</h2></div>
                  {collapsedSections.presets ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                {!collapsedSections.presets && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { value: 'none', label: 'None' },
                      { value: 'enhanced_visibility', label: 'Enhanced Visibility' },
                      { value: 'reading_support', label: 'Reading Support' },
                      { value: 'focus_mode', label: 'Focus Mode' },
                      { value: 'motor_accessibility', label: 'Motor Accessibility' }
                    ].map((preset) => (
                      <button key={preset.value} onClick={() => applyPreset(preset.value)} className={`px-3 py-2 rounded-lg border-2 transition-all text-sm font-semibold ${preferences.accessibility_preset === preset.value ? 'border-primary bg-primary/10 text-primary' : 'border-gray-400 hover:border-primary/50'}`}>{preset.label}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'visual' && (
            <div className="space-y-3">
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <button onClick={() => toggleSection('visual-comfort')} className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2"><Eye className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Visual Comfort</h2></div>
                  {collapsedSections['visual-comfort'] ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                {!collapsedSections['visual-comfort'] && (
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'high_contrast', label: 'High Contrast', desc: 'Better visibility' },
                      { key: 'high_luminance_boost', label: 'Luminance Boost', desc: 'Brighten' },
                      { key: 'reading_contrast_sepia', label: 'Sepia Tone', desc: 'Comfort' }
                  ].map(({ key, label, desc }) => {
                      const isChecked = preferences[key as keyof UserPreferences] as boolean;
                      return (
                      <div key={key} className="p-2 rounded-lg border border-gray-400 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                            <div className="font-semibold text-sm text-foreground truncate">{label}</div>
                            <div className="text-sm text-muted-foreground">{desc}</div>
                        </div>
                        <div className="flex flex-col items-end gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                          <div className="text-xs font-semibold" style={{ filter: 'none', color: isChecked ? '#059669' : '#6b7280' }}>{isChecked ? 'On' : 'Off'}</div>
                          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                              <input type="checkbox" checked={isChecked} onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)} className="sr-only peer" />
                              <div 
                                className="w-8 h-4 rounded-full peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 transition-all relative"
                                style={{
                                  filter: 'none !important',
                                  backgroundColor: isChecked ? '#4f46e5' : '#9ca3af',
                                  border: isChecked ? '1px solid #4338ca' : '1px solid #6b7280',
                                  position: 'relative',
                                  isolation: 'isolate'
                                }}
                              >
                                <div 
                                  className="absolute top-[2px] rounded-full transition-transform shadow-sm"
                                  style={{
                                    filter: 'none !important',
                                    transform: isChecked ? 'translateX(16px)' : 'translateX(2px)',
                                    border: '1px solid #9ca3af',
                                    backgroundColor: '#ffffff',
                                    width: '12px',
                                    height: '12px',
                                    left: '0',
                                    isolation: 'isolate'
                                  }}
                                ></div>
                              </div>
                          </label>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
                )}
              </div>
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <button onClick={() => toggleSection('color-vision')} className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2"><Palette className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Color Vision</h2></div>
                  {collapsedSections['color-vision'] ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                {!collapsedSections['color-vision'] && (
                  <div className="p-2 rounded-lg border border-gray-400 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0 pr-2">
                        <div className="font-semibold text-sm text-foreground">Color Clarity Support</div>
                        <div className="text-sm text-muted-foreground">Improves visibility of color-coded information by reducing reliance on color alone</div>
                      </div>
                      <div className="flex flex-col items-end gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                        <div className="text-xs font-semibold" style={{ filter: 'none', color: preferences.color_clarity ? '#059669' : '#6b7280' }}>{preferences.color_clarity ? 'On' : 'Off'}</div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                          <input type="checkbox" checked={preferences.color_clarity} onChange={(e) => updatePreference('color_clarity', e.target.checked)} className="sr-only peer" />
                          <div 
                            className="w-8 h-4 rounded-full peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 transition-all relative"
                            style={{
                              filter: 'none !important',
                              backgroundColor: preferences.color_clarity ? '#4f46e5' : '#9ca3af',
                              border: preferences.color_clarity ? '1px solid #4338ca' : '1px solid #6b7280',
                              position: 'relative',
                              isolation: 'isolate'
                            }}
                          >
                            <div 
                              className="absolute top-[2px] rounded-full transition-transform shadow-sm"
                              style={{
                                filter: 'none !important',
                                transform: preferences.color_clarity ? 'translateX(16px)' : 'translateX(2px)',
                                border: '1px solid #9ca3af',
                                backgroundColor: '#ffffff',
                                width: '12px',
                                height: '12px',
                                left: '0',
                                isolation: 'isolate'
                              }}
                            ></div>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'readability' && (
            <div className="space-y-3">
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <button onClick={() => toggleSection('readability-settings')} className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2"><Type className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Readability Settings</h2></div>
                  {collapsedSections['readability-settings'] ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                {!collapsedSections['readability-settings'] && (
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'readability_font', label: 'Readability Font', desc: 'Optimized' },
                      { key: 'text_spacing', label: 'Text Spacing', desc: 'Letter spacing' },
                      { key: 'larger_text', label: 'Larger Text', desc: 'Bigger fonts' }
                  ].map(({ key, label, desc }) => {
                      const isChecked = preferences[key as keyof UserPreferences] as boolean;
                      return (
                      <div key={key} className="p-2 rounded-lg border border-gray-400 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                            <div className="font-semibold text-sm text-foreground truncate">{label}</div>
                            <div className="text-sm text-muted-foreground">{desc}</div>
                        </div>
                        <div className="flex flex-col items-end gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                          <div className="text-xs font-semibold" style={{ filter: 'none', color: isChecked ? '#059669' : '#6b7280' }}>{isChecked ? 'On' : 'Off'}</div>
                          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                              <input type="checkbox" checked={isChecked} onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)} className="sr-only peer" />
                              <div 
                                className="w-8 h-4 rounded-full peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 transition-all relative"
                                style={{
                                  filter: 'none !important',
                                  backgroundColor: isChecked ? '#4f46e5' : '#9ca3af',
                                  border: isChecked ? '1px solid #4338ca' : '1px solid #6b7280',
                                  position: 'relative',
                                  isolation: 'isolate'
                                }}
                              >
                                <div 
                                  className="absolute top-[2px] rounded-full transition-transform shadow-sm"
                                  style={{
                                    filter: 'none !important',
                                    transform: isChecked ? 'translateX(16px)' : 'translateX(2px)',
                                    border: '1px solid #9ca3af',
                                    backgroundColor: '#ffffff',
                                    width: '12px',
                                    height: '12px',
                                    left: '0',
                                    isolation: 'isolate'
                                  }}
                                ></div>
                              </div>
                          </label>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
                )}
              </div>
              <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
                <button onClick={() => toggleSection('motion-focus')} className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2"><RotateCw className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">Motion & Focus</h2></div>
                  {collapsedSections['motion-focus'] ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                {!collapsedSections['motion-focus'] && (
                  <div className="grid grid-cols-1 gap-2">
                  {[
                    { key: 'reduced_motion', label: 'Reduced Motion', desc: 'Minimize animations' },
                    { key: 'cognitive_focus', label: 'Cognitive Focus', desc: 'Reduce distractions' }
                  ].map(({ key, label, desc }) => {
                      const isChecked = preferences[key as keyof UserPreferences] as boolean;
                      return (
                      <div key={key} className="p-2 rounded-lg border border-gray-400 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0 pr-2">
                            <div className="font-semibold text-sm text-foreground truncate">{label}</div>
                            <div className="text-sm text-muted-foreground">{desc}</div>
                        </div>
                        <div className="flex flex-col items-end gap-1" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                          <div className="text-xs font-semibold" style={{ filter: 'none', color: isChecked ? '#059669' : '#6b7280' }}>{isChecked ? 'On' : 'Off'}</div>
                          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" style={{ isolation: 'isolate', filter: 'none', position: 'relative', zIndex: 10 }}>
                              <input type="checkbox" checked={isChecked} onChange={(e) => updatePreference(key as keyof UserPreferences, e.target.checked)} className="sr-only peer" />
                              <div 
                                className="w-8 h-4 rounded-full peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 transition-all relative"
                                style={{
                                  filter: 'none !important',
                                  backgroundColor: isChecked ? '#4f46e5' : '#9ca3af',
                                  border: isChecked ? '1px solid #4338ca' : '1px solid #6b7280',
                                  position: 'relative',
                                  isolation: 'isolate'
                                }}
                              >
                                <div 
                                  className="absolute top-[2px] rounded-full transition-transform shadow-sm"
                                  style={{
                                    filter: 'none !important',
                                    transform: isChecked ? 'translateX(16px)' : 'translateX(2px)',
                                    border: '1px solid #9ca3af',
                                    backgroundColor: '#ffffff',
                                    width: '12px',
                                    height: '12px',
                                    left: '0',
                                    isolation: 'isolate'
                                  }}
                                ></div>
                              </div>
                          </label>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="bg-white rounded-lg shadow-md border border-gray-200/50 p-3">
              <div className="flex items-center gap-2 mb-3"><Zap className="w-4 h-4 text-primary" /><h2 className="text-lg font-bold text-foreground">AI Content Rewrite Modes</h2></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {[
                  { value: 'enhanced_readability', label: 'Enhanced Readability', desc: 'Improve clarity' },
                  { value: 'distraction_reduced_focus', label: 'Focus Mode', desc: 'Minimize distractions' },
                  { value: 'simplified_language', label: 'Simplified Language', desc: 'Simplify text' },
                  { value: 'cognitive_load_reduction', label: 'Cognitive Load', desc: 'Reduce effort' },
                  { value: 'visual_comfort_clarity', label: 'Visual Comfort', desc: 'Optimize presentation' }
              ].map((mode) => (
                  <button key={mode.value} onClick={() => updatePreference('ai_mode', mode.value)} className={`px-3 py-2 rounded-lg border-2 transition-all text-left ${preferences.ai_mode === mode.value ? 'border-primary bg-primary/10 text-primary' : 'border-gray-400 hover:border-primary/50'}`}>
                    <div className="font-semibold text-sm mb-0.5">{mode.label}</div>
                    <div className="text-sm text-muted-foreground">{mode.desc}</div>
                </button>
              ))}
            </div>
          </div>
          )}
          <div className="text-center pt-2"><div className="text-sm text-muted-foreground">Preferences sync across devices</div></div>
        </div>
      </section>

      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-foreground">Create New Profile</h3>
              <button onClick={() => { setShowProfileModal(false); setNewProfileName(''); }} className="p-1 hover:bg-gray-100 rounded transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="mb-4">
              <label className="block text-base font-semibold text-foreground mb-2">Profile Name</label>
              <input type="text" value={newProfileName} onChange={(e) => setNewProfileName(e.target.value)} placeholder="e.g., Reading, Focus, Night Mode" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent" onKeyPress={(e) => { if (e.key === 'Enter') saveProfile(); }} />
            </div>
            <div className="text-base text-muted-foreground mb-4">This profile will save your current preference settings.</div>
            <div className="flex gap-3">
              <button onClick={() => { setShowProfileModal(false); setNewProfileName(''); }} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-all">Cancel</button>
              <button onClick={saveProfile} disabled={!newProfileName.trim()} className="flex-1 px-4 py-2 gradient-primary text-primary-foreground rounded-lg font-semibold shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed">Create Profile</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

