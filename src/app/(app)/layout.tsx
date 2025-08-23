import { SidebarInset } from "@/components/ui/sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <SidebarInset>{children}</SidebarInset>;
}
