import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { strings } from '../../strings/en';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { invokeAuthedApi } from '../auth/supabase';

export function InviteAcceptPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'done' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    let active = true;

    void invokeAuthedApi('contacts-api', {
      action: 'acceptInvite',
      code,
    })
      .then(() => {
        if (active) setStatus('done');
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Invalid invite link.',
          );
          setStatus('error');
        }
      });

    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4">
      <Card className="w-full max-w-md space-y-4 p-6 text-center">
        {status === 'loading' ? (
          <p className="text-[17px] font-medium">
            {strings.people.inviteAcceptTitle}
          </p>
        ) : null}
        {status === 'done' ? (
          <>
            <p className="text-[17px] font-medium">
              {strings.people.inviteAcceptDone}
            </p>
            <Button type="button" onClick={() => navigate('/')}>
              {strings.people.inviteAcceptButton}
            </Button>
          </>
        ) : null}
        {status === 'error' ? (
          <>
            <p role="alert" className="text-[15px] text-[var(--color-red)]">
              {errorMessage}
            </p>
            <Button type="button" variant="secondary" onClick={() => navigate('/')}>
              {strings.common.back}
            </Button>
          </>
        ) : null}
      </Card>
    </div>
  );
}
