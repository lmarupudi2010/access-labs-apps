import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const components = {
  h1: ({ children }) => (
    <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mt-10 first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-2xl font-bold text-foreground mt-10 border-b border-border pb-2">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="text-xl font-bold text-foreground mt-8">{children}</h3>,
  p: ({ children }) => <p className="mt-4 text-foreground/85 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="mt-4 list-disc pl-6 space-y-2 text-foreground/85">{children}</ul>,
  ol: ({ children }) => <ol className="mt-4 list-decimal pl-6 space-y-2 text-foreground/85">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  a: ({ href, children }) => (
    <a href={href} className="font-semibold text-primary underline underline-offset-2 hover:text-accent">
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-4 border-primary/40 pl-4 text-muted-foreground italic">{children}</blockquote>
  ),
  table: ({ children }) => (
    <div className="mt-6 overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-secondary/60 text-foreground">{children}</thead>,
  th: ({ children }) => (
    <th scope="col" className="px-4 py-3 font-bold align-top">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border-t border-border px-4 py-3 text-foreground/85 align-top">{children}</td>,
  code: ({ inline, children }) =>
    inline ? (
      <code className="rounded-md bg-muted px-1.5 py-0.5 text-sm font-mono">{children}</code>
    ) : (
      <code className="block whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm font-mono overflow-x-auto">
        {children}
      </code>
    ),
  hr: () => <hr className="my-10 border-border" />,
  strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
};

export default function GapReportMarkdown({ markdown }) {
  return (
    <div className="gap-report-markdown max-w-3xl">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}