'use client';

import { Home, Search, ShoppingCart, Heart, User, Package, Truck, ClipboardList, Camera, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';

interface BottomNavigationProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  cartItemCount?: number;
  favoriteCount?: number;
}

function buildNavItems(userRole?: string) {
  const base = [
    { id: 'home', icon: Home, label: 'Home', path: '/' },
    { id: 'plant-recognition', icon: Camera, label: 'AI Plant ID', path: '/plant-recognition' },
  ];

  const isStaff = userRole && !['GUEST', 'CUSTOMER', 'WHOLESALE_CUSTOMER'].includes(userRole);
  const isManager = userRole && ['MANAGER', 'ADMIN'].includes(userRole);
  
  if (isStaff) {
    // Insert staff items before the last item (AI Plant ID) to keep it at the far right
    base.splice(-1, 0, 
      { id: 'inventory', icon: Package, label: 'Inventory', path: '/inventory' },
      { id: 'pos', icon: ClipboardList, label: 'POs', path: '/admin/purchase-orders' },
      { id: 'delivery', icon: Truck, label: 'Delivery', path: '/admin/delivery' }
    );
    
    // Add schedule for managers only
    if (isManager) {
      base.splice(-1, 0, 
        { id: 'schedule', icon: Calendar, label: 'Schedule', path: '/admin/schedule' }
      );
    }
  }
  return base;
}

export function BottomNavigation({ 
  cartItemCount = 0,
  favoriteCount = 0
}: Omit<BottomNavigationProps, 'activeTab' | 'onTabChange'>) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const navItems = buildNavItems(session?.user?.role as string | undefined);
  
  const getBadgeCount = (itemId: string) => {
    switch (itemId) {
      case 'cart':
        return cartItemCount;
      case 'favorites':
        return favoriteCount;
      default:
        return 0;
    }
  };
  
  const isActiveTab = (path: string) => {
    return pathname === path || pathname.startsWith(path + '/');
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border px-2 py-2">
      <div className="flex items-center justify-around max-w-3xl mx-auto gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = isActiveTab(item.path);
          const badgeCount = getBadgeCount(item.id);
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              onClick={() => router.push(item.path)}
              className={`
                relative flex flex-col items-center gap-1 h-auto py-2 px-3 group
                hover:bg-accent hover:text-accent-foreground
                ${isActive
                  ? 'text-primary'
                  : 'text-muted-foreground'
                }
              `}
            >
              <div className="relative">
                <Icon 
                  className={`h-5 w-5 ${isActive ? 'fill-current text-primary' : 'group-hover:text-accent-foreground'}`} 
                />
                {badgeCount > 0 && (
                  <Badge 
                    variant="destructive" 
                    className="absolute -top-2 -right-2 h-4 w-4 p-0 text-xs flex items-center justify-center"
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </Badge>
                )}
              </div>
              <span 
                className={`text-xs font-medium ${
                  isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-accent-foreground'
                }`}
              >
                {item.label}
              </span>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
