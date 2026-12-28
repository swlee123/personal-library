export const STATUSES = { idea: 'Idea', active: 'In progress', paused: 'Paused', done: 'Done' } as const
export type Status = keyof typeof STATUSES

export interface ProjectText { title: string; status: Status; summary: string; url: string; body: string }
export interface Project extends ProjectText { id: string; shareToken: string | null; updatedAt: Date }
