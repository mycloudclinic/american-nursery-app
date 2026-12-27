'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { AppLayout } from '@/components/layout/AppLayout';
import { StaffCalendar } from '@/components/staff/StaffCalendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Calendar, Users, Clock, AlertTriangle, Loader2, Check, X, Plus, Trash2, Edit, ListTodo, CheckCircle2 } from 'lucide-react';

interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Shift {
  id: string;
  employeeId: string;
  date: string;
  startTime: string;
  endTime: string;
  workArea: string;
  notes: string | null;
  employee: {
    name: string;
  };
  tasks?: Task[];
}

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  category: string;
}

const WORK_AREAS = [
  { value: 'BACK_YARD', label: 'Back Yard', icon: '🌳' },
  { value: 'FRONT_YARD', label: 'Front Yard', icon: '🌿' },
  { value: 'REGISTER', label: 'Register', icon: '💳' },
  { value: 'DELIVERY', label: 'Delivery', icon: '🚚' },
  { value: 'FORKLIFT', label: 'Forklift', icon: '🏗️' },
  { value: 'ACCOUNTING', label: 'Accounting', icon: '📊' },
  { value: 'CUSTOMER_SERVICE', label: 'Customer Service', icon: '💬' },
  { value: 'GREENHOUSE', label: 'Greenhouse', icon: '🏡' },
  { value: 'LOADING_DOCK', label: 'Loading Dock', icon: '📦' },
  { value: 'OFFICE', label: 'Office', icon: '🖥️' },
  { value: 'PLANTING', label: 'Planting', icon: '🌱' },
];

const TASK_CATEGORIES = [
  { value: 'GENERAL', label: '📌 General' },
  { value: 'INVENTORY', label: '📦 Inventory' },
  { value: 'CUSTOMER_SERVICE', label: '💬 Customer Service' },
  { value: 'MAINTENANCE', label: '🔧 Maintenance' },
  { value: 'DELIVERY', label: '🚚 Delivery' },
  { value: 'STOCKING', label: '📥 Stocking' },
  { value: 'CLEANING', label: '🧹 Cleaning' },
  { value: 'PLANT_CARE', label: '🌱 Plant Care' },
  { value: 'YARD_WORK', label: '🌳 Yard Work' },
  { value: 'ORDERING', label: '📋 Ordering' },
  { value: 'ADMINISTRATIVE', label: '📊 Administrative' },
];

