"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

type Config = {
  pro: boolean;
};

const defaultConfig: Config = { pro: true };

const ConfigContext = createContext<Config>(defaultConfig);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Config>(defaultConfig);

  useEffect(() => {
    fetch(`${API_BASE}/config`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : defaultConfig))
      .then((data) => setConfig({ pro: data?.pro !== false }))
      .catch(() => setConfig(defaultConfig));
  }, []);

  const value = useMemo(() => config, [config]);

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): Config {
  return useContext(ConfigContext);
}
