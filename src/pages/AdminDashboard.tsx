import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { withRole } from '@/hooks/useRole';
import { SecurityDashboard } from '@/components/security/SecurityDashboard';
import { RoleManagement } from '@/components/admin/RoleManagement';
import { OAuthIntegration } from '@/components/security/OAuthIntegration';
import { WebAuthnSetup } from '@/components/security/WebAuthnSetup';
import { PlatformSettings } from '@/components/admin/PlatformSettings';
import { CapacityTrackingAdmin } from '@/components/admin/CapacityTrackingAdmin';

function AdminDashboard() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Comprehensive security and user management for administrators
        </p>
      </div>

      <Tabs defaultValue="security" className="space-y-6">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="security">Security Overview</TabsTrigger>
          <TabsTrigger value="roles">Role Management</TabsTrigger>
          <TabsTrigger value="oauth">OAuth Integration</TabsTrigger>
          <TabsTrigger value="webauthn">Hardware Tokens</TabsTrigger>
          <TabsTrigger value="capacity">Capacity</TabsTrigger>
          <TabsTrigger value="settings">Platform Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="security" className="space-y-6">
          <SecurityDashboard />
        </TabsContent>

        <TabsContent value="roles" className="space-y-6">
          <RoleManagement />
        </TabsContent>

        <TabsContent value="oauth" className="space-y-6">
          <OAuthIntegration />
        </TabsContent>

        <TabsContent value="webauthn" className="space-y-6">
          <WebAuthnSetup />
        </TabsContent>

        <TabsContent value="capacity" className="space-y-6">
          <CapacityTrackingAdmin />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <PlatformSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Only allow admin access to this dashboard
export default withRole(AdminDashboard, ['admin']);