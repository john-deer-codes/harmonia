// Example: How to use the improved team creation API

interface SocialAccount {
  id: string;
  provider: string;
  username: string | null;
  displayName: string | null;
  profileImageUrl: string | null;
  alias: string | null;
  isDefault: boolean;
}

interface CreateTeamRequest {
  socialAccountId: string;
  teamName?: string;
}

/**
 * Example 1: Get available social accounts for team creation
 */
async function getAvailableAccounts(): Promise<SocialAccount[]> {
  const response = await fetch("/api/team/available-accounts");
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Failed to fetch available accounts");
  }

  return data.accounts;
}

/**
 * Example 2: Create a team with a specific social account
 */
async function createTeam(request: CreateTeamRequest) {
  const response = await fetch("/api/team/initialize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Failed to create team");
  }

  return data;
}

/**
 * Example 3: Complete team creation flow
 */
async function teamCreationFlow() {
  try {
    // Step 1: Get available social accounts
    const accounts = await getAvailableAccounts();

    if (accounts.length === 0) {
      console.log(
        "No content accounts available. Please connect a Twitter, LinkedIn, or TikTok account."
      );
      return;
    }

    // Step 2: Let user choose which account to use (or use default)
    const selectedAccount =
      accounts.find((acc) => acc.isDefault) || accounts[0];

    console.log(
      `Creating team with ${selectedAccount.provider} account: @${selectedAccount.username}`
    );

    // Step 3: Create team with selected account
    const team = await createTeam({
      socialAccountId: selectedAccount.id,
      teamName: `${selectedAccount.displayName || selectedAccount.username}'s Team`,
    });

    console.log("Team created successfully:", team);

    return team;
  } catch (error) {
    console.error("Team creation failed:", error);
    throw error;
  }
}

/**
 * Example 4: Create team with specific account selection
 */
async function createTeamWithSpecificAccount(
  accountId: string,
  teamName?: string
) {
  try {
    const team = await createTeam({
      socialAccountId: accountId,
      teamName,
    });

    console.log("Team created with specific account:", team);
    return team;
  } catch (error) {
    console.error("Failed to create team with specific account:", error);
    throw error;
  }
}

/**
 * Example 5: React component example
 */
/*
import React, { useState, useEffect } from 'react';

function TeamCreationForm() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadAccounts() {
      try {
        const availableAccounts = await getAvailableAccounts();
        setAccounts(availableAccounts);
        
        // Auto-select default account if available
        const defaultAccount = availableAccounts.find(acc => acc.isDefault);
        if (defaultAccount) {
          setSelectedAccountId(defaultAccount.id);
        }
      } catch (error) {
        console.error('Failed to load accounts:', error);
      }
    }

    loadAccounts();
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedAccountId) {
      alert('Please select a social account');
      return;
    }

    setLoading(true);
    try {
      const team = await createTeam({
        socialAccountId: selectedAccountId,
        teamName: teamName || undefined,
      });
      
      console.log('Team created:', team);
      // Redirect to team page or show success message
    } catch (error) {
      console.error('Failed to create team:', error);
      alert('Failed to create team');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleCreateTeam}>
      <div>
        <label>Select Social Account for Team Ownership:</label>
        <select 
          value={selectedAccountId} 
          onChange={(e) => setSelectedAccountId(e.target.value)}
          required
        >
          <option value="">Choose an account...</option>
          {accounts.map(account => (
            <option key={account.id} value={account.id}>
              {account.provider.toUpperCase()}: @{account.username} 
              {account.alias && ` (${account.alias})`}
              {account.isDefault && ' [Default]'}
            </option>
          ))}
        </select>
      </div>
      
      <div>
        <label>Team Name (optional):</label>
        <input 
          type="text" 
          value={teamName}
          onChange={(e) => setTeamName(e.target.value)}
          placeholder="Leave empty for auto-generated name"
        />
      </div>
      
      <button type="submit" disabled={loading || !selectedAccountId}>
        {loading ? 'Creating...' : 'Create Team'}
      </button>
    </form>
  );
}
*/
