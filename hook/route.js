import React, { useEffect } from "react";
import { useAuth } from "../service/AuthService";
import { useRouter } from "next/router";

export function withPublic(Component) {
  return function WithPublic(props) {
    const { currentUser } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (currentUser) {
        const next =
          typeof router.query.next === "string" &&
          router.query.next.startsWith("/") &&
          !router.query.next.startsWith("//")
            ? router.query.next
            : "/";
        router.replace(next);
      }
    }, [currentUser, router]);

    if (currentUser) {
      return <h1>Loading</h1>;
    }

    return <Component auth={currentUser} {...props} />;
  };
}

export function withProtected(Component) {
  return function WithProtected(props) {
    const { currentUser, authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (!authLoading && !currentUser) {
        router.replace("/account/login");
      }
    }, [authLoading, currentUser, router]);

    if (authLoading || !currentUser) {
      return null;
    }

    return <Component auth={currentUser} {...props} />;
  };
}
