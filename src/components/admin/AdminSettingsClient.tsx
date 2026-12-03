'use client';

import React, { useState } from 'react';
import { Trash2, Upload, Sparkles, Flame, Settings as SettingsIcon } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button } from '@/components/ui/Primitives';
import type {
  ClassRecord,
  CrAvatar,
  MemeConfig,
  PlatformSettings,
  Profile,
} from '@/types/database';

interface AdminSettingsClientProps {
  profile: Profile;
  initialSettings: PlatformSettings;
  classes: ClassRecord[];
  crs: Profile[];
  initialAvatars: CrAvatar[];
  initialMemes: MemeConfig[];
}

export function AdminSettingsClient({
  profile,
  initialSettings,
  classes,
  crs,
  initialAvatars,
  initialMemes,
}: AdminSettingsClientProps) {
  const [settings, setSettings] = useState<PlatformSettings>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // CR Avatars
  const [avatars, setAvatars] = useState<CrAvatar[]>(initialAvatars);
  const [selectedCrId, setSelectedCrId] = useState(crs[0]?.id || '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);

  // Meme Configs
  const [memes, setMemes] = useState<MemeConfig[]>(initialMemes);
  const [memeLabel, setMemeLabel] = useState('');
  const [minPending, setMinPending] = useState(0);
  const [maxPending, setMaxPending] = useState<string>('1');
  const [isDefaultMeme, setIsDefaultMeme] = useState(false);
  const [memeFile, setMemeFile] = useState<File | null>(null);
  const [memePreview, setMemePreview] = useState<string | null>(null);
  const [uploadingMeme, setUploadingMeme] = useState(false);
  const [memeMsg, setMemeMsg] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('platform_settings')
        .update({
          require_registration_approval: settings.require_registration_approval,
          cr_can_view_individual_progress: settings.cr_can_view_individual_progress,
          admin_instagram_url: settings.admin_instagram_url.trim(),
          allowed_email_domain: settings.allowed_email_domain.trim().toLowerCase(),
          admission_number_regex: settings.admission_number_regex.trim(),
          meme_feature_enabled: settings.meme_feature_enabled,
          meme_auto_reveal_enabled: settings.meme_auto_reveal_enabled,
          meme_auto_reveal_threshold: settings.meme_auto_reveal_threshold,
          meme_auto_reveal_window_hours: settings.meme_auto_reveal_window_hours,
        })
        .eq('id', 1)
        .select('*')
        .single();

      if (error) {
        setSettingsMsg(error.message);
        return;
      }
      if (data) setSettings(data as PlatformSettings);
      setSettingsMsg('Platform settings saved.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadCrAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCrId || !avatarFile) return;
    const cr = crs.find((c) => c.id === selectedCrId);
    if (!cr || !cr.class_id) {
      setAvatarMsg('Selected CR has no assigned class.');
      return;
    }

    setUploadingAvatar(true);
    setAvatarMsg(null);
    try {
      const fd = new FormData();
      fd.append('bucket', 'cr-avatars');
      fd.append('file', avatarFile);

      const uploadRes = await fetch('/api/admin/storage/upload', { method: 'POST', body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        setAvatarMsg(uploadData.error || 'Upload failed.');
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase
        .from('cr_avatars')
        .upsert(
          {
            cr_id: cr.id,
            class_id: cr.class_id,
            storage_path: uploadData.storage_path,
            public_url: uploadData.public_url,
            uploaded_by: profile.id,
          },
          { onConflict: 'cr_id,class_id' }
        )
        .select('*, cr:profiles!cr_avatars_cr_id_fkey(*), classes(*)')
        .single();

      if (error || !data) {
        setAvatarMsg(error?.message || 'Could not save avatar.');
        return;
      }

      setAvatars((prev) => {
        const filtered = prev.filter((a) => !(a.cr_id === cr.id && a.class_id === cr.class_id));
        return [data as CrAvatar, ...filtered];
      });
      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarMsg('CR notification avatar saved.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDeleteAvatar = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('cr_avatars').delete().eq('id', id);
    if (!error) setAvatars((prev) => prev.filter((a) => a.id !== id));
  };

  const handleAddMeme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memeFile || !memeLabel.trim()) return;
    setUploadingMeme(true);
    setMemeMsg(null);
    try {
      const fd = new FormData();
      fd.append('bucket', 'meme-images');
      fd.append('file', memeFile);

      const uploadRes = await fetch('/api/admin/storage/upload', { method: 'POST', body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        setMemeMsg(uploadData.error || 'Upload failed.');
        return;
      }

      const supabase = createClient();
      const parsedMax = maxPending.trim() === '' ? null : Number(maxPending);
      const { data, error } = await supabase
        .from('meme_configs')
        .insert({
          label: memeLabel.trim(),
          min_pending: minPending,
          max_pending: parsedMax,
          is_default: isDefaultMeme,
          storage_path: uploadData.storage_path,
          image_url: uploadData.public_url,
          sort_order: memes.length,
        })
        .select('*')
        .single();

      if (error || !data) {
        setMemeMsg(error?.message || 'Could not save meme config.');
        return;
      }

      setMemes((prev) => [...prev, data as MemeConfig]);
      setMemeLabel('');
      setMemeFile(null);
      setMemePreview(null);
      setMemeMsg('Meme level added.');
    } finally {
      setUploadingMeme(false);
    }
  };

  const handleDeleteMeme = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('meme_configs').delete().eq('id', id);
    if (!error) setMemes((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <AppShell profile={profile}>
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="text-xl font-semibold text-brand-text flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-brand-accent" />
            Platform Settings & Customization
          </h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Configure access rules, CR notification avatars, and NotCooked Meme Status.
          </p>
        </div>

        {/* 1. General & Automatic Meme Trigger Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-brand-text">General & Security Controls</h2>

          <div className="space-y-2.5 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.require_registration_approval}
                onChange={(e) =>
                  setSettings({ ...settings, require_registration_approval: e.target.checked })
                }
                className="rounded border-brand-border text-brand-accent"
              />
              <span>Require Admin approval for new student registrations</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.cr_can_view_individual_progress}
                onChange={(e) =>
                  setSettings({ ...settings, cr_can_view_individual_progress: e.target.checked })
                }
                className="rounded border-brand-border text-brand-accent"
              />
              <span>Allow CRs to view individual student progress (in addition to class totals)</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Contact Admin Instagram DM URL
              </label>
              <input
                type="url"
                value={settings.admin_instagram_url}
                onChange={(e) =>
                  setSettings({ ...settings, admin_instagram_url: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-text mb-1">
                Allowed College Email Domain
              </label>
              <input
                type="text"
                value={settings.allowed_email_domain}
                onChange={(e) =>
                  setSettings({ ...settings, allowed_email_domain: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-brand-border space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
              Automatic Meme Reveal Settings
            </h3>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.meme_feature_enabled}
                  onChange={(e) =>
                    setSettings({ ...settings, meme_feature_enabled: e.target.checked })
                  }
                  className="rounded border-brand-border text-brand-accent"
                />
                <span>Enable Meme Status feature</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.meme_auto_reveal_enabled}
                  onChange={(e) =>
                    setSettings({ ...settings, meme_auto_reveal_enabled: e.target.checked })
                  }
                  className="rounded border-brand-border text-brand-accent"
                />
                <span>Enable automatic reveal for high workloads</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Min Pending Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  value={settings.meme_auto_reveal_threshold}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      meme_auto_reveal_threshold: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Deadline Window (hours)
                </label>
                <input
                  type="number"
                  min={1}
                  value={settings.meme_auto_reveal_window_hours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      meme_auto_reveal_window_hours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>
            </div>
          </div>

          {settingsMsg && <p className="text-xs text-brand-success">{settingsMsg}</p>}
          <Button type="submit" disabled={savingSettings}>
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </Button>
        </form>

        {/* 2. Class Representative Avatars */}
        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-text flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-accent" />
            Class Representative Notification Avatars
          </h2>
          <p className="text-xs text-brand-muted">
            Upload a transparent-background PNG for a CR. It will gently float beside the
            notification bell for students in their class while they have unread notifications.
          </p>

          <form onSubmit={handleUploadCrAvatar} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Select Class Representative
                </label>
                <select
                  value={selectedCrId}
                  onChange={(e) => setSelectedCrId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                >
                  {crs.length === 0 && <option value="">No CRs appointed yet</option>}
                  {crs.map((cr) => {
                    const cls = classes.find((c) => c.id === cr.class_id);
                    return (
                      <option key={cr.id} value={cr.id}>
                        {cr.full_name} ({cls?.class_name || 'No Class'})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Transparent PNG (max 2MB)
                </label>
                <input
                  type="file"
                  accept="image/png"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setAvatarFile(f);
                    setAvatarPreview(f ? URL.createObjectURL(f) : null);
                  }}
                  className="text-xs text-brand-muted"
                />
              </div>
            </div>

            {avatarPreview && (
              <div className="flex items-center gap-3">
                <img
                  src={avatarPreview}
                  alt="Preview"
                  className="w-12 h-12 object-contain rounded border border-brand-border p-1 bg-brand-sidebar"
                />
                <span className="text-xs text-brand-muted">Preview before saving</span>
              </div>
            )}

            {avatarMsg && <p className="text-xs text-brand-accent">{avatarMsg}</p>}
            <Button type="submit" disabled={uploadingAvatar || !avatarFile || !selectedCrId}>
              <Upload className="w-4 h-4" />
              {uploadingAvatar ? 'Uploading...' : 'Save CR Avatar'}
            </Button>
          </form>

          {avatars.length > 0 && (
            <div className="divide-y divide-brand-border pt-2">
              {avatars.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={a.public_url}
                      alt="CR avatar"
                      className="w-9 h-9 object-contain rounded border border-brand-border p-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-brand-text">{a.cr?.full_name}</p>
                      <p className="text-xs text-brand-muted">{a.classes?.class_name}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAvatar(a.id)}
                    className="p-1.5 rounded-lg text-brand-muted hover:text-brand-danger"
                    title="Remove avatar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Meme Status Management */}
        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-text flex items-center gap-2">
            <Flame className="w-4 h-4 text-brand-warning" />
            Meme Status Management (&ldquo;How Cooked Are You?&rdquo;)
          </h2>

          <form onSubmit={handleAddMeme} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">Label</label>
                <input
                  type="text"
                  required
                  value={memeLabel}
                  onChange={(e) => setMemeLabel(e.target.value)}
                  placeholder="e.g. Fully cooked"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Min Pending
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={minPending}
                  onChange={(e) => setMinPending(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-text mb-1">
                  Max Pending (blank for 9+)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPending}
                  onChange={(e) => setMaxPending(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setMemeFile(f);
                  setMemePreview(f ? URL.createObjectURL(f) : null);
                }}
                className="text-xs text-brand-muted"
              />
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefaultMeme}
                  onChange={(e) => setIsDefaultMeme(e.target.checked)}
                  className="rounded border-brand-border text-brand-accent"
                />
                <span>Default fallback image</span>
              </label>
            </div>

            {memePreview && (
              <img
                src={memePreview}
                alt="Meme preview"
                className="w-24 h-24 object-contain rounded border border-brand-border p-1"
              />
            )}

            {memeMsg && <p className="text-xs text-brand-accent">{memeMsg}</p>}
            <Button type="submit" disabled={uploadingMeme || !memeFile}>
              <Upload className="w-4 h-4" />
              {uploadingMeme ? 'Uploading...' : 'Add Meme Level'}
            </Button>
          </form>

          {memes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {memes.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-brand-border"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={m.image_url}
                      alt={m.label}
                      className="w-12 h-12 object-contain rounded bg-brand-sidebar shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-brand-text truncate">{m.label}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge tone="neutral">
                          {m.min_pending}–{m.max_pending === null ? '∞' : m.max_pending} pending
                        </Badge>
                        {m.is_default && <Badge tone="accent">Default</Badge>}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeme(m.id)}
                    className="p-1.5 rounded-lg text-brand-muted hover:text-brand-danger"
                    title="Delete meme"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
