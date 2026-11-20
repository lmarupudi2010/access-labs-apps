import React, { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import PageLoader from "@/components/layout/PageLoader";
import ListenEditionChooser from "@/components/listen/ListenEditionChooser";
import ListenMissing from "@/components/listen/ListenMissing";
import { resolveReadBook } from "@/lib/readBookResolve";
import { editionLanguage, workSlug } from "@/lib/readSlug";
import {
  LISTEN_EDITIONS,
  LISTEN_WORK,
  PRINTED_LISTEN_SLUG,
  listenReaderPath,
  readListenEdition,
  saveListenEdition,
} from "@/lib/listenEdition";

// The address printed on the book interiors: /listen/{slug}.
//
// It is a public door, exactly like /read/{slug}: it resolves the same published
// book with the same rule, then hands off to that QR flow with source=qr, so the
// scan opens the reader on audio with no sign-in and no typing.
//
// One address is shared by two editions (page 12 of both interiors prints
// /listen/positive-thinking-and-growth), so that address asks once which
// language to listen in and remembers the answer in this browser.
export default function ListenShortLink() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading" });

  // The printed address is shorter than either book's own slug, so both the
  // printed form and the story's full address lead to the same question.
  const work = workSlug(slug);
  const shared =
    work === PRINTED_LISTEN_SLUG || work === LISTEN_WORK || LISTEN_WORK.endsWith(`-${work}`);
  const edition = editionLanguage(slug);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    (async () => {
      // An address that names its own edition never asks the question.
      if (shared && (edition === "en" || edition === "te")) {
        setState({ status: "go", to: listenReaderPath(edition) });
        return;
      }

      if (shared) {
        // A reader who has already chosen is never asked again.
        const remembered = readListenEdition();
        if (remembered) {
          setState({ status: "go", to: listenReaderPath(remembered) });
          return;
        }
        const [english, telugu] = await Promise.all([
          resolveReadBook(LISTEN_EDITIONS.en.slug).catch(() => null),
          resolveReadBook(LISTEN_EDITIONS.te.slug).catch(() => null),
        ]);
        if (cancelled) return;
        setState(
          english || telugu
            ? { status: "chooser", english, telugu }
            : { status: "missing" }
        );
        return;
      }

      // Every other listening address is a plain door to that book's reader.
      const found = await resolveReadBook(slug, window.location.search).catch(() => null);
      if (cancelled) return;
      if (!found) {
        setState({ status: "missing" });
        return;
      }
      const params = new URLSearchParams(window.location.search);
      params.set("source", "qr");
      setState({ status: "go", to: `/read/${slug}?${params.toString()}` });
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, shared, edition]);

  if (state.status === "go") return <Navigate to={state.to} replace />;
  if (state.status === "missing") return <ListenMissing />;
  if (state.status === "chooser") {
    return (
      <ListenEditionChooser
        english={state.english}
        telugu={state.telugu}
        onChoose={(language) => {
          saveListenEdition(language);
          navigate(listenReaderPath(language), { replace: true });
        }}
      />
    );
  }
  return <PageLoader />;
}