import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, Check } from "lucide-react";
import { RealtimeChannel } from "@supabase/supabase-js";

interface Notification {
  id: string;
  title: string;
  content: string;
  type: string;
  read_at: string | null;
  created_at: string;
  related_id: string | null;
}

const NotificationBell = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  const getUserProfileId = useCallback(async () => {
    if (!user) return null;
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();
    return data?.id;
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    try {
      const profileId = await getUserProfileId();
      if (!profileId) return;

      // Fetch notifications for both profile ID and auth user ID to handle mixed ID types
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .in('user_id', [profileId, user.id])
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      setNotifications(data || []);
      const unread = data?.filter(n => !n.read_at).length || 0;
      setUnreadCount(unread);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  }, [user, getUserProfileId]);

  useEffect(() => {
    if (!user?.id) return;
    
    fetchNotifications();
  }, [user?.id, fetchNotifications]);

  useEffect(() => {
    if (!user?.id) return;
    
    let channel: RealtimeChannel | null = null;
    
    const setupRealtimeSubscription = async () => {
      const profileId = await getUserProfileId();
      if (!profileId) return null;
      
      // Subscribe to both profile ID and auth user ID channels
      channel = supabase
        .channel('notifications-changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${profileId}`
          },
          () => {
            fetchNotifications();
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchNotifications();
          }
        )
        .subscribe();
    };

    setupRealtimeSubscription();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [user?.id, fetchNotifications, getUserProfileId]);

  const markAsRead = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId
            ? { ...n, read_at: new Date().toISOString() }
            : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const profileId = await getUserProfileId();
      if (!profileId) return;

      // Mark all notifications as read for both profile ID and auth user ID
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .in('user_id', [profileId, user.id])
        .is('read_at', null);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(n => ({
          ...n,
          read_at: n.read_at || new Date().toISOString()
        }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read_at) {
      markAsRead(notification.id);
    }
    
    // Navigate based on notification type and user role
    if (notification.type === 'job_opportunity' && notification.related_id) {
      navigate(`/jobs/${notification.related_id}`);
    } else if (notification.type === 'job_response' && notification.related_id) {
      navigate(`/jobs/${notification.related_id}/responses`);
    } else if (notification.type === 'counter_offer' && notification.related_id) {
      // Check if the current user is the job poster or the responding lawyer
      try {
        const { data: job } = await supabase
          .from('jobs')
          .select('posted_by')
          .eq('id', notification.related_id)
          .maybeSingle();
        
        if (job?.posted_by === user?.id) {
          // Job poster sees responses page
          navigate(`/jobs/${notification.related_id}/responses`);
        } else {
          // Responding lawyer sees job details page
          navigate(`/jobs/${notification.related_id}`);
        }
      } catch (error) {
        console.error('Error checking job poster:', error);
        navigate(`/jobs/${notification.related_id}`);
      }
    } else if (notification.type === 'response_accepted' && notification.related_id) {
      // Navigate to the matter if related_id exists, otherwise go to jobs
      navigate(`/matters/${notification.related_id}`);
    } else if (notification.type === 'new_message') {
      // Navigate to messages page for new message notifications
      navigate('/messages');
    }
    
    setOpen(false);
  };

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center text-xs p-0"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <Card className="border-0 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Notifications</CardTitle>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={markAllAsRead}
                  className="text-xs"
                >
                  Mark all read
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[300px]">
              {notifications.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  No notifications yet
                </div>
              ) : (
                <div className="space-y-1">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`p-3 border-b cursor-pointer hover:bg-muted/50 transition-colors ${
                        !notification.read_at ? 'bg-muted/30' : ''
                      }`}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-sm">
                            {notification.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {notification.content}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(notification.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        {!notification.read_at && (
                          <div className="w-2 h-2 bg-primary rounded-full ml-2 mt-1" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationBell;