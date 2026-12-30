import React from "react";
import Document, { Html, Head, Main, NextScript } from "next/document";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";

const THEME_INIT_SCRIPT = `(function(){try{var stored=localStorage.getItem('bookify-theme');var prefersDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var isDark=stored==='dark'||(stored!=='light'&&prefersDark);var root=document.documentElement;if(isDark){root.classList.add('dark');root.style.colorScheme='dark';}else{root.classList.remove('dark');root.style.colorScheme='light';}}catch(e){}})();`;

export default class MyDocument extends Document {
  static async getInitialProps(ctx) {
    const originalRenderPage = ctx.renderPage;
    const cache = createCache({ key: "css" });
    cache.compat = true;

    ctx.renderPage = () =>
      originalRenderPage({
        enhanceApp: (App) => (props) =>
          (
            <CacheProvider value={cache}>
              <App {...props} />
            </CacheProvider>
          ),
      });

    const initialProps = await Document.getInitialProps(ctx);

    const emotionIds = [];
    let emotionCss = "";
    for (const [id, rules] of Object.entries(cache.inserted)) {
      if (typeof rules === "string") {
        emotionIds.push(id);
        emotionCss += rules;
      }
    }

    return {
      ...initialProps,
      styles: (
        <>
          {initialProps.styles}
          {emotionIds.length > 0 && (
            <style
              data-emotion={`${cache.key} ${emotionIds.join(" ")}`}
              dangerouslySetInnerHTML={{ __html: emotionCss }}
            />
          )}
        </>
      ),
    };
  }

  render() {
    return (
      <Html lang="en" suppressHydrationWarning>
        <Head>
          <meta name="application-name" content="JawaShelf" />
          <meta name="apple-mobile-web-app-title" content="JawaShelf" />
          <meta name="theme-color" content="#6D3B63" />
          <link rel="icon" href="/favicon.ico" sizes="48x48" />
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <link
            rel="icon"
            type="image/png"
            sizes="48x48"
            href="/favicon-48x48.png"
          />
          <link
            rel="icon"
            type="image/png"
            sizes="96x96"
            href="/favicon-96x96.png"
          />
          <link
            rel="icon"
            type="image/png"
            sizes="192x192"
            href="/icon-192x192.png"
          />
          <link
            rel="apple-touch-icon"
            sizes="180x180"
            href="/apple-touch-icon.png"
          />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link
            rel="preconnect"
            href="https://fonts.gstatic.com"
            crossOrigin="anonymous"
          />
          <link
            href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,500;1,7..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
            rel="stylesheet"
          />
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
