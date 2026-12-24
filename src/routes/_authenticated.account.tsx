import { createFileRoute, redirect } from "@tanstack/react-router";

// The old account page saved details the card never read. Details now live in My Space.
export const Route = createFileRoute("/_authenticated/account")({
  beforeLoad: () => { throw redirect({ to: "/dashboard", search: { panel: "account" } }); },
});
