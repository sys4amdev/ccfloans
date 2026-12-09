"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ShareButton() {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareData = {
      title: "CCF Loans - Capital Crest Finance",
      text: "Looking for accessible financial solutions? Discover CCF Loans under Capital Crest Finance.",
      url: window.location.origin,
    };

    try {
      // Open native device sharing menu
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback for unsupported browsers
        await navigator.clipboard.writeText(shareData.url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }

      console.error("Sharing failed:", error);
    }
  };

  return (
    <Button
      onClick={handleShare}
      size="icon"
      variant="slide"
      className="fixed bottom-5 right-5 z-50 size-14 rounded-full bg-emerald-800 text-white shadow-xl hover:bg-emerald-900"
      aria-label="Share CCF Loans"
      title="Share CCF Loans"
    >
      {copied ? <Check className="size-6" /> : <Share2 className="size-6" />}
    </Button>
  );
}
