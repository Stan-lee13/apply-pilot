import { useRef, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useResumes, useUploadResume, useSetPrimaryResume, useDeleteResume, useReparseResume } from '@/hooks/useResumes';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  FileText,
  Upload,
  Trash2,
  Star,
  Loader2,
  File,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';

export default function Resume() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  
  const { data: resumes, isLoading } = useResumes();
  const uploadResume = useUploadResume();
  const setPrimaryResume = useSetPrimaryResume();
  const deleteResume = useDeleteResume();
  const reparse = useReparseResume();

  const handleReparse = async (resumeId: string) => {
    try {
      const data: any = await reparse.mutateAsync(resumeId);
      toast({
        title: 'Resume re-parsed',
        description: `Found ${data?.skills_found ?? 0} skills${data?.headline ? ` • ${data.headline}` : ''}`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Re-parse failed',
        description: error instanceof Error ? error.message : 'Could not re-parse resume',
      });
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!validTypes.includes(file.type)) {
      toast({
        variant: 'destructive',
        title: 'Invalid file type',
        description: 'Please upload a PDF or Word document',
      });
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'File too large',
        description: 'Please upload a file smaller than 10MB',
      });
      return;
    }

    setIsUploading(true);
    try {
      await uploadResume.mutateAsync({ file });
      toast({
        title: 'Resume uploaded',
        description: 'Your resume has been uploaded successfully',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Upload failed',
        description: error instanceof Error ? error.message : 'Failed to upload resume',
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSetPrimary = async (resumeId: string) => {
    try {
      await setPrimaryResume.mutateAsync(resumeId);
      toast({
        title: 'Primary resume updated',
        description: 'This resume will be used for job applications',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to update',
        description: error instanceof Error ? error.message : 'Failed to set primary resume',
      });
    }
  };

  const handleDelete = async (resumeId: string) => {
    if (!confirm('Are you sure you want to delete this resume?')) return;
    
    try {
      await deleteResume.mutateAsync(resumeId);
      toast({
        title: 'Resume deleted',
        description: 'Your resume has been removed',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to delete',
        description: error instanceof Error ? error.message : 'Failed to delete resume',
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Resume</h1>
            <p className="text-muted-foreground mt-1">
              Upload and manage your resumes
            </p>
          </div>
          <Button onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            {isUploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            Upload Resume
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (resumes?.length || 0) === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No resumes uploaded</h3>
              <p className="text-muted-foreground text-center mb-4 max-w-md">
                Upload your resume to get started. We'll parse it to build your profile and match you with relevant jobs.
              </p>
              <Button onClick={() => fileInputRef.current?.click()}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Your First Resume
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {resumes?.map((resume) => (
              <Card key={resume.id} className={resume.is_primary ? 'border-primary' : ''}>
                <CardContent className="flex items-center justify-between p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <File className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{resume.file_name}</h3>
                        {resume.is_primary && (
                          <Badge className="bg-primary">Primary</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Uploaded {format(new Date(resume.created_at), 'MMM d, yyyy')}
                      </p>
                      {resume.skills && resume.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {resume.skills.slice(0, 5).map((skill, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                          {resume.skills.length > 5 && (
                            <Badge variant="outline" className="text-xs">
                              +{resume.skills.length - 5} more
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleReparse(resume.id)}
                      disabled={reparse.isPending}
                    >
                      <RefreshCw className={`h-4 w-4 mr-1 ${reparse.isPending ? 'animate-spin' : ''}`} />
                      Re-parse
                    </Button>
                    {!resume.is_primary && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSetPrimary(resume.id)}
                        disabled={setPrimaryResume.isPending}
                      >
                        <Star className="h-4 w-4 mr-1" />
                        Set Primary
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(resume.id)}
                      disabled={deleteResume.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Resume Tips</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>• Upload PDF or Word documents for best parsing results</p>
            <p>• Your primary resume will be used for generating job applications</p>
            <p>• You can upload multiple versions for different job types</p>
            <p>• Keep your resume under 10MB for optimal performance</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
