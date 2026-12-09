import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Printer, ShieldCheck, Home } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';

// The not-found screen. It is never indexed and never claims a canonical address,
// because it is not a page of its own: it tells the search engine this address
// does not exist (prerender-status-code 404) and sends the visitor to the three
// shelves that cover almost every address the site has ever had.
export default function PageNotFound() {
  const location = useLocation();
  const pageName = location.pathname.substring(1);

  useEffect(() => {
    const status = document.createElement('meta');
    status.setAttribute('name', 'prerender-status-code');
    status.setAttribute('content', '404');
    const robots = document.createElement('meta');
    robots.setAttribute('name', 'robots');
    robots.setAttribute('content', 'noindex, follow');
    document.head.appendChild(status);
    document.head.appendChild(robots);
    // A page that does not exist has no canonical of its own, so the previous
    // page's is taken out rather than left pointing at the wrong address.
    const canonical = document.head.querySelector('link[rel="canonical"]');
    const previousCanonical = canonical ? canonical.getAttribute('href') : null;
    if (canonical) canonical.remove();
    return () => {
      if (status.parentNode) status.parentNode.removeChild(status);
      if (robots.parentNode) robots.parentNode.removeChild(robots);
      if (canonical && previousCanonical) {
        canonical.setAttribute('href', previousCanonical);
        document.head.appendChild(canonical);
      }
    };
  }, []);

  const { data: authData, isFetched } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      try {
        const user = await base44.auth.me();
        return { user, isAuthenticated: true };
      } catch (error) {
        return { user: null, isAuthenticated: false };
      }
    }
  });

  const door =
    'inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-foreground hover:border-primary/40 transition-colors';

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-lg w-full">
        <div className="text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-7xl font-light text-muted-foreground/40">404</h1>
            <div className="h-0.5 w-16 bg-border mx-auto" />
          </div>

          <div className="space-y-3">
            <h2 className="text-2xl font-semibold text-foreground">Page not found</h2>
            <p className="text-muted-foreground leading-relaxed">
              The page <span className="font-medium text-foreground">"{pageName}"</span> is not here.
              These three shelves cover almost everything on the site.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/books" className={door}>
              <BookOpen className="w-4 h-4" /> Books
            </Link>
            <Link to="/free-unpaid-printables" className={door}>
              <Printer className="w-4 h-4" /> Free Unpaid Printables
            </Link>
            <Link to="/safety" className={door}>
              <ShieldCheck className="w-4 h-4" /> Family safety
            </Link>
          </div>

          {isFetched && authData.isAuthenticated && authData.user?.role === 'admin' && (
            <div className="mt-6 p-4 bg-muted/50 rounded-xl border border-border text-left">
              <p className="text-sm font-semibold text-foreground">Admin note</p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                No page is implemented at this address. If one should be, add it to the app router.
              </p>
            </div>
          )}

          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              <Home className="w-4 h-4" /> Go home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}