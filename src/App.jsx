import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Home from './pages/Home';
import Shop from './pages/Shop';
import Membership from './pages/Membership';
import RedeemCode from './pages/RedeemCode';
import Account from './pages/Account';
import Checkout from './pages/Checkout';
import AppsCatalog from './pages/catalog/AppsCatalog';
// One catalogue only: /catalog/books now redirects to /books (see the routes
// below). The page file stays on disk, unpublished.
import BooksLibrary from './pages/BooksLibrary';
import BookPage from './pages/BookPage';
import EsBookPage from './pages/EsBookPage';
import SeriesPage from './pages/SeriesPage';
import SeriesList from './pages/SeriesList';
import GuidesList from './pages/GuidesList';
import GuidePage from './pages/GuidePage';
import SafetyCorner from './pages/SafetyCorner';
import EmergencyContacts from './pages/EmergencyContacts';
import NutritionCorner from './pages/NutritionCorner';
import DigitalCatalog from './pages/catalog/DigitalCatalog';
import DigitalProductDetail from './pages/catalog/DigitalProductDetail';
// One free printables page only: /free-printables. The old catalogue address
// redirects there and the page file stays on disk.
import PrintablesRedirect from './components/catalog/PrintablesRedirect';
import FreePrintables from './pages/FreePrintables';
import FillPrintable from './pages/FillPrintable';
import SafetyPrintables from './pages/SafetyPrintables';
import SafetyPrintableDetail from './pages/SafetyPrintableDetail';
import SafetyPrintableFill from './pages/SafetyPrintableFill';
import PrintableDetail from './pages/PrintableDetail';
import BookDetail from './pages/BookDetail';
import ReadAlong from './pages/ReadAlong';
import Progress from './pages/Progress';
import Library from './pages/Library';
import ReadAlongCompanion from './pages/ReadAlongCompanion';
import Onboarding from './pages/Onboarding';
import Settings from './pages/Settings';
import AppDetail from './pages/AppDetail';

