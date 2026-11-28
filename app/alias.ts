import { createContext, useContext } from "react";
import type { Alias } from "./lib";

export const AliasContext = createContext<Alias[]>([]);
export const useAliases = () => useContext(AliasContext);