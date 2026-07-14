import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { 
  Plane, Sparkles, Shield, Zap, Brain, Ghost, TrendingUp, 
  DollarSign, ArrowRight, CheckCircle2
} from 'lucide-react';

const features = [
  {
    icon: Brain,
    title: 'AI Job Matching',
    description: 'Get matched with jobs that fit your skills, experience, and preferences — automatically.',
  },
  {
    icon: Sparkles,
    title: 'Resume Forge',
    description: 'AI tailors your resume per job posting with ATS optimization and keyword analysis.',
  },
  {
    icon: Ghost,
    title: 'Ghost Detector',
    description: 'Spot fake or ghosted job postings before you waste time applying.',
  },
  {
    icon: TrendingUp,
    title: 'Career Timeline',
    description: 'Simulate your 1, 3, and 5-year career trajectory with salary projections.',
  },
  {
    icon: DollarSign,
    title: 'Salary War Room',
    description: 'Get negotiation scripts, counter-offer templates, and market leverage data.',
  },
  {
    icon: Shield,
    title: 'Interview Simulator',
    description: 'Practice with AI-generated behavioral and technical questions with STAR evaluation.',
  },
];

const stats = [
  { value: '4', label: 'Job sources indexed' },
  { value: '7', label: 'AI tools built-in' },
  { value: '<1m', label: 'Resume to first match' },
  { value: '24/7', label: 'AI copilot ready' },
];

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2 font-bold text-xl">
            <Plane className="h-6 w-6 text-primary" />
            ApplyPilot
          </div>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link to="/auth">
              <Button>Get Started <ArrowRight className="ml-1 h-4 w-4" /></Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-20 md:py-32 text-center">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" />
            AI-Powered Career Copilot
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
            Stop applying. <br />
            <span className="text-primary">Start getting hired.</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            ApplyPilot automates your job search with AI matching, resume tailoring, 
            ghost detection, and salary negotiation — so you land interviews, not rejections.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
            <Link to="/auth">
              <Button size="lg" className="text-base px-8">
                Launch Your Copilot <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y bg-muted/50">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-3xl md:text-4xl font-bold text-primary">{s.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold">Everything you need to land your dream job</h2>
          <p className="text-muted-foreground mt-2 max-w-xl mx-auto">
            Tools no other job platform offers — powered by AI that actually understands your career.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 space-y-3 hover:shadow-md transition-shadow">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t bg-muted/30 py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: '1', title: 'Upload your resume', desc: 'AI parses your skills, experience, and career goals automatically.' },
              { step: '2', title: 'Get matched instantly', desc: 'We scan thousands of jobs and rank the best fits for you.' },
              { step: '3', title: 'Apply with confidence', desc: 'Tailored resumes, cover letters, and interview prep — all AI-generated.' },
            ].map((s) => (
              <div key={s.step} className="text-center space-y-3">
                <div className="h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto">
                  {s.step}
                </div>
                <h3 className="font-semibold text-lg">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-3xl font-bold">Ready to autopilot your career?</h2>
          <p className="text-muted-foreground">
            Join thousands of job seekers who are getting hired faster with ApplyPilot.
          </p>
          <Link to="/auth">
            <Button size="lg" className="text-base px-8">
              Get Started Free <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4" />
            ApplyPilot © {new Date().getFullYear()}
          </div>
          <p>AI-powered career copilot</p>
        </div>
      </footer>
    </div>
  );
}
