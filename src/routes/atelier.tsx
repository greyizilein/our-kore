import { createFileRoute, redirect } from "@tanstack/react-router";

// The house shows the thinking behind a piece, not the people who sew it.
export const Route = createFileRoute("/atelier")({
  beforeLoad: () => { throw redirect({ to: "/system" }); },
});
