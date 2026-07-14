import DashboardLayout from '@/components/layout/DashboardLayout';
import { useJobMatches, useDismissJobMatch } from '@/hooks/useJobs';
import { useCreateApplication } from '@/hooks/useApplications';
import { useRunAutoJobEngine } from '@/hooks/useAutoJobEngine';
import { useGenerateDrafts } from '@/hooks/useJobActions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { 
  Briefcase, 
  MapPin, 
  DollarSign, 
  Clock, 
  Building2,
  X,
  Plus,
  Loader2,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Search
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';

export default function Jobs() {
  const { data: matches, isLoading } = useJobMatches();
  const dismissMatch = useDismissJobMatch();
  const createApplication = useCreateApplication();
  const runAutoJobEngine = useRunAutoJobEngine();
  const generateDrafts = useGenerateDrafts();
  const { toast } = useToast();

  const handleFindJobs = async () => {
    await runAutoJobEngine.mutateAsync();
  };

  const handleGenerateDrafts = async () => {
    await generateDrafts.mutateAsync(5);
  };

  const handleDismiss = async (matchId: string) => {
    try {
      await dismissMatch.mutateAsync(matchId);
      toast({
        title: 'Job dismissed',
        description: 'This job has been removed from your matches',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to dismiss',
        description: error instanceof Error ? error.message : 'Something went wrong',
      });
    }
  };

  const handleAddToQueue = async (jobId: string) => {
    try {
      await createApplication.mutateAsync({
        job_id: jobId,
        status: 'queued',
      });
      toast({
        title: 'Added to queue',
        description: 'Application has been added to your queue for review',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to add',
        description: error instanceof Error ? error.message : 'Something went wrong',
      });
    }
  };

  const formatSalary = (min?: number | null, max?: number | null, unit?: string | null) => {
    if (!min && !max) return null;
    const unitLabel = unit === 'hourly' ? '/hr' : unit === 'monthly' ? '/mo' : '/yr';
    if (min && max) {
      return `$${min.toLocaleString()} - $${max.toLocaleString()}${unitLabel}`;
    }
    if (min) return `$${min.toLocaleString()}+${unitLabel}`;
    if (max) return `Up to $${max.toLocaleString()}${unitLabel}`;
    return null;
  };

  const getMatchColor = (score: number) => {
    if (score >= 80) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    return 'text-orange-500';
  };

  const isFinding = runAutoJobEngine.isPending;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Job Matches</h1>
            <p className="text-muted-foreground mt-1">
              Jobs matched to your profile and preferences
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={handleFindJobs}
              disabled={isFinding}
              variant="outline"
            >
              {isFinding ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="mr-2 h-4 w-4" />
              )}
              Find Jobs
            </Button>
            <Button
              onClick={handleGenerateDrafts}
              disabled={generateDrafts.isPending || (matches?.length || 0) === 0}
            >
              {generateDrafts.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Generate Drafts
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (matches?.length || 0) === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Briefcase className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No job matches yet</h3>
              <p className="text-muted-foreground text-center max-w-md mb-4">
                Complete your profile and upload your resume to start receiving personalized job matches.
              </p>
              <Button onClick={handleFindJobs} disabled={isFinding}>
                {isFinding ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-2 h-4 w-4" />
                )}
                Find Jobs Now
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {matches?.map((match) => {
              const job = match.job;
              if (!job) return null;
              
              const salary = formatSalary(job.salary_min, job.salary_max, job.salary_unit);
              
              return (
                <Card key={match.id} className="overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      {/* Job Info */}
                      <div className="flex-1 space-y-3">
                        <div>
                          <div className="flex items-start justify-between">
                            <h3 className="text-xl font-semibold">{job.title}</h3>
                            <div className="flex items-center gap-1 ml-4">
                              <span className={`text-2xl font-bold ${getMatchColor(match.match_score)}`}>
                                {match.match_score}%
                              </span>
                              <span className="text-sm text-muted-foreground">match</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-muted-foreground mt-1">
                            <Building2 className="h-4 w-4" />
                            <span>{job.company}</span>
                          </div>
                        </div>

                        {/* Job Details */}
                        <div className="flex flex-wrap gap-3">
                          {job.location && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-4 w-4" />
                              <span>{job.location}</span>
                            </div>
                          )}
                          {salary && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <DollarSign className="h-4 w-4" />
                              <span>{salary}</span>
                            </div>
                          )}
                          {job.employment_type && (
                            <Badge variant="secondary">
                              {job.employment_type.replace('_', ' ')}
                            </Badge>
                          )}
                          {job.work_location && (
                            <Badge variant="outline">
                              {job.work_location}
                            </Badge>
                          )}
                        </div>

                        {/* Description */}
                        {job.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {job.description}
                          </p>
                        )}

                        {/* Skills */}
                        {job.required_skills && job.required_skills.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {job.required_skills.slice(0, 5).map((skill, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {skill}
                              </Badge>
                            ))}
                            {job.required_skills.length > 5 && (
                              <Badge variant="outline" className="text-xs">
                                +{job.required_skills.length - 5} more
                              </Badge>
                            )}
                          </div>
                        )}

                        {/* Match Breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                          {[
                            { label: 'Skills', score: match.skill_overlap_score },
                            { label: 'Title', score: match.title_similarity_score },
                            { label: 'Experience', score: match.experience_match_score },
                            { label: 'Salary', score: match.salary_compatibility_score },
                            { label: 'Location', score: match.location_compatibility_score },
                          ].map((item) => (
                            item.score !== null && (
                              <div key={item.label} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-muted-foreground">{item.label}</span>
                                  <span>{item.score}%</span>
                                </div>
                                <Progress value={item.score} className="h-1" />
                              </div>
                            )
                          ))}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex lg:flex-col gap-2 lg:w-auto">
                        <Button
                          onClick={() => handleAddToQueue(job.id)}
                          disabled={createApplication.isPending}
                          className="flex-1 lg:flex-none"
                        >
                          {createApplication.isPending ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="mr-2 h-4 w-4" />
                          )}
                          Add to Queue
                        </Button>
                        {job.application_url && (
                          <Button variant="outline" size="icon" asChild>
                            <a href={job.application_url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDismiss(match.id)}
                          disabled={dismissMatch.isPending}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
