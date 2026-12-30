import React from "react";
import Head from "next/head";
import { JawaErrorView } from "../components/ErrorBoundary";

function Error({ statusCode }) {
  return (
    <>
      <Head>
        <title>Sandcrawler Snag | JawaShelf</title>
      </Head>
      <JawaErrorView statusCode={statusCode} />
    </>
  );
}

Error.getInitialProps = ({ res, err }) => {
  const statusCode = res ? res.statusCode : err ? err.statusCode : 404;
  return {
    statusCode,
  };
};

export default Error;
