# Enhanced RBAC System - Quick Reference Guide

## 🎯 **Role Hierarchy** (Descending Authority)

```
owner       → Full access (billing, team deletion, member management)
manager     → Campaign management, team oversight, all analytics, content approval
admin       → Content management, scheduling, team collaboration, basic analytics
editor      → Content creation, scheduling, basic analytics, can submit for approval
reviewer    → Content approval and moderation only, read-only analytics
creator     → Content creation only, limited scheduling, no analytics
viewer      → Read-only access to content and basic analytics
```

## 🔑 **Default Permissions by Role**

| Permission         | owner | manager | admin | editor | reviewer | creator | viewer |
| ------------------ | ----- | ------- | ----- | ------ | -------- | ------- | ------ |
| canViewAnalytics   | ✅    | ✅      | ✅    | ✅     | ✅       | ❌      | ✅     |
| canApproveContent  | ✅    | ✅      | ❌    | ❌     | ✅       | ❌      | ❌     |
| canManageBilling   | ✅    | ❌      | ❌    | ❌     | ❌       | ❌      | ❌     |
| canInviteMembers   | ✅    | ✅      | ✅    | ❌     | ❌       | ❌      | ❌     |
| canManageCampaigns | ✅    | ✅      | ❌    | ❌     | ❌       | ❌      | ❌     |
| canScheduleContent | ✅    | ✅      | ✅    | ✅     | ❌       | ✅      | ❌     |
| canPublishDirectly | ✅    | ✅      | ✅    | ❌     | ❌       | ❌      | ❌     |

## 📝 **Usage Examples**

### **1. Custom Permissions Override**

```json
{
  "can_approve_urgent_content": true,
  "can_view_financial_analytics": false,
  "can_manage_twitter_only": true,
  "can_schedule_weekend_posts": false
}
```

### **2. Resource Restrictions**

**Campaign-Specific Access:**

```json
restrictedToCampaigns: ["campaign_123", "campaign_456"]
// Member can only see/manage these specific campaigns
```

**Platform-Specific Access:**

```json
restrictedToAccounts: ["twitter_account_1", "linkedin_account_2"]
// Member can only manage Twitter and LinkedIn accounts
```

**Content Type Restrictions:**

```json
restrictedToContentTypes: ["draft", "scheduled"]
// Member cannot access published content
```

### **3. Practical Scenarios**

**Freelance Content Creator:**

```sql
role: 'creator'
restrictedToCampaigns: ['client_campaign_xyz']
restrictedToAccounts: ['client_twitter_account']
canScheduleContent: true
canPublishDirectly: false
maxDraftsPerDay: 10
```

**Client Manager (Agency):**

```sql
role: 'manager'
restrictedToCampaigns: ['all_nike_campaigns']
canApproveContent: true
canManageCampaigns: true
canManageBilling: false
```

**Content Moderator:**

```sql
role: 'reviewer'
canApproveContent: true
canViewAnalytics: true
canScheduleContent: false
restrictedToContentTypes: ['draft', 'scheduled']
```

## 🔍 **Query Examples**

### **Find all content approvers for a team:**

```sql
SELECT * FROM team_members
WHERE teamId = 'team_123'
AND canApproveContent = true;
```

### **Get campaign managers:**

```sql
SELECT * FROM team_members
WHERE canManageCampaigns = true
AND (restrictedToCampaigns IS NULL OR restrictedToCampaigns @> '["campaign_456"]');
```

### **Check if user can access specific campaign:**

```typescript
function canAccessCampaign(member: TeamMember, campaignId: string): boolean {
  // No restrictions = access all campaigns
  if (!member.restrictedToCampaigns) return true;

  // Check if campaign is in allowed list
  const allowedCampaigns = member.restrictedToCampaigns as string[];
  return allowedCampaigns.includes(campaignId);
}
```

## 🚀 **Migration Strategy**

### **For Existing Members:**

```sql
-- Set default permissions based on current roles
UPDATE team_members SET
  canApproveContent = CASE
    WHEN role IN ('owner', 'manager') THEN true
    ELSE false
  END,
  canManageCampaigns = CASE
    WHEN role IN ('owner', 'manager') THEN true
    ELSE false
  END,
  canManageBilling = CASE
    WHEN role = 'owner' THEN true
    ELSE false
  END;
```

### **Role Upgrade Path:**

```sql
-- Upgrade 'admin' users to 'manager' if they need campaign access
UPDATE team_members SET role = 'manager'
WHERE role = 'admin' AND /* criteria for campaign managers */;
```

## 🎛️ **Implementation Tips**

1. **Start Simple**: Use base roles, add restrictions gradually
2. **Audit Changes**: Track who modified permissions and when
3. **Performance**: Index frequently queried permission fields
4. **UI/UX**: Show clear permission indicators in interface
5. **Testing**: Always test permission changes in staging first

## 🔒 **Security Best Practices**

- **Principle of Least Privilege**: Start with minimal permissions
- **Regular Audits**: Review member permissions quarterly
- **Resource Isolation**: Use restrictions for multi-client agencies
- **Permission Inheritance**: Higher roles can override lower role restrictions
- **Activity Logging**: Track permission usage with `lastActiveAt`

This enhanced RBAC system gives you enterprise-grade access control while maintaining simplicity for smaller teams!
