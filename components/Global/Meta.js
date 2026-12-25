import React from "react";
import Head from "next/head";

const Meta = ({
  title = "Bookify | Warm Editorial Book Discovery",
  keywords = "Books, Reading Tracker, Google Books, Literary Discovery, Jawa AI",
  description = "Discover your next great read, track your reading rhythm, and explore curated shelves with Bookify.",
}) => {
  return (
    <Head>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="keywords" content={keywords} />
      <meta name="description" content={description} />
      <meta charSet="utf-8" />
      <link rel="icon" href="/favicon.svg" />
      <meta
        name="google-site-verification"
        content="YJWPWbe0Vn_tLPtQw9NNBoxuO9VxFjaU9FIJWBMByyM"
      />
      <title>{title}</title>
    </Head>
  );
};

export default Meta;
