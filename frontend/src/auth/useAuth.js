import { createContext, useContext } from "react";

// Who is logged in. Any page can ask: const { user } = useAuth();
export const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
