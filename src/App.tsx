import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

// Pages
import Auth from "./pages/Auth";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Resume from "./pages/Resume";
import ResumeForge from "./pages/ResumeForge";
import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import Queue from "./pages/Queue";
import Applications from "./pages/Applications";
import CoverLetterStudio from "./pages/CoverLetterStudio";
import InterviewPrep from "./pages/InterviewPrep";
import SkillGap from "./pages/SkillGap";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import CareerTimeline from "./pages/CareerTimeline";
import GhostDetector from "./pages/GhostDetector";
import SalaryNegotiation from "./pages/SalaryNegotiation";
import NetworkIntel from "./pages/NetworkIntel";
import NotFound from "./pages/NotFound";
import PublicProfile from "./pages/PublicProfile";

const queryClient = new QueryClient();

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) return null;

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/dashboard" replace /> : <Auth />} />
      
      {/* Protected routes */}
      {[
        { path: "/dashboard", element: <Dashboard /> },
        { path: "/resume", element: <Resume /> },
        { path: "/resume-forge", element: <ResumeForge /> },
        { path: "/profile", element: <Profile /> },
        { path: "/jobs", element: <Jobs /> },
        { path: "/queue", element: <Queue /> },
        { path: "/applications", element: <Applications /> },
        { path: "/cover-letters", element: <CoverLetterStudio /> },
        { path: "/interview-prep", element: <InterviewPrep /> },
        { path: "/skill-gap", element: <SkillGap /> },
        { path: "/analytics", element: <Analytics /> },
        { path: "/settings", element: <Settings /> },
        { path: "/admin", element: <Admin /> },
        { path: "/career-timeline", element: <CareerTimeline /> },
        { path: "/ghost-detector", element: <GhostDetector /> },
        { path: "/salary-negotiation", element: <SalaryNegotiation /> },
        { path: "/network-intel", element: <NetworkIntel /> },
      ].map(({ path, element }) => (
        <Route key={path} path={path} element={<ProtectedRoute>{element}</ProtectedRoute>} />
      ))}
      
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <Index />} />
      <Route path="/p/:slug" element={<PublicProfile />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
