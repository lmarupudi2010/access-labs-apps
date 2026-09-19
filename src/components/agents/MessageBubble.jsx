import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import { ChevronDown, ChevronRight, Check, Loader2, AlertCircle, Wrench } from "lucide-react";

const STATUS_META = {
  pending: { label: "Queued", icon: Loader2, spin: true, tone: "text-muted-foreground" },
  running: { label: "Running", icon: Loader2, spin: true, tone: "text-muted-foreground" },
  in_progress: { label: "Working", icon: Loader2, spin: true, tone: "text-primary" },
  completed: { label: "Done", icon: Check, spin: false, tone: "text-emerald-600" },
  success: { label: "Done", icon: Check, spin: false, tone: "text-emerald-600" },
  failed: { label: "Failed", icon: AlertCircle, spin: false, tone: "text-destructive" },
  error: { label: "Error", icon: AlertCircle, spin: false, tone: "text-destructive" },
};

function prettyJson(value) {
  if (value == null) return "";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function FunctionDisplay({ toolCall }) {
  const [expanded, setExpanded] = useState(false);
  const status = toolCall.status || "pending";
  const meta = STATUS_META[status] || STATUS_META.pending;
  const Icon = meta.icon;
  const proj = toolCall.display_projection || {};
  const hidden = proj.hide_details && proj.details_redacted;
  const label = hidden
    ? (status === "failed" || status === "error"
        ? proj.error_label
        : (meta.spin ? proj.active_label : proj.label)) || meta.label
    : meta.label;

  let parsedResults = toolCall.results;
  if (typeof parsedResults === "string") {
    try { parsedResults = JSON.parse(parsedResults); } catch { /* keep raw */ }
  }
  const failed = status === "failed" || status === "error" ||
    /error|failed/i.test(typeof parsedResults === "string" ? parsedResults : "") ||
    (parsedResults && parsedResults.success === false);

  return (
    <div className="mt-2 text-xs rounded-lg border border-border bg-muted/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted/70 transition-colors"
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        <Wrench className={`w-3.5 h-3.5 ${failed ? "text-destructive" : "text-primary"}`} />
        <span className="font-medium text-foreground/80">{toolCall.name || "tool"}</span>
        <span className={`inline-flex items-center gap-1 ${failed ? "text-destructive" : meta.tone}`}>
          <Icon className={`w-3 h-3 ${meta.spin ? "animate-spin" : ""}`} />
          {label}
        </span>
      </button>
      {expanded && !hidden && (
        <div className="px-3 pb-3 space-y-2">
          {toolCall.arguments_string && (
            <div>
              <p className="font-semibold text-foreground/60 mb-1">Parameters</p>
              <pre className="whitespace-pre-wrap break-words bg-card rounded-md p-2 border border-border">{prettyJson(toolCall.arguments_string)}</pre>
            </div>
          )}
          {toolCall.results != null && (
            <div>
              <p className="font-semibold text-foreground/60 mb-1">Result</p>
              <pre className="whitespace-pre-wrap break-words bg-card rounded-md p-2 border border-border">{prettyJson(toolCall.results)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
        isUser
          ? "bg-primary text-primary-foreground rounded-br-md"
          : "bg-card border border-border text-foreground rounded-bl-md"
      }`}>
        {message.content && (
          isUser
            ? <p className="text-sm whitespace-pre-wrap">{message.content}</p>
            : <div className="prose prose-sm max-w-none prose-headings:font-heading prose-a:text-primary">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
        )}
        {message.tool_calls?.map((tc, idx) => (
          <FunctionDisplay key={idx} toolCall={tc} />
        ))}
      </div>
    </div>
  );
}