const two = (n: number) => String(n).padStart(2, "0");
export const dateText = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`;
};
