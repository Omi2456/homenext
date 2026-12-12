"use client";

import { useEffect } from "react";

interface AboutPrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutPrivacyModal({ open, onClose }: AboutPrivacyModalProps) {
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
        className="w-full max-w-md rounded-2xl border border-[#DADDD5] bg-[#FFFFFF] p-6 text-[#14171F] shadow-xl"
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
            className="rounded-lg border border-[#DADDD5] px-2.5 py-1 text-sm font-medium text-[#5D6472] transition-colors hover:bg-[#EEF0EC] hover:text-[#14171F]"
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

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#2F5BEA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2549C2]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
