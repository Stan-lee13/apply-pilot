import { ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useIsAdmin } from '@/hooks/useAdmin';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Plane, LayoutDashboard, FileText, Briefcase, ClipboardList, Send, 
  Settings, LogOut, Menu, X, User, Crown, Shield, Sparkles, 
  MessageSquare, Radar, BarChart3, FileEdit,
  TrendingUp, Ghost, DollarSign, Network
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/ThemeToggle';
import NotificationBell from '@/components/NotificationBell';

interface DashboardLayoutProps {
  children: ReactNode;
}

const mainNavItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/resume', label: 'Resume', icon: FileText },
  { path: '/jobs', label: 'Matches', icon: Briefcase },
  { path: '/queue', label: 'Queue', icon: ClipboardList },
  { path: '/applications', label: 'Submissions', icon: Send },
];

const toolsNavItems = [
  { path: '/resume-forge', label: 'Resume Forge', icon: Sparkles },
  { path: '/cover-letters', label: 'Cover Letters', icon: FileEdit },
  { path: '/interview-prep', label: 'Interview Prep', icon: MessageSquare },
  { path: '/skill-gap', label: 'Skill Gap', icon: Radar },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const exclusiveNavItems = [
  { path: '/career-timeline', label: 'Career Timeline', icon: TrendingUp },
  { path: '/ghost-detector', label: 'Ghost Detector', icon: Ghost },
  { path: '/salary-negotiation', label: 'Salary War Room', icon: DollarSign },
  { path: '/network-intel', label: 'Network Intel', icon: Network },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const { data: isAdmin } = useIsAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const initials = profile?.full_name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase() || user?.email?.[0].toUpperCase() || '?';

  const NavButton = ({ item }: { item: typeof mainNavItems[0] }) => (
    <Link to={item.path}>
      <Button
        variant={location.pathname === item.path ? 'secondary' : 'ghost'}
        size="sm"
        className="gap-1.5 text-xs"
      >
        <item.icon className="h-3.5 w-3.5" />
        {item.label}
      </Button>
    </Link>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-xl">
            <Plane className="h-6 w-6 text-primary" />
            <span className="hidden sm:inline">ApplyPilot</span>
            {profile?.subscription_tier === 'pro' && (
              <Crown className="h-4 w-4 text-yellow-500" />
            )}
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5">
            {mainNavItems.map((item) => <NavButton key={item.path} item={item} />)}
            <div className="w-px h-6 bg-border mx-1" />
            {toolsNavItems.map((item) => <NavButton key={item.path} item={item} />)}
            <div className="w-px h-6 bg-border mx-1" />
            {exclusiveNavItems.map((item) => <NavButton key={item.path} item={item} />)}
            {isAdmin && (
              <>
                <div className="w-px h-6 bg-border mx-1" />
                <Link to="/admin">
                  <Button variant={location.pathname === '/admin' ? 'secondary' : 'ghost'} size="sm" className="gap-1.5 text-xs">
                    <Shield className="h-3.5 w-3.5" />
                    Admin
                  </Button>
                </Link>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline-block max-w-[100px] truncate">
                    {profile?.full_name || user?.email}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="flex items-center gap-2">
                    <User className="h-4 w-4" /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="flex items-center gap-2">
                    <Settings className="h-4 w-4" /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                  <LogOut className="h-4 w-4 mr-2" /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="icon" className="xl:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="xl:hidden border-t bg-card p-4 max-h-[70vh] overflow-y-auto">
            <p className="text-xs font-medium text-muted-foreground mb-2">Main</p>
            <div className="flex flex-col gap-1 mb-3">
              {mainNavItems.map((item) => (
                <Link key={item.path} to={item.path} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant={location.pathname === item.path ? 'secondary' : 'ghost'} className="w-full justify-start gap-2">
                    <item.icon className="h-4 w-4" /> {item.label}
                  </Button>
                </Link>
              ))}
            </div>
            <p className="text-xs font-medium text-muted-foreground mb-2">AI Tools</p>
            <div className="flex flex-col gap-1 mb-3">
              {toolsNavItems.map((item) => (
                <Link key={item.path} to={item.path} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant={location.pathname === item.path ? 'secondary' : 'ghost'} className="w-full justify-start gap-2">
                    <item.icon className="h-4 w-4" /> {item.label}
                  </Button>
                </Link>
              ))}
            </div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Exclusive</p>
            <div className="flex flex-col gap-1 mb-3">
              {exclusiveNavItems.map((item) => (
                <Link key={item.path} to={item.path} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant={location.pathname === item.path ? 'secondary' : 'ghost'} className="w-full justify-start gap-2">
                    <item.icon className="h-4 w-4" /> {item.label}
                  </Button>
                </Link>
              ))}
            </div>
            {isAdmin && (
              <Link to="/admin" onClick={() => setMobileMenuOpen(false)}>
                <Button variant={location.pathname === '/admin' ? 'secondary' : 'ghost'} className="w-full justify-start gap-2">
                  <Shield className="h-4 w-4" /> Admin
                </Button>
              </Link>
            )}
          </nav>
        )}
      </header>

      <main className="container mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
