export const cn = (...values: Array<string | false | null | undefined>) =>
  values.filter(Boolean).join(" ");

export const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const formatDate = (value?: string | null) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
};

export const formatMoney = (value?: string | number | null) => {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(Number(value));
};

export const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

export const getCookie = (name: string) => {
  if (typeof document === "undefined") return null;
  const encoded = `${encodeURIComponent(name)}=`;
  const item = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(encoded));
  return item ? decodeURIComponent(item.slice(encoded.length)) : null;
};

export const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error && "response" in error) {
    const response = (
      error as { response?: { data?: { error?: { message?: string } } } }
    ).response;
    return response?.data?.error?.message ?? "The request failed.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
};

export const getErrorFields = (error: unknown): Record<string, string[]> => {
  if (typeof error === "object" && error && "response" in error) {
    const response = (
      error as {
        response?: { data?: { error?: { fields?: Record<string, string[]> } } };
      }
    ).response;
    return response?.data?.error?.fields ?? {};
  }
  return {};
};

export function cartesian<T>(sets: T[][]): T[][] {
  return sets.reduce<T[][]>(
    (acc, set) => acc.flatMap((prefix) => set.map((item) => [...prefix, item])),
    [[]],
  );
}

export const getFormErrorFields = (error: unknown): Record<string, string[]> => {
  const fields = getErrorFields(error);
  return Object.keys(fields).length ? fields : { request: [getErrorMessage(error)] };
};
