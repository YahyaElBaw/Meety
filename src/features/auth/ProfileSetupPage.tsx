import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ApiError } from '../../core/apiClient';
import {
  normalizeUsername,
  validateDisplayName,
  validateUsername,
} from '../../core/profileValidation';
import { strings } from '../../strings/en';
import { Avatar } from '../../ui/Avatar';
import { BrandLogo } from '../../ui/BrandLogo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { compressAvatarImage } from './imageCompress';
import { getSupabaseClient, invokeAuthedApi } from './supabase';
import type { UserProfile } from './useAuth';

interface ProfileSetupPageProps {
  initialProfile: UserProfile | null;
  onComplete: () => Promise<unknown>;
}

export function ProfileSetupPage({
  initialProfile,
  onComplete,
}: ProfileSetupPageProps) {
  const client = getSupabaseClient();
  const [username, setUsername] = useState(initialProfile?.username ?? '');
  const [displayName, setDisplayName] = useState(
    initialProfile?.display_name ?? '',
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialProfile?.avatar_url ?? null,
  );
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client) return;

    const uErr = validateUsername(username);
    const dErr = validateDisplayName(displayName);
    setUsernameError(uErr);
    setDisplayNameError(dErr);
    setSubmitError(null);
    if (uErr || dErr) return;

    setSaving(true);
    try {
      let avatarPath = initialProfile?.avatar_path ?? null;

      if (avatarFile) {
        const compressed = await compressAvatarImage(avatarFile);
        const prep = await invokeAuthedApi<{
          storagePath: string;
          signedUrl: string;
        }>('profile-api', { action: 'getAvatarUploadUrl' });

        const uploadRes = await fetch(prep.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'image/jpeg' },
          body: compressed,
        });
        if (!uploadRes.ok) {
          throw new Error('Avatar upload failed');
        }
        avatarPath = prep.storagePath;
      }

      await invokeAuthedApi('profile-api', {
        action: 'upsert',
        username: normalizeUsername(username),
        displayName: displayName.trim(),
        avatarPath,
      });

      await onComplete();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'USERNAME_TAKEN') {
        setUsernameError(strings.profile.usernameTaken);
      } else {
        setSubmitError(strings.profile.saveError);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBackToWelcome = async () => {
    if (!client) return;
    await client.auth.signOut();
  };

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center p-4"
      style={{
        paddingTop: 'calc(16px + env(safe-area-inset-top))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
      }}
    >
      <Card className="w-full max-w-md p-6">
        <BrandLogo variant="wordmark" />
        <h1 className="mt-4 text-[22px] font-semibold tracking-tight">
          {strings.profile.setupTitle}
        </h1>
        <p className="mt-1 text-[15px] text-[var(--color-text-muted)]">
          {strings.profile.setupSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Avatar
              src={previewUrl}
              name={displayName || username || '?'}
              size="lg"
            />
            <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[14px] bg-[var(--color-surface-subtle)] px-4 py-2 text-[15px] font-medium text-[var(--color-text)] hover:opacity-90">
              <span>{strings.profile.changePhoto}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <Input
            label={strings.profile.usernameLabel}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={strings.profile.usernamePlaceholder}
            hint={strings.profile.usernameHint}
            error={usernameError}
            autoCapitalize="none"
            autoCorrect="off"
          />

          <Input
            label={strings.profile.displayNameLabel}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={strings.profile.displayNamePlaceholder}
            error={displayNameError}
          />

          {submitError ? (
            <div
              role="alert"
              className="rounded-[14px] bg-[var(--color-red)] px-3.5 py-2.5 text-[15px] text-white"
            >
              {submitError}
            </div>
          ) : null}

          <Button type="submit" disabled={saving} className="mt-1 w-full">
            {saving ? strings.common.saving : strings.profile.saveProfile}
          </Button>

          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => void handleBackToWelcome()}
            className="w-full text-[14px] text-[var(--color-text-muted)]"
          >
            {strings.auth.backToWelcome}
          </Button>
        </form>
      </Card>
    </div>
  );
}
