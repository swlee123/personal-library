/** A readable address in any script, so 我的笔记 stays 我的笔记. */
export const slugify = (title: string) =>
  title.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'untitled'
