declare module "virtual:demos" {
  export const load: Record<string, () => Promise<{ demos: import("./groups").Demo[] }>>;
}
