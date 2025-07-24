"use client";
import { useTeam } from "../editor/context/TeamContext";
import { useUserAccount } from "../editor/context/account";

export function TeamSocialAccountDebug() {
  const {
    selectedTeamId,
    teams,
    getTeamName,
    getTeamHandle,
    getCurrentVerificationType,
    getCurrentSubscriptionType,
  } = useTeam();

  const {
    socialAccountTeamMemberships,
    socialAccounts,
    teamMemberships,
    getCurrentSocialAccount,
    currentSocialAccountId,
    currentTeamId,
  } = useUserAccount();

  // Helper to get team social account for debugging (should match TeamContext logic)
  const getTeamSocialAccount = (teamId: string) => {
    if (socialAccountTeamMemberships) {
      for (const membership of socialAccountTeamMemberships) {
        const team = membership.teams.find((t) => t.id === teamId);
        if (team) {
          // Return the TEAM OWNER's social account, not the member's social account
          return team.ownerSocialAccount || membership.socialAccount;
        }
      }
    }
    return null;
  };

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);
  const teamSocialAccount = selectedTeamId
    ? getTeamSocialAccount(selectedTeamId)
    : null;
  const currentSocialAccount = getCurrentSocialAccount?.();

  return (
    <div className="fixed top-4 right-4 bg-black border border-gray-700 rounded-lg p-4 text-xs max-w-md z-50 max-h-96 overflow-y-auto">
      <h3 className="text-white font-bold mb-2">
        🐛 Team Social Account Debug
      </h3>

      <div className="space-y-3 text-gray-300">
        {/* Current Selection */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-yellow-400 font-bold">Current Selection</h4>
          <div>
            Selected Team ID:{" "}
            <span className="text-white">{selectedTeamId || "None"}</span>
          </div>
          <div>
            Current Social Account ID:{" "}
            <span className="text-white">
              {currentSocialAccountId || "None"}
            </span>
          </div>
          <div>
            Current Team ID:{" "}
            <span className="text-white">{currentTeamId || "None"}</span>
          </div>
        </div>

        {/* What Context Methods Return */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-blue-400 font-bold">Context Methods Return</h4>
          <div>
            Team Name: <span className="text-white">{getTeamName()}</span>
          </div>
          <div>
            Team Handle: <span className="text-white">{getTeamHandle()}</span>
          </div>
          <div>
            Verification:{" "}
            <span className="text-white">
              {getCurrentVerificationType() || "None"}
            </span>
          </div>
          <div>
            Subscription:{" "}
            <span className="text-white">{getCurrentSubscriptionType()}</span>
          </div>
        </div>

        {/* Current Social Account Details */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-green-400 font-bold">
            Current Social Account (getCurrentSocialAccount)
          </h4>
          {currentSocialAccount ? (
            <div className="ml-2 space-y-1">
              <div>ID: {currentSocialAccount.id}</div>
              <div>Provider: {currentSocialAccount.provider}</div>
              <div>Username: {currentSocialAccount.username || "None"}</div>
              <div>
                Display Name: {currentSocialAccount.displayName || "None"}
              </div>
              <div>
                Profile Image:{" "}
                {currentSocialAccount.profileImageUrl ? "✅ Yes" : "❌ None"}
              </div>
              <div>
                Is Default: {currentSocialAccount.isDefault ? "Yes" : "No"}
              </div>
              <div>
                Metadata:{" "}
                {JSON.stringify(currentSocialAccount.metadata || {}).substring(
                  0,
                  50
                )}
                ...
              </div>
            </div>
          ) : (
            <div className="text-red-400">
              ❌ No current social account found
            </div>
          )}
        </div>

        {/* Team Owner's Social Account */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-purple-400 font-bold">
            Team Owner's Social Account (what TeamContext should return)
          </h4>
          {teamSocialAccount ? (
            <div className="ml-2 space-y-1">
              <div>ID: {teamSocialAccount.id}</div>
              <div>Provider: {teamSocialAccount.provider}</div>
              <div>Username: {teamSocialAccount.username || "None"}</div>
              <div>Display Name: {teamSocialAccount.displayName || "None"}</div>
              <div>
                Profile Image:{" "}
                {teamSocialAccount.profileImageUrl ? "✅ Yes" : "❌ None"}
              </div>
              <div>
                Verified:{" "}
                {teamSocialAccount.metadata?.verified ? "✅ Yes" : "❌ No"}
              </div>
              <div>
                Verification Type:{" "}
                {teamSocialAccount.metadata?.verifiedType ||
                  teamSocialAccount.metadata?.verified_type ||
                  "none"}
              </div>
              <div>
                Subscription:{" "}
                {teamSocialAccount.metadata?.subscriptionType ||
                  teamSocialAccount.metadata?.subscription_type ||
                  "None"}
              </div>
              <div>
                Full Metadata:{" "}
                {JSON.stringify(teamSocialAccount.metadata || {}).substring(
                  0,
                  100
                )}
                ...
              </div>
            </div>
          ) : (
            <div className="text-red-400">
              ❌ No team owner social account found
            </div>
          )}
        </div>

        {/* All Social Accounts */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-cyan-400 font-bold">
            All Social Accounts ({socialAccounts?.length || 0})
          </h4>
          {socialAccounts?.map((account, i) => (
            <div
              key={account.id}
              className="ml-2 border-l border-gray-600 pl-2 mt-1"
            >
              <div>
                #{i + 1} - {account.provider} -{" "}
                {account.username || account.displayName || "No name"}
              </div>
              <div className="text-gray-400">
                Profile Image: {account.profileImageUrl ? "✅" : "❌"} |
                Default: {account.isDefault ? "✅" : "❌"}
              </div>
            </div>
          )) || <div className="text-red-400">No social accounts</div>}
        </div>

        {/* Social Account Team Memberships */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-orange-400 font-bold">
            Social Account Team Memberships (
            {socialAccountTeamMemberships?.length || 0})
          </h4>
          {socialAccountTeamMemberships?.map((membership, i) => (
            <div key={i} className="ml-2 border-l border-gray-600 pl-2 mt-1">
              <div className="text-white">Social Account:</div>
              <div className="ml-2">
                <div>Provider: {membership.socialAccount.provider}</div>
                <div>
                  Username: {membership.socialAccount.username || "None"}
                </div>
                <div>
                  Profile Image:{" "}
                  {membership.socialAccount.profileImageUrl
                    ? "✅ Has Image"
                    : "❌ No Image"}
                </div>
              </div>
              <div className="text-white mt-1">
                Teams ({membership.teams.length}):
              </div>
              <div className="ml-2">
                {membership.teams.map((team) => (
                  <div key={team.id}>
                    {team.name} ({team.role}){" "}
                    {team.id === selectedTeamId ? "← SELECTED" : ""}
                  </div>
                ))}
              </div>
            </div>
          )) || (
            <div className="text-red-400">
              No social account team memberships
            </div>
          )}
        </div>

        {/* Legacy Team Memberships */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-gray-400 font-bold">
            Legacy Team Memberships ({teamMemberships?.length || 0})
          </h4>
          {teamMemberships?.slice(0, 3).map((membership, i) => (
            <div key={i} className="ml-2 text-gray-500 text-xs">
              {membership.team.name} ({membership.role})
            </div>
          )) || <div className="text-gray-500">None</div>}
          {teamMemberships && teamMemberships.length > 3 && (
            <div className="text-gray-500 ml-2">
              ... and {teamMemberships.length - 3} more
            </div>
          )}
        </div>

        {/* Available Teams */}
        <div className="bg-gray-800 p-2 rounded">
          <h4 className="text-pink-400 font-bold">
            Available Teams in Dropdown ({teams.length})
          </h4>
          {teams.map((team) => (
            <div key={team.id} className="ml-2">
              {team.name} ({team.role}){" "}
              {team.id === selectedTeamId ? "← SELECTED" : ""}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
