'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Smartphone,
  Download,
  X,
  Home,
  Bell,
  Wifi,
  Shield,
  Zap,
  Heart,
  Star,
  Package,
  CheckCircle
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAInstallPromptProps {
  className?: string;
}

/**
 * PWA Install Prompt Component
 * Provides native app installation prompts and PWA benefits explanation
 * Features: Smart install timing, iOS/Android detection, offline capabilities showcase
 */
export function PWAInstallPrompt({ className = '' }: PWAInstallPromptProps) {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installCount, setInstallCount] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Check if already installed
    const isInStandalone = window.matchMedia('(display-mode: standalone)').matches;
    setIsStandalone(isInStandalone);
    setIsInstalled(isInStandalone);

    // Detect iOS
    const iOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    setIsIOS(iOS);

    // Get install count from localStorage
    const count = typeof localStorage !== 'undefined' 
      ? parseInt(localStorage.getItem('pwa-install-prompts') || '0')
      : 0;
    setInstallCount(count);

    // Listen for beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      
      // Show install prompt based on user engagement
      // Only show if user hasn't dismissed multiple times
      if (count < 3) {
        setTimeout(() => {
          setShowInstallPrompt(true);
        }, 5000); // Show after 5 seconds of browsing
      }
    };

    // Listen for app installed event
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
      
      // Clear install prompt count
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('pwa-install-prompts');
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted the PWA install prompt');
      } else {
        console.log('User dismissed the PWA install prompt');
        // Increment dismiss count
        const newCount = installCount + 1;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pwa-install-prompts', newCount.toString());
        }
        setInstallCount(newCount);
      }
    } catch (error) {
      console.error('Error installing PWA:', error);
    }

    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const dismissPrompt = () => {
    setShowInstallPrompt(false);
    const newCount = installCount + 1;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('pwa-install-prompts', newCount.toString());
    }
    setInstallCount(newCount);
  };

  // iOS Install Instructions
  const IOSInstallInstructions = () => (
    <Card className="border-blue-200 bg-blue-50">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2 text-blue-900">
          <Smartphone className="h-5 w-5" />
          <span>Install Garden Center App</span>
        </CardTitle>
        <CardDescription className="text-blue-700">
          Add our app to your home screen for the best experience
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 text-sm text-blue-800">
          <div className="flex items-start space-x-2">
            <span className="font-bold">1.</span>
            <span>Tap the Share button <span className="font-mono">⬆️</span> in Safari</span>
          </div>
          <div className="flex items-start space-x-2">
            <span className="font-bold">2.</span>
            <span>Scroll down and tap "Add to Home Screen"</span>
          </div>
          <div className="flex items-start space-x-2">
            <span className="font-bold">3.</span>
            <span>Tap "Add" to install the app</span>
          </div>
        </div>
        
        <Button 
          variant="outline" 
          className="w-full mt-4" 
          onClick={() => setShowInstallPrompt(false)}
        >
          <X className="h-4 w-4 mr-2" />
          Maybe Later
        </Button>
      </CardContent>
    </Card>
  );

  // Android/Desktop Install Prompt
  const NativeInstallPrompt = () => (
    <Card className="border-green-200 bg-green-50">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-green-900">
            <Download className="h-5 w-5" />
            <span>Install Garden Center App</span>
          </div>
          <button onClick={dismissPrompt} className="text-green-600 hover:text-green-800">
            <X className="h-4 w-4" />
          </button>
        </CardTitle>
        <CardDescription className="text-green-700">
          Get the full app experience with offline access and notifications
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Benefits */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="flex items-center space-x-2 text-sm text-green-800">
            <Wifi className="h-4 w-4" />
            <span>Works offline</span>
          </div>
          <div className="flex items-center space-x-2 text-sm text-green-800">
            <Bell className="h-4 w-4" />
            <span>Push notifications</span>
          </div>
          <div className="flex items-center space-x-2 text-sm text-green-800">
            <Zap className="h-4 w-4" />
            <span>Faster loading</span>
          </div>
          <div className="flex items-center space-x-2 text-sm text-green-800">
            <Home className="h-4 w-4" />
            <span>Home screen access</span>
          </div>
        </div>

        <div className="flex space-x-3">
          <Button onClick={handleInstallClick} className="flex-1">
            <Download className="h-4 w-4 mr-2" />
            Install App
          </Button>
          <Button variant="outline" onClick={dismissPrompt}>
            Later
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // PWA Features Showcase (for users who haven't installed)
  const PWAFeaturesShowcase = () => (
    <Card className="border-purple-200 bg-purple-50">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2 text-purple-900">
          <Star className="h-5 w-5" />
          <span>Enhanced App Experience</span>
        </CardTitle>
        <CardDescription className="text-purple-700">
          Install our app for exclusive features and better performance
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid gap-3">
            <div className="flex items-center space-x-3 p-3 bg-white/50 rounded-lg">
              <Package className="h-5 w-5 text-purple-600" />
              <div>
                <p className="font-medium text-sm text-purple-900">Offline Browsing</p>
                <p className="text-xs text-purple-700">Browse products even without internet</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3 p-3 bg-white/50 rounded-lg">
              <Bell className="h-5 w-5 text-purple-600" />
              <div>
                <p className="font-medium text-sm text-purple-900">Push Notifications</p>
                <p className="text-xs text-purple-700">Get notified about sales and restocks</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3 p-3 bg-white/50 rounded-lg">
              <Zap className="h-5 w-5 text-purple-600" />
              <div>
                <p className="font-medium text-sm text-purple-900">Lightning Fast</p>
                <p className="text-xs text-purple-700">App loads instantly from your device</p>
              </div>
            </div>
          </div>

          <Button 
            variant="outline" 
            className="w-full"
            onClick={() => setShowInstallPrompt(true)}
          >
            <Download className="h-4 w-4 mr-2" />
            Learn How to Install
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // Don't show anything if already installed
  if (isInstalled || isStandalone) {
    return null;
  }

  // Show appropriate prompt based on platform and context
  if (showInstallPrompt) {
    return (
      <div className={`fixed bottom-4 left-4 right-4 z-50 ${className}`}>
        {isIOS ? <IOSInstallInstructions /> : <NativeInstallPrompt />}
      </div>
    );
  }

  // Show features showcase in profile or settings
  if (pathname === '/profile' || pathname === '/settings') {
    return (
      <div className={className}>
        <PWAFeaturesShowcase />
      </div>
    );
  }

  return null;
}

/**
 * PWA Status Indicator
 * Shows current PWA status and capabilities
 */
export function PWAStatusIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [isInstalled, setIsInstalled] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Check online/offline status
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);

    // Check if PWA is installed
    const isInStandalone = window.matchMedia('(display-mode: standalone)').matches;
    setIsInstalled(isInStandalone);

    // Check for service worker updates
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        setUpdateAvailable(true);
      });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isInstalled) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2">
      {!isOnline && (
        <Alert className="w-64">
          <Wifi className="h-4 w-4" />
          <AlertDescription>
            <strong>Offline Mode:</strong> Some features may be limited
          </AlertDescription>
        </Alert>
      )}
      
      {updateAvailable && (
        <Alert>
          <Download className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <span><strong>Update available!</strong></span>
              <Button size="sm" onClick={() => typeof window !== 'undefined' && window.location.reload()}>
                Update
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
