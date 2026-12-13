/** Résumé versions, one per kind of role. Shared by content validation and the assistant's action contract. */
export const RESUME_TRACKS = ["swe", "ml", "research", "general"] as const;
export type ResumeTrackId = (typeof RESUME_TRACKS)[number];
