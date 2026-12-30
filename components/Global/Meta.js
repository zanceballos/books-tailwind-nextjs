import React from "react";
import Head from "next/head";

const Meta = ({
  title = "JawaShelf — AI Book Discovery, Spoiler-Free Recaps & Reading Tracker",
  keywords = "JawaShelf, Books, AI Book Discovery, Spoiler-Free Recaps, Reading Tracker, Google Books, Jawa AI, Bookshelves",
  description = "Discover your next favorite book with Jawa AI search, spoiler-free recaps, personalized match explanations, and custom cloud bookshelves synced in real time.",
}) => {
  return (
    <Head>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta key="keywords" name="keywords" content={keywords} />
      <meta key="description" name="description" content={description} />
      <meta charSet="utf-8" />
      <meta
        name="google-site-verification"
        content="YJWPWbe0Vn_tLPtQw9NNBoxuO9VxFjaU9FIJWBMByyM"
      />
      <title>{title}</title>
    </Head>
  );
};

export default Meta;
