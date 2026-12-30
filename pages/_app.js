import "../styles/globals.css";
import { ChakraProvider } from "@chakra-ui/react";
import Layout from "../components/Global/Layout";
import AuthProvider from "../service/AuthService";
import Overlay from "../components/Global/Overlay";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import editorialTheme from "../theme/editorialTheme";
import { ReaderStoreProvider } from "../hooks/useReaderStore";
import { QuickPreviewProvider } from "../components/BookUI/QuickPreviewDrawer";
import { SiteWelcomeNotice } from "../components/UnderDevelopmentModal";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ThemeProvider } from "../components/ui/ThemeProvider";
import { ToastProvider } from "../components/ui/ToastProvider";
import { ConfirmProvider } from "../components/ui/ConfirmModal";
import { JawaCompanionDock } from "../components/Global/JawaCompanionDock";

function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isJawaRoute, setIsJawaRoute] = useState(false);

  useEffect(() => {
    let timeoutId;

    const handleStart = (url) => {
      if (url !== router.asPath) {
        clearTimeout(timeoutId);
        setIsJawaRoute(
          typeof url === "string" &&
            (url.startsWith("/jawa-search") || url.includes("mode=vibe"))
        );
        setLoading(true);
      }
    };

    const handleComplete = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setLoading(false);
        setIsJawaRoute(false);
      }, 280);
    };

    router.events.on("routeChangeStart", handleStart);
    router.events.on("routeChangeComplete", handleComplete);
    router.events.on("routeChangeError", handleComplete);

    return () => {
      clearTimeout(timeoutId);
      router.events.off("routeChangeStart", handleStart);
      router.events.off("routeChangeComplete", handleComplete);
      router.events.off("routeChangeError", handleComplete);
    };
  }, [router]);

  return (
    <ThemeProvider>
      <ChakraProvider theme={editorialTheme}>
        <ToastProvider>
          <ConfirmProvider>
            {loading && <Overlay isJawa={isJawaRoute} />}
            <AuthProvider>
              <ReaderStoreProvider>
                <QuickPreviewProvider>
                  <SiteWelcomeNotice />
                  <Layout>
                    <ErrorBoundary resetKey={router.asPath}>
                      <Component {...pageProps} />
                    </ErrorBoundary>
                  </Layout>
                  <JawaCompanionDock activeBook={pageProps?.book ?? null} />
                </QuickPreviewProvider>
              </ReaderStoreProvider>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ChakraProvider>
    </ThemeProvider>
  );
}

export default MyApp;
