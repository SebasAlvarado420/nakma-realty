import type { Metadata } from "next";
import TasksBoard from "@/components/admin/tasks/TasksBoard";

export const metadata: Metadata = {
  title: "Tareas · NAKMA Panel",
  robots: { index: false, follow: false },
};

export default function AdminTasksPage() {
  return <TasksBoard />;
}
