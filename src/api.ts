export const staticPreview = import.meta.env.VITE_STATIC_PREVIEW === "true";
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (staticPreview) {
    if (path === "/bootstrap") return {
      stats: { battles: 0, completed: 0, wins: 0, winRate: null, lessons: 0, decisions: 0 },
      battles: [], lessons: [], settings: { memoryEnabled: true, pace: 2500, maxTurns: 80 },
      active: null, evaluation: null, provider: "local",
    } as T;
    if (path === "/pokedex") return (await fetch("/preview/pokedex.json")).json();
    if (/^\/pokedex\/\d+\/analytics$/.test(path)) return { battles: 0, wins: 0, fainted: 0, moveUses: 0, observations: 0, averageDamage: null } as T;
    throw new Error("Live battles, memory, and evaluations require the Rematch Node backend. Run the full project locally using the instructions on GitHub.");
  }
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(new Error(data.error ?? "Request failed"), {
      status: res.status,
    });
  return data as T;
}
export const post = <T>(path: string, data: unknown = {}) =>
  api<T>(path, { method: "POST", body: JSON.stringify(data) });
