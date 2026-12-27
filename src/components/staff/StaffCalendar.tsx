'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

interface Shift {
  id: string;
  employeeId: string;
  date: string;
  startTime: string;
  endTime: string;
  workArea: string;
  notes: string | null;
  employee: {
    id: string;
    name: string;
    image: string | null;
  };
  _count?: {
    tasks: number;
  };
}

interface Task {
  id: string;
  title: string;
  priority: string;
  status: string;
  dueDate: string;
  assignee: {
    name: string;
  };
}

interface EmployeeWeeklyHours {
  employeeId: string;
  employeeName: string;
  totalHours: number;
  isOvertime: boolean;
}

interface StaffCalendarProps {
  onDateClick?: (date: Date) => void;
  onShiftClick?: (shift: Shift) => void;
  onCreateShift?: (date: Date) => void;
}

/**
 * Apple-Style Staff Calendar Component
 * 
 * Beautiful, modern calendar with smooth animations
 * Features: Month view, shift visualization, color-coded work areas
 */

export function StaffCalendar({ onDateClick, onShiftClick, onCreateShift }: StaffCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [weeklyHours, setWeeklyHours] = useState<Map<string, EmployeeWeeklyHours>>(new Map());
  const [draggedShift, setDraggedShift] = useState<Shift | null>(null);
  const [dragOverDate, setDragOverDate] = useState<Date | null>(null);
  const [viewMode, setViewMode] = useState<'month' | 'day'>('month');
  const [dayViewDate, setDayViewDate] = useState(new Date());

  useEffect(() => {
    fetchShifts();
    fetchWeeklyHours();
    fetchTasks();
  }, [currentDate]);

  const fetchShifts = async () => {
    try {
      setLoading(true);
      const start = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const end = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      
      const response = await fetch(
        `/api/staff/schedule?startDate=${start.toISOString()}&endDate=${end.toISOString()}`
      );
      
      if (response.ok) {
        const data = await response.json();
        setShifts(data.shifts || []);
      }
    } catch (error) {
      console.error('Error fetching shifts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWeeklyHours = async () => {
    try {
      // Get current week start
      const today = new Date();
      const dayOfWeek = today.getDay();
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - dayOfWeek);
      weekStart.setHours(0, 0, 0, 0);

      const response = await fetch(
        `/api/staff/schedule/hours?weekStart=${weekStart.toISOString()}`
      );
      
      if (response.ok) {
        const data = await response.json();
        const hoursMap = new Map<string, EmployeeWeeklyHours>();
        
        (data.employees || []).forEach((emp: EmployeeWeeklyHours) => {
          hoursMap.set(emp.employeeId, emp);
        });
        
        setWeeklyHours(hoursMap);
      }
    } catch (error) {
      console.error('Error fetching weekly hours:', error);
    }
  };

  const fetchTasks = async () => {
    try {
      const start = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const end = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      
      const response = await fetch('/api/staff/tasks');
      
      if (response.ok) {
        const data = await response.json();
        // Filter tasks with due dates in current month
        const monthTasks = (data.tasks || []).filter((task: Task) => {
          if (!task.dueDate) return false;
          const dueDate = new Date(task.dueDate);
          return dueDate >= start && dueDate <= end;
        });
        setTasks(monthTasks);
      }
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const getWorkAreaColor = (area: string) => {
    const colors: Record<string, string> = {
      BACK_YARD: 'bg-emerald-500',
      FRONT_YARD: 'bg-green-500',
      REGISTER: 'bg-blue-500',
      DELIVERY: 'bg-purple-500',
      FORKLIFT: 'bg-orange-500',
      ACCOUNTING: 'bg-red-500',
      CUSTOMER_SERVICE: 'bg-pink-500',
      GREENHOUSE: 'bg-teal-500',
      LOADING_DOCK: 'bg-amber-500',
      OFFICE: 'bg-gray-500',
      PLANTING: 'bg-lime-500',
    };
    return colors[area] || 'bg-gray-400';
  };

  const getWorkAreaLabel = (area: string) => {
    return area.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Generate calendar days
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();

  const days = [];
  
  // Previous month's trailing days
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    days.push({
      date: new Date(year, month - 1, prevMonthLastDay - i),
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({
      date: new Date(year, month, i),
      isCurrentMonth: true,
    });
  }

  // Next month's leading days
  const remainingDays = 42 - days.length; // 6 weeks
  for (let i = 1; i <= remainingDays; i++) {
    days.push({
      date: new Date(year, month + 1, i),
      isCurrentMonth: false,
    });
  }

  const getShiftsForDate = (date: Date) => {
    const dateStr = date.toDateString();
    return shifts.filter(shift => new Date(shift.date).toDateString() === dateStr);
  };

  const getTasksForDate = (date: Date) => {
    const dateStr = date.toDateString();
    return tasks.filter(task => {
      if (!task.dueDate) return false;
      return new Date(task.dueDate).toDateString() === dateStr;
    });
  };

  const isToday = (date: Date) => {
    return date.toDateString() === new Date().toDateString();
  };

  const isSelected = (date: Date) => {
    return selectedDate && date.toDateString() === selectedDate.toDateString();
  };

  const handleDrop = async (targetDate: Date) => {
    if (!draggedShift) return;

    try {
      // Get the original times
      const originalStart = new Date(draggedShift.startTime);
      const originalEnd = new Date(draggedShift.endTime);
      
      // Extract just the time components (HH:MM)
      const startTimeStr = `${originalStart.getHours().toString().padStart(2, '0')}:${originalStart.getMinutes().toString().padStart(2, '0')}`;
      const endTimeStr = `${originalEnd.getHours().toString().padStart(2, '0')}:${originalEnd.getMinutes().toString().padStart(2, '0')}`;
      
      // Format target date as YYYY-MM-DD
      const year = targetDate.getFullYear();
      const month = (targetDate.getMonth() + 1).toString().padStart(2, '0');
      const day = targetDate.getDate().toString().padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const response = await fetch(`/api/staff/schedule/${draggedShift.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          date: dateStr, // YYYY-MM-DD format
          startTime: startTimeStr, // HH:MM format
          endTime: endTimeStr, // HH:MM format
        }),
      });

      if (response.ok) {
        // Refresh shifts
        fetchShifts();
        fetchWeeklyHours();
      } else {
        console.error('Failed to update shift');
      }
    } catch (error) {
      console.error('Error updating shift:', error);
    } finally {
      setDraggedShift(null);
      setDragOverDate(null);
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getShiftsForDayView = () => {
    const dateStr = dayViewDate.toDateString();
    console.log('[DAY VIEW] Viewing date:', dateStr);
    const filtered = shifts.filter(shift => {
      const shiftDateStr = new Date(shift.date).toDateString();
      console.log('[DAY VIEW] Checking shift:', shift.employee.name, 'shift date:', shiftDateStr, 'matches:', shiftDateStr === dateStr);
      return shiftDateStr === dateStr;
    });
    console.log('[DAY VIEW] Filtered shifts for this date:', filtered.length);
    return filtered;
  };

  const previousDay = () => {
    const newDate = new Date(dayViewDate);
    newDate.setDate(newDate.getDate() - 1);
    setDayViewDate(newDate);
  };

  const nextDay = () => {
    const newDate = new Date(dayViewDate);
    newDate.setDate(newDate.getDate() + 1);
    setDayViewDate(newDate);
  };

  const renderDayView = () => {
    const dayShifts = getShiftsForDayView();
    
    console.log('[DAY VIEW] Total shifts for day:', dayShifts.length);
    console.log('[DAY VIEW] Shifts:', dayShifts.map(s => ({ 
      emp: s.employee.name, 
      startHour: new Date(s.startTime).getHours(),
      start: s.startTime, 
      end: s.endTime 
    })));
    
    // Get unique employees who have shifts this day
    const employeesWorkingToday = Array.from(
      new Set(dayShifts.map(s => s.employeeId))
    ).map(empId => {
      const shift = dayShifts.find(s => s.employeeId === empId);
      const empShifts = dayShifts.filter(s => s.employeeId === empId);
      empShifts.forEach(s => {
        console.log(`[DAY VIEW] ${shift?.employee.name}: Shift starts at hour ${new Date(s.startTime).getHours()} (${s.startTime})`);
      });
      console.log('[DAY VIEW] Employee:', shift?.employee.name, 'has', empShifts.length, 'shifts');
      return {
        id: empId,
        name: shift?.employee.name || '',
        shifts: empShifts
      };
    });

    console.log('[DAY VIEW] Employees working today:', employeesWorkingToday.length);

    // Show full 24-hour day (12 AM to 11 PM)
    const hours = Array.from({ length: 24 }, (_, i) => i); // 0 (12 AM) to 23 (11 PM)
    
    console.log('[DAY VIEW] Showing full 24-hour range');

    return (
      <div className="bg-white rounded-b-xl overflow-hidden">
        <div className="p-6 overflow-x-auto">
          {employeesWorkingToday.length > 0 ? (
            <div className="inline-block min-w-full">
              {/* Header - Employee columns */}
              <div className="flex border-b border-gray-300 mb-0 sticky top-0 bg-white z-10">
                {/* Time column header */}
                <div className="w-24 flex-shrink-0 p-3 border-r border-gray-300 bg-gray-50">
                  <div className="text-xs font-semibold text-gray-500 uppercase">Time</div>
                </div>
                
                {/* Employee column headers */}
                {employeesWorkingToday.map(emp => (
                  <div key={emp.id} className="flex-1 min-w-[200px] p-3 border-r border-gray-200 last:border-r-0 bg-emerald-50">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center">
                        <span className="text-sm font-bold text-emerald-700">
                          {emp.name?.charAt(0).toUpperCase() || '?'}
                        </span>
                      </div>
                      <div className="font-semibold text-gray-900">{emp.name}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Time grid with relative positioning for spanning blocks */}
              <div className="border border-gray-200 border-t-0 rounded-b-lg overflow-hidden relative">
                {hours.map((hour, hourIndex) => (
                  <div key={hour} className="flex border-b border-gray-100 last:border-b-0" style={{ height: '80px' }}>
                    {/* Hour label */}
                    <div className="w-24 flex-shrink-0 p-3 border-r border-gray-300 bg-gray-50">
                      <div className="text-sm font-medium text-gray-700">
                        {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
                      </div>
                    </div>
                    
                    {/* Employee cells */}
                    {employeesWorkingToday.map((emp, empIndex) => {
                      // Find shift that starts in this hour for THIS employee
                      const shiftStartingHere = emp.shifts.find(shift => {
                        const startHour = new Date(shift.startTime).getHours();
                        const matches = startHour === hour;
                        if (matches) {
                          console.log(`[DAY VIEW] Hour ${hour}: Rendering shift for ${emp.name}`, {
                            shiftId: shift.id,
                            start: shift.startTime,
                            end: shift.endTime
                          });
                        }
                        return matches;
                      });

                      if (shiftStartingHere) {
                        
                        // Calculate how many hours this shift spans
                        const startHour = new Date(shiftStartingHere.startTime).getHours();
                        const startMinutes = new Date(shiftStartingHere.startTime).getMinutes();
                        const endHour = new Date(shiftStartingHere.endTime).getHours();
                        const endMinutes = new Date(shiftStartingHere.endTime).getMinutes();
                        
                        const durationHours = endHour - startHour + (endMinutes > 0 ? 1 : 0);
                        const heightInPixels = durationHours * 80;

                        const empHours = weeklyHours.get(emp.id);
                        const hasOvertime = empHours?.isOvertime;

                        console.log(`[DAY VIEW] Rendering block for ${emp.name}: ${durationHours} hours, ${heightInPixels}px`);

                        return (
                          <div key={`${emp.id}-${hour}`} className="flex-1 min-w-[200px] border-r border-gray-100 last:border-r-0 relative">
                            <div
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDraggedShift(shiftStartingHere);
                              }}
                              onDragEnd={() => {
                                setDraggedShift(null);
                              }}
                              onClick={() => {
                                if (onShiftClick) onShiftClick(shiftStartingHere);
                              }}
                              style={{ 
                                height: `${heightInPixels - 4}px`,
                                position: 'absolute',
                                top: '2px',
                                left: '2px',
                                right: '2px',
                                zIndex: 10,
                              }}
                              className={`
                                cursor-move px-3 py-3 rounded-lg text-sm
                                ${getWorkAreaColor(shiftStartingHere.workArea)} bg-opacity-90
                                hover:bg-opacity-100 text-white
                                shadow-sm hover:shadow
                                ${hasOvertime ? 'ring-2 ring-orange-400' : ''}
                                ${draggedShift?.id === shiftStartingHere.id ? 'opacity-50' : ''}
                                flex flex-col justify-between
                              `}
                            >
                              <div>
                                <div className="flex items-center justify-between">
                                  <div className="font-semibold text-base">{formatTime(shiftStartingHere.startTime)}</div>
                                  {shiftStartingHere._count && shiftStartingHere._count.tasks > 0 && (
                                    <div className="text-xs bg-white bg-opacity-30 px-2 py-0.5 rounded flex items-center gap-1">
                                      📋 {shiftStartingHere._count.tasks}
                                    </div>
                                  )}
                                </div>
                                <div className="text-base font-medium opacity-90 mt-2">
                                  {getWorkAreaLabel(shiftStartingHere.workArea)}
                                </div>
                              </div>
                              <div className="mt-2">
                                <div className="text-sm opacity-90 mb-1">↓</div>
                                <div className="font-semibold text-base">{formatTime(shiftStartingHere.endTime)}</div>
                                {hasOvertime && <div className="text-xs mt-1 bg-orange-100 bg-opacity-30 px-2 py-1 rounded">⚠️ OT</div>}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Empty cell if no shift starts here
                      return (
                        <div key={`${emp.id}-${hour}-empty`} className="flex-1 min-w-[200px] border-r border-gray-100 last:border-r-0"></div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-gray-400">
              <CalendarIcon className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No shifts scheduled</p>
              <p className="text-sm mt-2">Click a date in month view to create a shift</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* Header with Apple-style controls */}
      <div className="bg-white rounded-t-xl border-b border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">
              {viewMode === 'month' 
                ? `${monthNames[month]} ${year}` 
                : dayViewDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
              }
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {viewMode === 'month' 
                ? `${shifts.length} shift${shifts.length !== 1 ? 's' : ''} scheduled`
                : `${getShiftsForDayView().length} shift${getShiftsForDayView().length !== 1 ? 's' : ''} today`
              }
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-gray-100 rounded-full p-1">
              <Button
                variant="ghost"
                size="sm"
                className={`rounded-full px-4 ${viewMode === 'month' ? 'bg-white shadow-sm' : ''}`}
                onClick={() => setViewMode('month')}
              >
                Month
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={`rounded-full px-4 ${viewMode === 'day' ? 'bg-white shadow-sm' : ''}`}
                onClick={() => {
                  setViewMode('day');
                  setDayViewDate(selectedDate || new Date());
                }}
              >
                Day
              </Button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (viewMode === 'month') {
                  goToToday();
                } else {
                  setDayViewDate(new Date());
                }
              }}
              className="rounded-full"
            >
              Today
            </Button>
            
            <div className="flex items-center gap-1 bg-gray-100 rounded-full p-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-white"
                onClick={viewMode === 'month' ? previousMonth : previousDay}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-white"
                onClick={viewMode === 'month' ? nextMonth : nextDay}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Conditional View Rendering */}
      {viewMode === 'day' ? (
        renderDayView()
      ) : (
        /* Month View */
        <div className="bg-white rounded-b-xl overflow-hidden">
          {/* Week day headers */}
          <div className="grid grid-cols-7 border-b border-gray-200">
          {weekDays.map(day => (
            <div
              key={day}
              className="text-center py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7">
          {days.map((day, idx) => {
            const dayShifts = getShiftsForDate(day.date);
            const dayTasks = getTasksForDate(day.date);
            const isTodayDate = isToday(day.date);
            const isSelectedDate = isSelected(day.date);
            
            return (
              <div
                key={idx}
                className={`
                  min-h-[120px] border-r border-b border-gray-100 p-2
                  transition-all duration-0
                  ${day.isCurrentMonth ? 'bg-white' : 'bg-gray-50'}
                  ${isTodayDate ? 'bg-emerald-50' : ''}
                  ${isSelectedDate ? 'ring-2 ring-emerald-500 ring-inset' : ''}
                  ${dragOverDate && dragOverDate.toDateString() === day.date.toDateString() ? 'ring-2 ring-emerald-400 ring-inset bg-emerald-50' : ''}
                  hover:bg-gray-50 cursor-pointer group
                  ${idx % 7 === 6 ? 'border-r-0' : ''}
                `}
                onClick={() => {
                  setSelectedDate(day.date);
                  if (day.isCurrentMonth && onCreateShift) {
                    onCreateShift(day.date);
                  } else if (onDateClick) {
                    onDateClick(day.date);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (day.isCurrentMonth) {
                    setDragOverDate(day.date);
                  }
                }}
                onDragLeave={() => {
                  setDragOverDate(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (day.isCurrentMonth) {
                    handleDrop(day.date);
                  }
                }}
              >
                {/* Date number */}
                <div className="flex items-center justify-between mb-2">
                  <span className={`
                    text-sm font-medium
                    ${day.isCurrentMonth ? 'text-gray-900' : 'text-gray-400'}
                    ${isTodayDate ? 'flex items-center justify-center h-6 w-6 bg-emerald-600 text-white rounded-full' : ''}
                  `}>
                    {day.date.getDate()}
                  </span>
                </div>

                {/* Shifts */}
                <div className="space-y-1">
                  {dayShifts.slice(0, 3).map(shift => {
                    const empHours = weeklyHours.get(shift.employeeId);
                    const hasOvertime = empHours?.isOvertime;
                    
                    return (
                      <div
                        key={shift.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedShift(shift);
                        }}
                        onDragEnd={() => {
                          setDraggedShift(null);
                          setDragOverDate(null);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onShiftClick) onShiftClick(shift);
                        }}
                        className={`
                          w-full text-left px-2 py-1 rounded-md text-xs relative cursor-move
                          ${getWorkAreaColor(shift.workArea)} bg-opacity-90
                          hover:bg-opacity-100 text-white
                          shadow-sm hover:shadow
                          ${hasOvertime ? 'ring-2 ring-orange-400 ring-offset-1' : ''}
                          ${draggedShift?.id === shift.id ? 'opacity-50' : ''}
                        `}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium truncate">{shift.employee.name}</div>
                          <div className="flex items-center gap-1">
                            {shift._count && shift._count.tasks > 0 && (
                              <span className="text-xs bg-white bg-opacity-30 px-1.5 py-0.5 rounded">
                                {shift._count.tasks}📋
                              </span>
                            )}
                            {hasOvertime && (
                              <span className="text-xs">⚠️</span>
                            )}
                          </div>
                        </div>
                        <div className="text-xs opacity-90">
                          {formatTime(shift.startTime)} - {formatTime(shift.endTime)}
                        </div>
                      </div>
                    );
                  })}
                  
                  {dayShifts.length > 3 && (
                    <div className="text-xs text-gray-500 text-center py-1">
                      +{dayShifts.length - 3} more
                    </div>
                  )}

                  {/* Task Indicators */}
                  {dayTasks.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-200">
                      <div className="flex items-center gap-1 flex-wrap">
                        {dayTasks.slice(0, 2).map(task => (
                          <div
                            key={task.id}
                            className={`
                              text-xs px-1.5 py-0.5 rounded
                              ${task.priority === 'URGENT' ? 'bg-red-100 text-red-700' : 
                                task.priority === 'HIGH' ? 'bg-orange-100 text-orange-700' : 
                                'bg-gray-100 text-gray-700'}
                              ${task.status === 'COMPLETED' ? 'line-through opacity-50' : ''}
                            `}
                            title={task.title}
                          >
                            📋
                          </div>
                        ))}
                        {dayTasks.length > 2 && (
                          <div className="text-xs text-gray-500">
                            +{dayTasks.length - 2}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Legend */}
      <div className="mt-6 bg-white rounded-xl p-4 border border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Work Areas</h3>
        <div className="flex flex-wrap gap-2">
          {[
            'BACK_YARD', 'FRONT_YARD', 'REGISTER', 'DELIVERY', 
            'FORKLIFT', 'ACCOUNTING', 'CUSTOMER_SERVICE', 'GREENHOUSE',
            'LOADING_DOCK', 'OFFICE', 'PLANTING'
          ].map(area => (
            <div key={area} className="flex items-center gap-2">
              <div className={`h-3 w-3 rounded-full ${getWorkAreaColor(area)}`} />
              <span className="text-xs text-gray-600">{getWorkAreaLabel(area)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

