export function lessonStorageKey(pathSlug: string, moduleNumber: number, lessonNumber: number) {
  return `${pathSlug}:${moduleNumber}:${lessonNumber}`;
}

export function legacyLessonStorageKey(moduleNumber: number, lessonNumber: number) {
  return `${moduleNumber}:${lessonNumber}`;
}
