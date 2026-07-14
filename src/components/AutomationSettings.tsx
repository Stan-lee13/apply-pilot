import { useState } from 'react';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Bot, AlertTriangle, Pause, Play, Linkedin, CheckCircle2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';

export function AutomationSettings() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const { toast } = useToast();

  const [companyInput, setCompanyInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');

  const { data: runs } = useQuery({
    queryKey: ['auto-apply-runs', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('auto_apply_runs')
        .select('*')
        .eq('user_id', user!.id)
        .order('started_at', { ascending: false })
        .limit(5);
      return data || [];
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  if (!profile) return null;

  const enabled = (profile as any).auto_apply_enabled ?? false;
  const minScore = (profile as any).auto_apply_min_score ?? 75;
  const strict = (profile as any).auto_apply_strict_filters ?? true;
  const pausedUntil = (profile as any).auto_apply_paused_until as string | null;
  const trainingWheels = (profile as any).training_wheels_remaining ?? 3;
  const blacklistCompanies = ((profile as any).blacklist_companies || []) as string[];
  const blacklistKeywords = ((profile as any).blacklist_keywords || []) as string[];
  const lastRun = (profile as any).last_auto_run_at as string | null;
  const linkedinConnectedAt = (profile as any).linkedin_connected_at as string | null;
  const isPaused = pausedUntil && new Date(pausedUntil) > new Date();

  const connectLinkedIn = async () => {
    const { data, error } = await supabase.functions.invoke('linkedin-oauth-start', { body: {} });
    if (error || !data?.url) {
      toast({ title: 'Could not start LinkedIn connect', description: error?.message || 'Try again', variant: 'destructive' });
      return;
    }
    window.location.href = data.url;
  };

  const onToggle = async (v: boolean) => {
    if (v && !window.confirm(
      'Auto-Apply will tailor and submit applications on your behalf every few hours. ' +
      'The first 3 will go to "Awaiting Review" so you can train it. Continue?'
    )) return;
    await update.mutateAsync({ auto_apply_enabled: v } as any);
    toast({ title: v ? 'Auto-Apply enabled' : 'Auto-Apply disabled' });
  };

  const pauseFor = async (days: number) => {
    const until = new Date(Date.now() + days * 86400000).toISOString();
    await update.mutateAsync({ auto_apply_paused_until: until } as any);
    toast({ title: `Paused for ${days} days` });
  };

  const resume = async () => {
    await update.mutateAsync({ auto_apply_paused_until: null } as any);
    toast({ title: 'Resumed' });
  };

  const triggerNow = async () => {
    const { data, error } = await supabase.functions.invoke('auto-apply-user', { body: {} });
    if (error) {
      toast({ title: 'Run failed', description: error.message, variant: 'destructive' });
    } else {
      toast({
        title: 'Run complete',
        description: `Applied ${data?.applied || 0} · Queued ${data?.queued || 0} · Skipped ${data?.skipped || 0}`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Bot className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Autonomous Apply</CardTitle>
                <CardDescription>Search, tailor, and apply on your behalf</CardDescription>
              </div>
            </div>
            <Switch checked={enabled} onCheckedChange={onToggle} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {trainingWheels > 0 && enabled && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Training-wheels mode: the next <b>{trainingWheels}</b> applications will be queued for your review before going hands-off.
              </AlertDescription>
            </Alert>
          )}

          {isPaused && (
            <Alert>
              <Pause className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between gap-3">
                <span>Paused until {new Date(pausedUntil!).toLocaleDateString()}</span>
                <Button size="sm" variant="outline" onClick={resume}>Resume</Button>
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Minimum match score</Label>
              <Badge variant="secondary">{minScore}%</Badge>
            </div>
            <Slider
              value={[minScore]} min={40} max={95} step={5}
              onValueChange={([v]) => update.mutate({ auto_apply_min_score: v } as any)}
            />
            <p className="text-xs text-muted-foreground">Only auto-apply when a job scores at or above this threshold. Lower it if runs report "no matches".</p>

          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Strict filters</Label>
              <p className="text-xs text-muted-foreground">Hard-filter by remote/onsite, employment type, etc.</p>
            </div>
            <Switch checked={strict} onCheckedChange={(v) => update.mutate({ auto_apply_strict_filters: v } as any)} />
          </div>

          <div className="space-y-2">
            <Label>Blacklist companies</Label>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Acme Corp"
                value={companyInput}
                onChange={(e) => setCompanyInput(e.target.value)}
              />
              <Button
                onClick={async () => {
                  if (!companyInput.trim()) return;
                  await update.mutateAsync({ blacklist_companies: [...blacklistCompanies, companyInput.trim()] } as any);
                  setCompanyInput('');
                }}
              >Add</Button>
            </div>
            {blacklistCompanies.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {blacklistCompanies.map((c) => (
                  <Badge key={c} variant="secondary" className="cursor-pointer"
                    onClick={() => update.mutate({ blacklist_companies: blacklistCompanies.filter((x) => x !== c) } as any)}>
                    {c} ×
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Blacklist title keywords</Label>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. social media manager"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
              />
              <Button
                onClick={async () => {
                  if (!keywordInput.trim()) return;
                  await update.mutateAsync({ blacklist_keywords: [...blacklistKeywords, keywordInput.trim().toLowerCase()] } as any);
                  setKeywordInput('');
                }}
              >Add</Button>
            </div>
            {blacklistKeywords.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {blacklistKeywords.map((k) => (
                  <Badge key={k} variant="secondary" className="cursor-pointer"
                    onClick={() => update.mutate({ blacklist_keywords: blacklistKeywords.filter((x) => x !== k) } as any)}>
                    {k} ×
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={triggerNow} disabled={!enabled} variant="default">
              <Play className="h-4 w-4 mr-2" />Run now
            </Button>
            {!isPaused ? (
              <>
                <Button variant="outline" onClick={() => pauseFor(1)}>Pause 1d</Button>
                <Button variant="outline" onClick={() => pauseFor(7)}>Pause 7d</Button>
              </>
            ) : null}
          </div>

          {lastRun && (
            <p className="text-xs text-muted-foreground">
              Last run: {formatDistanceToNow(new Date(lastRun))} ago
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Linkedin className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>LinkedIn</CardTitle>
                <CardDescription>
                  {linkedinConnectedAt
                    ? `Connected ${formatDistanceToNow(new Date(linkedinConnectedAt))} ago`
                    : 'Connect to import your profile and unlock Easy Apply (coming soon).'}
                </CardDescription>
              </div>
            </div>
            {linkedinConnectedAt
              ? <Badge variant="secondary"><CheckCircle2 className="h-3 w-3 mr-1" />Connected</Badge>
              : <Button onClick={connectLinkedIn}><Linkedin className="h-4 w-4 mr-2" />Connect LinkedIn</Button>}
          </div>
        </CardHeader>
        {linkedinConnectedAt && (
          <CardContent className="space-y-4">
            <Button variant="outline" onClick={connectLinkedIn}>Reconnect</Button>

            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Easy Apply automation</Label>
                  <p className="text-xs text-muted-foreground max-w-md">
                    Experimental. Requires a self-hosted worker. LinkedIn may rate-limit or restrict your account — use at your own risk.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Worker URL</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://applypilot-worker.onrender.com"
                    defaultValue=""
                    id="worker-url-input"
                  />
                  <Button variant="outline" onClick={async () => {
                    const el = document.getElementById('worker-url-input') as HTMLInputElement | null;
                    const url = el?.value?.trim();
                    if (!url) return;
                    await supabase.from('linkedin_connections').upsert({
                      user_id: user!.id, worker_url: url, access_token: 'placeholder',
                    } as any, { onConflict: 'user_id' });
                    toast({ title: 'Worker URL saved' });
                  }}>Save</Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={async () => {
                  const { data, error } = await supabase.functions.invoke('linkedin-worker-proxy', { body: { action: 'capture_url' } });
                  if (error || !data?.url) {
                    toast({ title: 'Capture failed', description: error?.message || 'Set Worker URL first', variant: 'destructive' });
                    return;
                  }
                  const popup = window.open(data.url, 'lkc', 'width=620,height=720');
                  const onMsg = async (ev: MessageEvent) => {
                    if (ev?.data?.type === 'applypilot:linkedin-cookie' && ev.data.encrypted) {
                      await supabase.functions.invoke('linkedin-worker-proxy', { body: { action: 'save_cookie', encrypted: ev.data.encrypted } });
                      toast({ title: 'LinkedIn cookie captured — Easy Apply enabled.' });
                      window.removeEventListener('message', onMsg);
                      popup?.close();
                    }
                  };
                  window.addEventListener('message', onMsg);
                }}>Capture session cookie</Button>
                <Button variant="outline" onClick={async () => {
                  const { data } = await supabase.functions.invoke('linkedin-worker-proxy', { body: { action: 'health' } });
                  toast({ title: data?.ok ? 'Worker healthy' : 'Worker unreachable', variant: data?.ok ? 'default' : 'destructive' });
                }}>Test worker</Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Deploy the worker from <code>worker/linkedin-easy-apply/</code> (see README), then paste its URL above.
              </p>
            </div>
          </CardContent>
        )}
      </Card>


      {runs && runs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>The last few autonomous runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {runs.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between border rounded-md p-3 text-sm">
                  <div>
                    <div className="font-medium">
                      {r.applied_count} applied · {r.queued_count} queued · {r.skipped_count} skipped
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(r.started_at))} ago
                      {r.error && <span className="text-destructive"> · {r.error}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
