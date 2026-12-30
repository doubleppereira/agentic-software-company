export const show = (kind: "is-3d" | "no-3d"): void => {
  document.documentElement.classList.remove("is-3d", "no-3d");
  document.documentElement.classList.add(kind);
};
