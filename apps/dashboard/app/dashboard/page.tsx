import { Suspense } from "react";
import { ProjectsHome } from "@/components/projects-home";

export const metadata = { title: "Projects" };

export default function DashboardHome() {
  return (
    <Suspense>
      <ProjectsHome />
    </Suspense>
  );
}
