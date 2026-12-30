type Call = { readonly from: string; readonly size: string; readonly risky: boolean };

export const isAwake = ({ from, size, risky }: Call): boolean => {
  const called = from.split(" ");
  return called.includes(size) || (risky && called.includes("risk"));
};
