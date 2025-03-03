// src/utils/preferencesManager.ts

export class UserPreferencesManager {
  private static instance: UserPreferencesManager;
  private readonly BASE_KEY = "helm_app";
  private readonly USER_KEY = `${this.BASE_KEY}_current_user_id`;
  private readonly PREFERENCES_KEY = "user_preferences";

  private constructor() {}

  static getInstance(): UserPreferencesManager {
    if (!UserPreferencesManager.instance) {
      UserPreferencesManager.instance = new UserPreferencesManager();
    }
    return UserPreferencesManager.instance;
  }

  // Helper method to get the current user ID
  private getCurrentUserId(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(this.USER_KEY);
  }

  // Generate namespaced keys for user data
  private getNamespacedKey(key: string): string {
    const userId = this.getCurrentUserId();
    if (!userId) {
      // Fall back to a non-user-specific key if no user is logged in
      return `${this.BASE_KEY}_anonymous_${key}`;
    }
    return `${this.BASE_KEY}_${userId}_${key}`;
  }

  setSelectedTeam(teamId: string): void {
    if (typeof window === "undefined") return;

    try {
      const key = this.getNamespacedKey(this.PREFERENCES_KEY);
      let preferences = {};

      // Try to get existing preferences
      const storedPrefs = localStorage.getItem(key);
      if (storedPrefs) {
        preferences = JSON.parse(storedPrefs);
      }

      // Update selected team
      preferences = {
        ...preferences,
        selectedTeam: teamId,
      };

      localStorage.setItem(key, JSON.stringify(preferences));
    } catch (error) {
      console.error("Error saving selected team to localStorage:", error);
    }
  }

  getSelectedTeam(): string | null {
    if (typeof window === "undefined") return null;

    try {
      const key = this.getNamespacedKey(this.PREFERENCES_KEY);
      const storedPrefs = localStorage.getItem(key);

      if (!storedPrefs) return null;

      const preferences = JSON.parse(storedPrefs);
      return preferences.selectedTeam || null;
    } catch (error) {
      console.error("Error reading selected team from localStorage:", error);
      return null;
    }
  }
}

export const userPreferencesManager = UserPreferencesManager.getInstance();
