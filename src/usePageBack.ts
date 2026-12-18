import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";

type Page = { pathname: string; search: string };
const isAuth = (path: string) =>
  ["/login", "/register", "/reset"].includes(path);

// Only distinct app pages count. In-page changes (e.g. a chat's query
// parameters) update the current destination without adding a back step.
export function usePageBack() {
  const { pathname, search } = useLocation();
  const action = useNavigationType();
  const navigate = useNavigate();
  const pages = useRef<Page[]>([]);

  useLayoutEffect(() => {
    const stack = pages.current;
    const last = stack.at(-1);
    const page = { pathname, search };
    if (pathname === "/") {
      pages.current = [page];
      return;
    }
    if (last?.pathname === pathname) {
      stack[stack.length - 1] = page;
      return;
    }

    // A completed login or published listing must not reopen its form.
    if (
      last &&
      ((isAuth(last.pathname) && !isAuth(pathname)) ||
        (last.pathname.startsWith("/edit") && pathname.startsWith("/item/")))
    ) {
      stack.pop();
    }
    if (action !== "PUSH") {
      const index = stack.map((p) => p.pathname).lastIndexOf(pathname);
      if (index >= 0) stack.length = index;
    }
    if (stack.at(-1)?.pathname === pathname) stack.pop();
    stack.push(page);
    if (stack.length > 50) stack.shift();
  }, [pathname, search, action]);

  return () => {
    const stack = pages.current;
    const previous = stack.at(-2);
    if (previous) stack.pop();
    navigate(previous ?? "/", { replace: true });
  };
}
