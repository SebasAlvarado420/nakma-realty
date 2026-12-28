import type { Metadata } from "next";
import CaptacionBoard from "@/components/admin/captacion/CaptacionBoard";

export const metadata: Metadata = {
  title: "Captación · NAKMA Panel",
  robots: { index: false, follow: false },
};

export default function AdminCaptacionPage() {
  return <CaptacionBoard />;
}
