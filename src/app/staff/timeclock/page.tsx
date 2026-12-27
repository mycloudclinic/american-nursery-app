'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clock, LogIn, LogOut, AlertTriangle, Check, Calendar } from 'lucide-react';

interface TimeCard {
  id: string;
  checkInTime: string;
  checkOutTime: string | null;
  workArea: string;
  notes: string | null;
  shift: any;
}

const WORK_AREAS = [
  { value: 'BACK_YARD', label: '🌳 Back Yard' },
  { value: 'FRONT_YARD', label: '🌿 Front Yard' },
  { value: 'REGISTER', label: '💳 Register' },
  { value: 'DELIVERY', label: '🚚 Delivery' },
  { value: 'FORKLIFT', label: '🏗️ Forklift' },
  { value: 'ACCOUNTING', label: '📊 Accounting' },
  { value: 'CUSTOMER_SERVICE', label: '💬 Customer Service' },
  { value: 'GREENHOUSE', label: '🏡 Greenhouse' },
  { value: 'LOADING_DOCK', label: '📦 Loading Dock' },
  { value: 'OFFICE', label: '🖥️ Office' },
];

export default function TimeClockPage() {
  const { data: session } = useSession();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeTimeCard, setActiveTimeCard] = useState<TimeCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [workArea, setWorkArea] = useState('FRONT_YARD');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchActiveTimeCard();
  }, []);

  const fetchActiveTimeCard = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/staff/timeclock');
      if (response.ok) {
        const data = await response.json();
        setActiveTimeCard(data.timeCard);
      }
    } catch (err) {
      console.error('Error fetching time card:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    try {
      setError(null);
      setSuccess(null);

      const response = await fetch('/api/staff/timeclock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workArea, notes }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to check in');
      }

      const data = await response.json();
      setActiveTimeCard(data);
      setSuccess('Successfully checked in!');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check in');
    }
  };

  const handleCheckOut = async () => {
    try {
      setError(null);
      setSuccess(null);

      const response = await fetch('/api/staff/timeclock', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to check out');
      }

      const data = await response.json();
      setSuccess(`Checked out! You worked ${data.hoursWorked} hours.`);
      setActiveTimeCard(null);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check out');
    }
  };

  const getElapsedTime = () => {
    if (!activeTimeCard) return '00:00:00';
    
    const start = new Date(activeTimeCard.checkInTime);
    const diff = currentTime.getTime() - start.getTime();
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          {/* Time Display - Apple Watch style */}
          <div className="text-center mb-12">
            <div className="text-7xl font-thin tracking-tight text-gray-900 mb-2">
              {currentTime.toLocaleTimeString('en-US', { 
                hour: 'numeric', 
                minute: '2-digit',
                hour12: true 
              })}
            </div>
            <div className="text-lg text-gray-500 font-medium">
              {currentTime.toLocaleDateString('en-US', { 
                weekday: 'long', 
                month: 'long', 
                day: 'numeric',
                year: 'numeric'
              })}
            </div>
          </div>

          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="mb-6 border-green-200 bg-green-50">
              <Check className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">{success}</AlertDescription>
            </Alert>
          )}

          {/* Main Card */}
          <Card className="shadow-2xl border-0 overflow-hidden">
            <div className={`h-2 ${activeTimeCard ? 'bg-green-500' : 'bg-blue-500'}`} />
            
            <CardContent className="p-8">
              {activeTimeCard ? (
                /* Checked In State */
                <div className="space-y-8">
                  <div className="text-center">
                    <div className="inline-flex items-center justify-center h-20 w-20 rounded-full bg-green-100 mb-4">
                      <Clock className="h-10 w-10 text-green-600" />
                    </div>
                    <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                      Currently Clocked In
                    </h2>
                    <p className="text-gray-600">
                      Working in {activeTimeCard.workArea.replace(/_/g, ' ').toLowerCase()}
                    </p>
                  </div>

                  {/* Elapsed Time */}
                  <div className="bg-gray-50 rounded-2xl p-6 text-center">
                    <p className="text-sm text-gray-600 mb-2">Time Worked</p>
                    <div className="text-5xl font-mono font-bold text-gray-900 tracking-wider">
                      {getElapsedTime()}
                    </div>
                    <p className="text-sm text-gray-500 mt-2">
                      Started at {new Date(activeTimeCard.checkInTime).toLocaleTimeString('en-US', {
                        hour: 'numeric', minute: '2-digit', hour12: true
                      })}
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="checkoutNotes">Add Notes (Optional)</Label>
                    <Textarea
                      id="checkoutNotes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Notes about your shift..."
                      rows={3}
                      className="mt-2"
                    />
                  </div>

                  <Button
                    onClick={handleCheckOut}
                    size="lg"
                    variant="destructive"
                    className="w-full h-14 text-lg rounded-xl shadow-lg hover:shadow-xl transition-all"
                  >
                    <LogOut className="h-5 w-5 mr-2" />
                    Check Out
                  </Button>
                </div>
              ) : (
                /* Checked Out State */
                <div className="space-y-8">
                  <div className="text-center">
                    <div className="inline-flex items-center justify-center h-20 w-20 rounded-full bg-blue-100 mb-4">
                      <LogIn className="h-10 w-10 text-blue-600" />
                    </div>
                    <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                      Ready to Start Your Shift?
                    </h2>
                    <p className="text-gray-600">
                      Welcome, {session?.user?.name}
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="workArea" className="text-base">Work Area *</Label>
                    <Select value={workArea} onValueChange={setWorkArea}>
                      <SelectTrigger className="mt-2 h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORK_AREAS.map(area => (
                          <SelectItem key={area.value} value={area.value}>
                            {area.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="checkinNotes">Notes (Optional)</Label>
                    <Textarea
                      id="checkinNotes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any notes for your shift..."
                      rows={3}
                      className="mt-2"
                    />
                  </div>

                  <Button
                    onClick={handleCheckIn}
                    size="lg"
                    className="w-full h-14 text-lg rounded-xl shadow-lg hover:shadow-xl transition-all bg-blue-600 hover:bg-blue-700"
                  >
                    <LogIn className="h-5 w-5 mr-2" />
                    Check In
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <Card className="border-0 shadow-lg">
              <CardContent className="p-4 text-center">
                <Calendar className="h-5 w-5 text-gray-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-900">0</div>
                <div className="text-xs text-gray-500">This Week</div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-lg">
              <CardContent className="p-4 text-center">
                <Clock className="h-5 w-5 text-gray-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-900">0.0</div>
                <div className="text-xs text-gray-500">Hours Today</div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-lg">
              <CardContent className="p-4 text-center">
                <Check className="h-5 w-5 text-gray-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-900">0</div>
                <div className="text-xs text-gray-500">This Month</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

