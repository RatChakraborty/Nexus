import { STATUS_LABEL, formatMonth } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";

export function StatusLabel({ project }: { project: Project }) {
  return <span className={`status status-${project.status}`}>{STATUS_LABEL[project.status]}</span>;
}

export function ProjectMeta({ project, showTech = true }: { project: Project; showTech?: boolean }) {
  return (
    <p className="eyebrow" style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem 1rem", alignItems: "center" }}>
      <StatusLabel project={project} />
      {project.statusNote ? <span>{project.statusNote}</span> : null}
      <span>Updated {formatMonth(project.updated)}</span>
      {showTech ? <span>{project.technologies.slice(0, 4).join(" · ")}</span> : null}
    </p>
  );
}
