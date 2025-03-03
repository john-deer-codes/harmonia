// src/utils/collapsibleSectionManager.ts

/**
 * Manages the collapsed state of sections in localStorage with proper user namespacing
 */
export class CollapsibleSectionManager {
  private static instance: CollapsibleSectionManager;
  private readonly BASE_KEY = "helm_app";
  private readonly USER_KEY = `${this.BASE_KEY}_current_user_id`;
  private readonly COLLAPSED_SECTIONS_KEY = "metadata_tab_collapsed_sections";

  private constructor() {}

  static getInstance(): CollapsibleSectionManager {
    if (!CollapsibleSectionManager.instance) {
      CollapsibleSectionManager.instance = new CollapsibleSectionManager();
    }
    return CollapsibleSectionManager.instance;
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

  /**
   * Get the collapsed state of all sections
   */
  getAllSections(): Record<string, boolean> {
    if (typeof window === "undefined") return {};

    try {
      const key = this.getNamespacedKey(this.COLLAPSED_SECTIONS_KEY);
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error(
        "Error reading collapsible sections from localStorage:",
        error
      );
      return {};
    }
  }

  /**
   * Get the expanded state of a specific section
   * @param sectionId The section ID
   * @param defaultExpanded The default expanded state if not found
   */
  getSectionExpanded(sectionId: string, defaultExpanded: boolean): boolean {
    const sections = this.getAllSections();
    // If the key exists, return its negated value (since we store collapsed state)
    return sections.hasOwnProperty(sectionId)
      ? !sections[sectionId]
      : defaultExpanded;
  }

  /**
   * Set the expanded state of a section
   * @param sectionId The section ID
   * @param expanded Whether the section is expanded
   */
  setSectionExpanded(sectionId: string, expanded: boolean): void {
    if (typeof window === "undefined") return;

    try {
      const sections = this.getAllSections();
      // Store as collapsed (inverse of expanded)
      sections[sectionId] = !expanded;

      const key = this.getNamespacedKey(this.COLLAPSED_SECTIONS_KEY);
      localStorage.setItem(key, JSON.stringify(sections));
    } catch (error) {
      console.error("Error saving collapsible section to localStorage:", error);
    }
  }
}

// Export a singleton instance
export const collapsibleSectionManager =
  CollapsibleSectionManager.getInstance();
