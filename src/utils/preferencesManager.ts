// // src/utils/preferencesManager.ts

import { configStorage } from "@/utils/configStorage";

export class UserPreferencesManager {
  private static instance: UserPreferencesManager;

  private constructor() {}

  static getInstance(): UserPreferencesManager {
    if (!UserPreferencesManager.instance) {
      UserPreferencesManager.instance = new UserPreferencesManager();
    }
    return UserPreferencesManager.instance;
  }

  async setSelectedTeam(teamId: string): Promise<void> {
    await configStorage.setSelectedTeam(teamId);
  }

  async getSelectedTeam(): Promise<string | null> {
    return await configStorage.getSelectedTeam();
  }

  async setMetadataTabVisible(isVisible: boolean): Promise<void> {
    await configStorage.setMetadataTabVisible(isVisible);
  }

  async getMetadataTabVisible(): Promise<boolean> {
    return await configStorage.getMetadataTabVisible();
  }

  async setSidebarVisible(isVisible: boolean): Promise<void> {
    await configStorage.setSidebarVisible(isVisible);
  }

  async getSidebarVisible(): Promise<boolean> {
    return await configStorage.getSidebarVisible();
  }
}

export const userPreferencesManager = UserPreferencesManager.getInstance();
