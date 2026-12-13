"use client";

import { useEffect, useState } from "react";
import { formatLocalEventExport, getLocalEventCounts, LOCAL_EVENT_NAMES, type LocalEventCounts } from "@/lib/localEvents";

interface AboutPrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutPrivacyModal({ open, onClose }: AboutPrivacyModalProps) {
  const [eventCounts, setEventCounts] = useState<LocalEventCounts>(() => getLocalEventCounts());
  const [exportStatus, setExportStatus] = useState("");

  useEffect(() => {
    if (open) {
      setEventCounts(getLocalEventCounts());
      setExportStatus("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171F]/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-privacy-title"
        className="w-full max-w-md rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-6 text-[#14171F] shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
              HomeNext
            </p>
            <h2
              id="about-privacy-title"
              className="mt-1 text-lg font-semibold text-[#14171F]"
            >
              About &amp; Privacy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About and Privacy modal"
            className="rounded-lg border border-[#E3E6EF] px-2.5 py-1 text-sm font-medium text-[#5D6472] transition-colors hover:bg-[#F4F7FF] hover:text-[#14171F]"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#5D6472]">
          <p>
            <strong className="font-medium text-[#14171F]">HomeNext</strong>{" "}
            helps you decide what your home needs next — one decision at a time.
          </p>
          <p>
            In the real app, your previous service context would come directly
            from your booking. Right now, HomeNext is not connected to any Urban
            Company account or external service.
          </p>
          <p>
            All date checks run locally in your browser using your device&apos;s
            local calendar date. When you submit a household description during
            discovery, that text is processed by an AI provider through a
            server-side API and is not guaranteed to be a diagnosis.
          </p>
        </div>


        <section className="mt-5 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#14171F]">Anonymous usage summary</h3>
              <p className="mt-0.5 text-xs text-[#5D6472]">Aggregate event counts stored only in this browser.</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(formatLocalEventExport());
                  setExportStatus("Aggregate summary copied.");
                } catch {
                  setExportStatus("Clipboard unavailable. You can still review the counts above.");
                }
              }}
              className="rounded-lg border border-[#2F5BEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F5BEA]"
            >
              Copy summary
            </button>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            {LOCAL_EVENT_NAMES.map((name) => (
              <div key={name} className="flex items-center justify-between gap-2 text-xs">
                <dt className="text-[#5D6472]">{name.split("_").join(" ")}</dt>
                <dd className="font-semibold tabular-nums text-[#14171F]">{eventCounts[name]}</dd>
              </div>
            ))}
          </dl>
          {exportStatus && <p role="status" className="mt-2 text-xs text-[#2F5BEA]">{exportStatus}</p>}
        </section>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#2F5BEA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2448C4]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
