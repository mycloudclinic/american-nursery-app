'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { TaskBoard } from '@/components/staff/TaskBoard';
import { TaskAttachments } from '@/components/staff/TaskAttachments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ListTodo, Plus, AlertTriangle, Loader2, Check, 
  Calendar as CalendarIcon, LayoutGrid 
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  category: string;
  dueDate: string | null;
  workArea: string | null;
  estimatedHours: number | null;
  assignee: {
    id: string;
    name: string;
    image: string | null;
  };
  assigner: {
    name: string;
  };
  comments: any[];
}

interface Employee {
  id: string;
  name: string;
  role: string;
}

const CATEGORIES = [
  { value: 'GENERAL', label: '📌 General', icon: '📌' },
  { value: 'INVENTORY', label: '📦 Inventory', icon: '📦' },
  { value: 'CUSTOMER_SERVICE', label: '💬 Customer Service', icon: '💬' },
  { value: 'MAINTENANCE', label: '🔧 Maintenance', icon: '🔧' },
  { value: 'DELIVERY', label: '🚚 Delivery', icon: '🚚' },
  { value: 'STOCKING', label: '📥 Stocking', icon: '📥' },
  { value: 'CLEANING', label: '🧹 Cleaning', icon: '🧹' },
  { value: 'PLANT_CARE', label: '🌱 Plant Care', icon: '🌱' },
  { value: 'YARD_WORK', label: '🌳 Yard Work', icon: '🌳' },
  { value: 'ORDERING', label: '📋 Ordering', icon: '📋' },
  { value: 'ADMINISTRATIVE', label: '📊 Administrative', icon: '📊' },
];

const WORK_AREAS = [
  { value: 'BACK_YARD', label: 'Back Yard', icon: '🌳' },
  { value: 'FRONT_YARD', label: 'Front Yard', icon: '🌿' },
  { value: 'REGISTER', label: 'Register', icon: '💳' },
  { value: 'DELIVERY', label: 'Delivery', icon: '🚚' },
  { value: 'FORKLIFT', label: 'Forklift', icon: '🏗️' },
  { value: 'ACCOUNTING', label: 'Accounting', icon: '📊' },
  { value: 'CUSTOMER_SERVICE', label: 'Customer Service', icon: '💬' },
  { value: 'GREENHOUSE', label: 'Greenhouse', icon: '🏡' },
];

