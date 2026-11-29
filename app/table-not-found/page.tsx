import { notFound } from "next/navigation";

/** Renders ./not-found.tsx with HTTP status 404. */
export default function TableNotFoundPage() {
  notFound();
}
