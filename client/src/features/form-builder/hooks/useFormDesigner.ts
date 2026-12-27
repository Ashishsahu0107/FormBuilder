import { useState, useCallback, useEffect, useRef } from "react";
import type { FormThemeConfig } from "../types/theme";
import {
  DEFAULT_THEME_CONFIG,
  mergeThemeConfig,
} from "@/features/form-builder/utils/themes";
import type { SaveStatus } from "./useFormBuilder";

const MAX_HISTORY = 40;

export function useFormDesigner(
  initialTheme: Partial<FormThemeConfig> | null | undefined,
  onSave?: (theme: FormThemeConfig) => Promise<void>,
) {
  const [theme, setTheme] = useState<FormThemeConfig>(() =>
    mergeThemeConfig(initialTheme),
  );
  const [history, setHistory] = useState<FormThemeConfig[]>(() => [
    mergeThemeConfig(initialTheme),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const lastSavedJsonRef = useRef(
    JSON.stringify(mergeThemeConfig(initialTheme)),
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitTheme = useCallback(
    (updater: (prev: FormThemeConfig) => FormThemeConfig) => {
      setTheme((prev) => {
        const next = updater(prev);
        setHistory((hist) => {
          const sliced = hist.slice(0, historyIndex + 1);
          const updated = [...sliced, next].slice(-MAX_HISTORY);
          setHistoryIndex(updated.length - 1);
          return updated;
        });
        setIsDirty(true);
        return next;
      });
    },
    [historyIndex],
  );

  const saveNow = useCallback(
    async (targetTheme?: FormThemeConfig, force = false) => {
      if (!onSave) return;
      const target = targetTheme || theme;
      const serialized = JSON.stringify(target);
      if (!force && serialized === lastSavedJsonRef.current) {
        setIsDirty(false);
        return;
      }
      setSaveStatus("saving");
      try {
        await onSave(target);
        lastSavedJsonRef.current = serialized;
        setIsDirty(false);
        setSaveStatus("saved");
        setLastSavedAt(new Date());
      } catch (err) {
        setSaveStatus("error");
        throw err;
      }
    },
    [onSave, theme],
  );

  useEffect(() => {
    if (!isDirty || !onSave) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      saveNow(theme).catch(() => {});
    }, 1200);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isDirty, theme, onSave, saveNow]);

  const undo = useCallback(() => {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    setHistoryIndex(idx);
    setTheme(history[idx]);
    setIsDirty(true);
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    setHistoryIndex(idx);
    setTheme(history[idx]);
    setIsDirty(true);
  }, [history, historyIndex]);

  const applyTheme = useCallback(
    (nextTheme: FormThemeConfig) => {
      commitTheme(() => mergeThemeConfig(nextTheme));
    },
    [commitTheme],
  );

  const resetTheme = useCallback(() => {
    commitTheme(() => DEFAULT_THEME_CONFIG);
  }, [commitTheme]);

  const updateSection = useCallback(
    <K extends keyof FormThemeConfig>(
      key: K,
      updates: FormThemeConfig[K] extends object
        ? Partial<FormThemeConfig[K]>
        : FormThemeConfig[K],
    ) => {
      commitTheme((prev) => {
        const current = prev[key];
        if (typeof current === "object" && current !== null) {
          return {
            ...prev,
            [key]: { ...current, ...(updates as object) },
          };
        }
        return { ...prev, [key]: updates };
      });
    },
    [commitTheme],
  );

  return {
    theme,
    isDirty,
    saveStatus,
    lastSavedAt,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    undo,
    redo,
    saveNow,
    applyTheme,
    resetTheme,
    updateSection,
  };
}