export default function TasksPage() {
  const { data: session } = useSession();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showTaskDetails, setShowTaskDetails] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [category, setCategory] = useState('GENERAL');
  const [dueDate, setDueDate] = useState('');
  const [workArea, setWorkArea] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [notes, setNotes] = useState('');
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null);
  const [taskAttachments, setTaskAttachments] = useState<any[]>([]);

  useEffect(() => {
    fetchTasks();
    fetchEmployees();
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/staff/tasks', {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setTasks(data.tasks || []);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch('/api/staff/employees', {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setEmployees(data.employees || []);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setAssignedTo('');
    setPriority('MEDIUM');
    setCategory('GENERAL');
    setDueDate('');
    setWorkArea('');
    setEstimatedHours('');
    setNotes('');
    setCreatedTaskId(null);
    setTaskAttachments([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title || !assignedTo) {
      setError('Title and assignee are required');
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
          title,
          description,
          assignedTo,
          priority,
          category,
          dueDate: dueDate || undefined,
          workArea: workArea || undefined,
          estimatedHours: estimatedHours ? parseFloat(estimatedHours) : undefined,
          notes,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create task');
      }

      const task = await response.json();
      setCreatedTaskId(task.id);
      setSuccess(true);
      
      // Don't close dialog yet if there are attachments to upload
      // Otherwise close and reset
      if (taskAttachments.length === 0) {
        setShowCreateDialog(false);
        resetForm();
      }

      fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/staff/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        fetchTasks();
      }
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  const stats = {
    total: tasks.length,
    todo: tasks.filter(t => t.status === 'TODO').length,
    inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
    completed: tasks.filter(t => t.status === 'COMPLETED').length,
    overdue: tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'COMPLETED').length,
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <ListTodo className="h-8 w-8" />
                Task Management
              </h1>
              <p className="text-muted-foreground mt-2">
                Assign and track tasks for your team
              </p>
            </div>
            <Button onClick={() => setShowCreateDialog(true)} size="lg" className="rounded-full shadow-lg">
              <Plus className="h-5 w-5 mr-2" />
              Create Task
            </Button>
          </div>
        </div>

        {success && (
          <Alert className="mb-6 border-green-200 bg-green-50">
            <Check className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Task created successfully!
            </AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">To Do</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-600">{stats.todo}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">In Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{stats.inProgress}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{stats.completed}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">Overdue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">{stats.overdue}</div>
            </CardContent>
          </Card>
        </div>

        {/* Task Board */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Loading tasks...</p>
            </CardContent>
          </Card>
        ) : (
          <TaskBoard
            tasks={tasks}
            onTaskClick={(task) => {
              setSelectedTask(task);
              setShowTaskDetails(true);
            }}
            onStatusChange={handleStatusChange}
          />
        )}

        {/* Create Task Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Task</DialogTitle>
            </DialogHeader>

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="title">Task Title *</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Water greenhouse plants"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detailed task instructions..."
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="assignee">Assign To *</Label>
                    <Select value={assignedTo} onValueChange={setAssignedTo} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select employee" />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map(emp => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.name} ({emp.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="priority">Priority</Label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger>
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
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="workArea">Work Area</Label>
                    <Select value={workArea} onValueChange={setWorkArea}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select area (optional)" />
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
                    <Label htmlFor="dueDate">Due Date</Label>
                    <Input
                      id="dueDate"
                      type="datetime-local"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="estimatedHours">Estimated Hours</Label>
                    <Input
                      id="estimatedHours"
                      type="number"
                      step="0.5"
                      min="0"
                      value={estimatedHours}
                      onChange={(e) => setEstimatedHours(e.target.value)}
                      placeholder="2.5"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Additional notes or context..."
                    rows={3}
                  />
                </div>

                {/* Attachments */}
                {createdTaskId && (
                  <div className="border-t pt-4">
                    <h4 className="font-semibold mb-3">Add Attachments (Optional)</h4>
                    <TaskAttachments
                      taskId={createdTaskId}
                      attachments={taskAttachments}
                      attachmentType="assignment"
                      onUploadComplete={(newAttachments) => {
                        setTaskAttachments(prev => [...prev, ...newAttachments]);
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowCreateDialog(false);
                    resetForm();
                  }}
                  className="flex-1"
                >
                  {createdTaskId ? 'Done' : 'Cancel'}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || !!createdTaskId}
                  className="flex-1"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : createdTaskId ? (
                    <>
                      <Check className="h-4 w-4 mr-2 text-green-600" />
                      Task Created
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Create Task
                    </>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Task Details Dialog */}
        <Dialog open={showTaskDetails} onOpenChange={setShowTaskDetails}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedTask?.title}</DialogTitle>
            </DialogHeader>
            {selectedTask && (
              <div className="space-y-6">
                <div className="flex gap-2 flex-wrap">
                  <Badge variant={
                    selectedTask.priority === 'URGENT' ? 'destructive' :
                    selectedTask.priority === 'HIGH' ? 'default' : 'secondary'
                  }>
                    {selectedTask.priority}
                  </Badge>
                  <Badge variant="outline">{selectedTask.category}</Badge>
                  <Badge>{selectedTask.status.replace(/_/g, ' ')}</Badge>
                </div>

                {selectedTask.description && (
                  <div>
                    <p className="text-sm font-medium mb-1">Description</p>
                    <p className="text-sm text-muted-foreground">{selectedTask.description}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium mb-1">Assigned To</p>
                    <p className="text-sm">{selectedTask.assignee.name}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-1">Created By</p>
                    <p className="text-sm">{selectedTask.assigner.name}</p>
                  </div>
                </div>

                {selectedTask.dueDate && (
                  <div>
                    <p className="text-sm font-medium mb-1">Due Date</p>
                    <p className="text-sm">{new Date(selectedTask.dueDate).toLocaleString()}</p>
                  </div>
                )}

                {selectedTask.workArea && (
                  <div>
                    <p className="text-sm font-medium mb-1">Work Area</p>
                    <p className="text-sm">{selectedTask.workArea.replace(/_/g, ' ')}</p>
                  </div>
                )}

                {/* Attachments */}
                <div className="border-t pt-4">
                  <TaskAttachments
                    taskId={selectedTask.id}
                    attachments={[]} // Will be loaded from API
                    attachmentType={selectedTask.status === 'COMPLETED' ? 'completion' : 'assignment'}
                    readOnly={selectedTask.status === 'COMPLETED'}
                  />
                </div>

                {/* Status Update Buttons */}
                <div className="flex gap-2 pt-4 border-t">
                  {selectedTask.status !== 'IN_PROGRESS' && selectedTask.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      onClick={() => {
                        handleStatusChange(selectedTask.id, 'IN_PROGRESS');
                        setShowTaskDetails(false);
                      }}
                    >
                      Start Task
                    </Button>
                  )}
                  {selectedTask.status === 'IN_PROGRESS' && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        handleStatusChange(selectedTask.id, 'COMPLETED');
                        setShowTaskDetails(false);
                      }}
                    >
                      Mark Complete
                    </Button>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

