import React from "react";
import Meta from "./Meta";
import AppShell from "../Navigation/AppShell";

const Layout = ({ children }) => {
  return (
    <>
      <Meta />
      <AppShell>{children}</AppShell>
    </>
  );
};

export default Layout;
