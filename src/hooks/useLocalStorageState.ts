// src/hooks/useLocalStorageState.ts

import { useState, useEffect } from "react";

/**
 * A hook that syncs state with localStorage
 * @param key The localStorage key to use
 * @param defaultValue The default value to use if no value is found in localStorage
 * @returns A stateful value and a function to update it
 */
export function useLocalStorageState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((prevState: T) => T)) => void] {
  // Initialize state from localStorage or default value
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") {
      return defaultValue;
    }

    try {
      const storedValue = localStorage.getItem(key);
      return storedValue ? JSON.parse(storedValue) : defaultValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return defaultValue;
    }
  });

  // Update localStorage when state changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch (error) {
        console.error(`Error saving to localStorage key "${key}":`, error);
      }
    }
  }, [key, state]);

  return [state, setState];
}