export default function StaffSchedulePage() {
  const { data: session } = useSession();
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showShiftDetails, setShowShiftDetails] = useState(false);
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditingShift, setIsEditingShift] = useState(false);
  const [editShiftData, setEditShiftData] = useState<{
    date: string;
    startTime: string;
    endTime: string;
    workArea: string;
    notes: string;
  }>({
    date: '',
    startTime: '',
    endTime: '',
    workArea: '',
    notes: '',
  });
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [shiftTasks, setShiftTasks] = useState<Task[]>([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskPriority, setTaskPriority] = useState('MEDIUM');
  const [taskCategory, setTaskCategory] = useState('GENERAL');

  // Form state
  const [employeeId, setEmployeeId] = useState('');
  const [shiftDate, setShiftDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [workArea, setWorkArea] = useState('FRONT_YARD');
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringDays, setRecurringDays] = useState<number[]>([]);
  const [overtimeWarning, setOvertimeWarning] = useState<{
    employeeName: string;
    currentHours: number;
    newHours: number;
    totalHours: number;
  } | null>(null);

  // Check permissions
  const canManageSchedule = session?.user?.role && 
    ['MANAGER', 'ADMIN'].includes(session.user.role as string);

  useEffect(() => {
    if (canManageSchedule) {
      fetchEmployees();
    }
  }, [canManageSchedule]);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/staff/employees');
      if (response.ok) {
        const data = await response.json();
        setEmployees(data.employees || []);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateShift = (date?: Date) => {
    if (date) {
      setShiftDate(date.toISOString().split('T')[0]);
      setSelectedDate(date);
    }
    setShowCreateDialog(true);
  };

  const handleShiftClick = async (shift: Shift) => {
    setSelectedShift(shift);
    setShowShiftDetails(true);
    setIsEditingShift(false);
    
    // Fetch tasks for this shift
    try {
      const response = await fetch(`/api/staff/tasks?shiftId=${shift.id}`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setShiftTasks(data.tasks || []);
      }
    } catch (err) {
      console.error('Error fetching shift tasks:', err);
    }
  };

  const handleCreateTaskForShift = async () => {
    if (!selectedShift || !taskTitle) {
      setError('Task title is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/staff/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: taskTitle,
          description: taskDescription,
          assignedTo: selectedShift.employeeId,
          priority: taskPriority,
          category: taskCategory,
          workArea: selectedShift.workArea,
          relatedShiftId: selectedShift.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create task');
      }

      setSuccess(true);
      setShowCreateTask(false);
      setTaskTitle('');
      setTaskDescription('');
      setTaskPriority('MEDIUM');
      setTaskCategory('GENERAL');
      
      // Refresh shift tasks
      handleShiftClick(selectedShift);
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
      setTimeout(() => setError(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  const startEditingShift = () => {
    if (!selectedShift) return;
    
    const shiftDate = new Date(selectedShift.date);
    const startTime = new Date(selectedShift.startTime);
    const endTime = new Date(selectedShift.endTime);
    
    setEditShiftData({
      date: shiftDate.toISOString().split('T')[0],
      startTime: startTime.toTimeString().slice(0, 5), // HH:MM format
      endTime: endTime.toTimeString().slice(0, 5),
      workArea: selectedShift.workArea,
      notes: selectedShift.notes || '',
    });
    setIsEditingShift(true);
  };

  const handleUpdateShift = async () => {
    if (!selectedShift) return;

    setSubmitting(true);
    setError(null);

    try {
      // Send date and time components separately to avoid timezone issues
      const response = await fetch(`/api/staff/schedule/${selectedShift.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          date: editShiftData.date, // Send as YYYY-MM-DD string
          startTime: editShiftData.startTime, // Send as HH:MM string
          endTime: editShiftData.endTime, // Send as HH:MM string
          workArea: editShiftData.workArea,
          notes: editShiftData.notes,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update shift');
      }

      setSuccess(true);
      setShowShiftDetails(false);
      setIsEditingShift(false);
      setTimeout(() => setSuccess(false), 3000);
      window.location.reload(); // Refresh the calendar
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update shift');
      setTimeout(() => setError(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  const checkOvertime = async () => {
    if (!employeeId || !shiftDate || !startTime || !endTime) return;

    try {
      // Calculate hours for this shift
      const start = new Date(`${shiftDate}T${startTime}:00`);
      const end = new Date(`${shiftDate}T${endTime}:00`);
      const shiftHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);

      // Get week start (Sunday)
      const date = new Date(shiftDate);
      const dayOfWeek = date.getDay();
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - dayOfWeek);
      weekStart.setHours(0, 0, 0, 0);

      // Fetch current week hours
      const response = await fetch(
        `/api/staff/schedule/hours?weekStart=${weekStart.toISOString()}&employeeId=${employeeId}`
      );

      if (response.ok) {
        const data = await response.json();
        const employee = data.employees.find((e: any) => e.employeeId === employeeId);
        
        if (employee) {
          const currentHours = employee.totalHours;
          const totalHours = currentHours + shiftHours;
          
          if (totalHours > 40) {
            setOvertimeWarning({
              employeeName: employee.employeeName,
              currentHours,
              newHours: shiftHours,
              totalHours,
            });
            return true; // Has overtime
          }
        }
      }
      
      setOvertimeWarning(null);
      return false;
    } catch (err) {
      console.error('Error checking overtime:', err);
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!employeeId || !shiftDate || !startTime || !endTime || !workArea) {
      setError('Please fill in all required fields');
      return;
    }

    // Check for overtime
    await checkOvertime();

    setSubmitting(true);
    setError(null);

    try {
      // Send date and time components separately to avoid timezone conversion issues
      const response = await fetch('/api/staff/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          employeeId,
          date: shiftDate, // Send as YYYY-MM-DD string
          startTime: startTime, // Send as HH:MM string
          endTime: endTime, // Send as HH:MM string
          workArea,
          notes,
          isRecurring,
          recurringDays: isRecurring ? recurringDays : undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create shift');
      }

      setSuccess(true);
      setShowCreateDialog(false);
      
      // Reset form
      setEmployeeId('');
      setShiftDate('');
      setStartTime('09:00');
      setEndTime('17:00');
      setWorkArea('FRONT_YARD');
      setNotes('');
      setIsRecurring(false);
      setRecurringDays([]);

      // Refresh calendar (trigger by changing a state that calendar watches)
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create shift');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleRecurringDay = (day: number) => {
    setRecurringDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort()
    );
  };

  // Auto-check overtime when form changes
  useEffect(() => {
    if (employeeId && shiftDate && startTime && endTime) {
      checkOvertime();
    }
  }, [employeeId, shiftDate, startTime, endTime]);

  if (!canManageSchedule) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You do not have permission to manage staff schedules.
            </AlertDescription>
          </Alert>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <Calendar className="h-8 w-8" />
                Staff Schedule
              </h1>
              <p className="text-muted-foreground mt-2">
                Manage employee shifts and work assignments
              </p>
            </div>
            <div className="flex gap-3">
              <Link href="/admin/employees">
                <Button variant="outline" size="lg" className="rounded-full shadow">
                  <Users className="h-5 w-5 mr-2" />
                  Manage Employees
                </Button>
              </Link>
              <Button onClick={() => handleCreateShift()} size="lg" className="rounded-full shadow-lg">
                <Plus className="h-5 w-5 mr-2" />
                Create Shift
              </Button>
            </div>
          </div>
        </div>

        {success && (
          <Alert className="mb-6 border-green-200 bg-green-50">
            <Check className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Shift created successfully!
            </AlertDescription>
          </Alert>
        )}

        {/* Calendar */}
        <StaffCalendar
          onDateClick={(date) => setSelectedDate(date)}
          onShiftClick={handleShiftClick}
          onCreateShift={handleCreateShift}
        />

        {/* Create Shift Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Shift</DialogTitle>
              <DialogDescription>
                Assign an employee to a work area
              </DialogDescription>
            </DialogHeader>

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {overtimeWarning && (
              <Alert className="border-orange-200 bg-orange-50">
                <AlertTriangle className="h-4 w-4 text-orange-600" />
                <AlertDescription className="text-orange-900">
                  <strong>⚠️ Overtime Alert!</strong>
                  <div className="mt-2 text-sm space-y-1">
                    <p><strong>{overtimeWarning.employeeName}</strong> will exceed 40 hours this week:</p>
                    <p>• Current: {overtimeWarning.currentHours.toFixed(1)} hours</p>
                    <p>• This shift: +{overtimeWarning.newHours.toFixed(1)} hours</p>
                    <p>• Total: <strong className="text-orange-700">{overtimeWarning.totalHours.toFixed(1)} hours</strong></p>
                    <p className="text-orange-700 font-medium mt-2">
                      ⏰ Overtime: {(overtimeWarning.totalHours - 40).toFixed(1)} hours
                    </p>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="employee">Employee *</Label>
                  <Select value={employeeId} onValueChange={setEmployeeId} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map(emp => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name} - {emp.role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="date">Date *</Label>
                  <Input
                    id="date"
                    type="date"
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="workArea">Work Area *</Label>
                  <Select value={workArea} onValueChange={setWorkArea} required>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WORK_AREAS.map(area => (
                        <SelectItem key={area.value} value={area.value}>
                          {area.icon} {area.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="startTime">Start Time *</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="endTime">End Time *</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special instructions or notes"
                  rows={3}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="recurring"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="rounded"
                  />
                  <Label htmlFor="recurring">Recurring shift (repeat weekly)</Label>
                </div>

                {isRecurring && (
                  <div>
                    <Label className="mb-2 block">Repeat on</Label>
                    <div className="flex gap-2">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleRecurringDay(idx)}
                          className={`
                            h-10 w-10 rounded-full font-semibold transition-all
                            ${recurringDays.includes(idx)
                              ? 'bg-blue-600 text-white shadow-lg scale-110'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }
                          `}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="flex-1"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Create Shift
                    </>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Shift Details Dialog */}
        <Dialog open={showShiftDetails} onOpenChange={(open) => {
          setShowShiftDetails(open);
          if (!open) setIsEditingShift(false);
        }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{isEditingShift ? 'Edit Shift' : 'Shift Details'}</DialogTitle>
              <DialogDescription>
                {isEditingShift ? 'Modify shift time and details' : 'View and manage shift information'}
              </DialogDescription>
            </DialogHeader>
            {selectedShift && (
              <div className="space-y-6">
                {/* Employee Info with Avatar */}
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                  <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center">
                    <span className="text-2xl font-bold text-emerald-600">
                      {selectedShift.employee.name?.charAt(0).toUpperCase() || '?'}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Employee</p>
                    <p className="text-xl font-semibold">{selectedShift.employee.name}</p>
                  </div>
                </div>

                {isEditingShift ? (
                  /* Edit Mode */
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit-date" className="text-gray-700 font-medium">Date *</Label>
                        <Input
                          id="edit-date"
                          type="date"
                          value={editShiftData.date}
                          onChange={(e) => setEditShiftData({ ...editShiftData, date: e.target.value })}
                          required
                          className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg px-4 py-2.5 text-base"
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit-workArea" className="text-gray-700 font-medium">Work Area *</Label>
                        <Select 
                          value={editShiftData.workArea} 
                          onValueChange={(value) => setEditShiftData({ ...editShiftData, workArea: value })}
                        >
                          <SelectTrigger className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg px-4 py-2.5 text-base">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {WORK_AREAS.map(area => (
                              <SelectItem key={area.value} value={area.value}>
                                {area.icon} {area.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit-startTime" className="text-gray-700 font-medium">Start Time *</Label>
                        <Input
                          id="edit-startTime"
                          type="time"
                          value={editShiftData.startTime}
                          onChange={(e) => setEditShiftData({ ...editShiftData, startTime: e.target.value })}
                          required
                          className="mt-1 px-4 py-2.5 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg text-base"
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit-endTime" className="text-gray-700 font-medium">End Time *</Label>
                        <Input
                          id="edit-endTime"
                          type="time"
                          value={editShiftData.endTime}
                          onChange={(e) => setEditShiftData({ ...editShiftData, endTime: e.target.value })}
                          required
                          className="mt-1 px-4 py-2.5 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg text-base"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="edit-notes" className="text-gray-700 font-medium">Notes</Label>
                      <Textarea
                        id="edit-notes"
                        value={editShiftData.notes}
                        onChange={(e) => setEditShiftData({ ...editShiftData, notes: e.target.value })}
                        placeholder="Special instructions or notes"
                        rows={3}
                        className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg px-4 py-2.5 text-base resize-none"
                      />
                    </div>
                  </>
                ) : (
                  /* View Mode */
                  <>
                    {/* Date and Work Area */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Date</p>
                        <p className="font-semibold">
                          {new Date(selectedShift.date).toLocaleDateString('en-US', { 
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Work Area</p>
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200">
                          {WORK_AREAS.find(a => a.value === selectedShift.workArea)?.icon}{' '}
                          {selectedShift.workArea.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                    </div>

                    {/* Time Details */}
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Start Time</p>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          <p className="font-semibold">
                            {new Date(selectedShift.startTime).toLocaleTimeString('en-US', { 
                              hour: 'numeric', minute: '2-digit', hour12: true 
                            })}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">End Time</p>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          <p className="font-semibold">
                            {new Date(selectedShift.endTime).toLocaleTimeString('en-US', { 
                              hour: 'numeric', minute: '2-digit', hour12: true 
                            })}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Duration</p>
                        <p className="font-semibold">
                          {(() => {
                            const start = new Date(selectedShift.startTime);
                            const end = new Date(selectedShift.endTime);
                            const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
                            return `${hours.toFixed(1)} hours`;
                          })()}
                        </p>
                      </div>
                    </div>

                    {/* Notes */}
                    {selectedShift.notes && (
                      <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Notes</p>
                        <p className="text-sm text-gray-700">{selectedShift.notes}</p>
                      </div>
                    )}

                    {/* Related Tasks */}
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold flex items-center gap-2">
                          <ListTodo className="h-5 w-5" />
                          Shift Tasks ({shiftTasks.length})
                        </h3>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setShowCreateTask(true)}
                          className="rounded-full"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Task
                        </Button>
                      </div>
                      
                      {shiftTasks.length > 0 ? (
                        <div className="space-y-2">
                          {shiftTasks.map(task => (
                            <div key={task.id} className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-medium text-sm">{task.title}</span>
                                    {task.status === 'COMPLETED' && (
                                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                                    )}
                                  </div>
                                  <div className="flex gap-2 flex-wrap">
                                    <Badge variant={task.priority === 'URGENT' ? 'destructive' : 'secondary'} className="text-xs">
                                      {task.priority}
                                    </Badge>
                                    <Badge variant="outline" className="text-xs">{task.category}</Badge>
                                    <Badge className="text-xs">{task.status.replace(/_/g, ' ')}</Badge>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-4">No tasks assigned to this shift</p>
                      )}
                    </div>
                  </>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 border-t">
                  {isEditingShift ? (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => setIsEditingShift(false)}
                        className="flex-1"
                        disabled={submitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleUpdateShift}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4 mr-2" />
                            Save Changes
                          </>
                        )}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => setShowShiftDetails(false)}
                        className="flex-1"
                      >
                        Close
                      </Button>
                      <Button
                        variant="outline"
                        onClick={startEditingShift}
                        className="flex-1"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={async () => {
                          if (!confirm('Are you sure you want to delete this shift?')) return;
                          
                          try {
                            const response = await fetch(`/api/staff/schedule/${selectedShift.id}`, {
                              method: 'DELETE',
                              credentials: 'include',
                            });

                            if (response.ok) {
                              setShowShiftDetails(false);
                              setSuccess(true);
                              setTimeout(() => setSuccess(false), 3000);
                              window.location.reload(); // Refresh the calendar
                            } else {
                              setError('Failed to delete shift');
                              setTimeout(() => setError(null), 3000);
                            }
                          } catch (err) {
                            console.error('Error deleting shift:', err);
                            setError('Failed to delete shift');
                            setTimeout(() => setError(null), 3000);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Create Task for Shift Dialog */}
        <Dialog open={showCreateTask} onOpenChange={setShowCreateTask}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Add Task to Shift</DialogTitle>
              <DialogDescription>
                Create a task for {selectedShift?.employee.name}'s shift
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="task-title" className="text-gray-700 font-medium">Task Title *</Label>
                <Input
                  id="task-title"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g., Water greenhouse plants"
                  required
                  className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg"
                />
              </div>

              <div>
                <Label htmlFor="task-description" className="text-gray-700 font-medium">Description</Label>
                <Textarea
                  id="task-description"
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="Task details and instructions..."
                  rows={3}
                  className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="task-priority" className="text-gray-700 font-medium">Priority</Label>
                  <Select value={taskPriority} onValueChange={setTaskPriority}>
                    <SelectTrigger className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="URGENT">🔥 Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="task-category" className="text-gray-700 font-medium">Category</Label>
                  <Select value={taskCategory} onValueChange={setTaskCategory}>
                    <SelectTrigger className="mt-1 border-gray-300 focus:border-emerald-500 focus:ring-emerald-500 rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_CATEGORIES.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCreateTask(false);
                    setTaskTitle('');
                    setTaskDescription('');
                    setTaskPriority('MEDIUM');
                    setTaskCategory('GENERAL');
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateTaskForShift}
                  disabled={submitting || !taskTitle}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Task
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

