export const styles = {press:"人文报刊",folio:"极简手记",night:"暗房影集"};
export type Theme = keyof typeof styles;
export function validTheme(value: unknown): value is Theme {
  return typeof value === "string" && Object.hasOwn(styles,value);
}
export const validSlug = /^[a-z0-9_]{3,24}$/;
export type Site = {
  name:string; slug:string; bio:string; cover:string; theme:Theme; picks:string[];
};
export type Work = {id:string; title:string; category:string; content:string; cover_url:string; created_at:string};
export function imagePath(path:string) {
  return /^\/(images|api\/media-proxy)\/[a-zA-Z0-9_.-]+$/.test(path) || /^https:\/\//.test(path) ? path : "";
}
export function selected(works:Work[],picks:string[]){
  return works.filter(w=>picks.includes(w.id));
}
