import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {
  useQueuedApplications,
  useUpdateApplication,
  useApproveApplication,
  useWithdrawApplication,
} from '@/hooks/useApplications';
import { useSubmitApplication } from '@/hooks/useJobActions';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  ClipboardList, Building2, MapPin, DollarSign, Edit, Send, Trash2, Loader2,
  AlertTriangle, FileText, ExternalLink, Bot, ShieldAlert, GraduationCap,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type ReasonKey = 'training_wheels' | 'low_confidence' | 'submit_failed' | 'needs_human' | null | undefined;

const reasonMeta: Record<Exclude<ReasonKey, null | undefined>, { label: string; icon: typeof Bot; cls: string }> = {
  training_wheels:  { label: 'Training-wheels',     icon: GraduationCap, cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  low_confidence:   { label: 'Low AI confidence',   icon: ShieldAlert,  cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200' },
  submit_failed:    { label: 'Submit failed',       icon: AlertTriangle,cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  needs_human:      { label: 'Needs your input',    icon: AlertTriangle,cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200' },
};

export default function Queue() {
  const { data: applications, isLoading } = useQueuedApplications();
  const updateApplication = useUpdateApplication();
  const approveApplication = useApproveApplication();
  const submitApplication = useSubmitApplication();
  const withdrawApplication = useWithdrawApplication();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();

  const reviewItems = useMemo(
    () => (applications || []).filter((a) => a.status === 'awaiting_user_review'),
    [applications]
  );
  const draftItems = useMemo(
    () => (applications || []).filter((a) => a.status === 'queued'),
    [applications]
  );

  const initialTab = params.get('tab') === 'drafts' ? 'drafts' : (reviewItems.length > 0 ? 'review' : 'drafts');
  const [tab, setTab] = useState<string>(initialTab);

  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Auto-open when navigated from a notification (?app=<id>)
  useEffect(() => {
    const id = params.get('app');
    if (!id || !applications) return;
    const found = applications.find((a) => a.id === id);
    if (found) {
      setSelectedApp(found);
      setCoverLetter(found.cover_letter || '');
      setTab(found.status === 'awaiting_user_review' ? 'review' : 'drafts');
    }
  }, [params, applications]);

  const handleOpenDetails = (app: any) => {
    setSelectedApp(app);
    setCoverLetter(app.cover_letter || '');
  };

  const handleSaveCoverLetter = async () => {
    if (!selectedApp) return;
    try {
      await updateApplication.mutateAsync({ id: selectedApp.id, cover_letter: coverLetter });
      setIsEditing(false);
      toast({ title: 'Cover letter saved' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Failed to save', description: error instanceof Error ? error.message : 'Error' });
    }
  };

  const handleApproveAndSubmit = async (app: any) => {
    try {
      const wasReview = app.status === 'awaiting_user_review';
      if (app.status === 'queued' || wasReview) {
        await approveApplication.mutateAsync(app.id);
      }
      await submitApplication.mutateAsync(app.id);
      // Decrement training wheels only on real user approval (not on auto-queueing)
      if (wasReview && (profile?.training_wheels_remaining ?? 0) > 0) {
        await updateProfile.mutateAsync({
          training_wheels_remaining: Math.max(0, (profile!.training_wheels_remaining ?? 0) - 1),
        } as any);
      }
      toast({ title: 'Submitted', description: `${app.job?.title} at ${app.job?.company}` });
      setSelectedApp(null);
      setParams((p) => { p.delete('app'); return p; });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Failed to submit', description: error instanceof Error ? error.message : 'Error' });
    }
  };

  const handleSkip = async (id: string) => {
    if (!confirm('Skip this application? It will be withdrawn from your queue.')) return;
    try {
      await withdrawApplication.mutateAsync(id);
      toast({ title: 'Skipped' });
      setSelectedApp(null);
      setParams((p) => { p.delete('app'); return p; });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Failed', description: error instanceof Error ? error.message : 'Error' });
    }
  };

  const formatSalary = (min?: number | null, max?: number | null, unit?: string | null) => {
    if (!min && !max) return null;
    const u = unit === 'hourly' ? '/hr' : unit === 'monthly' ? '/mo' : '/yr';
    if (min && max) return `$${min.toLocaleString()} - $${max.toLocaleString()}${u}`;
    if (min) return `$${min.toLocaleString()}+${u}`;
    return `Up to $${max!.toLocaleString()}${u}`;
  };

  const renderCard = (app: any) => {
    const job = app.job;
    if (!job) return null;
    const salary = formatSalary(job.salary_min, job.salary_max, job.salary_unit);
    const reasonKey = (app.queued_reason as ReasonKey) ?? null;
    const reason = reasonKey ? reasonMeta[reasonKey] : null;
    const confidence = app.confidence_level != null ? Math.round(Number(app.confidence_level) * 100) : null;
    const matchScore = app.auto_match_score as number | null;
    const isReview = app.status === 'awaiting_user_review';

    return (
      <Card key={app.id} className="overflow-hidden">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <h3 className="text-xl font-semibold truncate">{job.title}</h3>
                  <div className="flex items-center gap-2 text-muted-foreground mt-1">
                    <Building2 className="h-4 w-4" />
                    <span className="truncate">{job.company}</span>
                  </div>
                </div>
                {isReview && (
                  <Badge className="bg-primary/10 text-primary border-primary/20">
                    <Bot className="h-3 w-3 mr-1" /> Auto-drafted
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {job.location && (
                  <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />{job.location}
                  </span>
                )}
                {salary && (
                  <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                    <DollarSign className="h-4 w-4" />{salary}
                  </span>
                )}
                {job.employment_type && <Badge variant="secondary">{job.employment_type.replace('_', ' ')}</Badge>}
                {matchScore != null && <Badge variant="outline">Match {matchScore}%</Badge>}
                {confidence != null && (
                  <Badge variant="outline" className={confidence < 70 ? 'text-amber-600' : 'text-green-600'}>
                    AI confidence {confidence}%
                  </Badge>
                )}
                {reason && (
                  <Badge className={reason.cls}>
                    <reason.icon className="h-3 w-3 mr-1" />{reason.label}
                  </Badge>
                )}
              </div>

              <div className="flex gap-2 mt-3">
                <Badge variant="outline" className={app.cover_letter ? 'text-green-600' : 'text-amber-600'}>
                  <FileText className="h-3 w-3 mr-1" />
                  {app.cover_letter ? 'Cover letter ready' : 'No cover letter'}
                </Badge>
              </div>
            </div>

            <div className="flex lg:flex-col gap-2">
              <Button onClick={() => handleOpenDetails(app)} variant="outline">
                <Edit className="mr-2 h-4 w-4" />Review
              </Button>
              <Button onClick={() => handleApproveAndSubmit(app)} disabled={submitApplication.isPending}>
                <Send className="mr-2 h-4 w-4" />Approve & Submit
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderEmpty = (label: string, desc: string) => (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12">
        <ClipboardList className="h-16 w-16 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">{label}</h3>
        <p className="text-muted-foreground text-center max-w-md">{desc}</p>
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Application Queue</h1>
          <p className="text-muted-foreground mt-1">
            Review AI-drafted applications and approve them before they're submitted on your behalf.
          </p>
        </div>

        {(profile?.training_wheels_remaining ?? 0) > 0 && reviewItems.length > 0 && (
          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="p-4 flex items-start gap-3">
              <GraduationCap className="h-5 w-5 text-primary mt-0.5" />
              <div className="text-sm">
                <p className="font-medium">Training-wheels mode active</p>
                <p className="text-muted-foreground">
                  Approve <b>{profile?.training_wheels_remaining}</b> more application{profile?.training_wheels_remaining === 1 ? '' : 's'} to unlock fully hands-off auto-apply.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="review" className="gap-2">
                Awaiting Review
                {reviewItems.length > 0 && <Badge variant="destructive" className="ml-1">{reviewItems.length}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="drafts" className="gap-2">
                Drafts
                {draftItems.length > 0 && <Badge variant="secondary" className="ml-1">{draftItems.length}</Badge>}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="review" className="mt-4 space-y-4">
              {reviewItems.length === 0
                ? renderEmpty('Nothing to review', 'When auto-apply drafts an application that needs your eyes, it will show up here.')
                : reviewItems.map(renderCard)}
            </TabsContent>
            <TabsContent value="drafts" className="mt-4 space-y-4">
              {draftItems.length === 0
                ? renderEmpty('No drafts in queue', 'Add jobs from your matches to start drafting applications.')
                : draftItems.map(renderCard)}
            </TabsContent>
          </Tabs>
        )}

        <Dialog open={!!selectedApp} onOpenChange={(open) => { if (!open) { setSelectedApp(null); setParams((p) => { p.delete('app'); return p; }); } }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Review Application</DialogTitle>
              <DialogDescription>
                {selectedApp?.job?.title} at {selectedApp?.job?.company}
              </DialogDescription>
            </DialogHeader>

            <Tabs defaultValue="cover-letter" className="mt-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="cover-letter">Cover Letter</TabsTrigger>
                <TabsTrigger value="answers">AI Answers</TabsTrigger>
                <TabsTrigger value="details">Job Details</TabsTrigger>
              </TabsList>

              <TabsContent value="cover-letter" className="mt-4 space-y-4">
                <Badge variant="outline"><FileText className="h-3 w-3 mr-1" />AI-Generated Draft</Badge>
                {isEditing ? (
                  <>
                    <Textarea value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} className="min-h-[300px]" />
                    <div className="flex gap-2">
                      <Button onClick={handleSaveCoverLetter} disabled={updateApplication.isPending}>
                        {updateApplication.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
                      </Button>
                      <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-h-[200px] p-4 bg-muted rounded-lg">
                      {selectedApp?.cover_letter
                        ? <p className="whitespace-pre-wrap">{selectedApp.cover_letter}</p>
                        : <p className="text-muted-foreground italic">No cover letter yet.</p>}
                    </div>
                    <Button variant="outline" onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" />Edit</Button>
                  </>
                )}
              </TabsContent>

              <TabsContent value="answers" className="mt-4 space-y-4">
                {(() => {
                  const answers = selectedApp?.answers as Record<string, string> | null;
                  if (!answers || Object.keys(answers).length === 0) {
                    return <p className="text-muted-foreground italic p-4 bg-muted rounded-lg">No AI answers for this application.</p>;
                  }
                  return (
                    <div className="space-y-4">
                      {Object.entries(answers).map(([key, value]) => (
                        <div key={key} className="p-4 bg-muted rounded-lg space-y-2">
                          <h4 className="font-semibold capitalize">{key.replace(/_/g, ' ')}</h4>
                          <p className="text-sm whitespace-pre-wrap">{String(value)}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </TabsContent>

              <TabsContent value="details" className="mt-4 space-y-3">
                {selectedApp?.job?.description && (
                  <div>
                    <h4 className="font-semibold mb-1">Description</h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedApp.job.description}</p>
                  </div>
                )}
                {selectedApp?.job?.application_url && (
                  <div>
                    <h4 className="font-semibold mb-1">Apply URL</h4>
                    <a href={selectedApp.job.application_url} target="_blank" rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1 break-all">
                      {selectedApp.job.application_url}<ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-6 gap-2">
              <Button variant="ghost" onClick={() => selectedApp && handleSkip(selectedApp.id)} disabled={withdrawApplication.isPending}>
                <Trash2 className="mr-2 h-4 w-4" />Skip
              </Button>
              <Button onClick={() => selectedApp && handleApproveAndSubmit(selectedApp)} disabled={submitApplication.isPending}>
                {submitApplication.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Approve & Submit
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
