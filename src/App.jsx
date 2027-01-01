import { lazy, Suspense, useEffect } from "react";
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
const Checkout = lazy(() => import('./pages/Checkout'));
const AppsCatalog = lazy(() => import('./pages/catalog/AppsCatalog'));
// One catalogue only: /catalog/books now redirects to /books (see the routes
// below). The page file stays on disk, unpublished.
const BooksLibrary = lazy(() => import('./pages/BooksLibrary'));
// The children-only shelf: ages 3 to 12, and nothing else.
const ChildrenShelf = lazy(() => import('./pages/ChildrenShelf'));
const BookPage = lazy(() => import('./pages/BookPage'));
const BookCollection = lazy(() => import('./pages/BookCollection'));
const EsBookPage = lazy(() => import('./pages/EsBookPage'));
const SeriesPage = lazy(() => import('./pages/SeriesPage'));
const SeriesList = lazy(() => import('./pages/SeriesList'));
const GuidesList = lazy(() => import('./pages/GuidesList'));
const HealthGuide = lazy(() => import('./pages/HealthGuide'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const SafetyCorner = lazy(() => import('./pages/SafetyCorner'));
const EmergencyContacts = lazy(() => import('./pages/EmergencyContacts'));
const NutritionCorner = lazy(() => import('./pages/NutritionCorner'));
const DigitalCatalog = lazy(() => import('./pages/catalog/DigitalCatalog'));
const DigitalProductDetail = lazy(() => import('./pages/catalog/DigitalProductDetail'));
// Free Printables and Paid Printables are separate shelves. The old unpaid
// address redirects to Free Printables. The old catalogue address opens the
// tab that now holds those sheets.
const PrintablesRedirect = lazy(() => import('./components/catalog/PrintablesRedirect'));
const LegacyFreeRedirect = lazy(() =>
  import('./components/catalog/PrintablesRedirect').then((mod) => ({ default: mod.LegacyFreeRedirect }))
);
const FreePrintables = lazy(() => import('./pages/FreePrintables'));
const FillPrintable = lazy(() => import('./pages/FillPrintable'));
const SafetyPrintables = lazy(() => import('./pages/SafetyPrintables'));
// One shelf for parents: every safety sheet and coloring book, by category.
const PrintableLibrary = lazy(() => import('./pages/PrintableLibrary'));
const SafetyPrintableDetail = lazy(() => import('./pages/SafetyPrintableDetail'));
const SafetyPrintableFill = lazy(() => import('./pages/SafetyPrintableFill'));
const PrintableDetail = lazy(() => import('./pages/PrintableDetail'));
const BookDetail = lazy(() => import('./pages/BookDetail'));
const ReadAlong = lazy(() => import('./pages/ReadAlong'));
const ColoringCanvasPage = lazy(() => import('./pages/ColoringCanvasPage'));
const DrawBookPage = lazy(() => import('./pages/DrawBookPage'));
const PrintableColoringPage = lazy(() => import('./pages/PrintableColoringPage'));
const ColoringPacksPage = lazy(() => import('./pages/ColoringPacksPage'));
const ActivityPacks = lazy(() => import('./pages/ActivityPacks'));
const StorybookPrintables = lazy(() => import('./pages/StorybookPrintables'));
const ColoringShortLink = lazy(() => import('./pages/ColoringShortLink'));
// Counts a printed QR scan, then forwards to the book's own share address.
const ColoringScanLink = lazy(() => import('./pages/ColoringScanLink'));
const BookChoicesPage = lazy(() => import('./pages/BookChoicesPage'));
const Progress = lazy(() => import('./pages/Progress'));
const Library = lazy(() => import('./pages/Library'));
const MyLibrary = lazy(() => import('./pages/MyLibrary'));
const ReadAlongCompanion = lazy(() => import('./pages/ReadAlongCompanion'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Settings = lazy(() => import('./pages/Settings'));
const AppDetail = lazy(() => import('./pages/AppDetail'));
// A dedicated landing page for one title, in the book's own editorial style.
const TideFireGlass = lazy(() => import('./pages/TideFireGlass'));
// How to set a printer up for the colouring pages, linked beside every Print.
const PrintingHelp = lazy(() => import('./pages/PrintingHelp'));

const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));
const JoinClass = lazy(() => import('./pages/JoinClass'));
// The teacher's hub: read-along and printables in a classroom, the classroom
// plan card, and the way to the guides.
const Teachers = lazy(() => import('./pages/Teachers'));
// What a Read for Me edition is, linked from the read-along buttons and footer.
const ReadForMe = lazy(() => import('./pages/ReadForMe'));
const ClassroomMode = lazy(() => import('./pages/ClassroomMode'));
import BlogList from './pages/BlogList';
import BlogPost from './pages/BlogPost';
import About from './pages/About';
import Author from './pages/Author';
import AuthorRao from './pages/AuthorRao';
import Contact from './pages/Contact';
import Faq from './pages/Faq';
const GapReportsIndex = lazy(() => import('./pages/GapReportsIndex'));
const GapReportPage = lazy(() => import('./pages/GapReportPage'));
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
// ?? Route-split pages ????????????????????????????????????????????????????????
// The reader, the classroom tools, the printables workspace and the whole admin
// area are fetched only when a visitor opens them, so the first bundle a family
// downloads carries the page they land on and little else. Behaviour is
// unchanged: each route renders exactly the same component it always did.
const AdminLayout = lazy(() => import('@/components/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminMemberships = lazy(() => import('./pages/admin/AdminMemberships'));
const AdminBooks = lazy(() => import('./pages/admin/AdminBooks'));
const AdminCovers = lazy(() => import('./pages/admin/AdminCovers'));
const AdminReadingLevels = lazy(() => import('./pages/admin/AdminReadingLevels'));
const AdminPhonics = lazy(() => import('./pages/admin/AdminPhonics'));
const AdminStandards = lazy(() => import('./pages/admin/AdminStandards'));
const LessonPlan = lazy(() => import('./pages/LessonPlan'));
const TranslationStudio = lazy(() => import('./pages/TranslationStudio'));
const SiteLabels = lazy(() => import('./pages/SiteLabels'));
const AdminBookQuestions = lazy(() => import('./pages/admin/AdminBookQuestions'));
const AdminBookImport = lazy(() => import('./pages/admin/AdminBookImport'));
const AdminSubscribers = lazy(() => import('./pages/admin/AdminSubscribers'));
const AdminDownloads = lazy(() => import('./pages/admin/AdminDownloads'));
const AdminBookPages = lazy(() => import('./pages/admin/AdminBookPages'));
const AdminApps = lazy(() => import('./pages/admin/AdminApps'));
const AdminDigitalProducts = lazy(() => import('./pages/admin/AdminDigitalProducts'));
const AdminPrintables = lazy(() => import('./pages/admin/AdminPrintables'));
const AdminSafetyPrintables = lazy(() => import('./pages/admin/AdminSafetyPrintables'));
const AdminTpt = lazy(() => import('./pages/admin/AdminTpt'));
const AdminGifts = lazy(() => import('./pages/admin/AdminGifts'));
const AdminCountries = lazy(() => import('./pages/admin/AdminCountries'));
const AdminAccessCodes = lazy(() => import('./pages/admin/AdminAccessCodes'));
const AdminBlogPosts = lazy(() => import('./pages/admin/AdminBlogPosts'));
const AdminSite = lazy(() => import('./pages/admin/AdminSite'));
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'));
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'));
const AdminTestimonials = lazy(() => import('./pages/admin/AdminTestimonials'));
const AdminSearchConsole = lazy(() => import('./pages/admin/AdminSearchConsole'));
const AdminNarrationCoverage = lazy(() => import('./pages/admin/AdminNarrationCoverage'));
// Which published books are still missing the fields their pages rely on.
const AdminCatalogHealth = lazy(() => import('./pages/admin/AdminCatalogHealth'));
// Rebuilds one book's Complete PDF as a lighter private file.
const AdminCompressPdf = lazy(() => import('./pages/admin/AdminCompressPdf'));
// How often each coloring book's printed QR code has been scanned.
const AdminColoringQr = lazy(() => import('./pages/admin/AdminColoringQr'));
// How those scans move over the last 30 days, and which books lead.
const AdminColoringQrAnalytics = lazy(() => import('./pages/admin/AdminColoringQrAnalytics'));
// Picture books: the public read-along shelf for titles 012–020, the editors'
// sign-in, and the publishing screens behind it. Additive — no existing page,
// record or behaviour is involved.
const PictureBooks = lazy(() => import('./pages/PictureBooks'));
const PictureBookDetail = lazy(() => import('./pages/PictureBookDetail'));
const EditorLogin = lazy(() => import('./pages/EditorLogin'));
const AdminPictureBooks = lazy(() => import('./pages/admin/AdminPictureBooks'));
const AdminPictureBookDetail = lazy(() => import('./pages/admin/AdminPictureBookDetail'));
const AdminPdfImport = lazy(() => import('./pages/admin/AdminPdfImport'));
// Mass intake: many local story PDFs at once, each becoming its own book.
const AdminMassIntake = lazy(() => import('./pages/admin/AdminMassIntake'));
const AdminPdfReview = lazy(() => import('./pages/admin/AdminPdfReview'));
const AdminDriveSync = lazy(() => import('./pages/admin/AdminDriveSync'));
const AdminProduction = lazy(() => import('./pages/admin/AdminProduction'));
const AdminProductionDetail = lazy(() => import('./pages/admin/AdminProductionDetail'));
const AdminIntake = lazy(() => import('./pages/admin/AdminIntake'));
const AdminTeachers = lazy(() => import('./pages/admin/AdminTeachers'));
const AdminSchoolEnquiries = lazy(() => import('./pages/admin/AdminSchoolEnquiries'));
const ReadyBooks = lazy(() => import('./pages/ReadyBooks'));
const ReadyBookReader = lazy(() => import('./pages/ReadyBookReader'));
const Storybooks = lazy(() => import('./pages/Storybooks'));
const AddStorybook = lazy(() => import('./pages/AddStorybook'));
const StorybookReader = lazy(() => import('./pages/StorybookReader'));
const ReadingSchedule = lazy(() => import('./pages/ReadingSchedule'));
const ParentDashboard = lazy(() => import('./pages/ParentDashboard'));
const ParentZone = lazy(() => import('./pages/ParentZone'));
const SickDayPlanner = lazy(() => import('./pages/SickDayPlanner'));
const ReadAlongLibrary = lazy(() => import('./pages/ReadAlongLibrary'));
const LearnToRead = lazy(() => import('./pages/LearnToRead'));
const PhonicsUnitPage = lazy(() => import('./pages/PhonicsUnitPage'));
const PhonicsLesson = lazy(() => import('./pages/PhonicsLesson'));
const ReadShortLink = lazy(() => import('./pages/ReadShortLink'));
const ListenShortLink = lazy(() => import('./pages/ListenShortLink'));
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

  // Public pages, including the homepage, render while the settings and auth
  // checks are still in flight. Waiting on those requests left a full-screen
  // spinner in place of the page, and a request that never settled left it
  // there. Protected routes keep their own check.
  if (!isLoadingPublicSettings && !isLoadingAuth && authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app. Pages load on demand, so one Suspense boundary holds
  // the route tree while a page it needs is still being fetched.
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
        </div>
      }
    >
      <Routes>
      <Route path="/login" element={<Login />} />
      {/* /signin is the address printed on some older material: it opens the
          same working sign-in page as /login. */}
      <Route path="/signin" element={<Login />} />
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
      {/* Book prices and membership plans share one page. */}
      <Route path="/pricing" element={<Navigate to="/membership" replace />} />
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
      <Route path="/tide-fire-and-glass" element={<TideFireGlass />} />
      {/* One schools page only: /schools. The old /ForSchools address keeps
          working and leads there, so no bookmark or inbound link breaks. */}
      <Route path="/ForSchools" element={<Navigate to="/teachers" replace />} />
      {/* One teachers page only: /teachers carries the classroom licence, so
          /schools now leads there. The page file stays on disk, unpublished. */}
      <Route path="/schools" element={<Navigate to="/teachers" replace />} />
      <Route path="/join-class" element={<JoinClass />} />
      <Route path="/classroom/:bookId" element={<ClassroomMode />} />
      {/* The teacher's own page: how the read-along and printables work in a
          classroom, and the classroom plan card. Public. */}
      <Route path="/teachers" element={<Teachers />} />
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
      {/* A shelf of its own for children: only published books whose own age
          sits within 3 to 12. Teen and adult titles stay on the library and
          Fiction paths. */}
      <Route path="/childrens-books" element={<ChildrenShelf />} />
      <Route path="/books/:slug" element={<BookPage />} />
      <Route path="/activity-packs" element={<ActivityPacks />} />
      <Route path="/storybook-printables" element={<StorybookPrintables />} />
      <Route path="/coloring-packs" element={<ColoringPacksPage />} />
      <Route path="/coloring-packs/:book" element={<ColoringPacksPage />} />
      <Route path="/coloring-packs/:book/:picture" element={<ColoringPacksPage />} />
      <Route path="/coloring/:pageId" element={<ColoringCanvasPage />} />
      {/* Draw Every Animal drawing pages. The code on the book opens this view. */}
      <Route path="/draw/:slug/:part" element={<DrawBookPage />} />
      <Route path="/draw/:slug" element={<DrawBookPage />} />
      <Route path="/printable-color/:slug/:pageNumber" element={<PrintableColoringPage />} />
      {/* Printed on each coloring page. Resolves the book, then opens that page's canvas. */}
      <Route path="/color/:slug/:page" element={<ColoringShortLink />} />
      <Route path="/color/:slug" element={<ColoringShortLink />} />
      {/* Printed QR for a book with its own share address: the scan is counted, then forwarded. */}
      <Route path="/c/:slug/:page" element={<ColoringScanLink />} />
      {/* Master QR on a story back cover. Lists Read for Me, Read Myself, Kindle, and Coloring. */}
      <Route path="/choices/:slug" element={<BookChoicesPage />} />
      {/* One clean, indexable address per category of the library
          (/collections/picture-books, /collections/ages-3-5 .), listed in the
          sitemap. */}
      <Route path="/collections/:slug" element={<BookCollection />} />
      {/* Spanish pilot view of the same book, alongside the English page.
          The English address above is unchanged. */}
      <Route path="/es/:slug" element={<EsBookPage />} />
      {/* Picture Books: only titles whose Version 2 is published and unlocked
          are served, through getPublishedPictureBooks. */}
      <Route path="/picture-books" element={<PictureBooks />} />
      <Route path="/picture-books/:slug" element={<PictureBookDetail />} />
      {/* The editors' own sign-in door. Readers need no account. */}
      <Route path="/editor-login" element={<EditorLogin />} />
      <Route path="/series" element={<SeriesList />} />
      {/* The Ashford World series was renamed Marupudi's World; its old address
          keeps working and leads to the new one. */}
      <Route path="/series/ashford-world" element={<Navigate to="/series/marupudis-world" replace />} />
      <Route path="/series/:slug" element={<SeriesPage />} />
      {/* Short printed URL for the Amazing Me series - one implementation, the series page. */}
      <Route path="/amazing-me" element={<Navigate to="/series/amazing-me" replace />} />
      {/* The advisor pages are withdrawn - no named advisors are listed - so
          their addresses stay live and lead to the catalogue each one helped
          with. The page files remain on disk. */}
      <Route path="/StoryAdvisor" element={<Navigate to="/books" replace />} />
      <Route path="/PrintableAdvisor" element={<Navigate to="/free-printables" replace />} />
      <Route path="/DigitalAdvisor" element={<Navigate to="/catalog/digital" replace />} />
      <Route path="/guides" element={<GuidesList />} />
      {/* The Parent Guides Collection was withdrawn: every guide it packaged is
          free on this site, so its old product address now opens the free
          guides. No record is deleted - the product is unpublished. */}
      <Route
        path="/catalog/digital/6ad6675eabf9e65b5b71f656"
        element={<Navigate to="/guides" replace />}
      />
      <Route path="/guides/:slug" element={<GuidePage />} />
      {/* The Complete Health and Fitness Guide, read in full on one page: scroll
          it yourself, or have the browser read it aloud. Public, no account. */}
      <Route path="/health-guide" element={<HealthGuide />} />
      {/* Print-ready lesson plan for one book, for teachers on the classroom tier. */}
      <Route path="/lesson-plan/:bookId" element={<LessonPlan />} />
      <Route path="/safety" element={<SafetyCorner />} />
      <Route path="/emergency-contacts" element={<EmergencyContacts />} />
      <Route path="/nutrition" element={<NutritionCorner />} />
      <Route path="/safety-printables" element={<SafetyPrintables />} />
      <Route path="/printable-library" element={<PrintableLibrary />} />
      <Route path="/safety-printables/fill/:formId" element={<SafetyPrintableFill />} />
      <Route path="/fill-printable/:productId" element={<FillPrintable />} />
      <Route path="/safety-printables/:slug" element={<SafetyPrintableDetail />} />
      <Route path="/readybooks" element={<ReadyBooks />} />
      <Route path="/readybooks/:bookId" element={<ReadyBookReader />} />
      <Route path="/read-along/:bookId" element={<ReadAlong />} />
      {/* /read is the Read library. /read/{slug} stays the printed QR door. */}
      <Route path="/read" element={<ReadAlongLibrary />} />
      {/* One membership page only: /membership shows every plan, and the old
          /club address leads straight there. */}
      <Route path="/club" element={<Navigate to="/membership" replace />} />
      {/* /read with no book slug used to fall through to the missing page.
          The Read menu's real library is the read-along shelf. */}
      <Route path="/read" element={<Navigate to="/read-along-library" replace />} />
      <Route path="/read/:slug" element={<ReadShortLink />} />
      {/* The address printed on the book interiors: a public door that resolves
          the same book and hands off to the /read QR flow. One address is shared
          by two editions, so it asks which language once and remembers. */}
      <Route path="/listen/:slug" element={<ListenShortLink />} />
      <Route path="/read-along-library" element={<ReadAlongLibrary />} />
      {/* Every book this reader has started, with its progress. Public, because
          a visitor who has not signed in keeps their progress on this device. */}
      <Route path="/my-library" element={<MyLibrary />} />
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
      {/* Free Printables is five short guides. Paid Printables is the rest,
          including Draw Every Animal. /free-unpaid-printables opens Free Printables. */}
      <Route path="/free-printables" element={<FreePrintables tier="free" />} />
      <Route path="/paid-printables" element={<FreePrintables tier="paid" />} />
      <Route path="/free-unpaid-printables" element={<LegacyFreeRedirect />} />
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
      {/* Content gap reports stay on the admin address only. The old public
          addresses send a visitor to that admin door, so a crawler page no
          longer names the reports as a public shelf. */}
      <Route path="/reports/content-gap" element={<Navigate to="/admin/reports/content-gap" replace />} />
      <Route path="/reports/content-gap/:slug" element={<Navigate to="/admin/reports/content-gap" replace />} />
      <Route path="/reports" element={<PageNotFound />} />
      {/* The printer settings that give a clean colouring page, reached from
          the link beside every Print button. Public, no account. */}
      <Route path="/printing-help" element={<PrintingHelp />} />
      {/* What a Read for Me edition is: narrated pages, five voices, three speeds. */}
      <Route path="/read-for-me" element={<ReadForMe />} />
      <Route path="/search" element={<SearchResults />} />
      <Route path="/Browse" element={<Navigate to="/books" replace />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/accessibility" element={<Accessibility />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/refund" element={<Refund />} />
      {/* Guests see the published storybook shelf. Signed-in families keep the
          private import studio. The reader for an imported book stays signed-in. */}
      <Route path="/storybooks" element={<StorybooksEntry />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/progress" element={<Progress />} />
        <Route path="/account" element={<Account />} />
        <Route path="/library" element={<Library />} />
        <Route path="/readalongcompanion" element={<ReadAlongCompanion />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/settings" element={<Settings />} />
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
        {/* The site's own interface labels - for admins and the translator role. */}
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
          <Route path="/admin/testimonials" element={<AdminTestimonials />} />
          <Route path="/admin/searchconsole" element={<AdminSearchConsole />} />
          <Route path="/admin/narrationcoverage" element={<AdminNarrationCoverage />} />
          <Route path="/admin/catalog-health" element={<AdminCatalogHealth />} />
          <Route path="/admin/coloring-qr" element={<AdminColoringQr />} />
          <Route path="/admin/coloring-qr-trends" element={<AdminColoringQrAnalytics />} />
          {/* Picture book publishing: admins and listed editors only, checked
              server-side by getPictureBookAdminData. */}
          <Route path="/admin/picture-books" element={<AdminPictureBooks />} />
          <Route path="/admin/picture-books/:id" element={<AdminPictureBookDetail />} />
          <Route path="/admin/site" element={<AdminSite />} />
          <Route path="/admin/pdfimport" element={<AdminPdfImport />} />
          <Route path="/admin/massintake" element={<AdminMassIntake />} />
          <Route path="/admin/pdfreview/:bookId" element={<AdminPdfReview />} />
          <Route path="/admin/drivesync" element={<AdminDriveSync />} />
          <Route path="/admin/production" element={<AdminProduction />} />
          <Route path="/admin/production/:bookId" element={<AdminProductionDetail />} />
          <Route path="/admin/intake" element={<AdminIntake />} />
          <Route path="/admin/teachers" element={<AdminTeachers />} />
          <Route path="/admin/schoolenquiries" element={<AdminSchoolEnquiries />} />
          <Route path="/admin/compress-pdf" element={<AdminCompressPdf />} />
          <Route path="/admin/reports/content-gap" element={<GapReportsIndex />} />
          <Route path="/admin/reports/content-gap/:slug" element={<GapReportPage />} />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};


function StorybooksEntry() {
  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  if (isLoadingAuth || !authChecked) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/books?category=Storybook" replace />;
  return <Storybooks />;
}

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
                <ConsentBanner />
                <OfferBanner />
                <PendingAccessCodeSync />
                <AuthenticatedApp />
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