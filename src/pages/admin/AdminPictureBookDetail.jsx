import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StatusPill from "@/components/picturebooks/StatusPill";
import EditorGate from "@/components/picturebooks/EditorGate";
import VersionEditor from "@/components/picturebooks/VersionEditor";
import VersionReadOnlyCard from "@/components/picturebooks/VersionReadOnlyCard";
import ChangeTimeline from "@/components/picturebooks/ChangeTimeline";
import { base44 } from "@/api/base44Client";
import { formatWhen } from "@/lib/pictureBooks";

// One title: Version 2 editable, Version 1 read-only, and the change history.
export default function AdminPictureBookDetail() {
  const { id } = useParams();
  const [state, setState] = useState({
    loading: true,
    error: "",
    authorized: true,
    signedIn: true,
    titles: [],
    changes: [],
  });

  const load = useCallback(async () => {
    const response = await base44.functions.invoke("getPictureBookAdminData", { titleId: id });
    const data = response.data || {};
    setState({
      loading: false,
      error: "",
      authorized: data.authorized !== false,
      signedIn: data.signedIn !== false,
      titles: data.titles || [],
      changes: data.changes || [],
    });
  }, [id]);

  useEffect(() => {
    load().catch(() =>
      setState((current) => ({ ...current, loading: false, error: "This title could not be loaded." }))
    );
  }, [load]);

  const title = state.titles.find((row) => row.id === id);
  const versions = title?.versions || [];
  const version2 = versions.find((version) => Number(version.version_number) === 2);
  const version1 = versions.find((version) => Number(version.version_number) === 1);

  const saveVersion = async ({ status, files }) => {
    await base44.functions.invoke("updatePictureBookVersion", {
      versionId: version2.id,
      status,
      files,
    });
    await load();
  };

  if (state.loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> Opening the title…
      </div>
    );
  }

  if (!state.authorized) return <EditorGate signedIn={state.signedIn} />;

  if (!title) {
    return (
      <div className="p-6 md:p-10">
        <Link to="/admin/picture-books" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All picture books
        </Link>
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          This title is not registered yet.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10">
      <Link
        to="/admin/picture-books"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All picture books
      </Link>

      <header className="mt-4 flex flex-wrap items-center gap-3">
        <span className="rounded-lg bg-muted px-2.5 py-1.5 text-xs font-bold text-muted-foreground">
          {title.book_number || "—"}
        </span>
        <h1 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
          {title.title || "Untitled"}
        </h1>
        <StatusPill status={title.status} />
        <span className="text-xs font-semibold text-muted-foreground">
          Serving version {title.current_version || 2}
        </span>
        <Link
          to={`/picture-books/${title.slug}`}
          className="ml-auto inline-flex items-center rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary"
        >
          Open the reader page
        </Link>
      </header>
      <p className="mt-1 text-sm text-muted-foreground">Last updated {formatWhen(title.last_updated)}</p>

      <Tabs defaultValue="v2" className="mt-6">
        <TabsList>
          <TabsTrigger value="v2">Version 2 · Live</TabsTrigger>
          <TabsTrigger value="v1">Version 1 · Archive</TabsTrigger>
        </TabsList>

        <TabsContent value="v2" className="mt-4">
          {version2 ? (
            <VersionEditor version={version2} onSave={saveVersion} />
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Version 2 has not been registered for this title yet.
            </p>
          )}
        </TabsContent>

        <TabsContent value="v1" className="mt-4">
          {version1 ? (
            <VersionReadOnlyCard version={version1} />
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No Version 1 archive is registered for this title.
            </p>
          )}
        </TabsContent>
      </Tabs>

      <section className="mt-8">
        <h2 className="font-display text-lg font-extrabold text-foreground">Change history</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Every saved change to this title, newest first.
        </p>
        <ChangeTimeline changes={state.changes} />
      </section>
    </div>
  );
}