import Schools from './pages/Schools';
import TeacherDashboard from './pages/TeacherDashboard';
import JoinClass from './pages/JoinClass';
import ClassroomMode from './pages/ClassroomMode';
import BlogList from './pages/BlogList';
import BlogPost from './pages/BlogPost';
import About from './pages/About';
import Author from './pages/Author';
import AuthorRao from './pages/AuthorRao';
import Contact from './pages/Contact';
import Faq from './pages/Faq';
import SearchResults from './pages/SearchResults';
// The Browse page is now a section of /books; /Browse redirects there below.
import Privacy from './pages/Privacy';
import Accessibility from './pages/Accessibility';
import Terms from './pages/Terms';
import Refund from './pages/Refund';
import ProtectedRoute from '@/components/ProtectedRoute';
import ErrorBoundary from '@/components/ErrorBoundary';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ConfirmSubscription from './pages/ConfirmSubscription';
import Unsubscribe from './pages/Unsubscribe';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminMemberships from './pages/admin/AdminMemberships';
import AdminBooks from './pages/admin/AdminBooks';
import AdminCovers from './pages/admin/AdminCovers';
import AdminReadingLevels from './pages/admin/AdminReadingLevels';
import AdminPhonics from './pages/admin/AdminPhonics';
import AdminStandards from './pages/admin/AdminStandards';
import LessonPlan from './pages/LessonPlan';
import TranslationStudio from './pages/TranslationStudio';
import SiteLabels from './pages/SiteLabels';
import AdminBookQuestions from './pages/admin/AdminBookQuestions';
import AdminBookImport from './pages/admin/AdminBookImport';
import AdminSubscribers from './pages/admin/AdminSubscribers';
import AdminDownloads from './pages/admin/AdminDownloads';
import AdminBookPages from './pages/admin/AdminBookPages';
import AdminApps from './pages/admin/AdminApps';
import AdminDigitalProducts from './pages/admin/AdminDigitalProducts';
import AdminPrintables from './pages/admin/AdminPrintables';
import AdminSafetyPrintables from './pages/admin/AdminSafetyPrintables';
import AdminTpt from './pages/admin/AdminTpt';
import AdminGifts from './pages/admin/AdminGifts';
import AdminCountries from "./pages/admin/AdminCountries";
import AdminAccessCodes from './pages/admin/AdminAccessCodes';
import AdminBlogPosts from './pages/admin/AdminBlogPosts';
import AdminSite from './pages/admin/AdminSite';
import AdminMessages from './pages/admin/AdminMessages';
import AdminReviews from './pages/admin/AdminReviews';
import AdminSearchConsole from './pages/admin/AdminSearchConsole';
import AdminNarrationCoverage from './pages/admin/AdminNarrationCoverage';
import AdminPdfImport from './pages/admin/AdminPdfImport';
import AdminPdfReview from './pages/admin/AdminPdfReview';
import AdminDriveSync from './pages/admin/AdminDriveSync';
import AdminProduction from './pages/admin/AdminProduction';
import AdminProductionDetail from './pages/admin/AdminProductionDetail';
import AdminIntake from './pages/admin/AdminIntake';
import AdminTeachers from './pages/admin/AdminTeachers';
import ReadyBooks from './pages/ReadyBooks';
import ReadyBookReader from './pages/ReadyBookReader';
import Storybooks from './pages/Storybooks';
import AddStorybook from './pages/AddStorybook';
import StorybookReader from './pages/StorybookReader';
import ReadingSchedule from './pages/ReadingSchedule';
import ParentDashboard from './pages/ParentDashboard';
import ParentZone from './pages/ParentZone';
import SickDayPlanner from './pages/SickDayPlanner';
import ReadAlongLibrary from './pages/ReadAlongLibrary';
import LearnToRead from './pages/LearnToRead';
import PhonicsUnitPage from './pages/PhonicsUnitPage';
import PhonicsLesson from './pages/PhonicsLesson';
import ReadShortLink from './pages/ReadShortLink';
import ListenShortLink from './pages/ListenShortLink';
import OfflineIndicator from '@/components/pwa/OfflineIndicator';
import OfflineSyncManager from '@/components/pwa/OfflineSyncManager';
import OrganizationSchema from '@/components/seo/OrganizationSchema';
import AddressNormalizer from '@/components/seo/AddressNormalizer';
import LowercasePaths from '@/components/seo/LowercasePaths';
import NoindexPaths from '@/components/seo/NoindexPaths';
import BookIdRedirect from '@/components/books/BookIdRedirect';
import ConsentBanner from '@/components/ConsentBanner';
import OfferBanner from '@/components/site/OfferBanner';
import PendingAccessCodeSync from '@/components/PendingAccessCodeSync';
import StoreModeProvider from '@/components/store/StoreModeProvider';
import { SiteLanguageProvider } from '@/components/i18n/SiteLanguageProvider';
import { installConsentGuard } from '@/lib/consent';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/confirm-subscription" element={<ConfirmSubscription />} />
      {/* Public one-click unsubscribe for the app's own emails, reached from the
          footer of every marketing email. Never behind auth. */}
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      <Route path="/" element={<Home />} />
      <Route path="/shop" element={<Shop />} />
      <Route path="/membership" element={<Membership />} />
      {/* Where the site-wide offer banner sends a new reader: a code can be
          entered with no account and no payment. */}
      <Route path="/redeem" element={<RedeemCode />} />
      <Route path="/checkout" element={<Checkout />} />
      {/* The app catalogue and one named page per app (/apps/nutri-plan-360).
          The old /Catalog/Apps address leads to the catalogue, and an old
          /Catalog/Apps/{id} link resolves to the app's named address. */}
      <Route path="/catalog/apps" element={<AppsCatalog />} />
      <Route path="/catalog/apps/:slug" element={<AppDetail />} />
      <Route path="/apps" element={<AppsCatalog />} />
      <Route path="/apps/:slug" element={<AppDetail />} />
      {/* One schools page only: /schools. The old /ForSchools address keeps
          working and leads there, so no bookmark or inbound link breaks. */}
      <Route path="/ForSchools" element={<Navigate to="/schools" replace />} />
      {/* Teacher and classroom licence. /schools is the public page; the
          dashboard is for signed-in teachers; joining and the projector view
          are open so a class can use a shared device. */}
      <Route path="/schools" element={<Schools />} />
      <Route path="/join-class" element={<JoinClass />} />
      <Route path="/classroom/:bookId" element={<ClassroomMode />} />
      {/* One book catalogue at /books, and one address per book: /books/{slug}.
          The old catalogue address and /Browse used to show the same books
          again, so both now lead to the single catalogue, and an old
          /Catalog/Books/{id} link is a door to the book's named address. The old
          catalogue address leads
          to the catalogue, and an old /Catalog/Books/{id} link is a door to the
          book's named address (BookDetail stays on disk, unpublished). */}
      <Route path="/catalog/books" element={<Navigate to="/books" replace />} />
      <Route path="/catalog/books/:id" element={<BookIdRedirect />} />
      <Route path="/books" element={<BooksLibrary />} />
      <Route path="/books/:slug" element={<BookPage />} />
      {/* Spanish pilot view of the same book, alongside the English page.
          The English address above is unchanged. */}
      <Route path="/es/:slug" element={<EsBookPage />} />
      <Route path="/series" element={<SeriesList />} />
      <Route path="/series/:slug" element={<SeriesPage />} />
      {/* Short printed URL for the Amazing Me series — one implementation, the series page. */}
      <Route path="/amazing-me" element={<Navigate to="/series/amazing-me" replace />} />
      {/* The advisor pages are withdrawn — no named advisors are listed — so
          their addresses stay live and lead to the catalogue each one helped
          with. The page files remain on disk. */}
      <Route path="/StoryAdvisor" element={<Navigate to="/books" replace />} />
      <Route path="/PrintableAdvisor" element={<Navigate to="/free-printables" replace />} />
      <Route path="/DigitalAdvisor" element={<Navigate to="/catalog/digital" replace />} />
      <Route path="/guides" element={<GuidesList />} />
      {/* The Parent Guides Collection was withdrawn: every guide it packaged is
          free on this site, so its old product address now opens the free
          guides. No record is deleted — the product is unpublished. */}
      <Route
        path="/catalog/digital/6ad6675eabf9e65b5b71f656"
        element={<Navigate to="/guides" replace />}
      />
      <Route path="/guides/:slug" element={<GuidePage />} />
      {/* Print-ready lesson plan for one book, for teachers on the classroom tier. */}
      <Route path="/lesson-plan/:bookId" element={<LessonPlan />} />
      <Route path="/safety" element={<SafetyCorner />} />
      <Route path="/emergency-contacts" element={<EmergencyContacts />} />
      <Route path="/nutrition" element={<NutritionCorner />} />
      <Route path="/safety-printables" element={<SafetyPrintables />} />
      <Route path="/safety-printables/fill/:formId" element={<SafetyPrintableFill />} />
      <Route path="/fill-printable/:productId" element={<FillPrintable />} />
      <Route path="/safety-printables/:slug" element={<SafetyPrintableDetail />} />
      <Route path="/readybooks" element={<ReadyBooks />} />
      <Route path="/readybooks/:bookId" element={<ReadyBookReader />} />
      <Route path="/read-along/:bookId" element={<ReadAlong />} />
      {/* One membership page only: /membership shows every plan, and the old
          /club address leads straight there. */}
      <Route path="/club" element={<Navigate to="/membership" replace />} />
      <Route path="/read/:slug" element={<ReadShortLink />} />
      {/* The address printed on the book interiors: a public door that resolves
          the same book and hands off to the /read QR flow. One address is shared
          by two editions, so it asks which language once and remembers. */}
      <Route path="/listen/:slug" element={<ListenShortLink />} />
      <Route path="/read-along-library" element={<ReadAlongLibrary />} />
      {/* Learn to Read: the phonics strand for ages 3-7, kept separate from the
          story library. Public so a child can open the path without an account;
          progress is only kept once a child profile is chosen. */}
      <Route path="/learn-to-read" element={<LearnToRead />} />
      <Route path="/learn-to-read/:unitOrder" element={<PhonicsUnitPage />} />
      <Route path="/learn-to-read/:unitOrder/:lessonType" element={<PhonicsLesson />} />
      <Route path="/catalog/digital" element={<DigitalCatalog />} />
      <Route path="/catalog/digital/:id" element={<DigitalProductDetail />} />
      {/* One named address per printable (/printables/{slug}). The old
          /Catalog/Printables/{id} address resolves to it inside the page. */}
      <Route path="/catalog/printables" element={<PrintablesRedirect />} />
      {/* One grid of every free printable PDF, each with its own download. */}
      <Route path="/free-printables" element={<FreePrintables />} />
      <Route path="/printables/:slug" element={<PrintableDetail />} />
      <Route path="/catalog/printables/:slug" element={<PrintableDetail />} />
      <Route path="/blogs" element={<BlogList />} />
      <Route path="/blogs/:slug" element={<BlogPost />} />
      <Route path="/about" element={<About />} />
      {/* One named profile per author, in lowercase: /author/rao-marupudi and
          /author/namu-marupudi. The bare /author address opens Rao's page, so an
          old bookmark or inbound link still lands on a profile, and the mixed-case
          addresses lead to the lowercase ones. */}
      <Route path="/author" element={<AuthorRao />} />
      <Route path="/author/rao-marupudi" element={<AuthorRao />} />
      <Route path="/author/namu-marupudi" element={<Author />} />
      <Route path="/Author" element={<Navigate to="/author" replace />} />
      <Route path="/Author/Rao-Marupudi" element={<Navigate to="/author/rao-marupudi" replace />} />
      <Route path="/Author/Namu-Marupudi" element={<Navigate to="/author/namu-marupudi" replace />} />
      <Route path="/contact" element={<Contact />} />
      {/* The questions families ask, in one place, with FAQPage structured data. */}
      <Route path="/faq" element={<Faq />} />
      <Route path="/search" element={<SearchResults />} />
      <Route path="/Browse" element={<Navigate to="/books" replace />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/accessibility" element={<Accessibility />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/refund" element={<Refund />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/progress" element={<Progress />} />
        <Route path="/account" element={<Account />} />
        <Route path="/library" element={<Library />} />
        <Route path="/readalongcompanion" element={<ReadAlongCompanion />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/storybooks" element={<Storybooks />} />
        <Route path="/storybooks/:id" element={<StorybookReader />} />
        <Route path="/addstorybook" element={<AddStorybook />} />
        <Route path="/readingschedule" element={<ReadingSchedule />} />
        <Route path="/teacher" element={<TeacherDashboard />} />
        <Route path="/dashboard" element={<ParentDashboard />} />
        <Route path="/parentzone" element={<ParentZone />} />
        <Route path="/sick-day-planner" element={<SickDayPlanner />} />
        {/* Translator dashboard: original and translation side by side, with
            edits and review. Admins and flagged reviewers only. */}
        <Route path="/translate" element={<TranslationStudio />} />
        {/* The site's own interface labels — for admins and the translator role. */}
        <Route path="/translate/labels" element={<SiteLabels />} />
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/memberships" element={<AdminMemberships />} />
          <Route path="/admin/books" element={<AdminBooks />} />
          <Route path="/admin/covers" element={<AdminCovers />} />
          <Route path="/admin/readinglevels" element={<AdminReadingLevels />} />
          <Route path="/admin/phonics" element={<AdminPhonics />} />
          <Route path="/admin/standards" element={<AdminStandards />} />
          <Route path="/admin/bookquestions" element={<AdminBookQuestions />} />
          <Route path="/admin/bookimport" element={<AdminBookImport />} />
          <Route path="/admin/subscribers" element={<AdminSubscribers />} />
          <Route path="/admin/downloads" element={<AdminDownloads />} />
          <Route path="/admin/bookpages" element={<AdminBookPages />} />
          <Route path="/admin/apps" element={<AdminApps />} />
          <Route path="/admin/digitalproducts" element={<AdminDigitalProducts />} />
          <Route path="/admin/printables" element={<AdminPrintables />} />
          <Route path="/admin/safetyprintables" element={<AdminSafetyPrintables />} />
          <Route path="/admin/tpt" element={<AdminTpt />} />
          <Route path="/admin/gifts" element={<AdminGifts />} />
          <Route path="/admin/countries" element={<AdminCountries />} />
          <Route path="/admin/accesscodes" element={<AdminAccessCodes />} />
          <Route path="/admin/blogposts" element={<AdminBlogPosts />} />
          <Route path="/admin/messages" element={<AdminMessages />} />
          <Route path="/admin/reviews" element={<AdminReviews />} />
          <Route path="/admin/searchconsole" element={<AdminSearchConsole />} />
          <Route path="/admin/narrationcoverage" element={<AdminNarrationCoverage />} />
          <Route path="/admin/site" element={<AdminSite />} />
          <Route path="/admin/pdfimport" element={<AdminPdfImport />} />
          <Route path="/admin/pdfreview/:bookId" element={<AdminPdfReview />} />
          <Route path="/admin/drivesync" element={<AdminDriveSync />} />
          <Route path="/admin/production" element={<AdminProduction />} />
          <Route path="/admin/production/:bookId" element={<AdminProductionDetail />} />
          <Route path="/admin/intake" element={<AdminIntake />} />
          <Route path="/admin/teachers" element={<AdminTeachers />} />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {
  // No analytics event is recorded until the visitor accepts the banner.
  useEffect(() => {
    installConsentGuard();
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <ScrollToTop />
            <AddressNormalizer />
            <LowercasePaths />
            <NoindexPaths />
            <OrganizationSchema />
            <OfflineIndicator />
            <OfflineSyncManager />
            <StoreModeProvider>
              <SiteLanguageProvider>
                <OfferBanner />
                <PendingAccessCodeSync />
                <AuthenticatedApp />
                <ConsentBanner />
              </SiteLanguageProvider>
            </StoreModeProvider>
          </Router>
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App