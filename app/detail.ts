import { createContext, useContext } from "react";

export type DetailTarget =
  | { kind: "merchant"; name: string }
  | { kind: "category"; id: string };

export const DetailContext = createContext<(t: DetailTarget) => void>(() => {});
export const useDetail = () => useContext(DetailContext);