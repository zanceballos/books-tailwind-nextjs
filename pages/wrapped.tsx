import React from "react";
import { useRouter } from "next/router";
import { SeoHead } from "../components/Global/SeoHead";
import { WrappedDeckView } from "../components/Wrapped/WrappedDeckView";
import type { WrappedPeriod, WrappedTone } from "../lib/wrappedBuilder";

export default function WrappedPage() {
  const router = useRouter();
  const rawPeriod = typeof router.query.period === "string" ? router.query.period : "week";
  const initialPeriod: WrappedPeriod =
    rawPeriod === "month" || rawPeriod === "year" ? rawPeriod : "week";
  const initialPeriodKey =
    typeof router.query.key === "string" ? router.query.key : undefined;
  const initialTone: WrappedTone =
    router.query.tone === "roast" ? "roast" : "nice";
  const initialView =
    router.query.view === "receipt" || router.query.view === "ledger"
      ? "receipt"
      : router.query.view === "grid"
      ? "grid"
      : "deck";
  const rawSlide = typeof router.query.slide === "string" ? Number.parseInt(router.query.slide, 10) : NaN;
  const initialSlide = Number.isFinite(rawSlide) && rawSlide >= 0 ? rawSlide : 0;

  return (
    <>
      <SeoHead
        title="Reading Wrapped · JawaShelf"
        description="Your editorial reading chapters with spine-width shelf gauge, rabbit-hole ratio, genre drift, and printable Ex-Libris borrow ledger."
        canonicalPath="/wrapped"
      />
      <WrappedDeckView
        initialPeriod={initialPeriod}
        initialPeriodKey={initialPeriodKey}
        initialTone={initialTone}
        initialView={initialView}
        initialSlide={initialSlide}
      />
    </>
  );
}
