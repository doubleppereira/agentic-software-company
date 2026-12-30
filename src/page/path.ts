export const toFilePath = (link: string): string => {
  const [path = ""] = link.split(/[?#]/);
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};
