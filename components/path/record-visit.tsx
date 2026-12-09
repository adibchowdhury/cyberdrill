"use client";

import { useEffect } from "react";
import { recordLessonView, recordProjectStart, recordVisit } from "@/lib/progress/lessons";

export function RecordVisit({
  href,
  label,
  lessonKey,
  projectSlug,
}: {
  href: string;
  label: string;
  lessonKey?: string;
  projectSlug?: string;
}) {
  useEffect(() => {
    recordVisit(href, label);
    if (lessonKey) recordLessonView(lessonKey);
    if (projectSlug) recordProjectStart(projectSlug);
  }, [href, label, lessonKey, projectSlug]);

  return null;
}
