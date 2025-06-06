// /utils/collapsibleSectionManager.ts
import { configStorage } from "@/utils/configStorage";

export class CollapsibleSectionManager {
  private static instance: CollapsibleSectionManager;

  private constructor() {}

  static getInstance(): CollapsibleSectionManager {
    if (!CollapsibleSectionManager.instance) {
      CollapsibleSectionManager.instance = new CollapsibleSectionManager();
    }
    return CollapsibleSectionManager.instance;
  }

  /**
   * Get the collapsed state of all sections
   */
  async getAllSections(): Promise<Record<string, boolean>> {
    return await configStorage.getAllCollapsibleSections();
  }

  /**
   * Get the expanded state of a specific section
   * @param sectionId The section ID
   * @param defaultExpanded The default expanded state if not found
   */
  async getSectionExpanded(
    sectionId: string,
    defaultExpanded: boolean
  ): Promise<boolean> {
    return await configStorage.getSectionExpanded(sectionId, defaultExpanded);
  }

  /**
   * Set the expanded state of a section
   * @param sectionId The section ID
   * @param expanded Whether the section is expanded
   */
  async setSectionExpanded(
    sectionId: string,
    expanded: boolean
  ): Promise<void> {
    await configStorage.setSectionExpanded(sectionId, expanded);
  }
}

export const collapsibleSectionManager =
  CollapsibleSectionManager.getInstance();
