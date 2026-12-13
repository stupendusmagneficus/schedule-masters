import { BookingPage } from "../src/components/BookingPage";

// `/?slug=<slug>` is redirected to `/<slug>` (see next.config.ts). This root
// route keeps the demo (`?demo=1`) and customer management (`#token=`) links.
export default function HomePage() {
  return <BookingPage />;
}
