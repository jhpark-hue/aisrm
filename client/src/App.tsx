import { lazy, Suspense } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { User } from "@shared/schema";

const NotFound = lazy(() => import("@/pages/not-found"));
const ErrorReport = lazy(() => import("@/pages/error-report"));
const AdminDashboard = lazy(() => import("@/pages/admin-dashboard"));
const ErrorSubmit = lazy(() => import("@/pages/error-submit"));
const ErrorEdit = lazy(() => import("@/pages/error-edit"));
const AdminProcess = lazy(() => import("@/pages/admin-process"));
const AnalyticsPage = lazy(() => import("@/pages/analytics"));
const LoginPage = lazy(() => import("@/pages/login"));
const AnnouncementsPage = lazy(() => import("@/pages/announcements"));
const DeskLoginPage = lazy(() => import("@/pages/desk-login"));
const DeskPage = lazy(() => import("@/pages/desk"));
const DeskCompletedPage = lazy(() => import("@/pages/desk-completed"));
const DeskMyErrorsPage = lazy(() => import("@/pages/desk-my-errors"));
const DeskErrorDetail = lazy(() => import("@/pages/desk-error-detail"));

function PageLoading() {
  return <div className="flex items-center justify-center min-h-screen">로딩 중...</div>;
}

function ProtectedRoute({ component: Component, adminOnly = false, requireAdmin = false, ...rest }: any) {
  const [, setLocation] = useLocation();
  const { data: user, isLoading, isFetching } = useQuery<User>({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  // 초기 로딩 중일 때만 로딩 화면 표시
  if (isLoading) {
    return <div className="flex items-center justify-center min-h-screen">로딩 중...</div>;
  }

  // 리페치 중이지만 캐시된 user가 없을 때만 리다이렉트 방지
  if (isFetching && !user) {
    return <div className="flex items-center justify-center min-h-screen">로딩 중...</div>;
  }

  if (!user) {
    setLocation("/login");
    return null;
  }

  // requireAdmin: admin만 접근 가능 (슈퍼 관리자 전용)
  if (requireAdmin && user.role !== "admin") {
    setLocation("/my-errors");
    return null;
  }

  // adminOnly: admin과 manager 모두 접근 가능 (관리자 페이지)
  if (adminOnly && user.role !== "admin" && user.role !== "manager") {
    setLocation("/my-errors");
    return null;
  }

  return <Component {...rest} />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/report" component={ErrorSubmit} />
        <Route path="/error-submit" component={ErrorSubmit} />

        {/* Desk Routes */}
        <Route path="/desk-login" component={DeskLoginPage} />
        <Route path="/desk" component={DeskPage} />
        <Route path="/desk/my-errors" component={DeskMyErrorsPage} />
        <Route path="/desk/completed" component={DeskCompletedPage} />
        <Route path="/desk/errors/:errorId">
          {(params) => <DeskErrorDetail errorId={params.errorId} />}
        </Route>

        <Route path="/">
          <Redirect to="/report" />
        </Route>
        <Route path="/errors">
          {() => <ProtectedRoute component={AdminDashboard} adminOnly={true} />}
        </Route>
        <Route path="/admin-dashboard">
          {() => <ProtectedRoute component={AdminDashboard} adminOnly={true} />}
        </Route>
        <Route path="/analytics">
          {() => <ProtectedRoute component={AnalyticsPage} adminOnly={true} />}
        </Route>
        <Route path="/announcements">
          {() => <ProtectedRoute component={AnnouncementsPage} adminOnly={true} />}
        </Route>
        <Route path="/error-edit/:errorId">
          {(params) => (
            <ProtectedRoute component={() => <ErrorEdit errorId={params.errorId} />} />
          )}
        </Route>
        <Route path="/admin/process/:errorId">
          {(params) => (
            <ProtectedRoute component={() => <AdminProcess errorId={params.errorId} />} adminOnly={true} />
          )}
        </Route>
        <Route path="/my-errors">
          {() => <ProtectedRoute component={ErrorReport} />}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
