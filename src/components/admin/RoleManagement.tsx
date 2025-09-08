import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { 
  Users, 
  Shield, 
  UserPlus, 
  Settings,
  Crown,
  Eye,
  Search,
  MoreVertical
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/components/ui/use-toast';
import { formatDistanceToNow } from 'date-fns';

interface UserRole {
  id: string;
  user_id: string;
  role: 'admin' | 'moderator' | 'user';
  assigned_by: string | null;
  assigned_at: string;
  profiles?: {
    first_name: string | null;
    last_name: string | null;
    email: string;
    practice_name: string | null;
  };
}

interface RoleStats {
  total_users: number;
  admins: number;
  moderators: number;
  regular_users: number;
  pending_users: number;
}

export function RoleManagement() {
  const { user } = useAuth();
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [roleStats, setRoleStats] = useState<RoleStats>({
    total_users: 0,
    admins: 0,
    moderators: 0,
    regular_users: 0,
    pending_users: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<'all' | 'admin' | 'moderator' | 'user'>('all');
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<'admin' | 'moderator' | 'user'>('user');

  const loadUserRoles = async () => {
    try {
      // First get user roles
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('*')
        .order('assigned_at', { ascending: false });

      if (rolesError) throw rolesError;

      // Then get profiles for the users
      const userIds = [...new Set(rolesData?.map(role => role.user_id) || [])];
      let profilesData: any[] = [];
      
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, first_name, last_name, email, practice_name')
          .in('user_id', userIds);
        
        if (!profilesError && profiles) {
          profilesData = profiles;
        }
      }

      // Create a map of profiles by user_id
      const profilesMap = profilesData.reduce((acc, profile) => {
        acc[profile.user_id] = profile;
        return acc;
      }, {} as Record<string, any>);

      // Combine roles with profiles
      const enrichedRoles = rolesData?.map(role => ({
        ...role,
        profiles: profilesMap[role.user_id] || null
      })) || [];

      setUserRoles(enrichedRoles);
    } catch (error) {
      console.error('Error loading user roles:', error);
      toast({ title: "Error", description: "Failed to load user roles", variant: "destructive" });
    }
  };

  const loadRoleStats = async () => {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, member_status');

      if (error) throw error;

      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('role');

      if (rolesError) throw rolesError;

      const stats: RoleStats = {
        total_users: profiles?.length || 0,
        admins: roles?.filter(r => r.role === 'admin').length || 0,
        moderators: roles?.filter(r => r.role === 'moderator').length || 0,
        regular_users: roles?.filter(r => r.role === 'user').length || 0,
        pending_users: profiles?.filter(p => p.member_status === 'pending').length || 0
      };

      setRoleStats(stats);
    } catch (error) {
      console.error('Error loading role stats:', error);
    }
  };

  const assignRole = async (userId: string, role: 'admin' | 'moderator' | 'user', reason?: string) => {
    try {
      // Enhanced validation
      if (!userId || !role) {
        throw new Error('User ID and role are required');
      }

      // Prevent self-admin assignment for security
      if (userId === user?.id && role === 'admin') {
        throw new Error('Cannot assign admin role to yourself');
      }

      // Rate limiting check - prevent rapid role changes
      const { data: recentChanges, error: recentError } = await supabase
        .from('security_logs')
        .select('created_at')
        .eq('user_id', user?.id)
        .eq('event_type', 'role_assigned')
        .gte('created_at', new Date(Date.now() - 60000).toISOString()) // Last minute
        .limit(5);

      if (recentError) throw recentError;

      if (recentChanges && recentChanges.length >= 3) {
        throw new Error('Too many role changes. Please wait before making more changes.');
      }

      // Validate user exists and get their current roles
      const { data: targetUser, error: userError } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name')
        .eq('user_id', userId)
        .single();

      if (userError || !targetUser) {
        throw new Error('Target user not found');
      }

      // Check if user already has this role
      const { data: existingRole, error: roleCheckError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', role)
        .single();

      if (roleCheckError && roleCheckError.code !== 'PGRST116') {
        throw roleCheckError;
      }

      if (existingRole) {
        throw new Error(`User already has the ${role} role`);
      }

      // Insert role with enhanced security logging
      const { error: insertError } = await supabase
        .from('user_roles')
        .upsert({
          user_id: userId,
          role,
          assigned_by: user?.id
        });

      if (insertError) throw insertError;

      // Enhanced security logging
      const { error: logError } = await supabase.rpc('log_security_event', {
        _event_type: 'role_assigned',
        _event_details: {
          target_user_id: userId,
          target_user_email: targetUser.email,
          role_assigned: role,
          change_reason: reason || 'Role assigned via admin dashboard',
          admin_user_id: user?.id,
          timestamp: new Date().toISOString()
        },
        _risk_score: role === 'admin' ? 50 : 20
      });

      if (logError) console.warn('Failed to log security event:', logError);

      toast({ title: "Success", description: `${role} role assigned to ${targetUser.first_name} ${targetUser.last_name}` });
      loadUserRoles();
      loadRoleStats();
      setShowAssignDialog(false);
    } catch (error) {
      console.error('Error assigning role:', error);
      toast({ title: "Error", description: error instanceof Error ? error.message : 'Failed to assign role', variant: "destructive" });
    }
  };

  const removeRole = async (userId: string, role: 'admin' | 'moderator' | 'user') => {
    try {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId)
        .eq('role', role);

      if (error) throw error;

      toast({ title: "Success", description: "Role removed successfully" });
      loadUserRoles();
      loadRoleStats();
    } catch (error) {
      console.error('Error removing role:', error);
      toast({ title: "Error", description: "Failed to remove role", variant: "destructive" });
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([loadUserRoles(), loadRoleStats()]);
      setIsLoading(false);
    };

    loadData();
  }, []);

  const filteredRoles = userRoles.filter(role => {
    const matchesSearch = !searchTerm || 
      role.profiles?.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.profiles?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.profiles?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.profiles?.practice_name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRole = selectedRole === 'all' || role.role === selectedRole;

    return matchesSearch && matchesRole;
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'destructive';
      case 'moderator': return 'default';
      case 'user': return 'secondary';
      default: return 'secondary';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return Crown;
      case 'moderator': return Shield;
      case 'user': return Users;
      default: return Users;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded mb-4"></div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Role Management</h2>
          <p className="text-muted-foreground">
            Manage user roles and permissions across the platform
          </p>
        </div>
        <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="mr-2 h-4 w-4" />
              Assign Role
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Role</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="user-select">Select User</Label>
                <Select value={selectedUserId || ''} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a user..." />
                  </SelectTrigger>
          <SelectContent>
            {userRoles.map(role => (
              <SelectItem key={role.user_id} value={role.user_id}>
                {role.profiles?.first_name} {role.profiles?.last_name} ({role.profiles?.email})
              </SelectItem>
            ))}
          </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="role-select">Role</Label>
                <Select value={newRole} onValueChange={(value: 'admin' | 'moderator' | 'user') => setNewRole(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="moderator">Moderator</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowAssignDialog(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={() => selectedUserId && assignRole(selectedUserId, newRole)}
                  disabled={!selectedUserId}
                >
                  Assign Role
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Role Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.total_users}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Admins</CardTitle>
            <Crown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.admins}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Moderators</CardTitle>
            <Shield className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.moderators}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Regular Users</CardTitle>
            <Users className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.regular_users}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Eye className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.pending_users}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={selectedRole} onValueChange={(value: 'all' | 'admin' | 'moderator' | 'user') => setSelectedRole(value)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="moderator">Moderator</SelectItem>
            <SelectItem value="user">User</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* User Roles List */}
      <Card>
        <CardHeader>
          <CardTitle>User Roles</CardTitle>
          <CardDescription>
            Manage user permissions and access levels
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredRoles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No users found matching your criteria
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRoles.map((role, index) => {
                const RoleIcon = getRoleIcon(role.role);
                return (
                  <div key={`${role.user_id}-${role.role}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <RoleIcon className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <div className="font-medium">
                            {role.profiles?.first_name} {role.profiles?.last_name}
                            {role.profiles?.practice_name && (
                              <span className="text-muted-foreground ml-2">
                                ({role.profiles.practice_name})
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {role.profiles?.email}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Badge variant={getRoleColor(role.role)}>
                          {role.role}
                        </Badge>
                        <div className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(role.assigned_at), { addSuffix: true })}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeRole(role.user_id, role.role)}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {index < filteredRoles.length - 1 && <Separator className="mt-4" />}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}