import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useQueuedApplications, useSubmittedApplications, useUpdateApplication } from '@/hooks/useApplications';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { exportTextAsPDF } from '@/lib/pdf-export';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  FileText, Download, Printer, Edit, Save, Loader2,
  Building2, ChevronRight, Sparkles, Plus
} from 'lucide-react';

export default function CoverLetterStudio() {
  const { user } = useAuth();
  const { data: queuedApps } = useQueuedApplications();
  const { data: submittedApps } = useSubmittedApplications();
  const updateApplication = useUpdateApplication();
  const { toast } = useToast();

  const allApps = [...(queuedApps || []), ...(submittedApps || [])].filter(a => a.cover_letter);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editedLetter, setEditedLetter] = useState('');
  const [showGenerate, setShowGenerate] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [generatedLetter, setGeneratedLetter] = useState('');

  const selectedApp = allApps.find(a => a.id === selectedAppId);

  // Fetch matched jobs for standalone generation
  const { data: jobMatches } = useQuery({
    queryKey: ['job-matches-for-cover', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('job_matches')
        .select('*, job:jobs(*)')
        .eq('user_id', user.id)
        .eq('is_dismissed', false)
        .order('match_score', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Generate cover letter mutation
  const generateCoverLetter = useMutation({
    mutationFn: async (jobId: string) => {
      const { data, error } = await supabase.functions.invoke('generate-drafts', {
        body: { job_id: jobId, type: 'cover_letter' },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      const letter = data?.cover_letter || data?.draft || 'Generated cover letter will appear here.';
      setGeneratedLetter(letter);
      toast({ title: 'Cover letter generated!' });
    },
    onError: (error) => {
      toast({ variant: 'destructive', title: 'Generation failed', description: error instanceof Error ? error.message : 'Error' });
    },
  });

  const handleSelect = (appId: string) => {
    const app = allApps.find(a => a.id === appId);
    setSelectedAppId(appId);
    setEditedLetter(app?.cover_letter || '');
    setEditMode(false);
    setShowGenerate(false);
  };

  const handleSave = async () => {
    if (!selectedAppId) return;
    try {
      await updateApplication.mutateAsync({ id: selectedAppId, cover_letter: editedLetter });
      setEditMode(false);
      toast({ title: 'Cover letter saved' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Failed to save', description: error instanceof Error ? error.message : 'Error' });
    }
  };

  const handleDownload = () => {
    const text = showGenerate ? generatedLetter : selectedApp?.cover_letter || '';
    const title = showGenerate
      ? 'Generated Cover Letter'
      : `Cover Letter - ${selectedApp?.job?.title || 'Position'}`;
    exportTextAsPDF(text, `cover-letter.pdf`, title);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Cover Letter Studio</h1>
            <p className="text-muted-foreground mt-1">Edit, generate, and export cover letters</p>
          </div>
          <Button onClick={() => { setShowGenerate(true); setSelectedAppId(null); }}>
            <Plus className="h-4 w-4 mr-2" /> Generate New
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* List */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase">Your Cover Letters</h3>
            {allApps.length === 0 && !showGenerate ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No cover letters yet. Generate one or run the auto job engine.</p>
                </CardContent>
              </Card>
            ) : (
              allApps.map(app => (
                <Card
                  key={app.id}
                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${selectedAppId === app.id ? 'border-primary' : ''}`}
                  onClick={() => handleSelect(app.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{app.job?.title || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Building2 className="h-3 w-3" /> {app.job?.company || 'Unknown'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Editor / Generator */}
          <div className="lg:col-span-2">
            {showGenerate ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" /> Generate Cover Letter
                  </CardTitle>
                  <CardDescription>Select a matched job to generate a tailored cover letter</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a job match..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(jobMatches || []).map((m: any) => (
                        <SelectItem key={m.job_id} value={m.job_id}>
                          {m.job?.title} at {m.job?.company} ({m.match_score}% match)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => selectedJobId && generateCoverLetter.mutate(selectedJobId)}
                    disabled={!selectedJobId || generateCoverLetter.isPending}
                  >
                    {generateCoverLetter.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
                    Generate
                  </Button>

                  {generatedLetter && (
                    <>
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="outline" onClick={handleDownload}>
                          <Download className="h-4 w-4 mr-1" /> PDF
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => window.print()}>
                          <Printer className="h-4 w-4 mr-1" /> Print
                        </Button>
                      </div>
                      <div className="p-6 bg-muted rounded-lg min-h-[300px] whitespace-pre-wrap font-serif leading-relaxed">
                        {generatedLetter}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ) : selectedApp ? (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>{selectedApp.job?.title}</CardTitle>
                    <CardDescription>{selectedApp.job?.company}</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    {editMode ? (
                      <Button size="sm" onClick={handleSave} disabled={updateApplication.isPending}>
                        {updateApplication.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                        Save
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setEditMode(true)}>
                        <Edit className="h-4 w-4 mr-1" /> Edit
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={handleDownload}>
                      <Download className="h-4 w-4 mr-1" /> PDF
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.print()}>
                      <Printer className="h-4 w-4 mr-1" /> Print
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <Badge variant="outline" className="mb-4">
                    <FileText className="h-3 w-3 mr-1" />
                    AI-Generated Draft
                  </Badge>
                  {editMode ? (
                    <Textarea
                      value={editedLetter}
                      onChange={(e) => setEditedLetter(e.target.value)}
                      className="min-h-[400px] font-serif"
                    />
                  ) : (
                    <div className="p-6 bg-muted rounded-lg min-h-[400px] whitespace-pre-wrap font-serif leading-relaxed">
                      {selectedApp.cover_letter}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <FileText className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Select a cover letter or generate a new one</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
