import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import PhotoDetail from "@/pages/PhotoDetail";
import { PhotoProvider } from "@/components/PhotoContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const queryClient = new QueryClient({
  defaultOptions: {
    mutations: {
      throwOnError: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/photo/:id" component={PhotoDetail} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <PhotoProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
                <ErrorBoundary>
                  <Router />
                </ErrorBoundary>
              </div>
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </PhotoProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
