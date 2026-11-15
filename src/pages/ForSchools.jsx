import React from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Users, Printer, LineChart, FileText, Check, ArrowRight } from "lucide-react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import QuoteForm from "@/components/schools/QuoteForm";
import SampleLessonPlans from "@/components/schools/SampleLessonPlans";
import usePlans from "@/hooks/usePlans";

const INCLUDED = [
  {
    Icon: Users,
    title: "30 days free for verified teachers",
    body: "Verify with your school's access code and the first 30 days cost nothing. One teacher, up to 35 students.",
  },
  {
    Icon: GraduationCap,
    title: "Class and school licences",
    body: "A class licence covers one teacher and their children; a school licence covers every teacher in the building.",
  },
  {
    Icon: Printer,
    title: "Printable packs for the classroom",
    body: "Every printable is licensed for classroom printing — enough copies for your class, term after term.",
  },
  {
    Icon: LineChart,
    title: "Reading progress",
    body: "See which stories each child has opened and finished, so you can plan the next read-aloud.",
  },
  {
    Icon: FileText,
    title: "Invoices and purchase orders",
    body: "We invoice schools directly and accept purchase orders. Tell us what your office needs and we'll match it.",
  },
];

// /ForSchools: the classroom side of the membership, built from the same Plans
// entity the /club page uses, with a quote request that writes a SchoolEnquiry.
export default function ForSchools() {
  React.useEffect(() => {
    applySeo({
      title: "For schools: classroom licences & printable packs",
      description:
        "A $59-a-year classroom licence for one teacher and up to 35 students, with sample lesson plan templates, classroom printable packs and reading progress.",
      path: "/ForSchools",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  const { plans } = usePlans();
  const classroom = plans.find((plan) => plan.isSchool) || null;
  // The Classroom tier is sold as a yearly licence only, so its price is read
  // from the plan record. $59 is the fallback if that record is unavailable.
  const amount = Number(classroom?.yearly?.amount ?? 59);
  const price = `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
  const trialDays = classroom?.trialDays || 30;

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <section className="container-pad mx-auto max-w-pad pt-12 pb-8">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span>/</span>
          <span className="text-foreground font-medium">For schools</span>
        </nav>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
          <GraduationCap className="w-3.5 h-3.5" /> For schools
        </span>
        <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight text-balance max-w-3xl">
          Stories, read-alongs and printables for your classroom
        </h1>
        <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
          {price} a year for one teacher and up to 35 students, with the first {trialDays} days free
          for verified teachers — plus printable lesson plan templates you can keep.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
          >
            Create a teacher account <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="#quote"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-card border border-border font-semibold text-foreground hover:border-primary/40 transition-colors"
          >
            Request a quote
          </a>
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad pb-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {INCLUDED.map(({ Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-card border border-border p-6 soft-shadow">
              <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={2} />
              </span>
              <h2 className="mt-4 font-display text-lg font-bold text-foreground">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad pb-16">
        <div className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
                {classroom ? classroom.name : "Classroom"} licence
              </h2>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-display text-4xl font-extrabold text-foreground">{price}</span>
                <span className="text-sm font-semibold text-muted-foreground">
                  a year · one teacher · up to 35 students
                </span>
              </p>
              <p className="mt-2 text-muted-foreground max-w-2xl">
                Billed once a year, with the first {trialDays} days free for verified teachers. A
                school or district licence is priced by class and quoted in writing — ask below.
              </p>
            </div>
            <span className="rounded-full bg-card border border-border px-4 py-2 text-sm font-bold text-foreground">
              Invoice &amp; PO supported
            </span>
          </div>

          {classroom && classroom.features.length > 0 && (
            <ul className="mt-6 grid sm:grid-cols-2 gap-3">
              {classroom.features.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /> {item}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#quote"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Request a quote <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              to="/membership"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-card border border-border font-semibold text-foreground hover:border-primary/40 transition-colors"
            >
              Compare all plans
            </Link>
          </div>
        </div>
      </section>

      <SampleLessonPlans />

      <section id="quote" className="container-pad mx-auto max-w-pad pb-20 scroll-mt-24">
        <div className="max-w-3xl">
          <QuoteForm />
        </div>
      </section>
    </PageShell>
  );
}