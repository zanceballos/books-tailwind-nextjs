import React from "react";
import Head from "next/head";
import { JawaErrorView } from "../components/ErrorBoundary";

export default function Custom500() {
  return (
    <>
      <Head>
        <title>Sandcrawler Snag | JawaShelf</title>
      </Head>
      <JawaErrorView statusCode={500} />
    </>
  );
}
